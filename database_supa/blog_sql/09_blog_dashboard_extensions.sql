-- ============================================================================
-- 09_blog_dashboard_extensions.sql
-- Ekstensi skema Supabase untuk fitur lengkap Blog Control Hub:
-- 1. Kolom balasan admin & deteksi spam pada blog_comments
-- 2. Tabel blog_quick_ideas & blog_categories untuk sinkronisasi cloud penuh
-- 3. Tabel blog_team_members untuk RBAC Multi-User
-- 4. Tabel blog_subscribers & blog_newsletter_campaigns
-- 5. Tabel blog_analytics_events untuk analitik trafik mendalam
-- 6. Storage bucket 'blog-media' & fungsi auto-publish terjadwal
-- ============================================================================

-- 1. Ekstensi kolom pada blog_comments (balasan admin & skor spam)
ALTER TABLE IF EXISTS public.blog_comments
  ADD COLUMN IF NOT EXISTS parent_id TEXT,
  ADD COLUMN IF NOT EXISTS is_admin_reply BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS admin_reply JSONB,
  ADD COLUMN IF NOT EXISTS spam_score INTEGER DEFAULT 0;

-- 2. Tabel Quick Ideas (Sinkronisasi Memo Ide Artikel)
CREATE TABLE IF NOT EXISTS public.blog_quick_ideas (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT DEFAULT 'Teknologi',
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Tabel Kategori Blog
CREATE TABLE IF NOT EXISTS public.blog_categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT DEFAULT '',
  color TEXT DEFAULT '#06b6d4',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Tabel Anggota Tim & Role (RBAC Multi-User)
CREATE TABLE IF NOT EXISTS public.blog_team_members (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'AUTHOR' CHECK (role IN ('SUPER_ADMIN', 'ADMIN', 'EDITOR', 'AUTHOR', 'MODERATOR')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  avatar TEXT DEFAULT '',
  last_active_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Tabel Newsletter Subscribers & Campaigns
CREATE TABLE IF NOT EXISTS public.blog_subscribers (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'unsubscribed')),
  source TEXT DEFAULT 'manual',
  subscribed_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.blog_newsletter_campaigns (
  id TEXT PRIMARY KEY,
  subject TEXT NOT NULL,
  preview_text TEXT DEFAULT '',
  content TEXT NOT NULL,
  recipient_count INTEGER DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('draft', 'sent')),
  sent_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Tabel Analitik Trafik Pengunjung Blog
CREATE TABLE IF NOT EXISTS public.blog_analytics_events (
  id BIGSERIAL PRIMARY KEY,
  post_slug TEXT NOT NULL,
  post_title TEXT DEFAULT '',
  category TEXT DEFAULT '',
  referrer TEXT DEFAULT 'Direct',
  device_type TEXT DEFAULT 'Desktop',
  read_duration_sec INTEGER DEFAULT 0,
  visitor_id TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_blog_analytics_slug ON public.blog_analytics_events (post_slug);
CREATE INDEX IF NOT EXISTS idx_blog_analytics_created ON public.blog_analytics_events (created_at DESC);

-- 7. Fungsi Server-Side Auto-Publish untuk Artikel Terjadwal
CREATE OR REPLACE FUNCTION public.publish_due_scheduled_posts()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  affected_count INTEGER;
BEGIN
  UPDATE public.blog_posts
  SET
    status = 'published',
    date = CURRENT_DATE::TEXT,
    updated_at = NOW()::TEXT
  WHERE status = 'scheduled'
    AND scheduled_at IS NOT NULL
    AND scheduled_at::TIMESTAMPTZ <= NOW();

  GET DIAGNOSTICS affected_count = ROW_COUNT;
  RETURN affected_count;
END;
$$;

-- Auto-publish artikel terjadwal lewat pg_cron (idempotent, aman jika pg_cron tidak tersedia).
-- Tanpa ini, artikel 'scheduled' hanya terbit saat ada admin membuka dashboard blog.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule(jobid)
    FROM cron.job
    WHERE jobname = 'auto-publish-blog-posts';

    PERFORM cron.schedule(
      'auto-publish-blog-posts',
      '*/5 * * * *',
      'SELECT public.publish_due_scheduled_posts();'
    );
  END IF;
EXCEPTION
  WHEN undefined_table OR undefined_object OR insufficient_privilege THEN NULL;
END $$;

-- 8. Storage Bucket 'blog-media'
INSERT INTO storage.buckets (id, name, public)
VALUES ('blog-media', 'blog-media', TRUE)
ON CONFLICT (id) DO NOTHING;

-- 9. RLS Policies dasar (sesuaikan dengan kebijakan auth project Anda)
ALTER TABLE public.blog_quick_ideas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_newsletter_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_analytics_events ENABLE ROW LEVEL SECURITY;

-- Policy publik baca kategori & kirim analitik / subscribe
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'blog_categories' AND policyname = 'Public read blog_categories') THEN
    CREATE POLICY "Public read blog_categories" ON public.blog_categories FOR SELECT USING (TRUE);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'blog_analytics_events' AND policyname = 'Public insert blog_analytics_events') THEN
    CREATE POLICY "Public insert blog_analytics_events" ON public.blog_analytics_events FOR INSERT WITH CHECK (TRUE);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'blog_subscribers' AND policyname = 'Public insert blog_subscribers') THEN
    CREATE POLICY "Public insert blog_subscribers" ON public.blog_subscribers FOR INSERT WITH CHECK (TRUE);
  END IF;
END $$;
