-- MIGRATION: Full Database Persistence for /streming (JasPro Tubs)
-- Jalankan file ini di Supabase SQL Editor setelah supabase-komunitas-streming.sql.
-- Bersifat idempotent (aman dijalankan ulang).

-- ==========================================
-- 1. Extend public.video_comments for threaded replies
-- ==========================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'video_comments' AND column_name = 'parent_id'
  ) THEN
    ALTER TABLE public.video_comments
      ADD COLUMN parent_id UUID REFERENCES public.video_comments(id) ON DELETE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_video_comments_video_created
  ON public.video_comments(video_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_video_comments_parent_id
  ON public.video_comments(parent_id);

-- Izinkan pemilik komentar mengedit/menghapus komentarnya sendiri
DROP POLICY IF EXISTS "Users can update own comments" ON public.video_comments;
CREATE POLICY "Users can update own comments"
ON public.video_comments FOR UPDATE
TO authenticated
USING ((select auth.uid()) = user_id)
WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can delete own comments" ON public.video_comments;
CREATE POLICY "Users can delete own comments"
ON public.video_comments FOR DELETE
TO authenticated
USING ((select auth.uid()) = user_id);

-- ==========================================
-- 2. Per-user Comment Likes
-- ==========================================
CREATE TABLE IF NOT EXISTS public.video_comment_likes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  comment_id UUID NOT NULL REFERENCES public.video_comments(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE (user_id, comment_id)
);

ALTER TABLE public.video_comment_likes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own comment likes" ON public.video_comment_likes;
CREATE POLICY "Users manage own comment likes"
ON public.video_comment_likes FOR ALL
TO authenticated
USING ((select auth.uid()) = user_id)
WITH CHECK ((select auth.uid()) = user_id);

-- Atomic RPC untuk toggle like komentar
CREATE OR REPLACE FUNCTION public.toggle_video_comment_like(target_comment_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid UUID := (select auth.uid());
  already_liked BOOLEAN;
  new_count INTEGER;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.video_comment_likes
    WHERE user_id = uid AND comment_id = target_comment_id
  ) INTO already_liked;

  IF already_liked THEN
    DELETE FROM public.video_comment_likes
    WHERE user_id = uid AND comment_id = target_comment_id;

    UPDATE public.video_comments
    SET likes = GREATEST(COALESCE(likes, 0) - 1, 0)
    WHERE id = target_comment_id
    RETURNING likes INTO new_count;

    RETURN jsonb_build_object('liked', false, 'likes', COALESCE(new_count, 0));
  ELSE
    INSERT INTO public.video_comment_likes (user_id, comment_id)
    VALUES (uid, target_comment_id)
    ON CONFLICT (user_id, comment_id) DO NOTHING;

    UPDATE public.video_comments
    SET likes = COALESCE(likes, 0) + 1
    WHERE id = target_comment_id
    RETURNING likes INTO new_count;

    RETURN jsonb_build_object('liked', true, 'likes', COALESCE(new_count, 0));
  END IF;
END;
$$;

-- ==========================================
-- 3. Per-user Video Reactions (like / dislike)
-- ==========================================
CREATE TABLE IF NOT EXISTS public.video_user_reactions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  video_id UUID NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  reaction TEXT NOT NULL CHECK (reaction IN ('like', 'dislike')),
  updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE (user_id, video_id)
);

ALTER TABLE public.video_user_reactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own video reactions" ON public.video_user_reactions;
CREATE POLICY "Users manage own video reactions"
ON public.video_user_reactions FOR ALL
TO authenticated
USING ((select auth.uid()) = user_id)
WITH CHECK ((select auth.uid()) = user_id);

-- Atomic RPC untuk set/clear reaction video & sinkron likes_count
CREATE OR REPLACE FUNCTION public.set_video_reaction(target_video_id UUID, new_reaction TEXT DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid UUID := (select auth.uid());
  prev_reaction TEXT;
  like_delta INTEGER := 0;
  updated_likes INTEGER;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF new_reaction IS NOT NULL AND new_reaction NOT IN ('like', 'dislike') THEN
    RAISE EXCEPTION 'Invalid reaction: %', new_reaction;
  END IF;

  SELECT reaction INTO prev_reaction
  FROM public.video_user_reactions
  WHERE user_id = uid AND video_id = target_video_id;

  IF new_reaction IS NULL THEN
    IF prev_reaction IS NOT NULL THEN
      DELETE FROM public.video_user_reactions
      WHERE user_id = uid AND video_id = target_video_id;
      IF prev_reaction = 'like' THEN
        like_delta := -1;
      END IF;
    END IF;
  ELSE
    INSERT INTO public.video_user_reactions (user_id, video_id, reaction, updated_at)
    VALUES (uid, target_video_id, new_reaction, timezone('utc'::text, now()))
    ON CONFLICT (user_id, video_id)
    DO UPDATE SET reaction = EXCLUDED.reaction, updated_at = EXCLUDED.updated_at;

    IF prev_reaction = 'like' AND new_reaction <> 'like' THEN
      like_delta := -1;
    ELSIF COALESCE(prev_reaction, '') <> 'like' AND new_reaction = 'like' THEN
      like_delta := 1;
    END IF;
  END IF;

  UPDATE public.videos
  SET likes_count = GREATEST(COALESCE(likes_count, 0) + like_delta, 0)
  WHERE id = target_video_id
  RETURNING likes_count INTO updated_likes;

  RETURN jsonb_build_object(
    'reaction', new_reaction,
    'likes', COALESCE(updated_likes, 0)
  );
END;
$$;

-- ==========================================
-- 4. Watch Later (Tonton Nanti)
-- ==========================================
CREATE TABLE IF NOT EXISTS public.video_watch_later (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  video_id UUID NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE (user_id, video_id)
);

CREATE INDEX IF NOT EXISTS idx_video_watch_later_user_created
  ON public.video_watch_later(user_id, created_at DESC);

ALTER TABLE public.video_watch_later ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own watch later" ON public.video_watch_later;
CREATE POLICY "Users manage own watch later"
ON public.video_watch_later FOR ALL
TO authenticated
USING ((select auth.uid()) = user_id)
WITH CHECK ((select auth.uid()) = user_id);

-- ==========================================
-- 5. Watch History (Riwayat Tonton)
-- ==========================================
CREATE TABLE IF NOT EXISTS public.video_watch_history (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  video_id UUID NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  progress INTEGER DEFAULT 0,
  watched_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE (user_id, video_id)
);

CREATE INDEX IF NOT EXISTS idx_video_watch_history_user_watched
  ON public.video_watch_history(user_id, watched_at DESC);

ALTER TABLE public.video_watch_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own watch history" ON public.video_watch_history;
CREATE POLICY "Users manage own watch history"
ON public.video_watch_history FOR ALL
TO authenticated
USING ((select auth.uid()) = user_id)
WITH CHECK ((select auth.uid()) = user_id);

-- ==========================================
-- 6. Shorts Reactions (Like & Save)
-- ==========================================
CREATE TABLE IF NOT EXISTS public.video_short_reactions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  short_id UUID NOT NULL REFERENCES public.video_shorts(id) ON DELETE CASCADE,
  is_liked BOOLEAN DEFAULT false NOT NULL,
  is_saved BOOLEAN DEFAULT false NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE (user_id, short_id)
);

ALTER TABLE public.video_short_reactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own short reactions" ON public.video_short_reactions;
CREATE POLICY "Users manage own short reactions"
ON public.video_short_reactions FOR ALL
TO authenticated
USING ((select auth.uid()) = user_id)
WITH CHECK ((select auth.uid()) = user_id);

CREATE OR REPLACE FUNCTION public.toggle_short_like(target_short_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid UUID := (select auth.uid());
  prev_liked BOOLEAN := false;
  next_liked BOOLEAN;
  new_count INTEGER;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT is_liked INTO prev_liked
  FROM public.video_short_reactions
  WHERE user_id = uid AND short_id = target_short_id;

  next_liked := NOT COALESCE(prev_liked, false);

  INSERT INTO public.video_short_reactions (user_id, short_id, is_liked, updated_at)
  VALUES (uid, target_short_id, next_liked, timezone('utc'::text, now()))
  ON CONFLICT (user_id, short_id)
  DO UPDATE SET is_liked = EXCLUDED.is_liked, updated_at = EXCLUDED.updated_at;

  UPDATE public.video_shorts
  SET likes_count = GREATEST(COALESCE(likes_count, 0) + CASE WHEN next_liked THEN 1 ELSE -1 END, 0)
  WHERE id = target_short_id
  RETURNING likes_count INTO new_count;

  RETURN jsonb_build_object('liked', next_liked, 'likes', COALESCE(new_count, 0));
END;
$$;

-- ==========================================
-- 7. Channel Subscriptions (Channel Diikuti)
-- ==========================================
CREATE TABLE IF NOT EXISTS public.channel_subscriptions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  channel_name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE (user_id, channel_name)
);

ALTER TABLE public.channel_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own subscriptions" ON public.channel_subscriptions;
CREATE POLICY "Users manage own subscriptions"
ON public.channel_subscriptions FOR ALL
TO authenticated
USING ((select auth.uid()) = user_id)
WITH CHECK ((select auth.uid()) = user_id);

-- ==========================================
-- 8. Streaming User Settings (Tema & Preferensi Pemutar)
-- ==========================================
CREATE TABLE IF NOT EXISTS public.streaming_user_settings (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  dark_mode BOOLEAN DEFAULT true NOT NULL,
  autoplay BOOLEAN DEFAULT true NOT NULL,
  quality TEXT DEFAULT '1080p' NOT NULL,
  playback_speed NUMERIC DEFAULT 1 NOT NULL,
  volume INTEGER DEFAULT 80 NOT NULL,
  keyboard_shortcuts BOOLEAN DEFAULT true NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.streaming_user_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own streaming settings" ON public.streaming_user_settings;
CREATE POLICY "Users manage own streaming settings"
ON public.streaming_user_settings FOR ALL
TO authenticated
USING ((select auth.uid()) = user_id)
WITH CHECK ((select auth.uid()) = user_id);

-- ==========================================
-- 9. EXPLICIT GRANTS
-- ==========================================
GRANT SELECT, INSERT, UPDATE, DELETE ON public.video_comment_likes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.video_user_reactions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.video_watch_later TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.video_watch_history TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.video_short_reactions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.channel_subscriptions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.streaming_user_settings TO authenticated;

GRANT ALL ON public.video_comment_likes TO service_role;
GRANT ALL ON public.video_user_reactions TO service_role;
GRANT ALL ON public.video_watch_later TO service_role;
GRANT ALL ON public.video_watch_history TO service_role;
GRANT ALL ON public.video_short_reactions TO service_role;
GRANT ALL ON public.channel_subscriptions TO service_role;
GRANT ALL ON public.streaming_user_settings TO service_role;

GRANT EXECUTE ON FUNCTION public.toggle_video_comment_like(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_video_reaction(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.toggle_short_like(UUID) TO authenticated;
