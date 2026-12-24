-- ==============================================================================
-- 📣 SUPABASE SETUP: MODUL IKLAN / SPONSOR (HOUSE ADS)
-- ==============================================================================
-- Jalankan file ini di Supabase SQL Editor SETELAH:
--   database_supa/supabase-maintenance.sql
--
-- Iklan dikelola sepenuhnya dari /internal/ctrl-m9x/dashboard
-- (tab "Iklan & Sponsor") dan disimpan sebagai satu dokumen JSONB pada
-- public.system_config dengan key 'site_ads_config'.
-- Placement chatbot-inline & live-sidebar ber-default nonaktif: aktifkan
-- dari dashboard bila ingin iklan kontekstual SaipulAI / sponsor sidebar.
-- Field opsional per iklan: tags[], intents[], excludeIntents[].
--
-- Tidak ada tabel baru yang dibuat: public.system_config sudah memiliki
--   - policy SELECT publik  ("Anyone can view config")  -> iklan bisa dibaca pengunjung
--   - policy tulis ADMIN    ("Admins can manage config") -> hanya admin yang bisa mengubah
-- Aman dijalankan berulang kali (idempotent).
-- ==============================================================================

INSERT INTO public.system_config (key, value)
VALUES (
  'site_ads_config',
  '{
    "enabled": true,
    "dismissible": true,
    "label": "Iklan",
    "placements": {},
    "ads": []
  }'::jsonb
)
ON CONFLICT (key) DO NOTHING;

-- Verifikasi cepat:
-- SELECT key, jsonb_pretty(value), updated_at
-- FROM public.system_config
-- WHERE key = 'site_ads_config';
