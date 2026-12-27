/**
 * Konten bawaan (default) halaman publik /live-cs/privacy dan /live-cs/security.
 *
 * File ini adalah sumber fallback: bila Supabase (key 'site_live_cs_content'
 * pada public.system_config) belum terisi, kedua halaman tetap tampil persis
 * seperti konten di bawah ini. Admin dapat mengedit konten dari dashboard
 * dashboard admin maintenance (tab "Privasi & Keamanan") — perubahan disimpan
 * lewat src/services/liveCsContentService.js dan ditimpa di atas default ini.
 *
 * Ikon disimpan sebagai NAMA komponen lucide-react ('icon') agar bisa
 * diserialisasi ke JSON; pemetaan nama -> komponen ada di masing-masing halaman.
 */

export const PRIVACY_PRINCIPLES = [
	{
		id: 'data_minimization',
		icon: 'FileText',
		category: 'Prinsip Utama',
		accent: 'cyan',
		title: 'Data Minimization & Local-First',
		desc: 'Website meminimalkan pengumpulan data di server. Preferensi antarmuka, memori percakapan AI, serta fitur hiburan diproses dan disimpan secara lokal di sandbox browser tanpa pelacak iklan lintas-situs.'
	},
	{
		id: 'pdp_compliance',
		icon: 'ShieldCheck',
		category: 'Regulasi Nasional',
		accent: 'violet',
		title: 'Kepatuhan UU PDP No. 27/2022',
		desc: 'Tata kelola data diselaraskan dengan Undang-Undang Pelindungan Data Pribadi Indonesia. Anda berhak meminta akses, pembaruan, pencabutan persetujuan, serta penghapusan data pribadi kapan saja.'
	},
	{
		id: 'independent_ai',
		icon: 'Cpu',
		category: 'Arsitektur Mandiri',
		accent: 'emerald',
		title: 'SaipulAI On-Device (Tanpa Cloud LLM)',
		desc: 'SaipulAI v8.0.0 berjalan menggunakan mesin NLP lokal di browser Anda tanpa mengirim prompt ke penyedia LLM eksternal (OpenAI/Gemini/Anthropic), sehingga data tidak pernah dipakai melatih model publik pihak ketiga.'
	}
];

export const PRIVACY_SCOPE_CARDS = [
	{
		id: 'live_discussion_accounts',
		category: 'Akun & Komunitas',
		accent: 'cyan',
		icon: 'KeyRound',
		title: 'Akun & Profil Live Discussion',
		desc: 'Pendaftaran dan login aktif dilakukan di rute /Live-Discussion/login dan /Live-Discussion/daftar melalui Supabase Auth (PKCE & JWT). Tabel users menyimpan nama tampilan, email, role, bio, status moderasi, dan tanggal daftar. Email dilindungi melalui SQL view public.profiles sehingga tersembunyi dari anggota reguler lain, sementara rute /login dan /register umum saat ini diarahkan ke /coming-soon.'
	},
	{
		id: 'live_discussion_realtime',
		category: 'Akun & Komunitas',
		accent: 'violet',
		icon: 'MessageCircle',
		title: 'Ruang Diskusi Real-Time & Media',
		desc: 'Fitur /Live-Discussion menggunakan Supabase Realtime (bukan Socket.io yang masih berstatus coming-soon pada /discord) untuk sinkronisasi pesan, indikator mengetik, dan status online. Pesan, reaksi, polling, dan mention disimpan persisten di PostgreSQL, gambar yang diunggah dikompresi ke WebP dan disimpan di bucket publik live_discussion_media, serta 40 pesan terakhir per channel di-cache di localStorage. Hindari membagikan info rahasia di room publik.'
	},
	{
		id: 'contact_form_transparency',
		category: 'Kontak & Formulir',
		accent: 'amber',
		icon: 'Mail',
		title: 'Formulir Kontak, SheetDB & Tampilan Publik',
		desc: 'Formulir di halaman /contact memproses Nama, Alamat Email, dan Isi Pesan Anda. Pesan diteruskan ke email pemilik via EmailJS, disimpan ke SheetDB bersama stempel waktu dan token Google reCAPTCHA v3, serta dibatasi oleh rate-limit lokal. Harap diperhatikan bahwa panel "Pesan Terbaru" di /contact menampilkan 5 pesan masuk terakhir (termasuk nama, email, dan isi pesan) secara publik—jangan sertakan data sensitif di formulir ini.'
	},
	{
		id: 'saipul_ai_pii_and_modes',
		category: 'SaipulAI & Dokumen',
		accent: 'emerald',
		icon: 'EyeOff',
		title: 'Filter PII, Mode Samaran & REST API',
		desc: 'Sebelum pesan diproses oleh SaipulAI, detektor PII lokal (piiDetector.js) menyaring dan menolak email, nomor telepon, NIK 16 digit, nomor kartu, rekening, dan CVV. Jika Mode Privasi (Incognito) aktif, chatbot tidak menyimpan riwayat chat, cadangan, arsip, analitik lokal, maupun auto-training, serta menyamarkan info kontak pada laporan. Jika endpoint /api/saipul dipanggil, pemrosesan bersifat stateless di memori (maks 30 req/menit per IP, payload 64 KB) tanpa log basis data.'
	},
	{
		id: 'saipul_ai_ner_and_files',
		category: 'SaipulAI & Dokumen',
		accent: 'blue',
		icon: 'FileLock2',
		title: 'Personalisasi, Sentimen & Dokumen Lokal',
		desc: 'SaipulAI memakai analisis emosi/sentimen lokal selama sesi, pengenalan entitas ringan (saipul_profile) untuk mengingat nama atau lokasi yang Anda sebut, serta memori topik lintas halaman (sessionStorage, TTL 4 jam). Berkas yang diunggah diproses di browser: teks (.txt/.md/.csv/.json) dan hasil ekstraksi PDF/DOCX/XLSX (maks. 500.000 karakter) disimpan sebagai konten latihan terkompresi di localStorage perangkat Anda; khusus gambar yang hanya dicatat metadatanya. Berkas asli tidak dikirim ke server oleh alur unggah ini.'
	},
	{
		id: 'blog_and_interactions',
		category: 'Blog & Mini-Apps',
		accent: 'cyan',
		icon: 'BookOpen',
		title: 'Blog, Komentar & ID Perangkat Lokal',
		desc: 'Interaksi pada halaman /blog (komentar, suka, bookmark, rating, dan jumlah tayangan) menggunakan ID perangkat acak lokal (blog_device_id) di localStorage untuk mencegah duplikasi suara, sekaligus menyimpan cache lokal (blog_comments_*, blog_liked_*, blog_bookmarked_*) dan menyinkronkannya ke Supabase apabila terhubung. Nama serta komentar yang Anda kirim akan tampil publik pada artikel terkait.'
	},
	{
		id: 'mini_apps_client_side',
		category: 'Blog & Mini-Apps',
		accent: 'violet',
		icon: 'Sparkles',
		title: 'Mini-Apps Hiburan Client-Side',
		desc: 'Seluruh input pada fitur hiburan seperti Cek Khodam (/qodam), Ramalan Zodiak (/zodiak), dan Kartu Ucapan (/buat-kamu) diproses 100% di sisi klien tanpa dikirim ke server. Untuk kenyamanan Anda, /qodam menyimpan maksimal 5 riwayat di sessionStorage (hilang saat tab ditutup), sementara /zodiak menyimpan maksimal 8 profil di localStorage yang dapat Anda hapus langsung dari antarmuka aplikasi.'
	},
	{
		id: 'browser_storage_cookies',
		category: 'Penyimpanan & Pihak Ketiga',
		accent: 'blue',
		icon: 'Database',
		title: 'LocalStorage, SessionStorage & Cookies',
		desc: 'Situs ini tidak membuat cookie pelacak atau periklanan sendiri. Preferensi tema, rute terakhir (lastVisitedPage), token sesi login Supabase (sb-*-auth-token), pengaturan & riwayat SaipulAI, cache diskusi, dan penanda pembaruan versi disimpan di localStorage dan sessionStorage. Cookie pihak ketiga hanya dapat disetel oleh Google reCAPTCHA v3 saat Anda mengunjungi halaman /contact.'
	},
	{
		id: 'third_party_processors',
		category: 'Penyimpanan & Pihak Ketiga',
		accent: 'rose',
		icon: 'Globe',
		title: 'Layanan Pihak Ketiga Terintegrasi',
		desc: 'Pihak yang benar-benar dihubungi: (1) Supabase — auth, PostgreSQL+RLS, Realtime, Storage, termasuk tabel analitik harian dan log error klien; (2) EmailJS — penerusan kontak dan newsletter blog; (3) SheetDB — pesan kontak; (4) Google reCAPTCHA v3 — hanya di /contact; (5) Netlify — hosting dan serverless; (6) CDN gambar Unsplash dan pravatar.cc, ditambah API GitHub untuk kalender kontribusi — memuat gambar/diagram dari sana membuat alamat IP dan user-agent Anda terlihat oleh penyedia tersebut; (7) skrip iklan pihak ketiga tidak dimuat — iklan yang ada adalah iklan rumah first-party (lihat kartu terpisah).'
	},
	{
		id: 'saipul_remote_sync',
		category: 'SaipulAI & Dokumen',
		accent: 'violet',
		icon: 'Globe',
		title: 'Sinkronisasi Laporan, Feedback & KB Jarak Jauh',
		desc: 'Dua aksi eksplisit Anda dapat meninggalkan perangkat: laporan pesan dan feedback jempol dikirim ke tabel Supabase (isi pesan terkait, alasan/rating, dan kontak pelapor hanya bila Anda mengisinya; lampiran hanya metadata nama/ukuran/tipe). Bila server tidak terjangkau, kiriman diantrekan di localStorage (saipul_remote_queue, maks. 100 item) dan dicoba ulang nanti. Event analitik bersifat opt-in (hanya saat telemetri aktif dan mode privasi mati) dan bila gagal dibuang, tidak diantrekan. Dokumen basis pengetahuan tambahan juga dapat diunduh dari Supabase lalu disanitasi PII dan di-cache lokal.'
	},
	{
		id: 'live_voice_dm_ai',
		category: 'Akun & Komunitas',
		accent: 'emerald',
		icon: 'MessageCircle',
		title: 'Voice Note, DM, Presence & Balasan AI Room',
		desc: 'Di luar pesan teks, Live Discussion merekam voice note (izin mikrofon browser; durasi dibatasi 60–120 detik sesuai peran) dan mengunggahnya ke bucket publik yang sama. Kehadiran online, indikator mengetik, status baca, dan pesan langsung (DM) berjalan lewat Realtime. Balasan AI di room dapat dihasilkan server-side melalui /api/saipul (dengan Edge Function opsional) lalu disimpan sebagai pesan room; Anda dapat opt-out lewat kolom ai_disabled pada profil, dengan plafon 10 balasan AI per jam per pengguna. Kunci lokal terkait meliputi cache pesan per channel, local_user, dan gaya AI (live_ai_style).'
	},
	{
		id: 'blog_analytics_newsletter',
		category: 'Blog & Mini-Apps',
		accent: 'blue',
		icon: 'FileText',
		title: 'Analitik Baca Blog & Newsletter',
		desc: 'Membuka artikel mencatat event pageview berisi slug/judul/kategori, kategori referrer (mis. Google Search, bukan URL penuh), tipe perangkat dari user-agent, durasi baca, dan visitor_id yang sama dengan blog_device_id — disimpan di log lokal (maks. 500 event) dan, bila Supabase terhubung, ke tabel blog_analytics_events. Alamat email subscriber newsletter disimpan di blog_subscribers (upsert Supabase atau cadangan lokal) dan kampanye dikirim satu per satu via EmailJS; berhenti berlangganan dilakukan lewat status nonaktif oleh pengelola atau permintaan via email.'
	},
	{
		id: 'streaming_gallery_undangan',
		category: 'Blog & Mini-Apps',
		accent: 'cyan',
		icon: 'Layers',
		title: 'Streaming, Galeri, Testimoni & Undangan',
		desc: '/streming yang wajib login menyimpan aktivitas akun di Supabase: komentar video beserta like-nya, reaksi video/shorts, tonton nanti, riwayat tontonan, langganan channel, dan pengaturan streaming per pengguna. Galeri (/gallery) menyimpan bookmark dan riwayat pencarian di localStorage perangkat, halaman testimoni menyimpan riwayat pencarian (search_history_testimoni), sedangkan undangan digital (/undangan) menyimpan konfigurasi acara — termasuk bagian hadiah bila diisi di panel atur — daftar RSVP, dan hitungan reaksi hanya di localStorage peramban yang membuka halaman itu.'
	},
	{
		id: 'house_ads_system',
		category: 'Penyimpanan & Pihak Ketiga',
		accent: 'rose',
		icon: 'Sparkles',
		title: 'Iklan Rumah (House Ads) Tanpa Pelacak Pihak Ketiga',
		desc: 'Iklan yang tampil adalah house ads first-party: konfigurasi dibaca dari system_config Supabase dan di-cache di localStorage perangkat ini. Penayangan dan penutupan dicatat hanya di sessionStorage (saipul_ad_impressions_v1, saipul_dismissed_ads_v1) untuk batas frekuensi per sesi — tidak ada jaringan iklan eksternal yang menerima data Anda. Pemilihan iklan kontekstual di chatbot memakai intent/tag/emosi yang dihitung lokal, dan iklan ditekan saat konteks negatif atau terdeteksi PII; gambar iklan dapat berupa URL eksternal yang diatur pengelola.'
	},
	{
		id: 'maintenance_telemetry',
		category: 'Penyimpanan & Pihak Ketiga',
		accent: 'amber',
		icon: 'Zap',
		title: 'Telemetri Rute & Log Error Klien',
		desc: 'Sistem maintenance mencatat kunjungan per rute sebagai agregat harian per path (RPC increment_maintenance_analytics), tanpa ID akun yang dikirim oleh panggilan tersebut. Bila terjadi error runtime, ErrorBoundary dapat mengirim pesan error, stack (dipotong), path, sumber komponen, dan user-agent ke tabel maintenance_client_errors agar dapat ditindaklanjuti dari konsol admin. Hasil pemeriksaan uptime internal juga disimpan; ketiganya memerlukan Supabase terkonfigurasi dan berhenti bekerja sebagai catatan lokal bila tidak terhubung.'
	},
	{
		id: 'data_retention_manual',
		category: 'Penyimpanan & Pihak Ketiga',
		accent: 'blue',
		icon: 'Database',
		title: 'Retensi Server: Belum Ada Pembersihan Otomatis Terjadwal',
		desc: 'Transparansi penting: kode aplikasi tidak menjalankan jadwal penghapusan otomatis untuk data di server — pesan SheetDB, akun dan pesan Supabase, agregat analitik harian, log error klien, event analitik blog, dan daftar subscriber ditahan sampai pengelola menghapusnya atau Anda meminta penghapusan lewat email [Permohonan PDP]. Yang dapat Anda bersihkan seketika hanyalah data di perangkat lewat tombol halaman ini; pembersihan server mengikuti permohonan Anda.'
	}
];

export const PRIVACY_MATRIX = [
	{
		feature: 'Asisten SaipulAI & Unggah File',
		data: 'Prompt chat, profil entitas lokal, contoh latihan lokal, isi file teks dan teks ekstraksi PDF/DOCX/XLSX',
		storage: 'localStorage & sessionStorage browser (maks 50 pesan aktif, TTL memori sesi 4 jam)',
		visibility: 'Privat di perangkat (tanpa cloud LLM); khusus laporan/feedback yang Anda kirim eksplisit dapat tersinkron ke Supabase dan terantre di saipul_remote_queue bila gagal',
		control: 'Aktifkan Mode Privasi atau klik "Bersihkan Memori AI"'
	},
	{
		feature: 'Formulir Kontak (/contact)',
		data: 'Nama lengkap, alamat email, isi pesan, stempel waktu, dan token reCAPTCHA v3',
		storage: 'Email pemilik (EmailJS), SheetDB, serta cache sementara sessionStorage & rate-limit lokal',
		visibility: '5 pesan terbaru (nama, email, pesan) ditampilkan publik di panel Pesan Terbaru /contact',
		control: 'Hindari data rahasia; ajukan penghapusan via uju355@gmail.com'
	},
	{
		feature: 'Live Discussion (/Live-Discussion)',
		data: 'Email akun, nama tampilan, bio, pesan obrolan, reaksi, polling, mention, & gambar WebP',
		storage: 'Supabase PostgreSQL (persisten), Storage bucket live_discussion_media, & cache 40 pesan lokal',
		visibility: 'Pesan & media tampil di room; email disembunyikan oleh view public.profiles (kecuali pemilik/mod)',
		control: 'Hapus pesan sendiri di room, edit profil, atau ajukan hapus akun via email'
	},
	{
		feature: 'Blog & Interaksi (/blog)',
		data: 'Nama, email opsional, isi komentar, rating, like, bookmark, blog_device_id acak, event analitik baca (slug, kategori referrer, tipe perangkat, durasi), dan email subscriber newsletter bila berlangganan',
		storage: 'Supabase (blog_posts, blog_comments, blog_analytics_events, blog_subscribers) & localStorage browser',
		visibility: 'Komentar & nama tampil publik di halaman artikel terkait; event analitik hanya untuk pengelola',
		control: 'Bersihkan storage browser, hubungi pengelola untuk moderasi komentar, atau minta penghapusan subscriber via email'
	},
	{
		feature: 'Mini-Apps (/qodam, /zodiak, /buat-kamu)',
		data: 'Nama, tanggal lahir, atau status permainan interaktif',
		storage: 'sessionStorage (/qodam maks 5 item) & localStorage (/zodiak maks 8 profil)',
		visibility: '100% privat di browser lokal (tidak pernah dikirim ke server)',
		control: 'Hapus profil di halaman /zodiak atau bersihkan data lokal di bawah'
	},
	{
		feature: 'Telemetri Rute & Log Error (sistem maintenance)',
		data: 'Path rute yang dikunjungi per jenis event, serta bila error: pesan, stack terpotong, path, sumber komponen, user-agent',
		storage: 'Supabase (agregat harian per path & maintenance_client_errors) — hanya bila Supabase terkonfigurasi',
		visibility: 'Hanya pengelola via konsol admin; agregat rute tidak dikaitkan ID akun oleh panggilannya',
		control: 'Tidak ada tombol opt-out khusus; minta penghapusan log error via email [Permohonan PDP]'
	},
	{
		feature: 'Iklan Rumah (house ads)',
		data: 'Config iklan dari system_config, ID iklan yang ditutup, dan hitungan tayangan per sesi',
		storage: 'Cache config di localStorage; impressions/dismissals hanya sessionStorage sesi berjalan',
		visibility: 'Tidak ada jaringan iklan pihak ketiga yang menerima data; gambar iklan bisa berasal dari URL eksternal pengelola',
		control: 'Tutup iklan pada slotnya atau reset data browser di bawah'
	},
	{
		feature: 'Streaming, Galeri, Testimoni & Undangan',
		data: 'Komentar/reaksi/riwayat tonton & langganan (/streming, wajib login); bookmark galeri; riwayat cari testimoni; RSVP & reaksi undangan',
		storage: 'Supabase untuk aktivitas streaming; localStorage perangkat untuk galeri, testimoni, dan undangan',
		visibility: 'Aktivitas streaming terikat akun Anda; data galeri/testimoni/undangan hanya di perangkat ini',
		control: 'Hapus komentar/riwayat di /streming, atau bersihkan data lokal di bawah untuk sisanya'
	}
];

export const PRIVACY_RIGHTS = [
	{
		title: 'Hak Akses & Transparansi',
		desc: 'Mengetahui jenis data yang diproses, dasar pemrosesan, serta layanan pihak ketiga yang terlibat di setiap fitur.'
	},
	{
		title: 'Hak Koreksi & Pembaruan',
		desc: 'Memperbarui nama tampilan atau bio akun secara mandiri melalui /Live-Discussion/profile atau mengajukan koreksi ke pengelola.'
	},
	{
		title: 'Hak Penghapusan (Erasure)',
		desc: 'Menghapus pesan Anda di room diskusi, membersihkan data lokal browser seketika, atau meminta penghapusan akun Supabase permanen.'
	},
	{
		title: 'Hak Penarikan Persetujuan',
		desc: 'Mengaktifkan Mode Privasi SaipulAI atau menonaktifkan telemetri lokal kapan saja tanpa membatasi akses dasar portofolio.'
	}
];

export const PRIVACY_CATEGORIES = [
	'Semua',
	'Akun & Komunitas',
	'Kontak & Formulir',
	'SaipulAI & Dokumen',
	'Blog & Mini-Apps',
	'Penyimpanan & Pihak Ketiga'
];

export const SECURITY_CARDS = [
	{
		id: 'secure_storage',
		category: 'Penyimpanan & Sandbox',
		accent: 'indigo',
		icon: 'Lock',
		title: 'Secure Storage Layer',
		desc: 'Seluruh data riwayat dan preferensi dikelola melalui storage engine terisolasi di browser Anda. Meskipun kami meminimalisir persistensi server, kami menyarankan penggunaan Mode Samaran jika Anda berbagi perangkat dengan orang lain.'
	},
	{
		id: 'rate_limiting',
		category: 'Infrastruktur & Jaringan',
		accent: 'amber',
		icon: 'Activity',
		title: 'Rate Limiting & Flood Protection',
		desc: 'Sistem memantau frekuensi permintaan secara real-time untuk mencegah serangan spam dan eksploitasi API. Kami membatasi jumlah interaksi per jendela waktu guna menjaga stabilitas layanan bagi seluruh pengguna.'
	},
	{
		id: 'safety_filter',
		category: 'SaipulAI & Sandbox',
		accent: 'red',
		icon: 'ShieldAlert',
		title: 'Safety Content Filter',
		desc: 'Algoritma kami secara otomatis mendeteksi dan memblokir input yang mengandung pola berbahaya, ilegal, atau upaya bypass instruksi (prompt injection) untuk menjaga etika dan keamanan percakapan.'
	},
	{
		id: 'ai_anonymization',
		category: 'SaipulAI & Sandbox',
		accent: 'purple',
		icon: 'Cpu',
		title: 'Redaksi PII pada Jalur Tertentu',
		desc: 'Tidak ada cloud LLM dalam alur utama: percakapan diproses di perangkat dan jalur API justru menolak pesan ber-PII. Fungsi redaksi (redactPII) dipakai pada titik yang memang mengeluarkan teks — misalnya isi laporan yang disamarkan info kontaknya sebelum tersimpan, ringkasan aman untuk referensi AI, dan sinkronisasi basis pengetahuan jarak jauh. Metadata lampiran pada laporan hanya berupa nama, ukuran, dan tipe file, bukan isi berkasnya.'
	},
	{
		id: 'pii_detection',
		category: 'SaipulAI & Sandbox',
		accent: 'green',
		icon: 'Zap',
		title: 'Deteksi PII Real-time',
		desc: 'Sistem kami mendeteksi secara instan data pribadi (PII) seperti NIK, email, atau nomor telepon. Kami memberikan peringatan atau pemblokiran otomatis sebelum informasi sensitif tersebut terkirim keluar dari sandbox lokal Anda.'
	},
	{
		id: 'local_file_processing',
		category: 'SaipulAI & Sandbox',
		accent: 'indigo',
		icon: 'FileLock2',
		title: 'Local-first File Processing',
		desc: 'Ekstraksi berjalan di browser dengan pdfjs (PDF), mammoth (DOCX), dan SheetJS (XLSX/XLS); teks hasil ekstraksi — maksimal 500.000 karakter — disimpan terkompresi di localStorage sebagai bahan latihan lokal. Berkas asli tidak diunggah oleh alur ini; khusus gambar, yang dicatat hanya metadata (nama, tipe, ukuran) karena pikselnya belum dianalisis.'
	},
	{
		id: 'infrastructure_security',
		category: 'Infrastruktur & Jaringan',
		accent: 'indigo',
		icon: 'Globe',
		title: 'Header Keamanan & Kebijakan Browser',
		desc: 'Lapisan hosting memasang header pada semua rute: X-Frame-Options DENY, X-Content-Type-Options nosniff, Referrer-Policy strict-origin-when-cross-origin, Permissions-Policy yang mematikan kamera/mikrofon/geolokasi, Strict-Transport-Security satu tahun, dan Content-Security-Policy dalam mode report-only (memantau pelanggaran tanpa memblokir). Handler API menambah header yang sama di respons JSON-nya. Penghentian TLS dilakukan platform hosting; proyek ini sendiri tidak memasang aturan WAF khusus.'
	},
	{
		id: 'data_lifecycle_purge',
		category: 'Penyimpanan & Sandbox',
		accent: 'purple',
		icon: 'RefreshCw',
		title: 'Siklus Hidup Data & Purge Sesi',
		desc: 'Data interaksi Anda memiliki siklus hidup yang ketat. Setelah sesi berakhir atau tombol \'Reset\' ditekan, sistem secara otomatis membersihkan cache memori sementara. Kami menganut prinsip Privacy by Design di mana retensi data minimal menjadi prioritas utama.'
	},
	{
		id: 'auth_jwt_system',
		category: 'Akun & Database',
		accent: 'indigo',
		icon: 'KeyRound',
		title: 'Autentikasi Akun & Hashing Password',
		desc: 'Akun dikelola Supabase Auth dengan alur PKCE; kata sandi di-hash di sisi server (tidak pernah teks biasa di aplikasi ini). Sesi berupa JWT yang oleh klien disimpan di localStorage (kunci sb-*-auth-token), sehingga berlaku konsekuensi praktis: siapa pun yang memegang perangkat atau berhasil mengeksekusi skrip di halaman yang sama dapat membaca token itu — karena itu tersedia tombol purge untuk menghapusnya. Halaman /login dan /register umum dapat dialihkan dinamis ke coming-soon oleh sistem maintenance; registrasi yang aktif saat ini adalah akun Live Discussion.'
	},
	{
		id: 'supabase_rls',
		category: 'Akun & Database',
		accent: 'cyan',
		icon: 'Server',
		title: 'Row Level Security (RLS) PostgreSQL',
		desc: 'Arsitektur basis data menerapkan kebijakan Row Level Security (RLS) pada tingkat engine PostgreSQL. Setiap pengguna yang terotentikasi hanya memiliki otorisasi untuk membaca, memperbarui, atau menghapus baris data milik mereka sendiri, mencegah akses ilegal antar pengguna.'
	},
	{
		id: 'admin_route_protection',
		category: 'Akun & Database',
		accent: 'purple',
		icon: 'ShieldCheck',
		title: 'Proteksi Rute Administratif (RBAC)',
		desc: 'Guard rute yang berbeda dipakai per area: area yang mewajibkan login mengalihkan pengunjung tanpa sesi valid ke halaman masuk area terkait, dashboard pengelolaan konten dilindungi guard khusus, dan konsol administratif internal hanya dapat dibuka melalui jalur masuk tersembunyi yang tidak terdaftar di navigasi publik. Peran yang dikenal sistem antara lain SUPER_ADMIN, ADMIN, MODERATOR, dan OPERATOR, dengan pemeriksaan ulang di lapisan data melalui kebijakan RLS.'
	},
	{
		id: 'contact_recaptcha',
		category: 'Komunikasi & Form',
		accent: 'cyan',
		icon: 'UserCheck',
		title: 'Proteksi Anti-Bot Formulir (Google reCAPTCHA)',
		desc: 'reCAPTCHA v3 dijalankan saat submit; tokennya kini diverifikasi di server oleh /api/contact ke endpoint siteverify Google (skor dan action diperiksa) selama secret reCAPTCHA dikonfigurasi di lingkungan server — bila secret belum dipasang, token hanya dicatat dan perlindungan ditentukan lapisan rate-limit. Form juga menolak email disposable dan membatasi pengiriman, sedangkan kredensial email pemilik tidak terekspos karena EmailJS memakai kunci publik template.'
	},
	{
		id: 'live_discussion_security',
		category: 'Komunikasi & Form',
		accent: 'indigo',
		icon: 'MessageSquare',
		title: 'Keamanan Komunikasi Real-time (Supabase Realtime)',
		desc: 'Live Discussion memakai channel Realtime Supabase (postgres_changes di atas koneksi terenkripsi platform), bukan Socket.io; Socket.io hanya terdapat pada prototipe /discord yang masih coming-soon. Pesan tersimpan di PostgreSQL dengan RLS, teks dirender React sebagai teks biasa, tersedia filter kata dan cooldown pengiriman untuk pengguna non-staff, serta pembatasan durasi voice note per peran.'
	},
	{
		id: 'xss_sanitization',
		category: 'Komunikasi & Form',
		accent: 'green',
		icon: 'Lock',
		title: 'Sanitasi Konten Dinamis & XSS Defense',
		desc: 'Pertahanan utamanya adalah rendering React: komentar, pesan, dan teks pengguna ditampilkan sebagai teks sehingga markup ikut ter-escape secara bawaan. Beberapa helper pencarian meng-escape HTML sebelum membungkus kata kunci dengan <mark>, dan URL iklan/gambar divalidasi skemanya sebelum dipakai. Proyek ini tidak memakai library sanitizer HTML tersendiri, jadi konten yang sengaja dirender sebagai HTML harus selalu berasal dari data katalog internal, bukan input pengunjung.'
	},
	{
		id: 'api_input_limits',
		category: 'Infrastruktur & Jaringan',
		accent: 'amber',
		icon: 'Server',
		title: 'Batas Input & Cakupan Endpoint API',
		desc: 'Endpoint publik /api/saipul menolak body di atas 64 KB, pesan di atas 2500 karakter, dan riwayat lebih dari 10 entri (field di luar role/content dibuang). Batasnya 30 request per menit per IP dengan peta memori yang dibatasi 5000 entri agar tidak bocor. Path lain di handler yang sama dijawab 404, dan header CORS hanya memantulkan origin bila environment SAIPUL_ALLOWED_ORIGINS mengizinkannya.'
	},
	{
		id: 'contact_api_limits',
		category: 'Komunikasi & Form',
		accent: 'cyan',
		icon: 'Mail',
		title: 'Proxy Kontak Server-Side (/api/contact)',
		desc: 'Penyimpanan pesan kontak lewat proxy server agar URL SheetDB tidak tertanam di bundle publik: body dibatasi 16 KB, maksimal 10 request per 15 menit per IP, dan nilai nama/email/pesan dipotong panjangnya sebelum diteruskan. Endpoint baca (GET) melayani panel Pesan Terbaru sehingga isi lima pesan terakhir memang terbuka untuk pengunjung — jangan pernah menulis kredensial atau data rahasia di formulir ini.'
	},
	{
		id: 'maintenance_guard_system',
		category: 'Akun & Database',
		accent: 'rose',
		icon: 'ShieldAlert',
		title: 'Mode Maintenance, Bypass & Jejak Akses',
		desc: 'Sistem maintenance dapat mengalihkan rute tertentu ke coming-soon, membuat form kontak read-only, dan hanya melewati penjagaan untuk peran bypass yang diizinkan (ADMIN/SUPER_ADMIN). Token bypass sekali pakai dikonsumsi di server lewat RPC, percobaan login admin dan aturan IP dicatat di tabel khusus, dan error runtime klien dapat dilaporkan ke tabel log agar insiden punya jejak untuk diaudit.'
	}
];

export const SECURITY_PILLARS = [
	{
		icon: 'Globe', iconClass: 'text-emerald-400',
		title: 'Koneksi Aman',
		desc: 'Komunikasi dua arah selalu menggunakan enkripsi SSL/TLS tingkat tinggi.'
	},
	{
		icon: 'Database', iconClass: 'text-indigo-400',
		title: 'Penyimpanan Lokal',
		desc: 'Data riwayat disimpan di sandbox browser Anda dan dapat dihapus kapan saja.'
	},
	{
		icon: 'Cpu', iconClass: 'text-cyan-400',
		title: 'Penanganan Data',
		desc: 'Data hanya diproses untuk memberikan respons yang relevan bagi Anda.'
	},
	{
		icon: 'FileText', iconClass: 'text-fuchsia-400',
		title: 'Audit & Transparansi',
		desc: 'Kunjungan rute dihitung sebagai agregat harian per path, dan error klien dapat tercatat untuk diagnosis — rincian datanya ada di halaman Kebijakan Privasi.'
	}
];

export const SECURITY_CATEGORIES = [
	'Semua',
	'Akun & Database',
	'Infrastruktur & Jaringan',
	'Komunikasi & Form',
	'SaipulAI & Sandbox',
	'Penyimpanan & Sandbox'
];

export const DEFAULT_PRIVACY_TEXTS = {
  seoTitle: 'Kebijakan Privasi',
  seoDescription: 'Kebijakan privasi, pengelolaan data lokal, dan perlindungan informasi pengguna di portofolio Syaiful Mukmin.',
  heroBadge: 'Transparansi Data & Kepatuhan UU PDP No. 27/2022',
  heroTitleA: 'Privacy',
  heroTitleB: 'Policy',
  heroSubtitle: 'Penjelasan faktual mengenai cara data diproses, disimpan, dan dilindungi di seluruh ekosistem website — mulai dari SaipulAI, formulir kontak, blog, mini-apps, hingga ruang Live Discussion.',
  alertTitle: 'Catatan Transparansi:',
  alertText: 'Pesan di ruang /Live-Discussion, komentar /blog, dan 5 kiriman terbaru di panel Pesan Terbaru (/contact) bersifat publik. Untuk komunikasi privat, hubungi langsung via email resmi di bawah.',
  contactEmail: 'uju355@gmail.com',
  pdpSubject: '[Permohonan PDP] Akses atau Penghapusan Data',
  footerVersion: 'Diperbarui: Desember 2026 \u2022 PDP Compliant v2.1',
  statusTitle: 'Status Privasi Peramban',
  breadcrumbCurrent: 'Kebijakan Privasi',
  mobileControlsLabel: 'Kontrol Privasi',
  controlsTitle: 'Kontrol Privasi & Hak Data',
  togglePrivacyLabel: 'Mode Privasi SaipulAI',
  togglePrivacyDesc: 'Hentikan penyimpanan riwayat, arsip, & auto-training lokal',
  toggleAnalyticsLabel: 'Telemetri Kualitas Lokal',
  toggleAnalyticsDesc: 'Catat metrik respons secara anonim di perangkat Anda',
  quickProfileLabelUser: 'Profil Live Discussion',
  quickProfileLabelGuest: 'Akun Live Discussion',
  quickProfileSubtitleUser: 'Kelola nama tampilan, bio & sesi',
  quickProfileSubtitleGuest: 'Masuk atau kelola akun diskusi',
  quickAiLabel: 'Pengaturan Privasi & Berkas AI',
  quickAiSubtitle: 'Kelola file terunggah & ekspor chat',
  quickSecurityLabel: 'Keamanan Sistem',
  quickSecuritySubtitle: 'Arsitektur RLS, WAF & enkripsi',
  clearAiLabel: 'Bersihkan Memori & Berkas AI',
  clearAiDesc: 'Hapus riwayat chat, profil NER, & file lokal',
  clearAllLabel: 'Reset Semua Data Browser',
  clearAllDesc: 'Hapus seluruh localStorage & sessionStorage',
  clearAiConfirm: 'Hapus riwayat percakapan, profil entitas lokal, analitik lokal, dan dokumen SaipulAI? Pengaturan & sesi login Anda tetap tersimpan.',
  clearAllConfirm: 'Hapus seluruh data lokal (termasuk sesi login, pengaturan, cache diskusi, blog, & mini-apps) secara permanen?',
  pdpTitle: 'Permohonan Hak Data (UU PDP)',
  pdpBody: 'Untuk penghapusan akun Supabase, pesan kontak SheetDB, atau salinan data pribadi, kirim email dengan subjek',
  pdpBodyAfter: 'ke:',
  pdpResponseTime: 'Estimasi tanggapan maksimal 3×24 jam kerja.',
  scopeTitle: 'Cakupan Privasi & Pengolahan Data',
  matrixTitle: 'Peta Transparansi Data per Fitur',
  matrixSubtitle: 'Ringkasan cepat jenis data, lokasi penyimpanan, keterlihatan publik, dan cara menghapusnya.',
  rightsTitle: 'Hak Subjek Data (UU PDP 2022)',
  footerLinkDocs: 'Dokumentasi',
  footerLinkSecurity: 'Keamanan Sistem',
  footerLinkCommitment: 'Komitmen Layanan',
  footerLinkContact: 'Kontak Pengelola',
};

export const DEFAULT_SECURITY_TEXTS = {
  seoTitle: 'Panduan Keamanan',
  seoDescription: 'Standar keamanan aplikasi, proteksi autentikasi, RLS, dan perlindungan pengguna pada ekosistem portofolio Syaiful Mukmin.',
  heroQuote: 'Keamanan bukanlah tujuan akhir, melainkan fondasi dari setiap percakapan cerdas dan seluruh ekosistem digital kami.',
  alertTitle: 'Peringatan:',
  alertText: 'Hindari berbagi KTP/NIK, PIN, atau password. Tim pengembang tidak akan pernah meminta kredensial Anda melalui fitur chat maupun formulir di website ini.',
  contactEmail: 'uju355@gmail.com',
  securitySubject: '[SECURITY] Laporan Kerentanan - my-porto',
  footerNote: 'Kontrol di halaman ini diuji langsung terhadap penyimpanan perangkat Anda.',
  updatedLabel: 'Diperbarui: Desember 2026',
  statusTitle: 'Security Health Check',
  breadcrumbCurrent: 'Keamanan Sistem',
  mobileControlsLabel: 'Kontrol Data',
  controlsTitle: 'Konfigurasi & Kontrol Data',
  linkPrivacyLabel: 'Kebijakan Privasi',
  linkPrivacySubtitle: 'Tata kelola data & regulasi PDP',
  linkAccountLabel: 'Profil Akun Anda',
  linkAccountSubtitle: 'Kelola kredensial & sesi Anda',
  linkDocsLabel: 'Dokumentasi SaipulAI',
  linkDocsSubtitle: 'Arsitektur & panduan asisten AI',
  linkAiPrivacyLabel: 'Atur Privasi & Samaran',
  linkAiPrivacySubtitle: 'Pengaturan privasi SaipulAI',
  linkGlobalLabel: 'Global Setup',
  linkGlobalSubtitle: 'Pengaturan umum asisten AI',
  linkContactLabel: 'Pusat Bantuan & Kontak',
  linkContactSubtitle: 'Dukungan teknis & pengembang',
  purgeChatLabel: 'Bersihkan Riwayat Chat',
  purgeChatDesc: 'Hanya menghapus memori SaipulAI',
  purgeAllLabel: 'Purge Local Data',
  purgeAllDesc: 'Hapus sesi, chat & semua data lokal',
  purgeChatConfirm: 'Hapus cache riwayat percakapan & memori SaipulAI? Preferensi tampilan dan sesi login Anda tetap aman.',
  purgeAllConfirm: 'Hapus seluruh data lokal (riwayat chat, berkas terunggah, pengaturan, dan sesi login) secara permanen?',
  disclosureTitle: 'Security Disclosure',
  disclosureBody: 'Menemukan celah keamanan? Laporkan secara bertanggung jawab ke',
  cardsTitle: 'Arsitektur & Proteksi Keamanan',
};

export const LIVE_CS_ICON_NAMES = ["Activity","BookOpen","Cpu","Database","EyeOff","FileLock2","FileText","Globe","KeyRound","Layers","Lock","Mail","MessageCircle","MessageSquare","RefreshCw","Server","ShieldAlert","ShieldCheck","Sparkles","UserCheck","Zap"];

export const LIVE_CS_ACCENT_OPTIONS = ['cyan', 'blue', 'violet', 'amber', 'emerald', 'rose', 'indigo', 'green', 'red', 'purple', 'teal'];

export const DEFAULT_LIVE_CS_CONFIG = {
  privacy: {
    texts: DEFAULT_PRIVACY_TEXTS,
    cards: PRIVACY_SCOPE_CARDS,
    principles: PRIVACY_PRINCIPLES,
    matrix: PRIVACY_MATRIX,
    rights: PRIVACY_RIGHTS,
  },
  security: {
    texts: DEFAULT_SECURITY_TEXTS,
    cards: SECURITY_CARDS,
    pillars: SECURITY_PILLARS,
  },
  updatedAt: '',
  updatedBy: '',
};
