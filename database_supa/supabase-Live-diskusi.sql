-- ==============================================================================
-- SQL SCRIPT LIVE DISCUSSION (VERSI MODERN & TERPROTEKSI - SUPABASE 2026)
-- Mendukung 100% Fitur Halaman Live-Discussion & Dashboard Moderasi
-- Diperbarui: Explicit GRANTs (pasca-30 Okt 2026), RLS initPlan (select auth.uid()),
-- view security_invoker, SET search_path pada SECURITY DEFINER, & proteksi email.
-- ==============================================================================

-- 1. Buat Tabel Users
CREATE TABLE IF NOT EXISTS public.users (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  nama TEXT NOT NULL,
  role TEXT DEFAULT 'USER' NOT NULL,
  status TEXT DEFAULT 'aktif' NOT NULL, -- 'aktif', 'nonaktif', 'banned'
  message_count INTEGER DEFAULT 0 NOT NULL,
  last_reset DATE DEFAULT CURRENT_DATE NOT NULL,
  tanggal_daftar TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
  bio TEXT DEFAULT 'Halo! Saya pengguna baru di Live Discussion.',
  custom_status TEXT DEFAULT '',
  is_shadowbanned BOOLEAN DEFAULT false NOT NULL,
  mute_until TIMESTAMP WITH TIME ZONE DEFAULT NULL,
  mute_reason TEXT DEFAULT NULL,
  ban_reason TEXT DEFAULT NULL,
  last_message_at TIMESTAMP WITH TIME ZONE DEFAULT NULL,
  avatar_url TEXT DEFAULT NULL,
  CONSTRAINT nama_length_check CHECK (char_length(nama) <= 50),
  CONSTRAINT bio_length_check CHECK (char_length(bio) <= 500),
  CONSTRAINT status_length_check CHECK (char_length(custom_status) <= 100)
);

-- Migrasi jika tabel sudah terbuat sebelumnya
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS ban_reason TEXT DEFAULT NULL;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS last_message_at TIMESTAMP WITH TIME ZONE DEFAULT NULL;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now());
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS tanggal_daftar TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now());
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS avatar_url TEXT DEFAULT NULL;

-- 2. Buat Tabel Messages
CREATE TABLE IF NOT EXISTS public.messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  username TEXT NOT NULL,
  content TEXT NOT NULL,
  role TEXT NOT NULL,
  channel TEXT DEFAULT 'umum' NOT NULL,
  reply_to JSONB,
  is_edited BOOLEAN DEFAULT false NOT NULL,
  is_best_answer BOOLEAN DEFAULT false NOT NULL,
  poll_data JSONB DEFAULT NULL,
  status TEXT DEFAULT 'sent' NOT NULL,
  is_pinned BOOLEAN DEFAULT false NOT NULL,
  media_url TEXT,
  correlation_id TEXT, -- Optimistic UI matching
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  timestamp BIGINT NOT NULL,
  CONSTRAINT content_length_check CHECK (char_length(content) <= 3000)
);

-- Migrasi jika kolom belum ada pada instalasi sebelumnya
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS channel TEXT DEFAULT 'umum';
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS is_best_answer BOOLEAN DEFAULT false;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS poll_data JSONB DEFAULT NULL;

-- Optimization Indexes
CREATE INDEX IF NOT EXISTS idx_messages_user_id ON public.messages(user_id);
CREATE INDEX IF NOT EXISTS idx_messages_timestamp ON public.messages(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON public.messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_users_is_shadowbanned ON public.users(is_shadowbanned);
CREATE INDEX IF NOT EXISTS idx_users_status ON public.users(status);

-- 3. Tabel Achievements
CREATE TABLE IF NOT EXISTS public.achievements (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    achievement_id TEXT,
    name TEXT,
    icon TEXT,
    description TEXT,
    points INTEGER DEFAULT 0,
    category TEXT,
    date_unlocked TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    UNIQUE(user_id, achievement_id)
);

ALTER TABLE public.achievements ADD COLUMN IF NOT EXISTS description TEXT;

-- 4. Tabel Tags
CREATE TABLE IF NOT EXISTS public.tags (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    tag_name TEXT NOT NULL,
    color TEXT DEFAULT 'cyan',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 5. Tabel Reactions
CREATE TABLE IF NOT EXISTS public.reactions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    message_id UUID REFERENCES public.messages(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    emoji TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    UNIQUE(message_id, user_id, emoji)
);

-- 6. Tabel Reports
CREATE TABLE IF NOT EXISTS public.reports (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    message_id UUID REFERENCES public.messages(id) ON DELETE CASCADE,
    reporter_id UUID CONSTRAINT reports_reporter_id_fkey REFERENCES public.users(id) ON DELETE CASCADE,
    reason TEXT NOT NULL,
    status TEXT DEFAULT 'pending' NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 6.1 Tabel Audit Logs (Security Tracking)
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    admin_id UUID CONSTRAINT audit_logs_admin_id_fkey REFERENCES public.users(id) ON DELETE SET NULL,
    target_id UUID CONSTRAINT audit_logs_target_id_fkey REFERENCES public.users(id) ON DELETE SET NULL,
    action TEXT NOT NULL, -- 'BAN', 'MUTE', 'SHADOWBAN', 'DELETE_MESSAGE', 'ROLE_CHANGE', 'DELETE_USER'
    reason TEXT,
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 6.2 Tabel Appeals (User Fair Play)
CREATE TABLE IF NOT EXISTS public.appeals (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    reason TEXT NOT NULL,
    status TEXT DEFAULT 'pending' NOT NULL, -- 'pending', 'approved', 'rejected'
    admin_response TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 6.3 Tabel Mentions (Notifikasi Aman)
CREATE TABLE IF NOT EXISTS public.mentions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    message_id UUID REFERENCES public.messages(id) ON DELETE CASCADE,
    sender_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    target_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    is_read BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    UNIQUE(message_id, target_id)
);

-- 6.4 Tabel System Config (Pusat Pengaturan Dinamis)
CREATE TABLE IF NOT EXISTS public.system_config (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- Seed initial config
INSERT INTO public.system_config (key, value) VALUES 
('message_limits', '{
    "SUPER_ADMIN": 999999,
    "ADMIN": 500,
    "MODERATOR": 100,
    "PREMIUM": 50,
    "VERIFIED": 25,
    "USER": 5
}'::jsonb),
('maintenance_mode', 'false'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- 7. Aktifkan Row Level Security (RLS)
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mentions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appeals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_config ENABLE ROW LEVEL SECURITY;

-- Helper: Get Role Level (dengan SET search_path = public)
CREATE OR REPLACE FUNCTION public.get_role_level(role_name TEXT)
RETURNS INTEGER
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
BEGIN
  RETURN CASE role_name 
    WHEN 'SUPER_ADMIN' THEN 10
    WHEN 'ADMIN' THEN 8
    WHEN 'MODERATOR' THEN 5
    WHEN 'PREMIUM' THEN 3
    WHEN 'VERIFIED' THEN 2
    ELSE 1
  END;
END;
$$;

-- Helper: Cek apakah user termasuk Staff (MODERATOR/ADMIN/SUPER_ADMIN) tanpa memicu rekursi RLS
CREATE OR REPLACE FUNCTION public.is_staff(check_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users
    WHERE id = check_user_id
      AND role IN ('MODERATOR', 'ADMIN', 'SUPER_ADMIN')
  );
$$;

-- Helper: Check if Caller can manage Target
CREATE OR REPLACE FUNCTION public.is_admin_of(caller_id UUID, target_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role TEXT;
  target_role TEXT;
BEGIN
  IF caller_id = target_id THEN RETURN TRUE; END IF;
  SELECT role INTO caller_role FROM public.users WHERE id = caller_id;
  SELECT role INTO target_role FROM public.users WHERE id = target_id;
  
  RETURN public.get_role_level(caller_role) > public.get_role_level(target_role) 
         AND caller_role IN ('MODERATOR', 'ADMIN', 'SUPER_ADMIN');
END;
$$;

-- Helper: Cek role target untuk kebijakan UPDATE/DELETE pada public.users tanpa rekursi
CREATE OR REPLACE FUNCTION public.can_manage_user_row(target_user_id UUID, min_staff_level INTEGER DEFAULT 5)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.users me
    JOIN public.users target ON target.id = target_user_id
    WHERE me.id = (select auth.uid())
      AND public.get_role_level(me.role) >= min_staff_level
      AND public.get_role_level(me.role) > public.get_role_level(target.role)
  );
$$;

-- ==============================================================================
-- Kebijakan Keamanan (RLS Policies — Optimized dengan (select auth.uid()))
-- ==============================================================================

-- Users Policies (Lindungi kolom email: hanya pemilik akun atau staff yang dapat membaca public.users langsung)
DROP POLICY IF EXISTS "Public can view basic profiles" ON public.users;
DROP POLICY IF EXISTS "Users and staff can view user records" ON public.users;
CREATE POLICY "Users and staff can view user records"
  ON public.users FOR SELECT
  USING (
    (select auth.uid()) = id
    OR (select public.is_staff((select auth.uid())))
  );

DROP POLICY IF EXISTS "Users can insert own profile" ON public.users;
CREATE POLICY "Users can insert own profile"
  ON public.users FOR INSERT
  TO authenticated
  WITH CHECK (
    (select auth.uid()) = id
    AND role = 'USER'
    AND status = 'aktif'
    AND is_shadowbanned = false
  );

DROP POLICY IF EXISTS "Users can update own profile" ON public.users;
CREATE POLICY "Users can update own profile"
  ON public.users FOR UPDATE
  TO authenticated
  USING (
    (select auth.uid()) = id
    OR (select public.can_manage_user_row(id, 5))
  )
  WITH CHECK (
    (select auth.uid()) = id
    OR (select public.can_manage_user_row(id, 5))
  );

DROP POLICY IF EXISTS "Users can delete own profile" ON public.users;
CREATE POLICY "Users can delete own profile"
  ON public.users FOR DELETE
  TO authenticated
  USING (
    (select auth.uid()) = id
    OR (select public.can_manage_user_row(id, 8))
  );

-- Messages Policies
DROP POLICY IF EXISTS "Messages are viewable by everyone" ON public.messages;
CREATE POLICY "Messages are viewable by everyone" ON public.messages FOR SELECT USING (
  NOT EXISTS (
    SELECT 1 FROM public.users u 
    WHERE u.id = public.messages.user_id 
    AND u.is_shadowbanned = true
  ) 
  OR (select auth.uid()) = user_id 
  OR (select public.is_staff((select auth.uid())))
);

DROP POLICY IF EXISTS "Authenticated users can insert messages" ON public.messages;
CREATE POLICY "Authenticated users can insert messages"
  ON public.messages FOR INSERT
  TO authenticated
  WITH CHECK (
    (select auth.uid()) IS NOT NULL
    AND (user_id IS NULL OR user_id = (select auth.uid()))
  );

DROP POLICY IF EXISTS "Users can manage own messages" ON public.messages;
DROP POLICY IF EXISTS "Users can delete own messages" ON public.messages;
CREATE POLICY "Users can delete own messages"
  ON public.messages FOR DELETE
  TO authenticated
  USING (
    (select auth.uid()) = user_id
    OR (select public.is_staff((select auth.uid())))
  );

-- Hanya pemilik pesan atau staff yang bisa UPDATE pesan langsung; voting polling & solusi terbaik memakai RPC atomik
DROP POLICY IF EXISTS "Users can update messages" ON public.messages;
CREATE POLICY "Users can update messages"
  ON public.messages FOR UPDATE
  TO authenticated
  USING (
    (select auth.uid()) = user_id
    OR (select public.is_staff((select auth.uid())))
  )
  WITH CHECK (
    (select auth.uid()) = user_id
    OR (select public.is_staff((select auth.uid())))
  );

-- Achievements Policies
DROP POLICY IF EXISTS "View achievements" ON public.achievements;
CREATE POLICY "View achievements" ON public.achievements FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can unlock own achievements" ON public.achievements;
CREATE POLICY "Users can unlock own achievements"
  ON public.achievements FOR INSERT
  TO authenticated
  WITH CHECK (
    (select auth.uid()) = user_id
    OR (select public.is_staff((select auth.uid())))
  );

-- Tags Policies
DROP POLICY IF EXISTS "View tags" ON public.tags;
CREATE POLICY "View tags" ON public.tags FOR SELECT USING (true);

DROP POLICY IF EXISTS "Post tags" ON public.tags;
CREATE POLICY "Post tags"
  ON public.tags FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "Delete own tags" ON public.tags;
CREATE POLICY "Delete own tags"
  ON public.tags FOR DELETE
  TO authenticated
  USING (user_id = (select auth.uid()));

-- Reactions Policies
DROP POLICY IF EXISTS "View reactions" ON public.reactions;
CREATE POLICY "View reactions" ON public.reactions FOR SELECT USING (true);

DROP POLICY IF EXISTS "Post reactions" ON public.reactions;
CREATE POLICY "Post reactions"
  ON public.reactions FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "Delete own reactions" ON public.reactions;
CREATE POLICY "Delete own reactions"
  ON public.reactions FOR DELETE
  TO authenticated
  USING ((select auth.uid()) = user_id);

-- Reports Policies
DROP POLICY IF EXISTS "View reports" ON public.reports;
CREATE POLICY "View reports"
  ON public.reports FOR SELECT
  TO authenticated
  USING ((select public.is_staff((select auth.uid()))));

DROP POLICY IF EXISTS "Submit reports" ON public.reports;
CREATE POLICY "Submit reports"
  ON public.reports FOR INSERT
  TO authenticated
  WITH CHECK (reporter_id = (select auth.uid()));

DROP POLICY IF EXISTS "Admins can update reports" ON public.reports;
CREATE POLICY "Admins can update reports"
  ON public.reports FOR UPDATE
  TO authenticated
  USING ((select public.is_staff((select auth.uid()))));

DROP POLICY IF EXISTS "Admins can delete reports" ON public.reports;
CREATE POLICY "Admins can delete reports"
  ON public.reports FOR DELETE
  TO authenticated
  USING ((select public.is_staff((select auth.uid()))));

-- Mentions Policies
DROP POLICY IF EXISTS "Users can view own mentions" ON public.mentions;
CREATE POLICY "Users can view own mentions"
  ON public.mentions FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = target_id);

DROP POLICY IF EXISTS "System/Users can insert mentions" ON public.mentions;
CREATE POLICY "System/Users can insert mentions"
  ON public.mentions FOR INSERT
  TO authenticated
  WITH CHECK (sender_id = (select auth.uid()));

DROP POLICY IF EXISTS "Users can update own mentions" ON public.mentions;
CREATE POLICY "Users can update own mentions"
  ON public.mentions FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = target_id);

DROP POLICY IF EXISTS "Users can delete own mentions" ON public.mentions;
CREATE POLICY "Users can delete own mentions"
  ON public.mentions FOR DELETE
  TO authenticated
  USING ((select auth.uid()) = target_id);

-- Audit Logs Policies
DROP POLICY IF EXISTS "Admins can view audit logs" ON public.audit_logs;
CREATE POLICY "Admins can view audit logs"
  ON public.audit_logs FOR SELECT
  TO authenticated
  USING ((select public.is_staff((select auth.uid()))));

DROP POLICY IF EXISTS "Admins can insert audit logs" ON public.audit_logs;
CREATE POLICY "Admins can insert audit logs"
  ON public.audit_logs FOR INSERT
  TO authenticated
  WITH CHECK ((select public.is_staff((select auth.uid()))));

-- Appeals Policies
DROP POLICY IF EXISTS "Users can view own appeals" ON public.appeals;
CREATE POLICY "Users can view own appeals"
  ON public.appeals FOR SELECT
  TO authenticated
  USING (
    (select auth.uid()) = user_id
    OR (select public.is_staff((select auth.uid())))
  );

DROP POLICY IF EXISTS "Users can submit appeals" ON public.appeals;
CREATE POLICY "Users can submit appeals"
  ON public.appeals FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Admins can manage appeals" ON public.appeals;
CREATE POLICY "Admins can manage appeals"
  ON public.appeals FOR ALL
  TO authenticated
  USING ((select public.is_staff((select auth.uid()))));

-- System Config Policies
DROP POLICY IF EXISTS "Anyone can view config" ON public.system_config;
CREATE POLICY "Anyone can view config" ON public.system_config FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admins can manage config" ON public.system_config;
CREATE POLICY "Admins can manage config"
  ON public.system_config FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users me
      WHERE me.id = (select auth.uid()) AND me.role IN ('ADMIN', 'SUPER_ADMIN')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users me
      WHERE me.id = (select auth.uid()) AND me.role IN ('ADMIN', 'SUPER_ADMIN')
    )
  );

-- ==============================================================================
-- Fungsi & Triggers Otomatis (Semua SECURITY DEFINER memakai SET search_path = public)
-- ==============================================================================

-- A. Sinkronisasi User Baru dari Auth ke Public Users (Anti Injeksi Role)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger 
LANGUAGE plpgsql 
SECURITY DEFINER 
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.users (id, email, nama, role, tanggal_daftar, created_at)
  VALUES (
    new.id,
    new.email,
    COALESCE(new.raw_user_meta_data->>'nama', split_part(new.email, '@', 1)),
    COALESCE(new.raw_app_meta_data->>'role', 'USER'),
    COALESCE(new.created_at, timezone('utc'::text, now())),
    COALESCE(new.created_at, timezone('utc'::text, now()))
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    nama = COALESCE(EXCLUDED.nama, users.nama);
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- B. Verifikasi Identitas & Limitasi Pesan (Anti-Spoofing & Cooldown)
CREATE OR REPLACE FUNCTION public.handle_message_security()
RETURNS trigger 
LANGUAGE plpgsql 
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    user_role TEXT;
    user_status TEXT;
    user_mute_until TIMESTAMP WITH TIME ZONE;
    user_limit INTEGER;
    current_count INTEGER;
    last_msg TIMESTAMP WITH TIME ZONE;
    user_last_reset DATE;
    is_maintenance BOOLEAN;
    role_limits JSONB;
BEGIN
    IF auth.uid() IS NULL THEN
        RETURN new;
    END IF;

    -- Izinkan balasan bot resmi Saipul AI yang dipicu khusus melalui RPC SECURITY DEFINER
    IF current_setting('app.saipul_ai_reply', true) = 'true'
       AND new.user_id IS NULL
       AND new.username = 'Saipul AI' THEN
        IF new.content ~* public.get_profanity_pattern() THEN
            RAISE EXCEPTION 'Pesan balasan mengandung kata-kata yang tidak diperbolehkan.';
        END IF;
        new.role := 'SUPER_ADMIN';
        new.timestamp := EXTRACT(EPOCH FROM now()) * 1000;
        RETURN new;
    END IF;

    -- Profanity Filter (Dual-Layer Server-Side Defense)
    IF new.content ~* public.get_profanity_pattern() THEN
        RAISE EXCEPTION 'Pesan Anda mengandung kata-kata yang tidak diperbolehkan. Mohon jaga kesopanan.';
    END IF;

    -- Validasi Keamanan Media URL
    IF new.media_url IS NOT NULL AND (new.media_url !~* '^https?://' OR new.media_url ~* 'javascript:') THEN
        RAISE EXCEPTION 'URL media tidak valid atau tidak aman.';
    END IF;

    -- Ambil data asli dari tabel users
    SELECT role, nama, message_count, status, mute_until, last_message_at, last_reset 
    INTO user_role, new.username, current_count, user_status, user_mute_until, last_msg, user_last_reset
    FROM public.users WHERE id = auth.uid();

    -- Auto-reset harian jika tanggal sudah berganti
    IF user_last_reset IS NULL OR user_last_reset < CURRENT_DATE THEN
        UPDATE public.users 
        SET message_count = 0, last_reset = CURRENT_DATE 
        WHERE id = auth.uid();
        current_count := 0;
    END IF;

    -- Cek Maintenance Mode
    SELECT (value::BOOLEAN) INTO is_maintenance FROM public.system_config WHERE key = 'maintenance_mode';
    IF is_maintenance = true AND user_role NOT IN ('SUPER_ADMIN', 'ADMIN') THEN
        RAISE EXCEPTION 'Sistem sedang dalam pemeliharaan (Maintenance Mode). Silakan coba lagi nanti.';
    END IF;

    -- Paksa User ID asli dari Auth (Anti-Spoofing)
    new.user_id := auth.uid();
    
    IF user_role IS NULL THEN
        RAISE EXCEPTION 'Profil belum siap. Silakan tunggu 1 detik atau login kembali.';
    END IF;

    IF user_status = 'nonaktif' OR user_status = 'banned' THEN
        RAISE EXCEPTION 'Akun Anda telah dinonaktifkan atau dibanned dari diskusi.';
    END IF;

    IF user_mute_until IS NOT NULL AND user_mute_until > now() THEN
        RAISE EXCEPTION 'Muted: Anda sedang di-mute sampai %. Alasan: %', user_mute_until, (SELECT COALESCE(mute_reason, 'Pelanggaran Aturan') FROM public.users WHERE id = auth.uid());
    END IF;

    -- Anti-Spam Cooldown (2 Detik, Bebas untuk Moderator/Admin)
    IF user_role NOT IN ('SUPER_ADMIN', 'ADMIN', 'MODERATOR') THEN
        IF last_msg IS NOT NULL AND now() - last_msg < interval '2 seconds' THEN
            RAISE EXCEPTION 'Tenang! Anda mengirim pesan terlalu cepat. Mohon tunggu 2 detik antar pesan.';
        END IF;
    END IF;

    new.role := user_role;

    SELECT value INTO role_limits FROM public.system_config WHERE key = 'message_limits';
    user_limit := (role_limits->>user_role)::INTEGER;
    IF user_limit IS NULL THEN user_limit := 5; END IF;

    IF current_count >= user_limit THEN
        RAISE EXCEPTION 'Limit harian tercapai (%/%). Upgrade akun atau tunggu besok untuk mengirim lebih banyak pesan.', current_count, user_limit;
    END IF;

    new.timestamp := EXTRACT(EPOCH FROM now()) * 1000;
    UPDATE public.users SET last_message_at = now() WHERE id = auth.uid();

    RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS on_message_before_insert ON public.messages;
CREATE TRIGGER on_message_before_insert
  BEFORE INSERT ON public.messages
  FOR EACH ROW EXECUTE PROCEDURE public.handle_message_security();

-- B2. Proteksi Saat Edit Pesan
CREATE OR REPLACE FUNCTION public.handle_message_update_security()
RETURNS trigger 
LANGUAGE plpgsql 
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    user_status TEXT;
    user_mute_until TIMESTAMP WITH TIME ZONE;
    caller_role TEXT;
BEGIN
    IF auth.uid() IS NULL THEN
        RETURN new;
    END IF;

    new.id := old.id;
    new.user_id := old.user_id;
    new.timestamp := old.timestamp;
    new.created_at := old.created_at;

    SELECT role, status, mute_until 
    INTO caller_role, user_status, user_mute_until
    FROM public.users WHERE id = auth.uid();

    IF user_status = 'nonaktif' OR user_status = 'banned' THEN
        RAISE EXCEPTION 'Akun Anda dinonaktifkan atau dibanned.';
    END IF;

    IF user_mute_until IS NOT NULL AND user_mute_until > now() THEN
        RAISE EXCEPTION 'Muted: Anda sedang di-mute dan tidak dapat mengubah pesan.';
    END IF;

    -- Pin dibatasi untuk staff; aturan satu pin per channel ditegakkan RPC toggle_pin_message.
    IF new.is_pinned IS DISTINCT FROM old.is_pinned
       AND public.get_role_level(caller_role) < 5 THEN
        RAISE EXCEPTION 'Hanya Moderator ke atas yang dapat menyematkan pesan.';
    END IF;

    IF new.content IS DISTINCT FROM old.content THEN
        IF new.content ~* public.get_profanity_pattern() THEN
            RAISE EXCEPTION 'Pesan Anda mengandung kata-kata yang tidak diperbolehkan. Mohon jaga kesopanan.';
        END IF;
        new.is_edited := true;
    END IF;

    IF new.media_url IS NOT NULL AND (new.media_url !~* '^https?://' OR new.media_url ~* 'javascript:') THEN
        RAISE EXCEPTION 'URL media tidak valid atau tidak aman.';
    END IF;

    RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS on_message_before_update ON public.messages;
CREATE TRIGGER on_message_before_update
  BEFORE UPDATE ON public.messages
  FOR EACH ROW EXECUTE PROCEDURE public.handle_message_update_security();

-- C. Hitung Pesan & Unlock Achievement & Parse Mentions Otomatis
CREATE OR REPLACE FUNCTION public.handle_message_inserted_logic()
RETURNS trigger 
LANGUAGE plpgsql 
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    new_count INTEGER;
BEGIN
  UPDATE public.users 
  SET message_count = message_count + 1 
  WHERE id = new.user_id
  RETURNING message_count INTO new_count;

  IF new_count = 1 THEN
    INSERT INTO public.achievements (user_id, achievement_id, name, icon, description, points, category)
    VALUES (new.user_id, 'first_message', 'Peserta Baru', '🚀', 'Kirim pesan pertama Anda', 10, 'global')
    ON CONFLICT (user_id, achievement_id) DO NOTHING;
  END IF;

  IF new_count = 10 THEN
    INSERT INTO public.achievements (user_id, achievement_id, name, icon, description, points, category)
    VALUES (new.user_id, 'tenth_message', 'Pengamat Handal', '🧐', 'Kirim 10 sinyal diskusi', 25, 'global')
    ON CONFLICT (user_id, achievement_id) DO NOTHING;
  END IF;

  IF new.content ~ '@' AND new.user_id IS NOT NULL THEN
    INSERT INTO public.mentions (message_id, sender_id, target_id)
    SELECT DISTINCT
      new.id,
      new.user_id,
      u.id
    FROM public.users u
    WHERE u.id != new.user_id
      AND new.content ~* ('@' || replace(regexp_replace(u.nama, '([.*+?^=!:${}()|\[\]\/\\])', '\\\1', 'g'), ' ', '\s+'))
    ON CONFLICT (message_id, target_id) DO NOTHING;
  END IF;

  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS on_message_inserted ON public.messages;
CREATE TRIGGER on_message_inserted
  AFTER INSERT ON public.messages
  FOR EACH ROW EXECUTE PROCEDURE public.handle_message_inserted_logic();

-- D1. Proteksi Sebelum Update Profil & Cegah Eskalasi Hak Akses
CREATE OR REPLACE FUNCTION public.handle_user_before_update()
RETURNS trigger 
LANGUAGE plpgsql 
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    caller_role TEXT;
    caller_level INTEGER;
    target_current_level INTEGER;
BEGIN
    IF auth.role() = 'service_role' THEN
        RETURN NEW;
    END IF;

    SELECT role INTO caller_role FROM public.users WHERE id = auth.uid();
    caller_level := public.get_role_level(caller_role);
    target_current_level := public.get_role_level(OLD.role);

    IF (OLD.role IS DISTINCT FROM NEW.role) THEN
        IF caller_role NOT IN ('SUPER_ADMIN', 'ADMIN') OR caller_level <= target_current_level THEN
            RAISE EXCEPTION 'Pelanggaran Keamanan: Anda tidak memiliki wewenang untuk mengubah role.';
        END IF;

        IF NEW.role = 'SUPER_ADMIN' AND caller_role != 'SUPER_ADMIN' THEN
            RAISE EXCEPTION 'Pelanggaran Keamanan: Hanya SUPER_ADMIN yang berhak menetapkan role SUPER_ADMIN.';
        END IF;
    END IF;

    IF (OLD.status IS DISTINCT FROM NEW.status) THEN
        IF caller_role NOT IN ('SUPER_ADMIN', 'ADMIN', 'MODERATOR') OR caller_level <= target_current_level THEN
            RAISE EXCEPTION 'Pelanggaran Keamanan: Anda tidak memiliki wewenang untuk mengubah status akun ini.';
        END IF;
    END IF;

    IF (OLD.mute_until IS DISTINCT FROM NEW.mute_until) OR 
       (OLD.is_shadowbanned IS DISTINCT FROM NEW.is_shadowbanned) THEN
        IF caller_role NOT IN ('SUPER_ADMIN', 'ADMIN', 'MODERATOR') OR caller_level <= target_current_level THEN
            RAISE EXCEPTION 'Pelanggaran Keamanan: Anda tidak memiliki wewenang untuk memodifikasi sanksi moderasi.';
        END IF;
    END IF;

    IF (OLD.message_count IS DISTINCT FROM NEW.message_count) AND 
       caller_role NOT IN ('SUPER_ADMIN', 'ADMIN') AND 
       auth.uid() = OLD.id THEN
        NEW.message_count := OLD.message_count;
    END IF;

    NEW.updated_at := timezone('utc'::text, now());
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_user_before_update ON public.users;
CREATE TRIGGER on_user_before_update
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_user_before_update();

-- D2. Audit Moderasi User Otomatis
CREATE OR REPLACE FUNCTION public.handle_user_moderation_audit()
RETURNS trigger 
LANGUAGE plpgsql 
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    admin_id UUID;
BEGIN
    admin_id := auth.uid();

    IF (OLD.role IS DISTINCT FROM NEW.role) OR 
       (OLD.status IS DISTINCT FROM NEW.status) OR 
       (OLD.mute_until IS DISTINCT FROM NEW.mute_until) OR
       (OLD.is_shadowbanned IS DISTINCT FROM NEW.is_shadowbanned) THEN
       
       INSERT INTO public.audit_logs (admin_id, target_id, action, reason, metadata)
       VALUES (
           admin_id,
           NEW.id,
           CASE 
               WHEN OLD.role IS DISTINCT FROM NEW.role THEN 'ROLE_CHANGE'
               WHEN OLD.status IS DISTINCT FROM NEW.status THEN 
                   CASE WHEN NEW.status IN ('banned', 'nonaktif') THEN 'BAN' ELSE 'UNBAN' END
               WHEN OLD.mute_until IS DISTINCT FROM NEW.mute_until THEN 'MUTE_UPDATE'
               WHEN OLD.is_shadowbanned IS DISTINCT FROM NEW.is_shadowbanned THEN 'SHADOWBAN_TOGGLE'
               ELSE 'UPDATE_PROFILE'
           END,
           COALESCE(NEW.ban_reason, NEW.mute_reason, 'System automated audit'),
           jsonb_build_object(
               'old_data', jsonb_build_object('role', OLD.role, 'status', OLD.status, 'mute_until', OLD.mute_until, 'shadowbanned', OLD.is_shadowbanned),
               'new_data', jsonb_build_object('role', NEW.role, 'status', NEW.status, 'mute_until', NEW.mute_until, 'shadowbanned', NEW.is_shadowbanned)
           )
       );
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_user_moderation_audit ON public.users;
CREATE TRIGGER on_user_moderation_audit
  AFTER UPDATE ON public.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_user_moderation_audit();

-- E. Audit Hapus User
CREATE OR REPLACE FUNCTION public.handle_user_deletion_audit()
RETURNS trigger 
LANGUAGE plpgsql 
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO public.audit_logs (admin_id, target_id, action, reason)
    VALUES (
        auth.uid(),
        OLD.id,
        'DELETE_USER',
        'User record manually deleted'
    );
    RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS on_user_deletion_audit ON public.users;
CREATE TRIGGER on_user_deletion_audit
  BEFORE DELETE ON public.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_user_deletion_audit();

-- F. Statistik Server-Side untuk Dashboard Admin
CREATE OR REPLACE FUNCTION public.get_dashboard_stats()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    caller_role TEXT;
    total_users INTEGER;
    active_users INTEGER;
    total_messages INTEGER;
    today_messages INTEGER;
BEGIN
    SELECT role INTO caller_role FROM public.users WHERE id = auth.uid();
    
    IF public.get_role_level(caller_role) < 5 OR caller_role IS NULL THEN
        RAISE EXCEPTION 'Akses ditolak: Operasi ini memerlukan hak akses administratif.';
    END IF;

    SELECT count(*)::INTEGER INTO total_users FROM public.users;
    SELECT count(*)::INTEGER INTO active_users FROM public.users WHERE status = 'aktif';
    SELECT count(*)::INTEGER INTO total_messages FROM public.messages;
    SELECT count(*)::INTEGER INTO today_messages FROM public.messages WHERE created_at >= CURRENT_DATE;
    
    RETURN json_build_object(
        'totalUsers', total_users,
        'activeUsers', active_users,
        'totalMessages', total_messages,
        'todayMessages', today_messages
    );
END;
$$;

-- G. Reset Pesan Bulanan (Aman untuk pg_cron maupun panggilan RPC Admin)
CREATE OR REPLACE FUNCTION public.reset_monthly_message_counts()
RETURNS void 
LANGUAGE plpgsql 
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    caller_role TEXT;
BEGIN
    IF auth.uid() IS NOT NULL THEN
        SELECT role INTO caller_role FROM public.users WHERE id = auth.uid();
        IF public.get_role_level(caller_role) < 8 OR caller_role IS NULL THEN
            RAISE EXCEPTION 'Akses ditolak: Hanya Administrator yang berhak mereset hitungan pesan.';
        END IF;
    END IF;

    UPDATE public.users SET message_count = 0, last_reset = CURRENT_DATE;
END;
$$;

-- Ekstensi pg_cron (Aman jika pg_cron tidak tersedia)
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_cron;
  PERFORM cron.schedule('reset-monthly-counts', '0 0 1 * *', 'SELECT public.reset_monthly_message_counts();');
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'Catatan: pg_cron tidak aktif pada instance ini: %', SQLERRM;
END $$;

-- H. Pengarsipan Pesan Lama
CREATE OR REPLACE FUNCTION public.archive_old_messages(days_to_keep INTEGER DEFAULT 30)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    caller_role TEXT;
    deleted_rows INTEGER;
BEGIN
    SELECT role INTO caller_role FROM public.users WHERE id = auth.uid();
    IF public.get_role_level(caller_role) < 8 OR caller_role IS NULL THEN
        RAISE EXCEPTION 'Akses ditolak: Operasi pengarsipan hanya untuk Administrator.';
    END IF;

    DELETE FROM public.messages
    WHERE created_at < (now() - (days_to_keep || ' days')::INTERVAL)
      AND is_pinned = false;

    GET DIAGNOSTICS deleted_rows = ROW_COUNT;
    RETURN deleted_rows;
END;
$$;

-- I. Direktori Profil Publik Tanpa Membocorkan Email
DROP FUNCTION IF EXISTS public.get_public_profiles();
CREATE OR REPLACE FUNCTION public.get_public_profiles()
RETURNS TABLE (
    id UUID,
    nama TEXT,
    role TEXT,
    status TEXT,
    message_count INTEGER,
    bio TEXT,
    custom_status TEXT,
    is_shadowbanned BOOLEAN,
    tanggal_daftar TIMESTAMP WITH TIME ZONE,
    last_message_at TIMESTAMP WITH TIME ZONE,
    avatar_url TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        u.id,
        u.nama,
        u.role,
        u.status,
        u.message_count,
        u.bio,
        u.custom_status,
        u.is_shadowbanned,
        u.tanggal_daftar,
        u.last_message_at,
        u.avatar_url
    FROM public.users u
    WHERE u.status != 'banned';
$$;

-- J. RPC Atomik untuk Voting Poll pada Pesan (Cegah manipulasi vote orang lain)
CREATE OR REPLACE FUNCTION public.vote_message_poll(p_message_id UUID, p_option_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    uid TEXT := auth.uid()::text;
    v_poll JSONB;
    v_prev_vote TEXT;
    v_options JSONB;
    v_new_options JSONB := '[]'::jsonb;
    v_opt JSONB;
    v_votes INTEGER;
    v_total INTEGER := 0;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Anda harus masuk untuk memberikan suara.';
    END IF;

    SELECT poll_data INTO v_poll
    FROM public.messages
    WHERE id = p_message_id
    FOR UPDATE;

    IF v_poll IS NULL THEN
        RAISE EXCEPTION 'Polling tidak ditemukan pada pesan ini.';
    END IF;

    v_prev_vote := v_poll -> 'votedUsers' ->> uid;
    IF v_prev_vote = p_option_id THEN
        RETURN v_poll;
    END IF;

    v_options := COALESCE(v_poll -> 'options', '[]'::jsonb);
    FOR v_opt IN SELECT * FROM jsonb_array_elements(v_options)
    LOOP
        v_votes := COALESCE((v_opt ->> 'votes')::INTEGER, 0);
        IF (v_opt ->> 'id') = p_option_id THEN
            v_votes := v_votes + 1;
        ELSIF v_prev_vote IS NOT NULL AND (v_opt ->> 'id') = v_prev_vote THEN
            v_votes := GREATEST(v_votes - 1, 0);
        END IF;
        v_total := v_total + v_votes;
        v_new_options := v_new_options || jsonb_build_array(
            jsonb_set(v_opt, '{votes}', to_jsonb(v_votes))
        );
    END LOOP;

    v_poll := jsonb_set(v_poll, '{options}', v_new_options);
    v_poll := jsonb_set(
        v_poll,
        '{votedUsers}',
        COALESCE(v_poll -> 'votedUsers', '{}'::jsonb) || jsonb_build_object(uid, p_option_id)
    );
    v_poll := jsonb_set(v_poll, '{totalVotes}', to_jsonb(v_total));

    UPDATE public.messages
    SET poll_data = v_poll
    WHERE id = p_message_id;

    RETURN v_poll;
END;
$$;

-- K. RPC Aman untuk Toggle Best Answer (Hanya Staff atau Pemilik di channel tanya-coding)
CREATE OR REPLACE FUNCTION public.toggle_best_answer(p_message_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    caller_role TEXT;
    msg_owner UUID;
    msg_channel TEXT;
    next_state BOOLEAN;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Autentikasi diperlukan.';
    END IF;

    SELECT role INTO caller_role FROM public.users WHERE id = auth.uid();
    SELECT user_id, channel, NOT COALESCE(is_best_answer, false)
    INTO msg_owner, msg_channel, next_state
    FROM public.messages
    WHERE id = p_message_id;

    IF msg_channel IS NULL THEN
        RAISE EXCEPTION 'Pesan tidak ditemukan.';
    END IF;

    IF public.get_role_level(caller_role) < 5 AND auth.uid() IS DISTINCT FROM msg_owner AND msg_channel != 'tanya-coding' THEN
        RAISE EXCEPTION 'Anda tidak memiliki izin mengubah status solusi terbaik.';
    END IF;

    UPDATE public.messages
    SET is_best_answer = next_state
    WHERE id = p_message_id;

    RETURN next_state;
END;
$$;

-- L. RPC Aman untuk Toggle Pin Pesan (khusus Staff; satu pin aktif per channel)
CREATE OR REPLACE FUNCTION public.toggle_pin_message(p_message_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    caller_role TEXT;
    msg_channel TEXT;
    next_state BOOLEAN;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Autentikasi diperlukan.';
    END IF;

    SELECT role INTO caller_role FROM public.users WHERE id = auth.uid();
    IF public.get_role_level(caller_role) < 5 THEN
        RAISE EXCEPTION 'Hanya Moderator ke atas yang dapat menyematkan pesan.';
    END IF;

    SELECT channel, NOT COALESCE(is_pinned, false)
    INTO msg_channel, next_state
    FROM public.messages
    WHERE id = p_message_id;

    IF msg_channel IS NULL THEN
        RAISE EXCEPTION 'Pesan tidak ditemukan.';
    END IF;

    -- Maksimal satu pesan tersemat per channel: lepas pin lain di channel yang sama.
    IF next_state THEN
        UPDATE public.messages SET is_pinned = false
        WHERE channel IS NOT DISTINCT FROM msg_channel AND is_pinned = true;
    END IF;

    UPDATE public.messages
    SET is_pinned = next_state
    WHERE id = p_message_id;

    RETURN next_state;
END;
$$;

-- ==============================================================================
-- 8. View Profiles (Dengan security_invoker = true agar mengikuti RLS tabel dasar)
-- ==============================================================================
DROP VIEW IF EXISTS public.profiles;
CREATE OR REPLACE VIEW public.profiles
WITH (security_invoker = true)
AS
SELECT 
    id, 
    nama, 
    role, 
    status, 
    message_count, 
    bio,
    custom_status,
    mute_until,
    is_shadowbanned,
    tanggal_daftar,
    ban_reason,
    mute_reason,
    last_message_at,
    CASE 
        WHEN (select auth.uid()) = id OR (select public.is_staff((select auth.uid())))
        THEN email 
        ELSE NULL 
    END as email,
    avatar_url
FROM public.users;

-- ==============================================================================
-- 9. Konfigurasi Supabase Realtime
-- ==============================================================================
ALTER TABLE public.messages REPLICA IDENTITY FULL;
ALTER TABLE public.reactions REPLICA IDENTITY FULL;
ALTER TABLE public.mentions REPLICA IDENTITY FULL;
ALTER TABLE public.users REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    CREATE PUBLICATION supabase_realtime;
  END IF;

  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;

  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.reactions;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;

  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.mentions;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;

  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.users;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;

  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.reports;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END $$;

-- ==============================================================================
-- 10. Indeks Performa Lanjutan
-- ==============================================================================
CREATE INDEX IF NOT EXISTS idx_users_email ON public.users(email);
CREATE INDEX IF NOT EXISTS idx_messages_pinned ON public.messages(is_pinned) WHERE is_pinned = true;
CREATE INDEX IF NOT EXISTS idx_reactions_message_id ON public.reactions(message_id);
CREATE INDEX IF NOT EXISTS idx_reports_status ON public.reports(status);
CREATE INDEX IF NOT EXISTS idx_achievements_user_id ON public.achievements(user_id);
CREATE INDEX IF NOT EXISTS idx_reports_message_id ON public.reports(message_id);
CREATE INDEX IF NOT EXISTS idx_reports_reporter_id ON public.reports(reporter_id);

CREATE INDEX IF NOT EXISTS idx_messages_brin_time ON public.messages USING BRIN (created_at);
CREATE INDEX IF NOT EXISTS idx_messages_brin_timestamp ON public.messages USING BRIN (timestamp);

-- ==============================================================================
-- 11. DATA CONTOH UNTUK PENGETESAN
-- Catatan: Untuk lingkungan produksi disarankan membuat user melalui Admin API
-- (supabase.auth.admin.createUser). Kolom token diisi '' agar GoTrue tidak error NULL.
-- ==============================================================================
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

INSERT INTO auth.users (
  id,
  instance_id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  confirmation_token,
  recovery_token,
  email_change,
  email_change_token_new,
  email_change_token_current,
  phone_change,
  phone_change_token,
  reauthentication_token,
  is_anonymous,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
VALUES
  ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'superadmin@test.com', extensions.crypt('LiveTest123!', extensions.gen_salt('bf', 10)), now(), '', '', '', '', '', '', '', '', false, '{"provider":"email","providers":["email"],"role":"SUPER_ADMIN"}', '{"nama":"Sang Arsitek","email":"superadmin@test.com","email_verified":true,"sub":"00000000-0000-0000-0000-000000000001"}', now(), now()),
  ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@test.com', extensions.crypt('LiveTest123!', extensions.gen_salt('bf', 10)), now(), '', '', '', '', '', '', '', '', false, '{"provider":"email","providers":["email"],"role":"ADMIN"}', '{"nama":"Penjaga Gerbang","email":"admin@test.com","email_verified":true,"sub":"00000000-0000-0000-0000-000000000002"}', now(), now()),
  ('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'mod@test.com', extensions.crypt('LiveTest123!', extensions.gen_salt('bf', 10)), now(), '', '', '', '', '', '', '', '', false, '{"provider":"email","providers":["email"],"role":"MODERATOR"}', '{"nama":"Moderator Alpha","email":"mod@test.com","email_verified":true,"sub":"00000000-0000-0000-0000-000000000003"}', now(), now()),
  ('00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'premium@test.com', extensions.crypt('LiveTest123!', extensions.gen_salt('bf', 10)), now(), '', '', '', '', '', '', '', '', false, '{"provider":"email","providers":["email"],"role":"PREMIUM"}', '{"nama":"Sultan Diskusi","email":"premium@test.com","email_verified":true,"sub":"00000000-0000-0000-0000-000000000004"}', now(), now()),
  ('00000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'verified@test.com', extensions.crypt('LiveTest123!', extensions.gen_salt('bf', 10)), now(), '', '', '', '', '', '', '', '', false, '{"provider":"email","providers":["email"],"role":"VERIFIED"}', '{"nama":"Warga Terverifikasi","email":"verified@test.com","email_verified":true,"sub":"00000000-0000-0000-0000-000000000005"}', now(), now()),
  ('00000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'user@test.com', extensions.crypt('LiveTest123!', extensions.gen_salt('bf', 10)), now(), '', '', '', '', '', '', '', '', false, '{"provider":"email","providers":["email"],"role":"USER"}', '{"nama":"Pengunjung Baru","email":"user@test.com","email_verified":true,"sub":"00000000-0000-0000-0000-000000000006"}', now(), now())
ON CONFLICT (id) DO UPDATE SET
  encrypted_password = EXCLUDED.encrypted_password,
  email_confirmed_at = COALESCE(auth.users.email_confirmed_at, now()),
  confirmation_token = COALESCE(auth.users.confirmation_token, ''),
  recovery_token = COALESCE(auth.users.recovery_token, ''),
  email_change = COALESCE(auth.users.email_change, ''),
  email_change_token_new = COALESCE(auth.users.email_change_token_new, ''),
  email_change_token_current = COALESCE(auth.users.email_change_token_current, ''),
  phone_change = COALESCE(auth.users.phone_change, ''),
  phone_change_token = COALESCE(auth.users.phone_change_token, ''),
  reauthentication_token = COALESCE(auth.users.reauthentication_token, ''),
  raw_app_meta_data = EXCLUDED.raw_app_meta_data,
  raw_user_meta_data = EXCLUDED.raw_user_meta_data;

INSERT INTO auth.identities (
  id,
  user_id,
  identity_data,
  provider,
  provider_id,
  last_sign_in_at,
  created_at,
  updated_at
)
SELECT 
  u.id,
  u.id,
  jsonb_build_object(
    'sub', u.id::text, 
    'email', u.email, 
    'email_verified', true, 
    'nama', COALESCE(u.raw_user_meta_data->>'nama', split_part(u.email, '@', 1))
  ),
  'email',
  u.id::text,
  now(),
  now(),
  now()
FROM auth.users u
WHERE u.email IN (
  'superadmin@test.com',
  'admin@test.com',
  'mod@test.com',
  'premium@test.com',
  'verified@test.com',
  'user@test.com'
)
AND NOT EXISTS (
  SELECT 1 FROM auth.identities i 
  WHERE i.user_id = u.id AND i.provider = 'email'
);

INSERT INTO public.users (id, email, nama, role)
VALUES
  ('00000000-0000-0000-0000-000000000001', 'superadmin@test.com', 'Sang Arsitek', 'SUPER_ADMIN'),
  ('00000000-0000-0000-0000-000000000002', 'admin@test.com', 'Penjaga Gerbang', 'ADMIN'),
  ('00000000-0000-0000-0000-000000000003', 'mod@test.com', 'Moderator Alpha', 'MODERATOR'),
  ('00000000-0000-0000-0000-000000000004', 'premium@test.com', 'Sultan Diskusi', 'PREMIUM'),
  ('00000000-0000-0000-0000-000000000005', 'verified@test.com', 'Warga Terverifikasi', 'VERIFIED'),
  ('00000000-0000-0000-0000-000000000006', 'user@test.com', 'Pengunjung Baru', 'USER')
ON CONFLICT (id) DO UPDATE SET
  nama = EXCLUDED.nama,
  role = EXCLUDED.role;

INSERT INTO public.messages (user_id, username, content, role, timestamp)
SELECT v.user_id, v.username, v.content, v.role, v.ts
FROM (
  VALUES
  ('00000000-0000-0000-0000-000000000001'::uuid, 'Sang Arsitek', 'Halo semuanya! Selamat datang di sistem Live Discussion yang baru.', 'SUPER_ADMIN', (EXTRACT(EPOCH FROM now()) * 1000)::bigint),
  ('00000000-0000-0000-0000-000000000002'::uuid, 'Penjaga Gerbang', 'Hai Arsitek! Sistem sudah berjalan stabil. Saya akan memantau keamanan.', 'ADMIN', (EXTRACT(EPOCH FROM now()) * 1000)::bigint + 1000),
  ('00000000-0000-0000-0000-000000000004'::uuid, 'Sultan Diskusi', 'Wah, tampilannya keren banget! Pakai glassmorphism ya?', 'PREMIUM', (EXTRACT(EPOCH FROM now()) * 1000)::bigint + 2000),
  ('00000000-0000-0000-0000-000000000003'::uuid, 'Moderator Alpha', 'Tolong jaga bahasa ya teman-teman agar diskusi tetap sehat.', 'MODERATOR', (EXTRACT(EPOCH FROM now()) * 1000)::bigint + 3000),
  ('00000000-0000-0000-0000-000000000006'::uuid, 'Pengunjung Baru', 'Izin gabung min, saya baru pertama kali di sini.', 'USER', (EXTRACT(EPOCH FROM now()) * 1000)::bigint + 4000)
) AS v(user_id, username, content, role, ts)
WHERE NOT EXISTS (SELECT 1 FROM public.messages m WHERE m.content = v.content AND m.user_id = v.user_id);

INSERT INTO public.achievements (user_id, achievement_id, name, icon, description, points, category)
VALUES 
  ('00000000-0000-0000-0000-000000000006', 'first_message', 'Peserta Baru', '🚀', 'Kirim sinyal pertama Anda di diskusi', 10, 'global'),
  ('00000000-0000-0000-0000-000000000001', 'admin_community_builder', 'Pembangun Komunitas', '🏢', 'Kelola komunitas selama 30 hari', 100, 'admin')
ON CONFLICT (user_id, achievement_id) DO UPDATE SET
  description = EXCLUDED.description;

INSERT INTO public.tags (user_id, tag_name, color)
SELECT t.user_id, t.tag_name, t.color
FROM (
  VALUES
  ('00000000-0000-0000-0000-000000000001'::uuid, 'Developer', 'cyan'),
  ('00000000-0000-0000-0000-000000000002'::uuid, 'Staff', 'red'),
  ('00000000-0000-0000-0000-000000000004'::uuid, 'VIP', 'gold')
) AS t(user_id, tag_name, color)
WHERE NOT EXISTS (SELECT 1 FROM public.tags x WHERE x.user_id = t.user_id AND x.tag_name = t.tag_name);

-- ==============================================================================
-- 12. Supabase Storage Setup (live_discussion_media)
-- ==============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('live_discussion_media', 'live_discussion_media', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Public can view live discussion media" ON storage.objects;
CREATE POLICY "Public can view live discussion media" ON storage.objects FOR SELECT
USING (bucket_id = 'live_discussion_media');

DROP POLICY IF EXISTS "Authenticated users can upload live discussion media" ON storage.objects;
CREATE POLICY "Authenticated users can upload live discussion media" ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'live_discussion_media' 
  AND (storage.foldername(name))[1] = (select auth.uid())::text
);

DROP POLICY IF EXISTS "Authenticated users can update own live discussion media" ON storage.objects;
CREATE POLICY "Authenticated users can update own live discussion media" ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'live_discussion_media'
  AND (storage.foldername(name))[1] = (select auth.uid())::text
)
WITH CHECK (
  bucket_id = 'live_discussion_media'
  AND (storage.foldername(name))[1] = (select auth.uid())::text
);

DROP POLICY IF EXISTS "Users or admins can delete live discussion media" ON storage.objects;
CREATE POLICY "Users or admins can delete live discussion media" ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'live_discussion_media' 
  AND (
    (storage.foldername(name))[1] = (select auth.uid())::text
    OR (select public.is_staff((select auth.uid())))
  )
);

-- ==============================================================================
-- 13. FITUR LANJUTAN: CHANNELS, BEST ANSWER, POLLING & SEARCH
-- ==============================================================================
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS channel TEXT DEFAULT 'umum';
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS is_best_answer BOOLEAN DEFAULT false;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS poll_data JSONB DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_messages_channel ON public.messages(channel);
CREATE INDEX IF NOT EXISTS idx_messages_is_best_answer ON public.messages(is_best_answer) WHERE is_best_answer = true;

-- Catatan: polling di frontend memakai JSONB poll_data pada public.messages
-- (RPC vote_message_poll), bukan tabel terpisah — jadi tidak ada tabel polls.

-- ==============================================================================
-- 14. EXPLICIT PERMISSIONS & GRANTS (Di akhir skrip agar semua tabel & RPC tercakup)
-- Tidak menggunakan REVOKE ALL ON ALL TABLES agar skrip lain tidak terdampak.
-- ==============================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- Users
REVOKE ALL ON public.users FROM anon, authenticated;
GRANT SELECT ON public.users TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.users TO authenticated;
GRANT ALL ON public.users TO service_role;

-- Profiles View
GRANT SELECT ON public.profiles TO authenticated, anon;

-- Messages
GRANT SELECT ON public.messages TO authenticated, anon;
GRANT INSERT, UPDATE, DELETE ON public.messages TO authenticated;
GRANT ALL ON public.messages TO service_role;

-- Achievements, Tags, Reactions
GRANT SELECT ON public.achievements TO authenticated, anon;
GRANT INSERT ON public.achievements TO authenticated;
GRANT ALL ON public.achievements TO service_role;

GRANT SELECT ON public.tags TO authenticated, anon;
GRANT INSERT, DELETE ON public.tags TO authenticated;
GRANT ALL ON public.tags TO service_role;

GRANT SELECT ON public.reactions TO authenticated, anon;
GRANT INSERT, DELETE ON public.reactions TO authenticated;
GRANT ALL ON public.reactions TO service_role;

-- Reports, Appeals, Mentions, Audit Logs, System Config
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reports TO authenticated;
GRANT ALL ON public.reports TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.appeals TO authenticated;
GRANT ALL ON public.appeals TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.mentions TO authenticated;
GRANT ALL ON public.mentions TO service_role;

GRANT SELECT, INSERT ON public.audit_logs TO authenticated;
GRANT ALL ON public.audit_logs TO service_role;

GRANT SELECT ON public.system_config TO authenticated, anon;
GRANT INSERT, UPDATE, DELETE ON public.system_config TO authenticated;
GRANT ALL ON public.system_config TO service_role;

-- RPC Functions
GRANT EXECUTE ON FUNCTION public.get_role_level(TEXT) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.is_staff(UUID) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.is_admin_of(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_manage_user_row(UUID, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_profiles() TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.get_dashboard_stats() TO authenticated;
GRANT EXECUTE ON FUNCTION public.reset_monthly_message_counts() TO authenticated;
GRANT EXECUTE ON FUNCTION public.archive_old_messages(INTEGER) TO authenticated;
-- RPC: Kirim balasan resmi Saipul AI tanpa menimpa identitas user, cooldown, atau kuota harian.
-- Hardening: hanya untuk pesan milik pemanggil yang masih baru, satu balasan per pesan,
-- kanal & reply_to diturunkan dari server, dan correlation id dibuat server.
DROP FUNCTION IF EXISTS public.send_ai_reply(TEXT, TEXT, JSONB, TEXT);
CREATE OR REPLACE FUNCTION public.send_ai_reply(
    p_content TEXT,
    p_channel TEXT DEFAULT 'umum',
    p_reply_to JSONB DEFAULT NULL,
    p_correlation_id TEXT DEFAULT NULL,
    p_source TEXT DEFAULT NULL,
    p_confidence NUMERIC DEFAULT NULL,
    p_via TEXT DEFAULT NULL
)
RETURNS public.messages
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    user_role TEXT;
    user_status TEXT;
    user_mute_until TIMESTAMP WITH TIME ZONE;
    is_maintenance BOOLEAN;
    clean_content TEXT;
    clean_channel TEXT;
    clean_correlation TEXT;
    reply_source_id UUID;
    reply_source public.messages;
    inserted_row public.messages;
    clean_source TEXT;
    clean_via TEXT;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Autentikasi diperlukan untuk memanggil Saipul AI.';
    END IF;

    clean_content := trim(COALESCE(p_content, ''));
    IF char_length(clean_content) = 0 THEN
        RAISE EXCEPTION 'Isi balasan AI tidak boleh kosong.';
    END IF;
    IF char_length(clean_content) > 3000 THEN
        RAISE EXCEPTION 'Isi balasan AI melebihi batas maksimum (3000 karakter).';
    END IF;

    IF clean_content ~* public.get_profanity_pattern() THEN
        RAISE EXCEPTION 'Pesan balasan mengandung kata-kata yang tidak diperbolehkan.';
    END IF;

    clean_source := NULLIF(left(regexp_replace(COALESCE(p_source, ''), '[^a-zA-Z0-9_-]', '', 'g'), 40), '');
    clean_via := CASE WHEN p_via IN ('sse', 'local', 'edge') THEN p_via ELSE NULL END;

    SELECT role, status, mute_until
    INTO user_role, user_status, user_mute_until
    FROM public.users
    WHERE id = auth.uid();

    IF user_role IS NULL THEN
        RAISE EXCEPTION 'Profil belum siap. Silakan coba lagi.';
    END IF;

    IF user_status = 'nonaktif' OR user_status = 'banned' THEN
        RAISE EXCEPTION 'Akun Anda telah dinonaktifkan atau dibanned dari diskusi.';
    END IF;

    IF user_mute_until IS NOT NULL AND user_mute_until > now() THEN
        RAISE EXCEPTION 'Muted: Anda sedang di-mute dan tidak dapat memanggil Saipul AI.';
    END IF;

    SELECT (value::BOOLEAN) INTO is_maintenance FROM public.system_config WHERE key = 'maintenance_mode';
    IF is_maintenance = true AND user_role NOT IN ('SUPER_ADMIN', 'ADMIN') THEN
        RAISE EXCEPTION 'Sistem sedang dalam pemeliharaan (Maintenance Mode).';
    END IF;

    -- Validasi konteks: balasan AI hanya untuk pesan milik pemanggil yang masih baru.
    IF p_reply_to IS NULL
       OR (p_reply_to->>'id') IS NULL
       OR (p_reply_to->>'id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
        RAISE EXCEPTION 'Konteks pesan yang dibalas tidak valid.';
    END IF;

    reply_source_id := (p_reply_to->>'id')::UUID;

    -- Kunci baris sumber: panggilan konkuren untuk pesan yang sama terserialisasi
    -- di sini, sehingga cek "sudah ada balasan" di bawah tidak bisa dilompati dua
    -- panggilan yang membaca snapshot yang sama (cegah duplikat balasan AI).
    SELECT * INTO reply_source FROM public.messages WHERE id = reply_source_id FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Pesan yang dibalas tidak ditemukan.';
    END IF;

    IF reply_source.user_id IS DISTINCT FROM auth.uid() THEN
        RAISE EXCEPTION 'Anda hanya dapat meminta balasan AI untuk pesan Anda sendiri.';
    END IF;

    IF reply_source.created_at < now() - interval '10 minutes' THEN
        RAISE EXCEPTION 'Pesan terlalu lama untuk dibalas AI. Silakan kirim pesan baru.';
    END IF;

    -- Satu balasan AI per pesan user; panggilan ulang (regenerate) memperbarui
    -- balasan yang ada alih-alih membuat duplikat.
    IF EXISTS (
        SELECT 1 FROM public.messages
        WHERE username = 'Saipul AI'
          AND reply_to->>'id' = reply_source_id::text
    ) THEN
        PERFORM set_config('app.saipul_ai_reply', 'true', true);
        UPDATE public.messages
        SET content = clean_content,
            ai_source = clean_source,
            ai_confidence = p_confidence,
            ai_via = clean_via
        WHERE username = 'Saipul AI'
          AND reply_to->>'id' = reply_source_id::text
        RETURNING * INTO inserted_row;
        PERFORM set_config('app.saipul_ai_reply', '', true);
        RETURN inserted_row;
    END IF;

    -- Kanal & metadata reply diturunkan dari pesan asli, bukan dipercaya dari client.
    clean_channel := COALESCE(reply_source.channel, 'umum');
    -- Correlation id dibuat server dengan prefix id pemanggil agar tidak dapat
    -- menimpa state pesan milik user lain di client (dedupe realtime by correlation_id).
    clean_correlation := 'saipul-' || auth.uid()::text || '-' || gen_random_uuid()::text;

    -- Set flag lokal transaksi agar trigger handle_message_security menjaga identitas bot
    PERFORM set_config('app.saipul_ai_reply', 'true', true);

    INSERT INTO public.messages (
        user_id,
        username,
        content,
        role,
        channel,
        reply_to,
        correlation_id,
        timestamp,
        ai_source,
        ai_confidence,
        ai_via
    ) VALUES (
        NULL,
        'Saipul AI',
        clean_content,
        'SUPER_ADMIN',
        clean_channel,
        jsonb_build_object(
            'id', reply_source.id,
            'username', reply_source.username,
            'content', left(reply_source.content, 50) || CASE WHEN char_length(reply_source.content) > 50 THEN '...' ELSE '' END
        ),
        clean_correlation,
        EXTRACT(EPOCH FROM now()) * 1000,
        clean_source,
        p_confidence,
        clean_via
    )
    RETURNING * INTO inserted_row;

    PERFORM set_config('app.saipul_ai_reply', '', true);

    RETURN inserted_row;
END;
$$;

GRANT EXECUTE ON FUNCTION public.vote_message_poll(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.toggle_best_answer(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.toggle_pin_message(UUID) TO authenticated;
-- Jangan biarkan anon/PUBLIC mengeksekusi RPC balasan bot.
REVOKE ALL ON FUNCTION public.send_ai_reply(TEXT, TEXT, JSONB, TEXT, TEXT, NUMERIC, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.send_ai_reply(TEXT, TEXT, JSONB, TEXT, TEXT, NUMERIC, TEXT) TO authenticated;

-- ==============================================================================
-- 15. FITUR LANJUTAN: DM, READ RECEIPTS, EDIT HISTORY, CHANNEL DINAMIS, TAGS UNIQUE
-- ==============================================================================
-- Hapus duplikat tag lama per pengguna agar penambahan constraint unik tidak gagal.
DELETE FROM public.tags a
USING public.tags b
WHERE a.ctid > b.ctid
  AND a.user_id IS NOT DISTINCT FROM b.user_id
  AND a.tag_name = b.tag_name;

-- Jadikan tag personal unik per pengguna (cegah duplikat dari client).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tags_user_tag_unique'
  ) THEN
    ALTER TABLE public.tags ADD CONSTRAINT tags_user_tag_unique UNIQUE (user_id, tag_name);
  END IF;
END $$;

-- Seed daftar channel kustom kosong (frontend menyertakan channel bawaan).
INSERT INTO public.system_config (key, value) VALUES ('live_channels', '[]'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- 15a. Pesan langsung (DM) antar pengguna
CREATE TABLE IF NOT EXISTS public.live_direct_messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  sender_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  content TEXT NOT NULL CHECK (char_length(content) <= 3000),
  media_url TEXT,
  is_read BOOLEAN DEFAULT false NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  CONSTRAINT dm_not_to_self CHECK (sender_id <> recipient_id)
);

CREATE INDEX IF NOT EXISTS idx_dm_sender_recipient_created
  ON public.live_direct_messages(sender_id, recipient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_dm_recipient_sender_created
  ON public.live_direct_messages(recipient_id, sender_id, created_at DESC);

ALTER TABLE public.live_direct_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own DMs" ON public.live_direct_messages;
CREATE POLICY "Users can read own DMs"
  ON public.live_direct_messages FOR SELECT
  TO authenticated
  USING (
    (select auth.uid()) = sender_id
    OR (select auth.uid()) = recipient_id
    OR (select public.is_staff((select auth.uid())))
  );

DROP POLICY IF EXISTS "Users can send DMs" ON public.live_direct_messages;
CREATE POLICY "Users can send DMs"
  ON public.live_direct_messages FOR INSERT
  TO authenticated
  WITH CHECK (
    (select auth.uid()) = sender_id
    AND EXISTS (SELECT 1 FROM public.users u WHERE u.id = recipient_id)
  );

DROP POLICY IF EXISTS "Recipient can mark DM read" ON public.live_direct_messages;
CREATE POLICY "Recipient can mark DM read"
  ON public.live_direct_messages FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = recipient_id)
  WITH CHECK ((select auth.uid()) = recipient_id);

DROP POLICY IF EXISTS "Sender can delete own DMs" ON public.live_direct_messages;
CREATE POLICY "Sender can delete own DMs"
  ON public.live_direct_messages FOR DELETE
  TO authenticated
  USING ((select auth.uid()) = sender_id OR (select public.is_staff((select auth.uid()))));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.live_direct_messages TO authenticated;
GRANT ALL ON public.live_direct_messages TO service_role;

ALTER TABLE public.live_direct_messages REPLICA IDENTITY FULL;
DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.live_direct_messages;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END $$;

-- 15b. Read receipts untuk pesan channel (siapa sudah membaca pesan siapa)
CREATE TABLE IF NOT EXISTS public.message_reads (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  message_id UUID NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  read_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE (message_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_message_reads_message_id
  ON public.message_reads(message_id);

ALTER TABLE public.message_reads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Participants can read receipts" ON public.message_reads;
CREATE POLICY "Participants can read receipts"
  ON public.message_reads FOR SELECT
  TO authenticated
  USING (
    (select auth.uid()) = user_id
    OR EXISTS (
      SELECT 1 FROM public.messages m
      WHERE m.id = message_id AND m.user_id = (select auth.uid())
    )
    OR (select public.is_staff((select auth.uid())))
  );

DROP POLICY IF EXISTS "Users can record own reads" ON public.message_reads;
CREATE POLICY "Users can record own reads"
  ON public.message_reads FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

GRANT SELECT, INSERT ON public.message_reads TO authenticated;
GRANT ALL ON public.message_reads TO service_role;

ALTER TABLE public.message_reads REPLICA IDENTITY FULL;
DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.message_reads;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END $$;

-- 15c. Riwayat edit pesan (direkam trigger; hanya pemilik/staff yang bisa membaca)
CREATE TABLE IF NOT EXISTS public.message_edit_history (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  message_id UUID NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  old_content TEXT NOT NULL,
  edited_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_edit_history_message_created
  ON public.message_edit_history(message_id, created_at DESC);

ALTER TABLE public.message_edit_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owner and staff can read edit history" ON public.message_edit_history;
CREATE POLICY "Owner and staff can read edit history"
  ON public.message_edit_history FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.messages m
      WHERE m.id = message_id AND m.user_id = (select auth.uid())
    )
    OR (select public.is_staff((select auth.uid())))
  );

GRANT SELECT ON public.message_edit_history TO authenticated;
GRANT ALL ON public.message_edit_history TO service_role;

CREATE OR REPLACE FUNCTION public.record_message_edit_history()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.content IS DISTINCT FROM OLD.content THEN
    INSERT INTO public.message_edit_history (message_id, old_content, edited_by)
    VALUES (OLD.id, OLD.content, (select auth.uid()));
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_message_record_edit_history ON public.messages;
CREATE TRIGGER on_message_record_edit_history
  BEFORE UPDATE ON public.messages
  FOR EACH ROW EXECUTE PROCEDURE public.record_message_edit_history();

-- ==============================================================================
-- 16. FITUR PER ROLE: ROLE_PERMISSIONS, BLOCK, BOOKMARK, SCHEDULED, DRAFT,
--     WARNINGS, NAME STYLE, FORCE RESET, AUTO-MOD CHANNEL & LINK
-- ==============================================================================
INSERT INTO public.system_config (key, value) VALUES (
  'role_permissions',
  '{
    "USER":     { "slowmodeSeconds": 10, "maxTags": 3,  "canCreatePoll": false, "canInitiateDm": false, "voiceMaxSeconds": 60,  "maxUploadMB": { "image": 15, "video": 10, "doc": 5 } },
    "VERIFIED": { "slowmodeSeconds": 5,  "maxTags": 5,  "canCreatePoll": true,  "canInitiateDm": true,  "voiceMaxSeconds": 60,  "maxUploadMB": { "image": 15, "video": 25, "doc": 10 } },
    "PREMIUM":  { "slowmodeSeconds": 2,  "maxTags": 10, "canCreatePoll": true,  "canInitiateDm": true,  "voiceMaxSeconds": 120, "maxUploadMB": { "image": 25, "video": 50, "doc": 25 } },
    "MODERATOR": { "slowmodeSeconds": 0, "maxTags": 25, "canCreatePoll": true,  "canInitiateDm": true,  "voiceMaxSeconds": 120, "maxUploadMB": { "image": 25, "video": 50, "doc": 25 } },
    "ADMIN":     { "slowmodeSeconds": 0, "maxTags": 50, "canCreatePoll": true,  "canInitiateDm": true,  "voiceMaxSeconds": 120, "maxUploadMB": { "image": 25, "video": 50, "doc": 25 } },
    "SUPER_ADMIN": { "slowmodeSeconds": 0, "maxTags": 999, "canCreatePoll": true, "canInitiateDm": true, "voiceMaxSeconds": 120, "maxUploadMB": { "image": 25, "video": 50, "doc": 25 } }
  }'::jsonb
) ON CONFLICT (key) DO NOTHING;

INSERT INTO public.system_config (key, value) VALUES ('profanity_words', '[]'::jsonb)
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.system_config (key, value) VALUES ('link_min_messages', '10'::jsonb)
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.system_config (key, value) VALUES ('live_dashboard_rbac', '{}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- Kolom profil tambahan
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS name_style TEXT DEFAULT '' NOT NULL;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS force_password_reset BOOLEAN DEFAULT false NOT NULL;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS premium_expires_at TIMESTAMP WITH TIME ZONE;

-- Wordlist dinamis: gabungan daftar bawaan + kata kustom dari system_config.
-- Kata kustom hanya huruf/angka agar tidak bisa menginjeksi pola regex.
CREATE OR REPLACE FUNCTION public.get_profanity_pattern()
RETURNS TEXT
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_custom TEXT;
BEGIN
  SELECT COALESCE(
    (SELECT string_agg(word, '|' ORDER BY word)
     FROM (
       SELECT DISTINCT lower(regexp_replace(elem, '[^a-zA-Z0-9]', '', 'g')) AS word
       FROM jsonb_array_elements_text(
         COALESCE((SELECT value FROM public.system_config WHERE key = 'profanity_words'), '[]'::jsonb)
       ) AS elem
       WHERE regexp_replace(elem, '[^a-zA-Z0-9]', '', 'g') <> ''
     ) s),
    ''
  ) INTO v_custom;

  RETURN '\y(anjing|babi|monyet|bangsat|memek|kontol|jembut|asu|perek|lonte|bajingan|pelacur|pukimak|tolol|goblok|fuck|shit|asshole|bitch|cunt|dick|pussy|bastard'
    || CASE WHEN v_custom <> '' THEN '|' || v_custom ELSE '' END
    || ')\y';
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_profanity_pattern() TO anon, authenticated;

-- 16a. Blokir pengguna (disembunyikan dari stream pemblokir di client)
CREATE TABLE IF NOT EXISTS public.user_blocks (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  blocker_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  blocked_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE (blocker_id, blocked_id),
  CONSTRAINT block_not_self CHECK (blocker_id <> blocked_id)
);
ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users manage own blocks" ON public.user_blocks;
CREATE POLICY "Users manage own blocks"
  ON public.user_blocks FOR ALL TO authenticated
  USING ((select auth.uid()) = blocker_id)
  WITH CHECK ((select auth.uid()) = blocker_id);
GRANT SELECT, INSERT, DELETE ON public.user_blocks TO authenticated;
GRANT ALL ON public.user_blocks TO service_role;

-- 16b. Bookmark pesan
CREATE TABLE IF NOT EXISTS public.saved_messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  message_id UUID NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE (user_id, message_id)
);
ALTER TABLE public.saved_messages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users manage own saved messages" ON public.saved_messages;
CREATE POLICY "Users manage own saved messages"
  ON public.saved_messages FOR ALL TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);
GRANT SELECT, INSERT, DELETE ON public.saved_messages TO authenticated;
GRANT ALL ON public.saved_messages TO service_role;

-- 16c. Draft composer per channel (tersinkron lintas perangkat)
CREATE TABLE IF NOT EXISTS public.user_drafts (
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  channel TEXT NOT NULL DEFAULT 'umum',
  content TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  PRIMARY KEY (user_id, channel)
);
ALTER TABLE public.user_drafts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users manage own drafts" ON public.user_drafts;
CREATE POLICY "Users manage own drafts"
  ON public.user_drafts FOR ALL TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_drafts TO authenticated;
GRANT ALL ON public.user_drafts TO service_role;

-- 16d. Jadwal kirim pesan (diproses RPC oleh pg_cron)
CREATE TABLE IF NOT EXISTS public.scheduled_messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  channel TEXT NOT NULL DEFAULT 'umum',
  content TEXT NOT NULL CHECK (char_length(content) <= 3000),
  send_at TIMESTAMP WITH TIME ZONE NOT NULL,
  sent_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
ALTER TABLE public.scheduled_messages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users manage own scheduled messages" ON public.scheduled_messages;
CREATE POLICY "Users manage own scheduled messages"
  ON public.scheduled_messages FOR ALL TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.scheduled_messages TO authenticated;
GRANT ALL ON public.scheduled_messages TO service_role;

CREATE OR REPLACE FUNCTION public.process_due_scheduled_messages()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row RECORD;
  v_count INTEGER := 0;
BEGIN
  FOR v_row IN
    SELECT s.*, u.nama AS username, u.role AS user_role
    FROM public.scheduled_messages s
    JOIN public.users u ON u.id = s.user_id
    WHERE s.sent_at IS NULL AND s.send_at <= now()
    ORDER BY s.send_at ASC
    LIMIT 50
    FOR UPDATE OF s SKIP LOCKED
  LOOP
    INSERT INTO public.messages (user_id, username, content, role, channel, timestamp, correlation_id)
    VALUES (
      v_row.user_id,
      v_row.username,
      v_row.content,
      v_row.user_role,
      v_row.channel,
      (EXTRACT(EPOCH FROM now()) * 1000)::bigint,
      'scheduled-' || v_row.id::text
    );
    UPDATE public.scheduled_messages SET sent_at = now() WHERE id = v_row.id;
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.process_due_scheduled_messages() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.process_due_scheduled_messages() TO service_role;

DO $$
BEGIN
  BEGIN
    CREATE EXTENSION IF NOT EXISTS pg_cron;
    PERFORM cron.schedule('live-scheduled-messages', '* * * * *', 'SELECT public.process_due_scheduled_messages();');
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'pg_cron tidak aktif untuk scheduled messages: %', SQLERRM;
  END;
END $$;

-- 16e. Peringatan moderasi (strike) oleh moderator ke atas
CREATE TABLE IF NOT EXISTS public.moderation_warnings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  target_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  moderator_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_warnings_target_created
  ON public.moderation_warnings(target_id, created_at DESC);
ALTER TABLE public.moderation_warnings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Staff manage warnings" ON public.moderation_warnings;
CREATE POLICY "Staff manage warnings"
  ON public.moderation_warnings FOR ALL TO authenticated
  USING ((select public.is_staff((select auth.uid()))))
  WITH CHECK ((select public.is_staff((select auth.uid()))));
DROP POLICY IF EXISTS "Target can read own warnings" ON public.moderation_warnings;
CREATE POLICY "Target can read own warnings"
  ON public.moderation_warnings FOR SELECT TO authenticated
  USING ((select auth.uid()) = target_id);
GRANT SELECT, INSERT, DELETE ON public.moderation_warnings TO authenticated;
GRANT ALL ON public.moderation_warnings TO service_role;

-- 16f. Trigger pembatasan per role & channel (poll, link, DM initiation, lock/slowmode channel, cap tag)
CREATE OR REPLACE FUNCTION public.check_message_role_restrictions()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT;
  v_count INTEGER;
  v_min_link INTEGER;
  v_channel_cfg JSONB;
  v_locked BOOLEAN;
  v_slowmode INTEGER;
  v_last_at TIMESTAMP WITH TIME ZONE;
BEGIN
  IF (select auth.uid()) IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT role, message_count INTO v_role, v_count FROM public.users WHERE id = (select auth.uid());

  -- Pembuatan polling hanya VERIFIED ke atas (level >= 2).
  IF NEW.poll_data IS NOT NULL AND public.get_role_level(v_role) < 2 THEN
    RAISE EXCEPTION 'Hanya pengguna VERIFIED ke atas yang dapat membuat polling.';
  END IF;

  -- Akun baru (USER dengan pesan sedikit) belum boleh memposting tautan.
  SELECT COALESCE((value::INTEGER), 10) INTO v_min_link
  FROM public.system_config WHERE key = 'link_min_messages';
  v_min_link := COALESCE(v_min_link, 10);
  IF v_role = 'USER' AND COALESCE(v_count, 0) < v_min_link AND NEW.content ~* 'https?://' THEN
    RAISE EXCEPTION 'Akun baru belum dapat memposting tautan. Kirim beberapa pesan dulu (% pesan).', v_min_link;
  END IF;

  -- Konfigurasi channel dinamis: lock & slowmode per channel.
  SELECT elem INTO v_channel_cfg
  FROM public.system_config cfg,
       jsonb_array_elements(COALESCE(cfg.value, '[]'::jsonb)) AS elem
  WHERE cfg.key = 'live_channels' AND elem ->> 'id' = NEW.channel
  LIMIT 1;

  IF v_channel_cfg IS NOT NULL THEN
    v_locked := COALESCE((v_channel_cfg ->> 'locked')::BOOLEAN, false);
    v_slowmode := COALESCE((v_channel_cfg ->> 'slowmodeSeconds')::INTEGER, 0);

    IF v_locked AND public.get_role_level(v_role) < 5 THEN
      RAISE EXCEPTION 'Channel #% sedang dikunci oleh moderator.', NEW.channel;
    END IF;

    IF v_slowmode > 0 AND public.get_role_level(v_role) < 5 THEN
      SELECT created_at INTO v_last_at
      FROM public.messages
      WHERE user_id = (select auth.uid()) AND channel IS NOT DISTINCT FROM NEW.channel
      ORDER BY created_at DESC
      LIMIT 1;
      IF v_last_at IS NOT NULL AND now() - v_last_at < (v_slowmode || ' seconds')::INTERVAL THEN
        RAISE EXCEPTION 'Slowmode channel aktif: tunggu % detik antar pesan.', v_slowmode;
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_message_role_restrictions ON public.messages;
CREATE TRIGGER on_message_role_restrictions
  BEFORE INSERT ON public.messages
  FOR EACH ROW EXECUTE PROCEDURE public.check_message_role_restrictions();

CREATE OR REPLACE FUNCTION public.check_dm_initiation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT;
  v_can BOOLEAN;
BEGIN
  IF (select auth.uid()) IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT role INTO v_role FROM public.users WHERE id = NEW.sender_id;

  -- USER biasa tidak bisa memulai DM ke orang yang belum pernah menghubunginya.
  IF v_role = 'USER' THEN
    SELECT COALESCE((value -> 'USER' ->> 'canInitiateDm')::BOOLEAN, false)
      INTO v_can FROM public.system_config WHERE key = 'role_permissions';
    IF NOT COALESCE(v_can, false) AND NOT EXISTS (
      SELECT 1 FROM public.live_direct_messages d
      WHERE (d.sender_id = NEW.sender_id AND d.recipient_id = NEW.recipient_id)
         OR (d.sender_id = NEW.recipient_id AND d.recipient_id = NEW.sender_id)
    ) THEN
      RAISE EXCEPTION 'Pengguna baru hanya dapat membalas DM yang sudah masuk. Verified ke atas dapat memulai DM.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_dm_check_initiation ON public.live_direct_messages;
CREATE TRIGGER on_dm_check_initiation
  BEFORE INSERT ON public.live_direct_messages
  FOR EACH ROW EXECUTE PROCEDURE public.check_dm_initiation();

CREATE OR REPLACE FUNCTION public.check_tag_cap()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT;
  v_max INTEGER;
  v_current INTEGER;
BEGIN
  SELECT role INTO v_role FROM public.users WHERE id = NEW.user_id;
  SELECT COALESCE((value -> v_role ->> 'maxTags')::INTEGER, 3)
    INTO v_max FROM public.system_config WHERE key = 'role_permissions';
  v_max := COALESCE(v_max, 3);

  SELECT count(*) INTO v_current FROM public.tags WHERE user_id = NEW.user_id;
  IF v_current >= v_max THEN
    RAISE EXCEPTION 'Batas tag personal tercapai (% tag untuk role %).', v_max, v_role;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_tag_cap ON public.tags;
CREATE TRIGGER on_tag_cap
  BEFORE INSERT ON public.tags
  FOR EACH ROW EXECUTE PROCEDURE public.check_tag_cap();

-- 16g. Visibilitas channel premium/staff pada policy baca pesan.
-- Policy SELECT messages diganti agar channel dengan visibility premium/staff
-- di live_channels hanya bisa dibaca role yang berhak.
DROP POLICY IF EXISTS "Messages are viewable by everyone" ON public.messages;
CREATE POLICY "Messages are viewable by everyone" ON public.messages FOR SELECT USING (
  (
    NOT EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = public.messages.user_id AND u.is_shadowbanned = true
    )
    OR (select auth.uid()) = user_id
    OR (select public.is_staff((select auth.uid())))
  )
  AND (
    NOT EXISTS (
      SELECT 1
      FROM public.system_config cfg,
           jsonb_array_elements(COALESCE(cfg.value, '[]'::jsonb)) AS elem
      WHERE cfg.key = 'live_channels'
        AND elem ->> 'id' = public.messages.channel
        AND elem ->> 'visibility' IN ('premium', 'staff')
    )
    OR public.get_role_level((SELECT role FROM public.users WHERE id = (select auth.uid()))) >= 3
       AND (
         NOT EXISTS (
           SELECT 1
           FROM public.system_config cfg,
                jsonb_array_elements(COALESCE(cfg.value, '[]'::jsonb)) AS elem
           WHERE cfg.key = 'live_channels'
             AND elem ->> 'id' = public.messages.channel
             AND elem ->> 'visibility' = 'staff'
         )
         OR public.get_role_level((SELECT role FROM public.users WHERE id = (select auth.uid()))) >= 5
       )
  )
);

-- 16h. Demote premium kedaluwarsa (dipanggil pg_cron bila tersedia).
CREATE OR REPLACE FUNCTION public.demote_expired_premium()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER;
BEGIN
  UPDATE public.users
  SET role = 'VERIFIED', premium_expires_at = NULL, updated_at = timezone('utc'::text, now())
  WHERE role = 'PREMIUM'
    AND premium_expires_at IS NOT NULL
    AND premium_expires_at <= now();
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.demote_expired_premium() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.demote_expired_premium() TO service_role;

DO $$
BEGIN
  BEGIN
    PERFORM cron.schedule('live-demote-expired-premium', '0 * * * *', 'SELECT public.demote_expired_premium();');
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'pg_cron tidak aktif untuk demote premium: %', SQLERRM;
  END;
END $$;

-- 16i. Jendela edit pesan sendiri: 15 menit untuk pengguna biasa (staff bebas).
CREATE OR REPLACE FUNCTION public.check_message_edit_window()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT;
BEGIN
  IF (select auth.uid()) IS NULL THEN
    RETURN NEW;
  END IF;
  IF NEW.content IS DISTINCT FROM OLD.content
     AND (select auth.uid()) = OLD.user_id THEN
    SELECT role INTO v_role FROM public.users WHERE id = (select auth.uid());
    IF public.get_role_level(v_role) < 5
       AND OLD.created_at < now() - interval '15 minutes' THEN
      RAISE EXCEPTION 'Masa edit pesan telah berakhir (15 menit).';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_message_edit_window ON public.messages;
CREATE TRIGGER on_message_edit_window
  BEFORE UPDATE ON public.messages
  FOR EACH ROW EXECUTE PROCEDURE public.check_message_edit_window();

-- ==============================================================================
-- 17. FEEDBACK AI, REGENERATE, GUARD AI PER CHANNEL & RATE LIMIT AI
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.ai_message_feedback (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  message_id UUID NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating IN (-1, 1)),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE (message_id, user_id)
);

ALTER TABLE public.ai_message_feedback ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own AI feedback" ON public.ai_message_feedback;
CREATE POLICY "Users manage own AI feedback"
  ON public.ai_message_feedback FOR ALL TO authenticated
  USING ((select auth.uid()) = user_id OR (select public.is_staff((select auth.uid()))))
  WITH CHECK ((select auth.uid()) = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_message_feedback TO authenticated;
GRANT ALL ON public.ai_message_feedback TO service_role;

-- Guard insert balasan AI: hormati toggle aiEnabled per channel dan batasi
-- 10 balasan AI per pengaju per jam (balasan bot tidak memotong kuota harian,
-- jadi perlu plafon khusus agar room tidak dibanjiri bot).
CREATE OR REPLACE FUNCTION public.check_ai_reply_guards()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ai_enabled BOOLEAN;
  v_recent INTEGER;
  v_ai_disabled BOOLEAN;
BEGIN
  IF NEW.username <> 'Saipul AI' THEN
    RETURN NEW;
  END IF;

  -- Serialisasi per pengaju: hitungan rate-limit di bawah tidak bisa dibaca
  -- dua insert konkuren dari snapshot yang sama.
  PERFORM pg_advisory_xact_lock(hashtext('live-ai-reply:' || COALESCE((select auth.uid())::text, 'anon')));

  -- Opt-out per pengguna.
  SELECT ai_disabled INTO v_ai_disabled FROM public.users WHERE id = (select auth.uid());
  IF COALESCE(v_ai_disabled, false) THEN
    RAISE EXCEPTION 'AI dinonaktifkan untuk akun Anda.';
  END IF;

  SELECT (elem ->> 'aiEnabled')::BOOLEAN INTO v_ai_enabled
  FROM public.system_config cfg,
       jsonb_array_elements(COALESCE(cfg.value, '[]'::jsonb)) AS elem
  WHERE cfg.key = 'live_channels' AND elem ->> 'id' = NEW.channel
  LIMIT 1;

  IF v_ai_enabled = false THEN
    RAISE EXCEPTION 'AI dinonaktifkan untuk channel ini.';
  END IF;

  SELECT count(*) INTO v_recent
  FROM public.messages m
  WHERE m.username = 'Saipul AI'
    AND m.created_at > now() - interval '1 hour'
    AND EXISTS (
      SELECT 1 FROM public.messages src
      WHERE src.id::text = m.reply_to ->> 'id'
        AND src.user_id = (select auth.uid())
    );

  IF v_recent >= 10 THEN
    RAISE EXCEPTION 'Batas AI tercapai: maksimal 10 balasan AI per jam. Coba lagi nanti.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_message_ai_guards ON public.messages;
CREATE TRIGGER on_message_ai_guards
  BEFORE INSERT ON public.messages
  FOR EACH ROW EXECUTE PROCEDURE public.check_ai_reply_guards();

-- ==============================================================================
-- 18. KONKURENSI AI: SATU BALASAN BOT PER PESAN SUMBER
-- ==============================================================================
DO $$
BEGIN
  BEGIN
    CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_ai_reply_per_source
      ON public.messages ((reply_to ->> 'id'))
      WHERE username = 'Saipul AI' AND reply_to IS NOT NULL;
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Unique index balasan AI dilewati (kemungkinan duplikat lama): %', SQLERRM;
  END;
END $$;

-- ==============================================================================
-- 19. METADATA BALASAN AI (sumber & confidence dari generator)
-- ==============================================================================
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS ai_source TEXT;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS ai_confidence NUMERIC;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS ai_via TEXT;

-- ==============================================================================
-- 20. OPT-OUT AI PER PENGGUNA
-- ==============================================================================
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS ai_disabled BOOLEAN DEFAULT false NOT NULL;

-- ==============================================================================
-- SELESAI
-- ==============================================================================
