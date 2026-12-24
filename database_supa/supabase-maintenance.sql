-- ==============================================================================
-- 🛠️ SUPABASE SCHEMA & REALTIME SETUP: MODUL MAINTENANCE TERPUSAT
-- ==============================================================================
-- Jalankan file ini di Supabase SQL Editor.
-- Aman dijalankan berulang kali (idempotent) dan kompatibel dengan
-- database_supa/supabase-Live-diskusi.sql.
-- ==============================================================================

-- 1. Pastikan tabel public.system_config tersedia
CREATE TABLE IF NOT EXISTS public.system_config (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.system_config ENABLE ROW LEVEL SECURITY;

-- Helper admin bersama: role ADMIN/SUPER_ADMIN DAN (tanpa faktor MFA terverifikasi ATAU sesi sudah aal2)
CREATE OR REPLACE FUNCTION public.is_maintenance_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (
    UPPER(COALESCE((select auth.jwt()) -> 'app_metadata' ->> 'role', '')) IN ('ADMIN', 'SUPER_ADMIN')
    OR EXISTS (
      SELECT 1 FROM public.users me
      WHERE me.id = (select auth.uid())
        AND UPPER(me.role) IN ('ADMIN', 'SUPER_ADMIN')
    )
  )
  AND (
    NOT EXISTS (
      SELECT 1 FROM auth.mfa_factors f
      WHERE f.user_id = (select auth.uid()) AND f.status = 'verified'
    )
    OR COALESCE((select auth.jwt()) ->> 'aal', 'aal1') = 'aal2'
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_maintenance_admin() TO anon, authenticated, service_role;

-- Policy baca publik agar seluruh pengunjung dapat memeriksa status maintenance
DROP POLICY IF EXISTS "Anyone can view config" ON public.system_config;
CREATE POLICY "Anyone can view config"
  ON public.system_config
  FOR SELECT
  USING (true);

-- Policy tulis hanya untuk ADMIN dan SUPER_ADMIN
DROP POLICY IF EXISTS "Admins can manage config" ON public.system_config;
CREATE POLICY "Admins can manage config"
  ON public.system_config
  FOR ALL
  TO authenticated
  USING (
    (select public.is_maintenance_admin())
  )
  WITH CHECK (
    (select public.is_maintenance_admin())
  );

-- Explicit GRANTs (Standar Supabase Data API)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.system_config TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.system_config TO authenticated;
GRANT ALL ON public.system_config TO service_role;

-- 2. Seed konfigurasi awal site_maintenance (tidak menimpa jika sudah ada)
INSERT INTO public.system_config (key, value)
VALUES (
  'site_maintenance',
  '{
    "globalEnabled": false,
    "pageOverrides": {},
    "pageNotes": {},
    "pageConfigs": {},
    "customPaths": [],
    "bypassPaths": [],
    "customPlaybooks": [],
    "showCustomPathsOnStatus": true,
    "currentIncidentReason": "",
    "incidentHistory": [],
    "helpButtonMaintenance": false,
    "chatbotEnabled": true,
    "roomDiscussionEnabled": true,
    "allowAdminBypass": true,
    "bypassRoles": ["ADMIN", "SUPER_ADMIN"],
    "bypassTokens": [],
    "readOnlyControls": {
      "contactFormDisabled": false,
      "blogCommentsDisabled": false,
      "authRegistrationDisabled": false,
      "authLoginDisabled": false
    },
    "launchGuardConfig": {
      "enabled": false,
      "launchDate": "",
      "allowBypassForAdmin": true
    },
    "autoSchedule": {
      "autoActivate": false,
      "autoExpire": false,
      "preWarningMinutes": 30
    },
    "scheduledWindows": [],
    "announcement": {
      "enabled": false,
      "type": "info",
      "title": "",
      "message": "",
      "targetTime": ""
    },
    "recoveryMessage": "Semua halaman dan layanan telah selesai perawatan dan kembali normal.",
    "statusPageEnabled": true,
    "theme": "teal",
    "iconName": "Wrench",
    "showBadge": true,
    "showAnimatedBg": true,
    "progressSteps": [],
    "ctaLinks": [],
    "configVersion": 1,
    "title": "Situs Sedang Dalam Perawatan",
    "description": "Kami sedang memperbarui sistem agar lebih cepat, aman, dan nyaman untuk semua pengunjung 🌍 Terima kasih sudah menunggu dengan sabar 🙏",
    "startedAt": "",
    "targetTime": "",
    "footerNote": "Kami berusaha agar semuanya siap sebelum kamu sempat refill kopi ☕",
    "contactEmail": "",
    "showHomeButton": true,
    "showProgressBar": true,
    "showCountdown": true,
    "messages": [
      "Memeriksa koneksi jaringan...",
      "Mengatur ulang pengaturan sistem...",
      "Memperbarui fitur agar lebih cepat...",
      "Memastikan data tetap aman...",
      "Menjalankan pemeriksaan server...",
      "Menyesuaikan performa aplikasi...",
      "Hampir selesai, tinggal sentuhan akhir... ✨"
    ],
    "updatedAt": "",
    "updatedBy": ""
  }'::jsonb
)
ON CONFLICT (key) DO NOTHING;

-- Pastikan key maintenance_mode (untuk Live Discussion) juga tersedia
INSERT INTO public.system_config (key, value)
VALUES ('maintenance_mode', 'false'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- 3. Tabel Log Aktivitas Maintenance (Audit Trail & Snapshot Rollback khusus Dashboard Maintenance)
CREATE TABLE IF NOT EXISTS public.maintenance_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  admin_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  admin_name TEXT NOT NULL DEFAULT 'Admin',
  action TEXT NOT NULL,
  scope TEXT NOT NULL DEFAULT 'site',
  details JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_maintenance_logs_created_at
  ON public.maintenance_logs(created_at DESC);

ALTER TABLE public.maintenance_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can view maintenance logs" ON public.maintenance_logs;
CREATE POLICY "Admins can view maintenance logs"
  ON public.maintenance_logs
  FOR SELECT
  TO authenticated
  USING (
    (select public.is_maintenance_admin())
  );

DROP POLICY IF EXISTS "Admins can insert maintenance logs" ON public.maintenance_logs;
CREATE POLICY "Admins can insert maintenance logs"
  ON public.maintenance_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (select public.is_maintenance_admin())
  );

DROP POLICY IF EXISTS "Admins can delete maintenance logs" ON public.maintenance_logs;
CREATE POLICY "Admins can delete maintenance logs"
  ON public.maintenance_logs
  FOR DELETE
  TO authenticated
  USING (
    (select public.is_maintenance_admin())
  );

GRANT SELECT, INSERT, DELETE ON public.maintenance_logs TO authenticated;
GRANT ALL ON public.maintenance_logs TO service_role;

-- 3b. Tabel Konfigurasi Privat Admin (Webhook URL & pengaturan sensitif — TIDAK dapat dibaca anon/publik)
CREATE TABLE IF NOT EXISTS public.maintenance_private_config (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by TEXT DEFAULT '',
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.maintenance_private_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can manage private maintenance config" ON public.maintenance_private_config;
CREATE POLICY "Admins can manage private maintenance config"
  ON public.maintenance_private_config
  FOR ALL
  TO authenticated
  USING (
    (select public.is_maintenance_admin())
  )
  WITH CHECK (
    (select public.is_maintenance_admin())
  );

REVOKE ALL ON public.maintenance_private_config FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.maintenance_private_config TO authenticated;
GRANT ALL ON public.maintenance_private_config TO service_role;

-- 3b. Penghitung pemakaian Bypass Token (dipakai src/pages/admin/maintenance/components/AccessBypassTab.jsx)
--     Disimpan di tabel terpisah agar update metrik tidak memicu realtime pada public.system_config.
CREATE TABLE IF NOT EXISTS public.maintenance_bypass_token_usage (
  token_id TEXT PRIMARY KEY,
  usage_count BIGINT NOT NULL DEFAULT 0,
  last_used_at TIMESTAMPTZ
);

ALTER TABLE public.maintenance_bypass_token_usage ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.increment_bypass_token_usage(token_id TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF token_id IS NULL OR length(trim(token_id)) = 0 THEN
    RETURN;
  END IF;

  INSERT INTO public.maintenance_bypass_token_usage (token_id, usage_count, last_used_at)
  VALUES (trim(token_id), 1, now())
  ON CONFLICT (token_id) DO UPDATE
    SET usage_count = public.maintenance_bypass_token_usage.usage_count + 1,
        last_used_at = now();
END;
$$;

CREATE OR REPLACE FUNCTION public.get_bypass_token_usage()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Hanya admin maintenance yang boleh melihat agregat ini (sebelumnya semua
  -- user terautentikasi, termasuk akun Live Discussion biasa, bisa meng-enumerasi).
  IF NOT public.is_maintenance_admin() THEN
    RETURN '{}'::jsonb;
  END IF;

  RETURN (
    SELECT COALESCE(
      jsonb_object_agg(
        token_id,
        jsonb_build_object('usageCount', usage_count, 'lastUsedAt', last_used_at)
      ),
      '{}'::jsonb
    )
    FROM public.maintenance_bypass_token_usage
  );
END;
$$;

REVOKE ALL ON FUNCTION public.increment_bypass_token_usage(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_bypass_token_usage() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_bypass_token_usage(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_bypass_token_usage() TO authenticated;
GRANT ALL ON public.maintenance_bypass_token_usage TO service_role;

-- 4. Aktifkan Supabase Realtime pada public.system_config
--    Agar perubahan status di Dashboard Maintenance langsung sinkron otomatis ke semua halaman pengunjung!
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'system_config'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.system_config;
  END IF;
EXCEPTION
  WHEN duplicate_object OR undefined_object THEN NULL;
END $$;

-- ==============================================================================
-- SELESAI
-- ==============================================================================
