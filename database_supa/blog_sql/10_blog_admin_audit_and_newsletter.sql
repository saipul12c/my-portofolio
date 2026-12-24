-- ============================================================================
-- 10_blog_admin_audit_and_newsletter.sql
-- 1. Tabel blog_audit_logs: jejak audit aktivitas admin (siapa, apa, kapan)
-- 2. Perluasan status kampanye newsletter (queued / partial / failed)
-- Jalankan setelah 09_blog_dashboard_extensions.sql.
-- ============================================================================

-- 1. Jejak Audit Admin Blog
CREATE TABLE IF NOT EXISTS public.blog_audit_logs (
  id BIGSERIAL PRIMARY KEY,
  action TEXT NOT NULL,
  target_type TEXT DEFAULT '',
  target_id TEXT DEFAULT '',
  label TEXT DEFAULT '',
  details TEXT DEFAULT '',
  actor TEXT DEFAULT '',
  actor_role TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_blog_audit_created ON public.blog_audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_blog_audit_action ON public.blog_audit_logs (action);

ALTER TABLE public.blog_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Blog admins can read audit logs" ON public.blog_audit_logs;
CREATE POLICY "Blog admins can read audit logs"
  ON public.blog_audit_logs FOR SELECT
  TO authenticated
  USING ((select public.is_blog_admin()));

DROP POLICY IF EXISTS "Blog admins can insert audit logs" ON public.blog_audit_logs;
CREATE POLICY "Blog admins can insert audit logs"
  ON public.blog_audit_logs FOR INSERT
  TO authenticated
  WITH CHECK ((select public.is_blog_admin()));

-- Anti-palsu: actor dan created_at selalu diambil dari sesi server,
-- mengabaikan nilai dari klien (admin tidak bisa memundurkan/meniru jejak).
CREATE OR REPLACE FUNCTION public.blog_audit_logs_force_server_actor()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.actor := COALESCE(NULLIF((select auth.jwt()) ->> 'email', ''), NEW.actor, '');
  NEW.created_at := timezone('utc'::text, now());
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_blog_audit_logs_force_actor ON public.blog_audit_logs;
CREATE TRIGGER trg_blog_audit_logs_force_actor
  BEFORE INSERT ON public.blog_audit_logs
  FOR EACH ROW EXECUTE PROCEDURE public.blog_audit_logs_force_server_actor();

-- 2. Status kampanye newsletter yang lebih jujur:
--    queued  = kampanye tersimpan, email belum dikirim
--    sent    = semua email terkirim
--    partial = sebagian terkirim
--    failed  = semua gagal
ALTER TABLE public.blog_newsletter_campaigns
  DROP CONSTRAINT IF EXISTS blog_newsletter_campaigns_status_check;

ALTER TABLE public.blog_newsletter_campaigns
  ADD CONSTRAINT blog_newsletter_campaigns_status_check
  CHECK (status IN ('draft', 'queued', 'sent', 'partial', 'failed'));
