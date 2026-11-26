/**
 * Preset Skenario Maintenance, Template Pesan, Tema Visual, dan Pilihan Ikon
 * untuk Dashboard Kontrol Maintenance.
 */

export const MAINTENANCE_THEMES = [
  {
    id: 'teal',
    label: 'Teal Standar',
    description: 'Nuansa default modern & tenang',
    badgeClass: 'bg-teal-500/10 border-teal-400/25 text-teal-300',
    dotClass: 'bg-teal-400',
    iconClass: 'text-teal-400 drop-shadow-[0_0_15px_#14b8a6]',
    glowClass: 'bg-teal-400/20',
    radialRgba: 'rgba(20,184,166,0.12)',
    titleGradient: 'from-teal-300 via-cyan-300 to-blue-300',
    progressGradient: 'from-teal-400 via-cyan-400 to-blue-400',
    primaryBtnClass: 'bg-teal-500 hover:bg-teal-400 text-slate-950 shadow-teal-500/20',
    accentColor: '#14b8a6',
  },
  {
    id: 'amber',
    label: 'Amber Terjadwal',
    description: 'Cocok untuk perawatan terjadwal / upgrade',
    badgeClass: 'bg-amber-500/10 border-amber-400/30 text-amber-300',
    dotClass: 'bg-amber-400',
    iconClass: 'text-amber-400 drop-shadow-[0_0_15px_#f59e0b]',
    glowClass: 'bg-amber-400/20',
    radialRgba: 'rgba(245,158,11,0.12)',
    titleGradient: 'from-amber-200 via-amber-300 to-orange-300',
    progressGradient: 'from-amber-400 via-orange-400 to-yellow-300',
    primaryBtnClass: 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-amber-500/20',
    accentColor: '#f59e0b',
  },
  {
    id: 'rose',
    label: 'Rose Darurat',
    description: 'Untuk insiden kritis atau perbaikan cepat',
    badgeClass: 'bg-rose-500/15 border-rose-400/35 text-rose-300',
    dotClass: 'bg-rose-400',
    iconClass: 'text-rose-400 drop-shadow-[0_0_15px_#f43f5e]',
    glowClass: 'bg-rose-500/20',
    radialRgba: 'rgba(244,63,94,0.12)',
    titleGradient: 'from-rose-300 via-pink-300 to-orange-200',
    progressGradient: 'from-rose-400 via-pink-400 to-amber-400',
    primaryBtnClass: 'bg-rose-500 hover:bg-rose-400 text-white shadow-rose-500/20',
    accentColor: '#f43f5e',
  },
  {
    id: 'indigo',
    label: 'Indigo Rilis Fitur',
    description: 'Untuk peluncuran fitur baru & AI',
    badgeClass: 'bg-indigo-500/15 border-indigo-400/35 text-indigo-300',
    dotClass: 'bg-indigo-400',
    iconClass: 'text-indigo-400 drop-shadow-[0_0_15px_#6366f1]',
    glowClass: 'bg-indigo-500/20',
    radialRgba: 'rgba(99,102,241,0.13)',
    titleGradient: 'from-indigo-300 via-purple-300 to-cyan-300',
    progressGradient: 'from-indigo-400 via-purple-400 to-cyan-400',
    primaryBtnClass: 'bg-indigo-500 hover:bg-indigo-400 text-white shadow-indigo-500/20',
    accentColor: '#6366f1',
  },
];

export const MAINTENANCE_ICON_OPTIONS = [
  { id: 'Wrench', label: 'Kunci Pas (Default)' },
  { id: 'Database', label: 'Database / Migrasi' },
  { id: 'Rocket', label: 'Rilis / Deploy Fitur' },
  { id: 'ShieldAlert', label: 'Keamanan / Darurat' },
  { id: 'Cpu', label: 'Sistem / AI Engine' },
  { id: 'Sparkles', label: 'Pembaruan Visual' },
];

export const MAINTENANCE_MESSAGE_TEMPLATES = [
  {
    id: 'deploy_feature',
    label: 'Deploy Fitur Baru',
    theme: 'indigo',
    iconName: 'Rocket',
    title: 'Kami Sedang Meluncurkan Pembaruan Baru 🚀',
    description:
      'Fitur baru dan peningkatan performa sedang diterapkan ke sistem. Halaman akan segera kembali online dengan pengalaman yang lebih segar.',
    footerNote: 'Terima kasih telah menantikan pembaruan terbaru kami ✨',
    messages: [
      'Mengunggah aset aplikasi versi terbaru...',
      'Menjalankan sinkronisasi modul & konfigurasi...',
      'Memverifikasi kesiapan layanan sebelum dibuka kembali...',
    ],
    progressSteps: [
      { id: 'step-1', label: 'Build & verifikasi paket rilis', status: 'done' },
      { id: 'step-2', label: 'Deploy komponen & pembaruan rute', status: 'active' },
      { id: 'step-3', label: 'Pemeriksaan akhir stabilitas halaman', status: 'pending' },
    ],
  },
  {
    id: 'db_migration',
    label: 'Migrasi Database',
    theme: 'amber',
    iconName: 'Database',
    title: 'Pemeliharaan & Sinkronisasi Database',
    description:
      'Kami sedang melakukan optimalisasi dan migrasi struktur database Supabase untuk menjaga keamanan serta kecepatan akses data.',
    footerNote: 'Seluruh data pengguna tetap aman dan terlindungi 🔒',
    messages: [
      'Membuat cadangan snapshot data terbaru...',
      'Menerapkan indeks & kebijakan keamanan RLS...',
      'Menguji integritas baca-tulis database...',
    ],
    progressSteps: [
      { id: 'step-1', label: 'Backup snapshot database', status: 'done' },
      { id: 'step-2', label: 'Migrasi skema & sinkronisasi indeks', status: 'active' },
      { id: 'step-3', label: 'Validasi koneksi Realtime', status: 'pending' },
    ],
  },
  {
    id: 'hotfix',
    label: 'Perbaikan Bug Kritis',
    theme: 'rose',
    iconName: 'ShieldAlert',
    title: 'Perbaikan Sistem Darurat Sedang Berlangsung',
    description:
      'Tim kami mendeteksi kendala teknis dan sedang menerapkan perbaikan cepat agar semua fitur kembali berjalan normal.',
    footerNote: 'Mohon maaf atas ketidaknyamanannya — kami segera kembali 🛠️',
    messages: [
      'Mengisolasi modul yang mengalami gangguan...',
      'Menerapkan patch perbaikan & validasi keamanan...',
      'Melakukan uji coba kestabilan layanan...',
    ],
    progressSteps: [
      { id: 'step-1', label: 'Identifikasi & isolasi kendala', status: 'done' },
      { id: 'step-2', label: 'Penerapan patch perbaikan', status: 'active' },
      { id: 'step-3', label: 'Verifikasi normalisasi layanan', status: 'pending' },
    ],
  },
  {
    id: 'routine',
    label: 'Maintenance Rutin',
    theme: 'teal',
    iconName: 'Wrench',
    title: 'Situs Sedang Dalam Perawatan Rutin',
    description:
      'Kami sedang memperbarui sistem agar lebih cepat, aman, dan nyaman untuk semua pengunjung 🌍 Terima kasih sudah menunggu dengan sabar 🙏',
    footerNote: 'Kami berusaha agar semuanya siap sebelum kamu sempat refill kopi ☕',
    messages: [
      'Memeriksa koneksi jaringan...',
      'Mengatur ulang pengaturan sistem...',
      'Memastikan data tetap aman...',
      'Hampir selesai, tinggal sentuhan akhir... ✨',
    ],
    progressSteps: [
      { id: 'step-1', label: 'Audit performa & pembersihan cache', status: 'done' },
      { id: 'step-2', label: 'Pembaruan konfigurasi layanan', status: 'active' },
      { id: 'step-3', label: 'Aktivasi kembali seluruh halaman', status: 'pending' },
    ],
  },
];

export const MAINTENANCE_PLAYBOOKS = [
  {
    id: 'db_auth_maintenance',
    label: 'Update Database & Auth',
    description: 'Menutup /blog, /Live-Discussion, /auth-pages, serta mengunci chat & form interaksi.',
    badge: 'Database & Auth',
    severity: 'warning',
    requiresConfirm: true,
    patch: {
      globalEnabled: false,
      pageOverrides: {
        '/blog': true,
        '/Live-Discussion': true,
        '/auth-pages': true,
      },
      readOnlyControls: {
        contactFormDisabled: true,
        blogCommentsDisabled: true,
        authRegistrationDisabled: true,
        authLoginDisabled: false,
      },
      theme: 'amber',
      iconName: 'Database',
    },
    liveChatMaintenance: true,
  },
  {
    id: 'media_gallery_upgrade',
    label: 'Perawatan Galeri & Media',
    description: 'Menutup halaman /photography, /gallery, dan /streming selama optimasi media.',
    badge: 'Media',
    severity: 'info',
    requiresConfirm: false,
    patch: {
      globalEnabled: false,
      pageOverrides: {
        '/photography': true,
        '/gallery': true,
        '/streming': true,
      },
      theme: 'indigo',
      iconName: 'Sparkles',
    },
    liveChatMaintenance: false,
  },
  {
    id: 'read_only_mode',
    label: 'Mode Read-Only Interaksi',
    description: 'Situs tetap bisa dibuka, namun form Kontak, komentar Blog, Registrasi, dan Chat dikunci.',
    badge: 'Read-Only',
    severity: 'info',
    requiresConfirm: false,
    patch: {
      globalEnabled: false,
      pageOverrides: {},
      readOnlyControls: {
        contactFormDisabled: true,
        blogCommentsDisabled: true,
        authRegistrationDisabled: true,
        authLoginDisabled: false,
      },
    },
    liveChatMaintenance: true,
  },
  {
    id: 'panic_lockdown',
    label: 'Panic Lockdown (Darurat)',
    description: 'Mengaktifkan Maintenance Global + mengunci HelpButton, Chatbot, dan Live Discussion Chat.',
    badge: 'Darurat',
    severity: 'danger',
    requiresConfirm: true,
    patch: {
      globalEnabled: true,
      helpButtonMaintenance: true,
      chatbotEnabled: false,
      readOnlyControls: {
        contactFormDisabled: true,
        blogCommentsDisabled: true,
        authRegistrationDisabled: true,
        authLoginDisabled: true,
      },
      theme: 'rose',
      iconName: 'ShieldAlert',
      title: 'Layanan Dihentikan Sementara (Pemeliharaan Darurat)',
      description:
        'Seluruh akses publik ditutup sementara untuk penanganan kendala teknis mendesak. Kami akan segera membuka akses kembali setelah sistem stabil.',
    },
    liveChatMaintenance: true,
  },
  {
    id: 'restore_all_online',
    label: 'Pulihkan Semua ke Online',
    description: 'Mematikan Maintenance Global, membuka seluruh halaman, read-only, HelpButton, & Chat.',
    badge: 'Recovery',
    severity: 'success',
    requiresConfirm: true,
    patch: {
      globalEnabled: false,
      pageOverrides: {},
      helpButtonMaintenance: false,
      chatbotEnabled: true,
      roomDiscussionEnabled: true,
      readOnlyControls: {
        contactFormDisabled: false,
        blogCommentsDisabled: false,
        authRegistrationDisabled: false,
        authLoginDisabled: false,
      },
      theme: 'teal',
      iconName: 'Wrench',
    },
    liveChatMaintenance: false,
  },
];

export const AVAILABLE_BYPASS_ROLES = [
  { role: 'SUPER_ADMIN', label: 'Super Admin', locked: true },
  { role: 'ADMIN', label: 'Admin', locked: true },
  { role: 'MODERATOR', label: 'Moderator', locked: false },
  { role: 'PREMIUM', label: 'Premium Member', locked: false },
  { role: 'VERIFIED', label: 'Verified User', locked: false },
];

export function getMaintenanceTheme(themeId) {
  return MAINTENANCE_THEMES.find((t) => t.id === themeId) || MAINTENANCE_THEMES[0];
}
