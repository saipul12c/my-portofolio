# Blog Control Hub - `/blog-admin/dashboard`

Dashboard manajemen blog dengan 11 tab: Ringkasan, Artikel, Kalender & Jadwal, Media, Komentar, Kategori & Tagar, Penulis, Analitik, Newsletter & RSS, Manajemen Data, dan Pengaturan.

## Kredensial Login (Mode DEV)

| Parameter | Nilai Default | Keterangan |
| --- | --- | --- |
| Username | `admin` | Bisa diubah di tab Pengaturan |
| Email | `admin@blog.id` | Bisa diubah di tab Pengaturan |
| Password | `admin123` | Bisa diubah di tab Pengaturan |
| Secret PIN | `2026` | Opsi login cepat 4-digit tanpa password panjang |
| Sesi Login | 14 Hari (Remember Me) | Tersimpan aman di storage sesi admin blog |

Kredensial ini hanya aktif di lingkungan pengembangan (`import.meta.env.DEV`). Di production, login memakai Supabase Auth dengan role `ADMIN` / `SUPER_ADMIN`.

## Deep Link (State di URL)

- `?tab=<nama-tab>` - membuka tab tertentu langsung (mis. `/blog-admin/dashboard?tab=comments`). Refresh, tombol back/forward, dan berbagi tautan tetap bekerja.
- `?edit=<id-atau-slug>` - membuka editor artikel tertentu langsung.

## Sampah & Undo

- Hapus artikel (satuan atau massal) memindahkannya ke **Sampah**, bukan menghapus permanen.
- Toast setelah hapus menyediakan tombol **Urungkan**.
- Tab Artikel → filter **Sampah** untuk memulihkan atau menghapus permanen.

## Log Audit & Cadangan Otomatis

- Setiap aksi admin (buat/ubah/hapus/pulihkan artikel, moderasi komentar, auto-publish, logout, dll.) dicatat di **Log Aktivitas** (tab Manajemen Data), maksimal 300 entri, bisa diekspor CSV.
- **Cadangan otomatis harian** dibuat sekali sehari saat dashboard dibuka (7 snapshot terakhir, bisa diunduh dari tab Manajemen Data).

## Newsletter (EmailJS)

Isi `.env` untuk mengaktifkan pengiriman email sungguhan:

```
VITE_EMAILJS_SERVICE_ID=<service-id>
VITE_EMAILJS_NEWSLETTER_TEMPLATE_ID=<template-id>   # fallback: VITE_EMAILJS_TEMPLATE_ID
VITE_EMAILJS_PUBLIC_KEY=<public-key>
```

Template EmailJS perlu mendukung variabel: `to_email`, `to_name`, `subject`, `preview_text`, `message`.

Tanpa konfigurasi ini, kampanye newsletter tetap tersimpan tetapi berstatus **queued** (antrean) - bukan "terkirim".

## Migrasi Supabase

Jalankan SQL berikut agar sinkronisasi cloud untuk fitur baru aktif:

- `database_supa/blog_sql/09_blog_dashboard_extensions.sql`
- `database_supa/blog_sql/10_blog_admin_audit_and_newsletter.sql` (tabel `blog_audit_logs` + status kampanye newsletter)
