/**
 * Registry loader route untuk prefetch intent (hover/focus/touch pada link).
 *
 * Tanpa ini, setiap perpindahan halaman pertama kali ke route tersebut
 * mengunduh + mem-parsing chunk lazy-nya saat klik terjadi (sebagian
 * halaman juga menarik chunk vendor besar, mis. charts/three), sehingga
 * halaman terasa lama dan sempat freeze di spinner Suspense.
 *
 * Path import di sini harus sama dengan `lazy()` di App.jsx agar bundler
 * memakai chunk yang sama (hasil import() manual menghangatkan cache
 * modul yang dipakai React.lazy).
 */

const ROUTE_LOADERS = [
  // Exact routes (path dinormalisasi lowercase)
  ['/', () => import('../pages/Home')],
  ['/about', () => import('../pages/tentang/About')],
  ['/contact', () => import('../pages/admin/Contact')],
  ['/photography', () => import('../pages/foto/Photography')],
  ['/projects', () => import('../pages/projek/Projects')],
  ['/project-detail', () => import('../pages/projek/detail/ProjectDetail')],
  ['/gallery', () => import('../pages/kenangan/Gallery')],
  ['/testimoni', () => import('../pages/pengalaman/Testimoni')],
  ['/certificates', () => import('../pages/sertif/Certificates')],
  ['/softskills', () => import('../pages/skills/SoftSkills')],
  ['/education', () => import('../pages/sekolah/education')],
  ['/cv-saya', () => import('../pages/cv/CVsaya')],
  ['/visi', () => import('../pages/visi/visi')],
  ['/blog', () => import('../pages/blog/Blog')],
  ['/bahasa', () => import('../pages/bahasa/Bahasa')],
  ['/owner', () => import('../pages/owner/Profile_admin')],
  ['/portal', () => import('../pages/portal/Portal')],
  ['/hobbies', () => import('../pages/hub/Hobbies')],
  ['/apps', () => import('../pages/daftarlistApp/DaftarListApp.jsx')],
  ['/daftar-aplikasi', () => import('../pages/daftarlistApp/DaftarListApp.jsx')],
  ['/daftar-app', () => import('../pages/daftarlistApp/DaftarListApp.jsx')],
  ['/daftarlistapp', () => import('../pages/daftarlistApp/DaftarListApp.jsx')],
  ['/coming-soon', () => import('../pages/Fitur/comingsoon')],
  ['/zodiak', () => import('../pages/website/zodiak/Zodiak.jsx')],
  ['/qodam', () => import('../pages/website/qodam/Qodam.jsx')],
  ['/buat-kamu', () => import('../pages/website/seru/BuatKamu.jsx')],
  ['/undangan', () => import('../pages/website/undangan/UndanganNikah.jsx')],
  ['/undangan-nikah', () => import('../pages/website/undangan/UndanganNikah.jsx')],
  ['/year-end', () => import('../pages/website/tahunbaru/happynewyears')],
  ['/status', () => import('../pages/status/SystemStatus')],
  ['/s1-pgmi', () => import('../pages/akademik/sarjana/S1')],
  ['/kkn', () => import('../pages/akademik/sarjana/kkn/KKN')],
  ['/kkn-desa-kundan-haruyan-dayak', () => import('../pages/akademik/sarjana/kkn/KKN')],
  ['/sidang-skripsi', () => import('../pages/akademik/sarjana/sidang/Sidang')],
  ['/sempro-skripsi', () => import('../pages/akademik/sarjana/sempro/Sempro')],
  ['/wisuda', () => import('../pages/akademik/sarjana/wisuda/Wisuda')],
  ['/help/docs', () => import('../components/helpbutton/docs/HelpDocsItem')],
  ['/help/docs/ai', () => import('../pages/help/AI_Docs')],
  ['/help/faq', () => import('../components/helpbutton/faq/HelpFAQItem')],
  ['/help/version', () => import('../components/helpbutton/versiWeb/HelpVersionInfo')],
  ['/help/commitment', () => import('../components/helpbutton/komit/HelpCommitmentItem')],
  ['/live-cs/security', () => import('../pages/help/panduan/Keamanan')],
  ['/live-cs/privacy', () => import('../pages/help/panduan/Privasi')],
  ['/privacy', () => import('../pages/help/panduan/Privasi')],
  ['/security', () => import('../pages/help/panduan/Keamanan')],
  ['/help/chatbot/settings', () => import('../pages/help/ChatbotSettingsRoute')],
  ['/live-discussion', () => import('../pages/live/Live')],
  ['/live-discussion/login', () => import('../pages/live/auth/Login')],
  ['/live-discussion/reset-password', () => import('../pages/live/auth/ResetPassword')],
  ['/live-discussion/daftar', () => import('../pages/live/auth/Daftar')],
  ['/live-discussion/dashboard', () => import('../pages/live/dash/dashboard')],
];

// Prefix dengan detail route dinamis di belakangnya
const PREFIX_LOADERS = [
  ['/project-detail/', () => import('../pages/projek/detail/ProjectDetail')],
  ['/projects/', () => import('../pages/projek/Projects')],
  ['/gallery/shorts/', () => import('../pages/kenangan/ShortDetail')],
  ['/gallery/images/', () => import('../pages/kenangan/ImageDetail')],
  ['/gallery/videos/', () => import('../pages/kenangan/VideoDetail')],
  ['/gallery/albums/', () => import('../pages/kenangan/AlbumDetail')],
  ['/testimoni/authors/', () => import('../pages/pengalaman/users/DetailPenggunaPage')],
  ['/testimoni/perusahaan/', () => import('../pages/pengalaman/company/DetailPerusahaanPage')],
  ['/testimoni/', () => import('../pages/pengalaman/Testimoni')],
  ['/softskills/', () => import('../pages/skills/SoftSkills')],
  ['/hobbies/', () => import('../pages/hub/HobbyDetail.jsx')],
  ['/blog/', () => import('../pages/blog/detail/BlogDetail')],
  ['/bahasa/detail/', () => import('../pages/bahasa/detailbahasa/detail')],
  ['/s1-pgmi/', () => import('../pages/akademik/sarjana/S1')],
  ['/kkn/', () => import('../pages/akademik/sarjana/kkn/KKN')],
  ['/help/docs/ai/', () => import('../pages/help/ai/AI_DocDetail')],
  ['/help/faq/riwayat/', () => import('../components/helpbutton/faq/riwayat/HelpFAQriwayat')],
  ['/help/version/', () => import('../components/helpbutton/versiWeb/detail/HelpVersionDetail')],
  ['/help/commitment/', () => import('../components/helpbutton/komit/detail/DetailCommitment')],
  ['/live-discussion/profile', () => import('../pages/live/users/Profile')],
  ['/coming-soon/', () => import('../pages/Fitur/comingsoon')],
];

const exactLoaders = new Map(ROUTE_LOADERS);
const preloadedPaths = new Set();

/** Mengembalikan loader untuk pathname (atau null bila tidak dikenal). */
export function resolveRouteLoader(pathname) {
  if (!pathname || typeof pathname !== 'string') return null;
  const normalized = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  // Halaman admin blog bukan BlogDetail (prefix /blog/ akan salah memuatnya)
  if (normalized.startsWith('/blog/admin') || normalized.startsWith('/blog/secret-login') || normalized.startsWith('/blog-admin')) {
    return null;
  }
  if (exactLoaders.has(normalized)) return exactLoaders.get(normalized);
  for (const [prefix, loader] of PREFIX_LOADERS) {
    if (normalized.startsWith(prefix)) return loader;
  }
  return null;
}

/** Memuat chunk route tujuan lebih awal; aman dipanggil berulang. */
export function preloadRoute(pathname) {
  const loader = resolveRouteLoader(pathname);
  if (!loader) return;
  const key = pathname.toLowerCase();
  if (preloadedPaths.has(key)) return;
  preloadedPaths.add(key);
  try {
    const result = loader();
    if (result && typeof result.catch === 'function') result.catch(() => {});
  } catch {
    // Prefetch bersifat oportunistik; kegagalan ditangani React.lazy saat navigasi.
  }
}
