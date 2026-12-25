-- ==============================================================================
-- SUPABASE SETUP: MODUL MEDIA SOSIAL DINAMIS
-- ==============================================================================
-- Jalankan file ini di Supabase SQL Editor SETELAH:
--   database_supa/supabase-maintenance.sql
--
-- Media sosial dikelola sepenuhnya dari /internal/ctrl-m9x/dashboard
-- (tab "Media Sosial") dan disimpan sebagai satu dokumen JSONB pada
-- public.system_config dengan key 'site_social_links'.
--
-- Tidak ada tabel baru yang dibuat: public.system_config sudah memiliki
--   - policy SELECT publik  ("Anyone can view config")  -> tautan bisa dibaca pengunjung
--   - policy tulis ADMIN    ("Admins can manage config") -> hanya admin yang bisa mengubah
-- Aman dijalankan berulang kali (idempotent).
-- ==============================================================================

INSERT INTO public.system_config (key, value)
VALUES (
  'site_social_links',
  '{
    "updatedAt": "",
    "updatedBy": "seed",
    "links": [
      {
        "id": "soc-github",
        "platform": "github",
        "label": "GitHub",
        "username": "@saipul12c",
        "url": "https://github.com/saipul12c",
        "description": "Open source",
        "enabled": true,
        "order": 0,
        "placements": ["footer", "navbar", "contact", "owner", "portal", "launching"]
      },
      {
        "id": "soc-linkedin",
        "platform": "linkedin",
        "label": "LinkedIn",
        "username": "@syaifulmukmin",
        "url": "https://linkedin.com/in/syaifulmukmin",
        "description": "Profil profesional",
        "enabled": true,
        "order": 1,
        "placements": ["footer", "navbar", "contact", "portal", "launching"]
      },
      {
        "id": "soc-instagram",
        "platform": "instagram",
        "label": "Instagram",
        "username": "@saipul12c",
        "url": "https://instagram.com/saipul12c",
        "description": "Pembaruan harian",
        "enabled": true,
        "order": 2,
        "placements": ["footer", "navbar", "contact", "owner", "portal", "launching"]
      },
      {
        "id": "soc-tiktok",
        "platform": "tiktok",
        "label": "TikTok",
        "username": "@saipul12c",
        "url": "https://www.tiktok.com/@saipul12c",
        "description": "Konten singkat",
        "enabled": true,
        "order": 3,
        "placements": ["footer", "owner", "portal"]
      },
      {
        "id": "soc-threads",
        "platform": "threads",
        "label": "Threads",
        "username": "@saipul12c",
        "url": "https://www.threads.net/@saipul12c",
        "description": "Catatan singkat",
        "enabled": true,
        "order": 4,
        "placements": ["footer", "owner"]
      },
      {
        "id": "soc-whatsapp",
        "platform": "whatsapp",
        "label": "WhatsApp",
        "username": "+62 812-3456-7890",
        "url": "https://wa.me/6281234567890",
        "description": "Chat langsung",
        "enabled": true,
        "order": 5,
        "placements": ["contact", "owner"]
      },
      {
        "id": "soc-email",
        "platform": "email",
        "label": "Email",
        "username": "uju355@gmail.com",
        "url": "mailto:uju355@gmail.com",
        "description": "Email langsung",
        "enabled": true,
        "order": 6,
        "placements": ["contact"]
      },
      {
        "id": "soc-discord",
        "platform": "discord",
        "label": "Discord",
        "username": "Komunitas",
        "url": "https://discord.com",
        "description": "Diskusi komunitas",
        "enabled": true,
        "order": 7,
        "placements": ["footer"]
      },
      {
        "id": "soc-youtube",
        "platform": "youtube",
        "label": "YouTube",
        "username": "@saipul16_",
        "url": "https://youtube.com/@saipul16_",
        "description": "Video dan tutorial",
        "enabled": true,
        "order": 8,
        "placements": ["portal", "launching"]
      },
      {
        "id": "soc-twitter",
        "platform": "twitter",
        "label": "X / Twitter",
        "username": "@saipul16_",
        "url": "https://twitter.com",
        "description": "Info singkat",
        "enabled": true,
        "order": 9,
        "placements": ["navbar", "portal"]
      },
      {
        "id": "soc-telegram",
        "platform": "telegram",
        "label": "Telegram",
        "username": "@saipul16_",
        "url": "https://t.me/saipul16_",
        "description": "Pesan cepat",
        "enabled": true,
        "order": 10,
        "placements": ["portal"]
      },
      {
        "id": "soc-website",
        "platform": "website",
        "label": "Website",
        "username": "syaiful-mukmin.netlify.app",
        "url": "/",
        "description": "Halaman utama",
        "enabled": true,
        "order": 11,
        "placements": ["portal"]
      }
    ]
  }'::jsonb
)
ON CONFLICT (key) DO NOTHING;

-- Verifikasi cepat:
-- SELECT key, jsonb_pretty(value), updated_at
-- FROM public.system_config
-- WHERE key = 'site_social_links';
