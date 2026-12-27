-- ==============================================================================
-- SUPABASE SETUP: KONTEN DINAMIS HALAMAN PRIVASI & KEAMANAN
-- ==============================================================================
-- Jalankan file ini di Supabase SQL Editor SETELAH:
--   database_supa/supabase-maintenance.sql
--
-- Halaman /live-cs/privacy dan /live-cs/security dikelola dari
-- /internal/ctrl-m9x/dashboard (tab "Privasi & Keamanan") dan disimpan
-- sebagai satu dokumen JSONB pada public.system_config dengan key
-- 'site_live_cs_content'.
--
-- Seed di bawah sengaja berupa {} kosong: aplikasi menimpa kekosongan itu
-- dengan konten bawaan src/data/liveCsContentDefaults.js, jadi halaman tetap
-- tampil persis seperti sebelumnya sebelum admin pertama kali menyimpan.
-- Setelah admin menekan "Simpan ke Database", dokumen penuh (teks, kartu,
-- matriks, pilar) menggantikan {} ini.
--
-- Tidak ada tabel baru yang dibuat: public.system_config sudah memiliki
--   - policy SELECT publik  ("Anyone can view config")  -> konten bisa dibaca pengunjung
--   - policy tulis ADMIN    ("Admins can manage config") -> hanya admin yang bisa mengubah
-- Aman dijalankan berulang kali (idempotent).
-- ==============================================================================

INSERT INTO public.system_config (key, value)
VALUES (
  'site_live_cs_content',
  '{}'::jsonb
)
ON CONFLICT (key) DO NOTHING;

-- Verifikasi cepat:
-- SELECT key, jsonb_pretty(value), updated_at
-- FROM public.system_config
-- WHERE key = 'site_live_cs_content';
