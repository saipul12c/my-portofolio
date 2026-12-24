-- ==============================================================================
-- ENHANCEMENT MIGRATION: ENTERPRISE MAINTENANCE CONSOLE
-- ==============================================================================
-- Jalankan file ini di Supabase SQL Editor setelah supabase-maintenance.sql.
-- Aman dijalankan berulang kali (idempotent).
-- Mencakup:
--   1. maintenance_contact_tags      (sinkronisasi tag/arsip/spam pesan kontak)
--   2. maintenance_client_errors     (log error runtime klien terpusat di server)
--   3. maintenance_uptime_checks     (riwayat uptime & latensi otomatis)
--   4. maintenance_analytics_daily   (analitik hit maintenance & kunjungan harian)
--   5. maintenance_incident_notes    (komentar internal & handoff antar admin)
--   6. maintenance_approvals         (Two-Person Rule untuk aksi berisiko tinggi)
--   7. maintenance_admin_sessions    (manajemen sesi aktif & force logout)
--   8. maintenance_auth_attempts     (rate-limit login admin sisi server)
--   9. maintenance_ip_rules          (IP allowlist / blocklist / catatan geo)
--  10. max_uses support pada maintenance_bypass_token_usage
-- ==============================================================================

-- Helper cek role admin (reusable di policy)
CREATE OR REPLACE FUNCTION public.is_maintenance_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (
    (
      UPPER(COALESCE((select auth.jwt()) -> 'app_metadata' ->> 'role', '')) IN ('ADMIN', 'SUPER_ADMIN')
      OR EXISTS (
        SELECT 1 FROM public.users me
        WHERE me.id = (select auth.uid())
          AND UPPER(me.role) IN ('ADMIN', 'SUPER_ADMIN')
      )
    )
    -- Bila user memiliki faktor MFA terverifikasi, sesi wajib sudah aal2.
    -- Tanpa ini, sesi password-saja (aal1) tetap lolos semua policy admin.
    AND (
      NOT EXISTS (
        SELECT 1 FROM auth.mfa_factors f
        WHERE f.user_id = (select auth.uid()) AND f.status = 'verified'
      )
      OR COALESCE((select auth.jwt()) ->> 'aal', 'aal1') = 'aal2'
    )
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_maintenance_admin() TO anon, authenticated, service_role;

-- 1. Sinkronisasi Tag Pesan Kontak lintas perangkat
CREATE TABLE IF NOT EXISTS public.maintenance_contact_tags (
  contact_key TEXT PRIMARY KEY,
  tags TEXT[] NOT NULL DEFAULT '{}'::text[],
  status TEXT NOT NULL DEFAULT 'open',
  internal_note TEXT NOT NULL DEFAULT '',
  updated_by TEXT NOT NULL DEFAULT 'Admin',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.maintenance_contact_tags ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage contact tags" ON public.maintenance_contact_tags;
CREATE POLICY "Admins manage contact tags"
  ON public.maintenance_contact_tags
  FOR ALL
  TO authenticated
  USING (public.is_maintenance_admin())
  WITH CHECK (public.is_maintenance_admin());

REVOKE ALL ON public.maintenance_contact_tags FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.maintenance_contact_tags TO authenticated;
GRANT ALL ON public.maintenance_contact_tags TO service_role;

-- 2. Log Error Runtime Klien terpusat di server
CREATE TABLE IF NOT EXISTS public.maintenance_client_errors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message TEXT NOT NULL,
  stack TEXT NOT NULL DEFAULT '',
  path TEXT NOT NULL DEFAULT '/',
  source TEXT NOT NULL DEFAULT 'GlobalErrorBoundary',
  user_agent TEXT NOT NULL DEFAULT '',
  severity TEXT NOT NULL DEFAULT 'error',
  resolved BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_maint_client_errors_created_at
  ON public.maintenance_client_errors(created_at DESC);

ALTER TABLE public.maintenance_client_errors ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can insert client error" ON public.maintenance_client_errors;
CREATE POLICY "Anyone can insert client error"
  ON public.maintenance_client_errors
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    char_length(message) > 0 AND char_length(message) <= 1000
    AND char_length(stack) <= 5000 AND char_length(path) <= 500
    AND char_length(user_agent) <= 500
  );

DROP POLICY IF EXISTS "Admins manage client errors" ON public.maintenance_client_errors;
CREATE POLICY "Admins manage client errors"
  ON public.maintenance_client_errors
  FOR SELECT
  TO authenticated
  USING (public.is_maintenance_admin());

DROP POLICY IF EXISTS "Admins update client errors" ON public.maintenance_client_errors;
CREATE POLICY "Admins update client errors"
  ON public.maintenance_client_errors
  FOR UPDATE
  TO authenticated
  USING (public.is_maintenance_admin())
  WITH CHECK (public.is_maintenance_admin());

DROP POLICY IF EXISTS "Admins delete client errors" ON public.maintenance_client_errors;
CREATE POLICY "Admins delete client errors"
  ON public.maintenance_client_errors
  FOR DELETE
  TO authenticated
  USING (public.is_maintenance_admin());

GRANT INSERT ON public.maintenance_client_errors TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.maintenance_client_errors TO authenticated;
GRANT ALL ON public.maintenance_client_errors TO service_role;

-- 3. Riwayat Uptime & Latensi Otomatis
CREATE TABLE IF NOT EXISTS public.maintenance_uptime_checks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_id TEXT NOT NULL,
  target_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ok',
  latency_ms INTEGER,
  http_status INTEGER,
  detail TEXT NOT NULL DEFAULT '',
  checked_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_maint_uptime_checked_at
  ON public.maintenance_uptime_checks(checked_at DESC);

ALTER TABLE public.maintenance_uptime_checks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage uptime checks" ON public.maintenance_uptime_checks;
CREATE POLICY "Admins manage uptime checks"
  ON public.maintenance_uptime_checks
  FOR ALL
  TO authenticated
  USING (public.is_maintenance_admin())
  WITH CHECK (public.is_maintenance_admin());

REVOKE ALL ON public.maintenance_uptime_checks FROM anon;
GRANT SELECT, INSERT, DELETE ON public.maintenance_uptime_checks TO authenticated;
GRANT ALL ON public.maintenance_uptime_checks TO service_role;

-- 4. Analitik Harian (Kunjungan / Hit Maintenance / Bypass)
CREATE TABLE IF NOT EXISTS public.maintenance_analytics_daily (
  day DATE NOT NULL,
  path TEXT NOT NULL DEFAULT '/',
  blocked_hits BIGINT NOT NULL DEFAULT 0,
  bypass_hits BIGINT NOT NULL DEFAULT 0,
  admin_bypass_hits BIGINT NOT NULL DEFAULT 0,
  page_views BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  PRIMARY KEY (day, path)
);

ALTER TABLE public.maintenance_analytics_daily ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins view analytics" ON public.maintenance_analytics_daily;
CREATE POLICY "Admins view analytics"
  ON public.maintenance_analytics_daily
  FOR SELECT
  TO authenticated
  USING (public.is_maintenance_admin());

CREATE OR REPLACE FUNCTION public.increment_maintenance_analytics(
  p_path TEXT,
  p_kind TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_path TEXT := LEFT(COALESCE(NULLIF(trim(p_path), ''), '/'), 200);
  v_day DATE := (timezone('utc'::text, now()))::date;
BEGIN
  IF p_kind NOT IN ('blocked', 'bypass', 'adminBypass', 'view') THEN
    RAISE EXCEPTION 'invalid analytics kind';
  END IF;

  INSERT INTO public.maintenance_analytics_daily (day, path, blocked_hits, bypass_hits, admin_bypass_hits, page_views)
  VALUES (
    v_day,
    v_path,
    CASE WHEN p_kind = 'blocked' THEN 1 ELSE 0 END,
    CASE WHEN p_kind = 'bypass' THEN 1 ELSE 0 END,
    CASE WHEN p_kind = 'adminBypass' THEN 1 ELSE 0 END,
    CASE WHEN p_kind = 'view' THEN 1 ELSE 0 END
  )
  ON CONFLICT (day, path) DO UPDATE SET
    blocked_hits = public.maintenance_analytics_daily.blocked_hits + CASE WHEN p_kind = 'blocked' THEN 1 ELSE 0 END,
    bypass_hits = public.maintenance_analytics_daily.bypass_hits + CASE WHEN p_kind = 'bypass' THEN 1 ELSE 0 END,
    admin_bypass_hits = public.maintenance_analytics_daily.admin_bypass_hits + CASE WHEN p_kind = 'adminBypass' THEN 1 ELSE 0 END,
    page_views = public.maintenance_analytics_daily.page_views + CASE WHEN p_kind = 'view' THEN 1 ELSE 0 END,
    updated_at = timezone('utc'::text, now());
END;
$$;

GRANT EXECUTE ON FUNCTION public.increment_maintenance_analytics(TEXT, TEXT) TO anon, authenticated;
GRANT SELECT ON public.maintenance_analytics_daily TO authenticated;
GRANT ALL ON public.maintenance_analytics_daily TO service_role;

-- 5. Komentar Internal / Catatan Handoff Insiden & Log
CREATE TABLE IF NOT EXISTS public.maintenance_incident_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ref_type TEXT NOT NULL DEFAULT 'incident', -- 'incident' | 'log' | 'handoff'
  ref_id TEXT NOT NULL DEFAULT 'active',
  author_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL DEFAULT 'Admin',
  note TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_maint_incident_notes_created_at
  ON public.maintenance_incident_notes(created_at DESC);

ALTER TABLE public.maintenance_incident_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage incident notes" ON public.maintenance_incident_notes;
CREATE POLICY "Admins manage incident notes"
  ON public.maintenance_incident_notes
  FOR ALL
  TO authenticated
  USING (public.is_maintenance_admin())
  WITH CHECK (public.is_maintenance_admin());

REVOKE ALL ON public.maintenance_incident_notes FROM anon;
GRANT SELECT, INSERT, DELETE ON public.maintenance_incident_notes TO authenticated;
GRANT ALL ON public.maintenance_incident_notes TO service_role;

-- 6. Two-Person Approval Workflow (Aksi Berisiko Tinggi)
CREATE TABLE IF NOT EXISTS public.maintenance_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  action TEXT NOT NULL,
  scope TEXT NOT NULL DEFAULT 'global',
  title TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending', -- 'pending' | 'approved' | 'rejected'
  requested_by_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  requested_by_name TEXT NOT NULL DEFAULT 'Admin',
  reviewed_by_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_by_name TEXT NOT NULL DEFAULT '',
  review_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  reviewed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_maint_approvals_created_at
  ON public.maintenance_approvals(created_at DESC);

ALTER TABLE public.maintenance_approvals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage approvals" ON public.maintenance_approvals;
DROP POLICY IF EXISTS "Admins view approvals" ON public.maintenance_approvals;
CREATE POLICY "Admins view approvals"
  ON public.maintenance_approvals FOR SELECT
  TO authenticated
  USING (public.is_maintenance_admin());

DROP POLICY IF EXISTS "Admins create approvals" ON public.maintenance_approvals;
CREATE POLICY "Admins create approvals"
  ON public.maintenance_approvals FOR INSERT
  TO authenticated
  WITH CHECK (public.is_maintenance_admin());

-- Two-person rule ditegakkan server: pengaju tidak boleh mengubah (termasuk
-- menyetujui) permintaannya sendiri.
DROP POLICY IF EXISTS "Non-requester admins review approvals" ON public.maintenance_approvals;
CREATE POLICY "Non-requester admins review approvals"
  ON public.maintenance_approvals FOR UPDATE
  TO authenticated
  USING (
    public.is_maintenance_admin()
    AND (select auth.uid()) IS DISTINCT FROM requested_by_id
  )
  WITH CHECK (
    public.is_maintenance_admin()
    AND (select auth.uid()) IS DISTINCT FROM requested_by_id
  );

DROP POLICY IF EXISTS "Admins delete approvals" ON public.maintenance_approvals;
CREATE POLICY "Admins delete approvals"
  ON public.maintenance_approvals FOR DELETE
  TO authenticated
  USING (public.is_maintenance_admin());

REVOKE ALL ON public.maintenance_approvals FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.maintenance_approvals TO authenticated;
GRANT ALL ON public.maintenance_approvals TO service_role;

-- 7. Manajemen Sesi Aktif Konsol Admin (Force Logout perangkat lain)
CREATE TABLE IF NOT EXISTS public.maintenance_admin_sessions (
  session_id TEXT PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  user_email TEXT NOT NULL DEFAULT '',
  user_name TEXT NOT NULL DEFAULT 'Admin',
  user_role TEXT NOT NULL DEFAULT 'ADMIN',
  device_label TEXT NOT NULL DEFAULT 'Browser',
  revoked BOOLEAN NOT NULL DEFAULT false,
  revoked_by TEXT NOT NULL DEFAULT '',
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.maintenance_admin_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage admin sessions" ON public.maintenance_admin_sessions;
CREATE POLICY "Admins manage admin sessions"
  ON public.maintenance_admin_sessions
  FOR ALL
  TO authenticated
  USING (public.is_maintenance_admin())
  WITH CHECK (public.is_maintenance_admin());

REVOKE ALL ON public.maintenance_admin_sessions FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.maintenance_admin_sessions TO authenticated;
GRANT ALL ON public.maintenance_admin_sessions TO service_role;

-- 8. Rate-Limit Brute Force Login Admin di Sisi Server
CREATE TABLE IF NOT EXISTS public.maintenance_auth_attempts (
  identifier TEXT PRIMARY KEY,
  failed_count INTEGER NOT NULL DEFAULT 0,
  lock_until TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.maintenance_auth_attempts ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.check_admin_login_rate_limit(p_identifier TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id TEXT := LOWER(LEFT(COALESCE(trim(p_identifier), 'unknown'), 200));
  v_row public.maintenance_auth_attempts%ROWTYPE;
BEGIN
  SELECT * INTO v_row FROM public.maintenance_auth_attempts WHERE identifier = v_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('isLocked', false, 'count', 0, 'remainingSeconds', 0);
  END IF;

  IF v_row.lock_until IS NOT NULL AND v_row.lock_until > now() THEN
    RETURN jsonb_build_object(
      'isLocked', true,
      'count', v_row.failed_count,
      'remainingSeconds', GREATEST(1, CEIL(EXTRACT(EPOCH FROM (v_row.lock_until - now())))::int)
    );
  END IF;

  IF v_row.lock_until IS NOT NULL AND v_row.lock_until <= now() THEN
    DELETE FROM public.maintenance_auth_attempts WHERE identifier = v_id;
    RETURN jsonb_build_object('isLocked', false, 'count', 0, 'remainingSeconds', 0);
  END IF;

  RETURN jsonb_build_object('isLocked', false, 'count', v_row.failed_count, 'remainingSeconds', 0);
END;
$$;

CREATE OR REPLACE FUNCTION public.record_admin_login_attempt(
  p_identifier TEXT,
  p_success BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id TEXT := LOWER(LEFT(COALESCE(trim(p_identifier), 'unknown'), 200));
  v_count INTEGER;
  v_lock TIMESTAMPTZ := NULL;
BEGIN
  IF p_success THEN
    -- Reset hanya boleh dilakukan sesi terautentikasi pemilik identifier.
    -- Tanpa cek ini, siapa pun (anon) bisa menghapus counter untuk brute-force
    -- tanpa batas. Sesi admin valid selalu memiliki email pada JWT.
    IF (select auth.uid()) IS NULL
       OR LOWER(COALESCE((select auth.jwt()) ->> 'email', '')) <> v_id THEN
      RETURN jsonb_build_object('isLocked', false, 'count', 0, 'remainingSeconds', 0);
    END IF;
    DELETE FROM public.maintenance_auth_attempts WHERE identifier = v_id;
    RETURN jsonb_build_object('isLocked', false, 'count', 0, 'remainingSeconds', 0);
  END IF;

  -- Gagal: naikkan counter HANYA bila belum terkunci; lock yang berjalan
  -- tidak boleh diperpanjang oleh panggilan berulang dari penyerang.
  INSERT INTO public.maintenance_auth_attempts (identifier, failed_count, lock_until, updated_at)
  VALUES (v_id, 1, NULL, now())
  ON CONFLICT (identifier) DO UPDATE SET
    failed_count = CASE
      WHEN public.maintenance_auth_attempts.lock_until IS NOT NULL
       AND public.maintenance_auth_attempts.lock_until > now()
      THEN public.maintenance_auth_attempts.failed_count
      ELSE public.maintenance_auth_attempts.failed_count + 1
    END,
    lock_until = CASE
      WHEN public.maintenance_auth_attempts.lock_until IS NOT NULL
       AND public.maintenance_auth_attempts.lock_until > now()
      THEN public.maintenance_auth_attempts.lock_until
      WHEN public.maintenance_auth_attempts.failed_count + 1 >= 5
      THEN now() + interval '60 seconds'
      ELSE public.maintenance_auth_attempts.lock_until
    END,
    updated_at = now()
  RETURNING failed_count, lock_until INTO v_count, v_lock;

  IF v_lock IS NOT NULL AND v_lock > now() THEN
    RETURN jsonb_build_object(
      'isLocked', true,
      'count', v_count,
      'remainingSeconds', GREATEST(1, CEIL(EXTRACT(EPOCH FROM (v_lock - now())))::int)
    );
  END IF;

  RETURN jsonb_build_object('isLocked', false, 'count', v_count, 'remainingSeconds', 0);
END;
$$;

GRANT EXECUTE ON FUNCTION public.check_admin_login_rate_limit(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_admin_login_attempt(TEXT, BOOLEAN) TO anon, authenticated;
GRANT ALL ON public.maintenance_auth_attempts TO service_role;

-- 9. IP Allowlist / Blocklist & Geo Notes
CREATE TABLE IF NOT EXISTS public.maintenance_ip_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_type TEXT NOT NULL DEFAULT 'allow', -- 'allow' | 'block' | 'geo_block'
  value TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  enabled BOOLEAN NOT NULL DEFAULT true,
  created_by TEXT NOT NULL DEFAULT 'Admin',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.maintenance_ip_rules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage ip rules" ON public.maintenance_ip_rules;
CREATE POLICY "Admins manage ip rules"
  ON public.maintenance_ip_rules
  FOR ALL
  TO authenticated
  USING (public.is_maintenance_admin())
  WITH CHECK (public.is_maintenance_admin());

REVOKE ALL ON public.maintenance_ip_rules FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.maintenance_ip_rules TO authenticated;
GRANT ALL ON public.maintenance_ip_rules TO service_role;

-- 10. Kuota max_uses pada Bypass Token
ALTER TABLE public.maintenance_bypass_token_usage
  ADD COLUMN IF NOT EXISTS max_uses INTEGER;

CREATE OR REPLACE FUNCTION public.try_consume_bypass_token(
  p_token_id TEXT,
  p_max_uses INTEGER DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_usage BIGINT;
  v_stored_max INTEGER;
  v_effective_max INTEGER;
BEGIN
  IF p_token_id IS NULL OR length(trim(p_token_id)) = 0 THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'invalid_token');
  END IF;

  INSERT INTO public.maintenance_bypass_token_usage (token_id, usage_count, max_uses, last_used_at)
  VALUES (trim(p_token_id), 0, p_max_uses, now())
  ON CONFLICT (token_id) DO NOTHING;

  SELECT usage_count, max_uses INTO v_usage, v_stored_max
    FROM public.maintenance_bypass_token_usage
    WHERE token_id = trim(p_token_id)
    FOR UPDATE;

  -- Kuota efektif: parameter p_max_uses bila ada, jika tidak pakai yang tersimpan.
  -- (Sebelumnya caller yang mengirim NULL mengabaikan kuota yang sudah tersimpan.)
  v_effective_max := COALESCE(NULLIF(p_max_uses, 0), v_stored_max);
  IF v_effective_max IS NOT NULL AND v_effective_max > 0 AND v_usage >= v_effective_max THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'quota_exceeded', 'usageCount', v_usage, 'maxUses', v_effective_max);
  END IF;

  UPDATE public.maintenance_bypass_token_usage
    SET usage_count = usage_count + 1,
        max_uses = COALESCE(p_max_uses, max_uses),
        last_used_at = now()
    WHERE token_id = trim(p_token_id)
    RETURNING usage_count INTO v_usage;

  RETURN jsonb_build_object('allowed', true, 'usageCount', v_usage, 'maxUses', v_effective_max);
END;
$$;

GRANT EXECUTE ON FUNCTION public.try_consume_bypass_token(TEXT, INTEGER) TO anon, authenticated;

-- ==============================================================================
-- SELESAI
-- ==============================================================================
