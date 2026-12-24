-- ==============================================================================
-- SQL SCRIPT SAIPULAI PERSISTENCE (SUPABASE)
-- Laporan chat, feedback, analytics opt-in, sesi chat, dan dokumen KB.
-- Jalankan manual sekali di Supabase SQL Editor. Skrip idempoten (IF NOT EXISTS /
-- DROP POLICY IF EXISTS) sehingga aman dijalankan ulang.
--
-- CATATAN KEJUJURAN DATA:
-- - Laporan HANYA mencapai tabel ini bila sinkronisasi klien (saipulSyncService)
--   berhasil mengirimnya. Bila Supabase belum dikonfigurasi / browser offline,
--   laporan tetap tersimpan di localStorage perangkat pengguna (antrean lokal)
--   dan dikirim ulang saat flushQueue berhasil. Tabel ini BUKAN satu-satunya
--   tempat penyimpanan laporan.
-- - Analytics hanya dikirim bila pemanggil secara eksplisit mengaktifkannya
--   (opt-in); baris yang gagal dikirim bersifat droppable (tidak diantrekan).
-- ==============================================================================

-- Helper staff: pakai public.is_staff() dari supabase-Live-diskusi.sql bila ada.
-- Bila helper/fungsi itu belum terpasang, fallback ke "user terautentikasi mana pun"
-- agar kebijakan di bawah tidak gagal dibuat.
-- TODO (admin): ketatkan policy SELECT/UPDATE/DELETE menjadi staff-only
-- (mis. hanya role ADMIN/SUPER_ADMIN) setelah role admin diputuskan final.
CREATE OR REPLACE FUNCTION public.saipul_is_staff()
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN public.is_staff((SELECT auth.uid()));
EXCEPTION
  WHEN undefined_function OR undefined_table THEN
    RETURN (SELECT auth.uid()) IS NOT NULL;
END;
$$;

-- 1. Laporan pesan chat (ReportModal)
CREATE TABLE IF NOT EXISTS public.saipul_chat_reports (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  message_text TEXT,
  reason TEXT,
  category TEXT,
  severity TEXT,
  contains_pii BOOLEAN DEFAULT false NOT NULL,
  reporter_contact TEXT,
  metadata JSONB DEFAULT '{}'::jsonb NOT NULL,
  status TEXT DEFAULT 'new' NOT NULL,
  remote_id TEXT
);

-- 2. Feedback pengguna (thumbs up/down)
CREATE TABLE IF NOT EXISTS public.saipul_feedback (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  rating TEXT CONSTRAINT saipul_feedback_rating_check CHECK (rating IN ('up', 'down')),
  message_text TEXT,
  reply_text TEXT,
  metadata JSONB DEFAULT '{}'::jsonb NOT NULL
);

-- 3. Event analytics opt-in (droppable)
CREATE TABLE IF NOT EXISTS public.saipul_analytics_events (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  event_type TEXT,
  payload JSONB DEFAULT '{}'::jsonb NOT NULL
);

-- 4. Sesi percakapan chat (sinkronisasi antar perangkat bila user login)
CREATE TABLE IF NOT EXISTS public.saipul_chat_sessions (
  id TEXT PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  title TEXT,
  messages JSONB DEFAULT '[]'::jsonb NOT NULL,
  user_id UUID
);

-- 5. Dokumen knowledge base yang diunggah/diindeks
CREATE TABLE IF NOT EXISTS public.saipul_kb_documents (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  name TEXT,
  content TEXT,
  content_hash TEXT,
  metadata JSONB DEFAULT '{}'::jsonb NOT NULL
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_saipul_chat_reports_created_at ON public.saipul_chat_reports(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_saipul_chat_reports_status ON public.saipul_chat_reports(status);
CREATE INDEX IF NOT EXISTS idx_saipul_feedback_created_at ON public.saipul_feedback(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_saipul_analytics_events_created_at ON public.saipul_analytics_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_saipul_analytics_events_event_type ON public.saipul_analytics_events(event_type);
CREATE INDEX IF NOT EXISTS idx_saipul_chat_sessions_updated_at ON public.saipul_chat_sessions(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_saipul_chat_sessions_user_id ON public.saipul_chat_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_saipul_kb_documents_created_at ON public.saipul_kb_documents(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_saipul_kb_documents_content_hash ON public.saipul_kb_documents(content_hash);

-- Explicit GRANTs (pasca-30 Okt 2026 Supabase mewajibkan grant eksplisit)
GRANT INSERT, SELECT, UPDATE, DELETE ON public.saipul_chat_reports TO anon, authenticated;
GRANT INSERT, SELECT, UPDATE, DELETE ON public.saipul_feedback TO anon, authenticated;
GRANT INSERT, SELECT, UPDATE, DELETE ON public.saipul_analytics_events TO anon, authenticated;
GRANT INSERT, SELECT, UPDATE, DELETE ON public.saipul_chat_sessions TO anon, authenticated;
GRANT INSERT, SELECT, UPDATE, DELETE ON public.saipul_kb_documents TO anon, authenticated;

-- Row Level Security
ALTER TABLE public.saipul_chat_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saipul_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saipul_analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saipul_chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saipul_kb_documents ENABLE ROW LEVEL SECURITY;

-- Reports: anon+authenticated boleh INSERT; baca/ubah/hapus staff (fallback authenticated, lihat TODO di atas)
DROP POLICY IF EXISTS "saipul_reports_insert" ON public.saipul_chat_reports;
CREATE POLICY "saipul_reports_insert" ON public.saipul_chat_reports
  FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "saipul_reports_staff_read" ON public.saipul_chat_reports;
CREATE POLICY "saipul_reports_staff_read" ON public.saipul_chat_reports
  FOR SELECT TO authenticated USING ((SELECT public.saipul_is_staff()));

DROP POLICY IF EXISTS "saipul_reports_staff_update" ON public.saipul_chat_reports;
CREATE POLICY "saipul_reports_staff_update" ON public.saipul_chat_reports
  FOR UPDATE TO authenticated USING ((SELECT public.saipul_is_staff())) WITH CHECK ((SELECT public.saipul_is_staff()));

DROP POLICY IF EXISTS "saipul_reports_staff_delete" ON public.saipul_chat_reports;
CREATE POLICY "saipul_reports_staff_delete" ON public.saipul_chat_reports
  FOR DELETE TO authenticated USING ((SELECT public.saipul_is_staff()));

-- Feedback: anon+authenticated boleh INSERT; baca staff (fallback authenticated)
DROP POLICY IF EXISTS "saipul_feedback_insert" ON public.saipul_feedback;
CREATE POLICY "saipul_feedback_insert" ON public.saipul_feedback
  FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "saipul_feedback_staff_read" ON public.saipul_feedback;
CREATE POLICY "saipul_feedback_staff_read" ON public.saipul_feedback
  FOR SELECT TO authenticated USING ((SELECT public.saipul_is_staff()));

DROP POLICY IF EXISTS "saipul_feedback_staff_update" ON public.saipul_feedback;
CREATE POLICY "saipul_feedback_staff_update" ON public.saipul_feedback
  FOR UPDATE TO authenticated USING ((SELECT public.saipul_is_staff())) WITH CHECK ((SELECT public.saipul_is_staff()));

DROP POLICY IF EXISTS "saipul_feedback_staff_delete" ON public.saipul_feedback;
CREATE POLICY "saipul_feedback_staff_delete" ON public.saipul_feedback
  FOR DELETE TO authenticated USING ((SELECT public.saipul_is_staff()));

-- Analytics: anon+authenticated boleh INSERT; baca staff (fallback authenticated)
DROP POLICY IF EXISTS "saipul_analytics_insert" ON public.saipul_analytics_events;
CREATE POLICY "saipul_analytics_insert" ON public.saipul_analytics_events
  FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "saipul_analytics_staff_read" ON public.saipul_analytics_events;
CREATE POLICY "saipul_analytics_staff_read" ON public.saipul_analytics_events
  FOR SELECT TO authenticated USING ((SELECT public.saipul_is_staff()));

DROP POLICY IF EXISTS "saipul_analytics_staff_delete" ON public.saipul_analytics_events;
CREATE POLICY "saipul_analytics_staff_delete" ON public.saipul_analytics_events
  FOR DELETE TO authenticated USING ((SELECT public.saipul_is_staff()));

-- Sessions: anon boleh insert/upsert berdasarkan id (sesi perangkat lokal);
-- SELECT khusus authenticated (pemilik yang login / staff).
DROP POLICY IF EXISTS "saipul_sessions_insert" ON public.saipul_chat_sessions;
CREATE POLICY "saipul_sessions_insert" ON public.saipul_chat_sessions
  FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "saipul_sessions_update" ON public.saipul_chat_sessions;
CREATE POLICY "saipul_sessions_update" ON public.saipul_chat_sessions
  FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "saipul_sessions_select" ON public.saipul_chat_sessions;
CREATE POLICY "saipul_sessions_select" ON public.saipul_chat_sessions
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) IS NOT NULL);

-- KB documents: publik boleh membaca; authenticated boleh menulis.
DROP POLICY IF EXISTS "saipul_kb_select_public" ON public.saipul_kb_documents;
CREATE POLICY "saipul_kb_select_public" ON public.saipul_kb_documents
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "saipul_kb_authenticated_insert" ON public.saipul_kb_documents;
CREATE POLICY "saipul_kb_authenticated_insert" ON public.saipul_kb_documents
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "saipul_kb_authenticated_update" ON public.saipul_kb_documents;
CREATE POLICY "saipul_kb_authenticated_update" ON public.saipul_kb_documents
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) IS NOT NULL) WITH CHECK ((SELECT auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "saipul_kb_authenticated_delete" ON public.saipul_kb_documents;
CREATE POLICY "saipul_kb_authenticated_delete" ON public.saipul_kb_documents
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) IS NOT NULL);

-- Keterangan tabel (jujur soal alur data)
COMMENT ON TABLE public.saipul_chat_reports IS 'Hanya terisi bila sinkronisasi klien (saipulSyncService) berhasil. Bila tidak, laporan tetap di localStorage perangkat dan diantrekan di saipul_remote_queue.';
COMMENT ON TABLE public.saipul_feedback IS 'Feedback thumbs up/down; terisi hanya bila sinkronisasi klien berhasil, selain itu diantrekan lokal.';
COMMENT ON TABLE public.saipul_analytics_events IS 'Event analytics opt-in (droppable); kegagalan kirim tidak diantrekan ulang.';
COMMENT ON TABLE public.saipul_chat_sessions IS 'Sesi percakapan chat; id adalah id sesi klien, user_id terisi bila pengguna login.';
COMMENT ON TABLE public.saipul_kb_documents IS 'Dokumen knowledge base yang diindeks dari unggahan pengguna.';
