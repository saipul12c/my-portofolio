import { BrowserRouter as Router, Routes, Route, useLocation, useNavigationType, Navigate } from "react-router-dom";
import { preloadRoute } from "./routes/routeLoaders";
import { useEffect, useState, lazy, Suspense } from "react";
import { AnimatePresence, motion } from "framer-motion";

// 🌐 Komponen global
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import ProtectedErrorPage from "./components/ProtectedErrorPage";
import { ErrorProvider } from "./context/ErrorContext";
import UpdateNotification from "./components/UpdateNotification";
import MaintenanceNotification from "./components/MaintenanceNotification";
import { AdsProvider } from "./context/AdsContext";
import AdSlot from "./components/ads/AdSlot";


// 🎬 Loader animasi
import Loader from "./pages/loader/loader";

// tombol bantuan
import HelpButton from "./components/HelpButton";
const Doct = lazy(() => import("./components/helpbutton/docs/HelpDocsItem"));
const FAQ = lazy(() => import("./components/helpbutton/faq/HelpFAQItem"));
const Info = lazy(() => import("./components/helpbutton/versiWeb/HelpVersionInfo"));
const InfoDetail = lazy(() => import("./components/helpbutton/versiWeb/detail/HelpVersionDetail"));
const Komit = lazy(() => import("./components/helpbutton/komit/HelpCommitmentItem"));
const DetailCommitment = lazy(() => import("./components/helpbutton/komit/detail/DetailCommitment"));

// 🛡️ Tambahan: Launch guard dan halaman launching
import LaunchGuard from "./components/LaunchGuard";
const LaunchingPage = lazy(() => import("./pages/LaunchingPage"));
import { MaintenanceProvider } from "./context/MaintenanceContext";
import MaintenanceGuard from "./components/MaintenanceGuard";
import MaintenanceAdminProtectedRoute from "./pages/admin/maintenance/MaintenanceAdminProtectedRoute";
import {
  MAINTENANCE_ADMIN_LOGIN_PATH,
  MAINTENANCE_ADMIN_DASHBOARD_PATH,
} from "./config/maintenanceRoutes";
const MaintenanceAdminLogin = lazy(() => import("./pages/admin/maintenance/MaintenanceAdminLogin"));
const MaintenanceDashboard = lazy(() => import("./pages/admin/maintenance/MaintenanceDashboard"));
const SystemStatus = lazy(() => import("./pages/status/SystemStatus"));

// website tambahan
const Qodam = lazy(() => import("./pages/website/qodam/Qodam.jsx"));
const Zodiak = lazy(() => import("./pages/website/zodiak/Zodiak.jsx"));
const BuatKamu = lazy(() => import("./pages/website/seru/BuatKamu.jsx"));
const DaftarListApp = lazy(() => import("./pages/daftarlistApp/DaftarListApp.jsx"));
const AppDetailPage = lazy(() => import("./pages/daftarlistApp/AppDetailPage.jsx"));

// 📄 Semua halaman utama
const Home = lazy(() => import("./pages/Home"));
const About = lazy(() => import("./pages/tentang/About"));
const Contact = lazy(() => import("./pages/admin/Contact"));
const Photography = lazy(() => import("./pages/foto/Photography"));
const Projects = lazy(() => import("./pages/projek/Projects"));
const ProjectDetail = lazy(() => import("./pages/projek/detail/ProjectDetail"));
const Gallery = lazy(() => import("./pages/kenangan/Gallery"));
const ShortDetail = lazy(() => import("./pages/kenangan/ShortDetail"));
const ImageDetail = lazy(() => import("./pages/kenangan/ImageDetail"));
const VideoDetail = lazy(() => import("./pages/kenangan/VideoDetail"));
const AlbumDetail = lazy(() => import("./pages/kenangan/AlbumDetail"));
const TahunBaru = lazy(() => import("./pages/website/tahunbaru/happynewyears"));

const Testimoni = lazy(() => import("./pages/pengalaman/Testimoni"));
const DetailPenggunaPage = lazy(() => import("./pages/pengalaman/users/DetailPenggunaPage"));
const DetailPerusahaanPage = lazy(() => import("./pages/pengalaman/company/DetailPerusahaanPage"));

// 📄 Halaman tambahan
const Certificates = lazy(() => import("./pages/sertif/Certificates"));
const SoftSkills = lazy(() => import("./pages/skills/SoftSkills"));
const Education = lazy(() => import("./pages/sekolah/education"));
const Visi = lazy(() => import("./pages/visi/visi"));
const CVsaya = lazy(() => import("./pages/cv/CVsaya"));
const Streming = lazy(() => import("./pages/streming/Tubs"));

const Live = lazy(() => import("./pages/live/Live"));
const LiveDaftar = lazy(() => import("./pages/live/auth/Daftar"));
const LiveLogin = lazy(() => import("./pages/live/auth/Login"));
const LiveResetPassword = lazy(() => import("./pages/live/auth/ResetPassword"));
const DashboardLive = lazy(() => import("./pages/live/dash/dashboard"));
const ProfileLive = lazy(() => import("./pages/live/users/Profile"));

const AI_Docs = lazy(() => import("./pages/help/AI_Docs"));
const AI_DocDetail = lazy(() => import("./pages/help/ai/AI_DocDetail"));
const Keamanan = lazy(() => import("./pages/help/panduan/Keamanan"));
const Privasi = lazy(() => import("./pages/help/panduan/Privasi"));
const ChatbotSettingsRoute = lazy(() => import("./pages/help/ChatbotSettingsRoute"));
const Owner = lazy(() => import("./pages/owner/Profile_admin"));
const HelpFAQriwayat = lazy(() => import("./components/helpbutton/faq/riwayat/HelpFAQriwayat"));
const Portal = lazy(() => import("./pages/portal/Portal"));

const Hobbies = lazy(() => import("./pages/hub/Hobbies"));
const HobbiesDetail = lazy(() => import("./pages/hub/HobbyDetail.jsx"));
const S1PGMI = lazy(() => import("./pages/akademik/sarjana/S1"));
const KKN = lazy(() => import("./pages/akademik/sarjana/kkn/KKN"));
const Sidang = lazy(() => import("./pages/akademik/sarjana/sidang/Sidang"));
const Sempro = lazy(() => import("./pages/akademik/sarjana/sempro/Sempro"));
const Wisuda = lazy(() => import("./pages/akademik/sarjana/wisuda/Wisuda"));

const Blog = lazy(() => import("./pages/blog/Blog"));
const BlogDetail = lazy(() => import("./pages/blog/detail/BlogDetail"));
const Detailusers = lazy(() => import("./pages/blog/users/DetailProfile"));
const BlogAdminLogin = lazy(() => import("./pages/blog/admin/BlogAdminLogin"));
const BlogAdminDashboard = lazy(() => import("./pages/blog/admin/BlogAdminDashboard"));
import BlogAdminProtectedRoute from "./pages/blog/admin/BlogAdminProtectedRoute";
const Bahasa = lazy(() => import("./pages/bahasa/Bahasa"));
const DetailBahasa = lazy(() => import("./pages/bahasa/detailbahasa/detail"));
const Komunitas = lazy(() => import("./pages/Komunitas/Komo"));
const Comingsoon = lazy(() => import("./pages/Fitur/comingsoon"));

// halaman komunitias - IMPLEMENTASI BARU
const KomonitiWrapper = lazy(() => import("./pages/discond/KomonitiWrapper"));
import { CommunityProvider } from './context/CommunityContext';
import { AuthProvider as AppAuthProvider } from './context/AuthContext';
const Login = lazy(() => import('./pages/auth/Login'));
const Register = lazy(() => import('./pages/auth/Register'));
const Profile = lazy(() => import('./pages/auth/Profile'));
import RequireAuth from './components/RequireAuth';

// ⚠️ Halaman error kustom
const NotFound = lazy(() => import("./pages/errors/NotFound"));
const ServerError = lazy(() => import("./pages/errors/ServerError"));
const Unauthorized = lazy(() => import("./pages/errors/Unauthorized"));
const Forbidden = lazy(() => import("./pages/errors/Forbidden"));
const Timeout = lazy(() => import("./pages/errors/Timeout"));
const BadGateway = lazy(() => import("./pages/errors/BadGateway"));
const Maintenance = lazy(() => import("./pages/errors/Maintenance"));

// ✅ Import hook untuk manage recaptcha visibility
import { useRecaptchaVisibility } from './hooks/useRecaptchaVisibility';

// ✅ NEW: Import RecaptchaProvider
import { RecaptchaProvider } from './context/RecaptchaContext';

// ✅ Prefetch chunk route tujuan saat intent terdeteksi (hover/focus/touch
// pada link). Tanpa ini, chunk lazy baru diunduh saat klik — halaman tujuan
// terasa lama dan membeku di spinner Suspense, terutama kunjungan pertama.
function RouteIntentPrefetcher() {
  useEffect(() => {
    const preloadFromEvent = (event) => {
      const anchor = event.target?.closest?.("a[href]");
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href || !href.startsWith("/")) return;
      try {
        preloadRoute(new URL(href, window.location.origin).pathname);
      } catch {
        // URL tidak valid: abaikan, navigasi normal tetap berjalan.
      }
    };
    document.addEventListener("mouseover", preloadFromEvent, { passive: true });
    document.addEventListener("focusin", preloadFromEvent);
    document.addEventListener("touchstart", preloadFromEvent, { passive: true });
    return () => {
      document.removeEventListener("mouseover", preloadFromEvent);
      document.removeEventListener("focusin", preloadFromEvent);
      document.removeEventListener("touchstart", preloadFromEvent);
    };
  }, []);
  return null;
}

// ✅ Layout dengan Navbar & Footer (untuk halaman biasa)
const DefaultLayout = ({ children }) => {
  // useLocation is imported from react-router-dom above
  const location = useLocation();
  const [isMobile, setIsMobile] = useState(false);

  // Deteksi mobile/desktop
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768); // Tailwind md breakpoint
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Routes where we DON'T want the Navbar, Footer and HelpButton shown.
  // Keep each path as a separate string. For profile routes we match by prefix.
  const hideLayoutPaths = [
    "/streming",
    "/zodiak",
    "/qodam",
    "/discord",
    "/komunitas",
    "/discord/profile",
    "/Live-Discussion",
    "/blog-admin",
    "/blog/secret-login",
    "/blog/admin",
    "/internal/ctrl-m9x",
    "/503",
    "/year-end",
    "/buat-kamu"
  ];

  // If the pathname begins with any of these, hide header/footer (case-insensitive)
  const currentPath = location.pathname.toLowerCase();
  const shouldHideAlways = hideLayoutPaths.some((p) => {
    const target = p.toLowerCase();
    return currentPath === target || currentPath.startsWith(`${target}/`);
  });

  // Untuk /portal, hanya hide di mobile
  const isPortal = location.pathname === "/portal";
  const shouldHidePortal = isPortal && isMobile;

  const shouldHide = shouldHideAlways || shouldHidePortal;
  const isLiveChatRoom = currentPath === "/live-discussion";

  return (
    <div className={`flex flex-col ${isLiveChatRoom ? 'h-[100dvh] max-h-[100dvh] overflow-hidden' : 'min-h-screen'}`}>
      {!shouldHide && <Navbar />}
      {!shouldHide && (
        <AdSlot
          placement="global-top"
          containerClassName="w-full max-w-7xl mx-auto px-4 sm:px-6 pt-4"
        />
      )}
      <main className={`flex-grow overflow-x-clip ${isLiveChatRoom ? 'h-full overflow-hidden' : ''}`}>{children}</main>
      {!shouldHide && (
        <AdSlot
          placement="global-bottom"
          className="my-8 sm:my-10"
          containerClassName="w-full max-w-7xl mx-auto px-4 sm:px-6"
        />
      )}
      {!shouldHide && <Footer />}
      {!shouldHide && <HelpButton />}
    </div>
  );
};

// ✅ Layout tanpa Navbar & Footer (untuk halaman khusus)
const PlainLayout = ({ children }) => (
  <main className="min-h-screen">
    {children}
  </main>
);

// ✅ Komponen untuk melacak lokasi halaman dan reCAPTCHA visibility
function PageTracker() {
  const location = useLocation();
  const navigationType = useNavigationType();

  // Gunakan hook untuk manage reCAPTCHA visibility berdasarkan lokasi
  useRecaptchaVisibility();

  // Reset scroll instan pada navigasi baru (PUSH). Sebelumnya tidak ada
  // ScrollToTop global: posisi scroll lama dipertahankan (terbuka di tengah
  // halaman baru) dan halaman yang memakai scroll-to-top `smooth` saat mount
  // menghabiskan ~1 detik animasi scroll yang terasa seperti lag. Tombol
  // Back/Forward (POP) tidak diubah agar restorasi scroll browser tetap jalan.
  useEffect(() => {
    if (navigationType === "PUSH" && !location.hash) {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    }
  }, [location.pathname, navigationType, location.hash]);

  useEffect(() => {
    if (import.meta && import.meta.env && import.meta.env.DEV) {
      try { console.log("Current page:", location.pathname); } catch { /* ignore */ }
    }
    // Store only the last visited path to avoid heavy storage and logs
    try { localStorage.setItem("lastVisitedPage", location.pathname); } catch { /* ignore */ }
  }, [location]);

  return null;
}

export default function App() {
  // State untuk mengontrol tampilan loader
  const [isLoading, setIsLoading] = useState(true);

  // Efek transisi cerdas (Non-blocking Hydration Curtain)
  // Konten utama langsung di-render di DOM agar tidak memblokir crawler/FCP, sementara loader tampil sebagai overlay singkat
  useEffect(() => {
    // Overlay loader menahan interaksi selama tampil: minimum 3 detik
    // terasa seperti halaman freeze setiap load. 1 detik cukup untuk animasi masuk.
    const MIN_LOADING_MS = 1000;
    const MAX_LOADING_MS = 6000;
    const startTime = Date.now();
    let timer;
    let fallbackTimer;

    const hideLoader = () => {
      if (fallbackTimer) clearTimeout(fallbackTimer);
      const elapsed = Date.now() - startTime;
      const remaining = Math.max(0, MIN_LOADING_MS - elapsed);
      timer = setTimeout(() => {
        setIsLoading(false);
      }, remaining);
    };

    if (document.readyState === 'complete') {
      hideLoader();
    } else {
      window.addEventListener('load', hideLoader, { once: true });
      fallbackTimer = setTimeout(() => {
        window.removeEventListener('load', hideLoader);
        setIsLoading(false);
      }, MAX_LOADING_MS);
    }

    return () => {
      if (timer) clearTimeout(timer);
      if (fallbackTimer) clearTimeout(fallbackTimer);
      window.removeEventListener('load', hideLoader);
    };
  }, []);

  return (
    <Router>
      <ErrorProvider>
        <AppAuthProvider>
          <MaintenanceProvider>
            <AdsProvider>
              <RecaptchaProvider>
              <CommunityProvider>
                <div className="flex flex-col min-h-screen bg-[var(--color-gray-900)] text-white selection:bg-cyan-400/30 selection:text-cyan-200">
                  {/* Animasi Loader (Overlay non-blocking) */}
                  <AnimatePresence mode="wait">
                    {isLoading && <Loader key="loader" />}
                  </AnimatePresence>

                  {/* Konten utama aplikasi langsung di-render agar siap untuk crawler & FCP */}
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.4, ease: "easeOut" }}
                  >
                    {/* Pindahkan usePageTracker ke dalam Router */}
                    <PageTracker />
                    <RouteIntentPrefetcher />
                    {/* Notifikasi pembaruan versi website */}
                    <UpdateNotification />
                    {/* Notifikasi deteksi Maintenance halaman / layanan secara real-time */}
                    <MaintenanceNotification />
                    {/* 🎉 Sambutan Tahun Baru Otomatis (Muncul saat Akhir Tahun & 3 Hari Awal Tahun) */}
                    <Suspense fallback={null}>
                      <TahunBaru isGlobal={true} />
                    </Suspense>
                    <MaintenanceGuard>
                      <Suspense fallback={
                        <div className="min-h-[60vh] max-w-6xl mx-auto w-full px-6 py-16" aria-busy="true">
                          <div className="h-10 w-2/3 max-w-md rounded-xl bg-white/10 animate-pulse" />
                          <div className="mt-6 h-4 w-1/2 max-w-sm rounded bg-white/10 animate-pulse" />
                          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            <div className="h-44 rounded-2xl bg-white/5 animate-pulse" />
                            <div className="h-44 rounded-2xl bg-white/5 animate-pulse" />
                            <div className="h-44 rounded-2xl bg-white/5 animate-pulse" />
                          </div>
                        </div>
                      }>
                        <Routes>
                          {/* Redirects: direct certain paths to /coming-soon
                  Disabled temporarily to re-enable development for these routes.
                  Previous redirect lines are kept here (commented) so nothing is deleted. */}
                          <Route path="/discord" element={<Navigate to="/coming-soon/discond" replace />} />
                          <Route path="/discord/profile" element={<Navigate to="/coming-soon/discond" replace />} />
                          <Route path="/komunitas" element={<Navigate to="/coming-soon/komunitas-id" replace />} />
                          <Route path="/streming" element={<Navigate to="/coming-soon" replace />} />
                          <Route path="/login" element={<Navigate to="/coming-soon" replace />} />
                          <Route path="/register" element={<Navigate to="/coming-soon" replace />} />

                          {/* 🛠️ Modul Admin Maintenance — tersembunyi & dilindungi Supabase Auth */}
                          <Route path={MAINTENANCE_ADMIN_LOGIN_PATH} element={<MaintenanceAdminLogin />} />
                          <Route
                            path={MAINTENANCE_ADMIN_DASHBOARD_PATH}
                            element={
                              <MaintenanceAdminProtectedRoute>
                                <MaintenanceDashboard />
                              </MaintenanceAdminProtectedRoute>
                            }
                          />
                          <Route
                            path="/internal/ctrl-m9x"
                            element={<Navigate to={MAINTENANCE_ADMIN_DASHBOARD_PATH} replace />}
                          />
                          {/* Sub-path admin yang tidak dikenal kembali ke dashboard,
                              bukan jatuh ke halaman 404 publik. */}
                          <Route
                            path="/internal/ctrl-m9x/*"
                            element={<Navigate to={MAINTENANCE_ADMIN_DASHBOARD_PATH} replace />}
                          />

                          {/* 🚀 Halaman Launching — berdiri sendiri */}
                          <Route path="/launching" element={<LaunchingPage />} />

                          {/* 🌍 Route dengan layout default (dengan navbar & footer) */}
                          <Route
                            path="/*"
                            element={
                              <LaunchGuard>
                                <DefaultLayout>
                                  <Routes>
                                    {/* 🌍 Halaman utama */}
                                    <Route path="/" element={<Home />} />
                                    <Route path="/about" element={<About />} />
                                    <Route path="/contact" element={<Contact />} />
                                    <Route path="/photography" element={<Photography />} />

                                    <Route path="/gallery" element={<Gallery />} />
                                    <Route path="/gallery/shorts/:id" element={<ShortDetail />} />
                                    <Route path="/gallery/images/:id" element={<ImageDetail />} />
                                    <Route path="/gallery/videos/:id" element={<VideoDetail />} />
                                    <Route path="/gallery/albums/:id" element={<AlbumDetail />} />

                                    {/* 💬 Halaman testimoni */}
                                    <Route path="/testimoni" element={<Testimoni />} />
                                    <Route path="/testimoni/:id" element={<Testimoni />} />
                                    <Route path="/testimoni/authors/:slug" element={<DetailPenggunaPage />} />
                                    <Route path="/testimoni/perusahaan/:slug" element={<DetailPerusahaanPage />} />

                                    {/* ❓ Halaman bantuan */}
                                    <Route path="/help/version" element={<Info />} />
                                    <Route path="/help/version/:slug" element={<InfoDetail />} />
                                    <Route path="/help/docs" element={<Doct />} />
                                    <Route path="/help/docs/ai" element={<AI_Docs />} />
                                    <Route path="/help/docs/ai/:slug" element={<AI_DocDetail />} />
                                    <Route path="/help/faq" element={<FAQ />} />
                                    <Route path="/help/faq/riwayat/ai" element={<HelpFAQriwayat />} />
                                    <Route path="/help/faq/riwayat/ai/:slug" element={<HelpFAQriwayat />} />
                                    <Route path="/live-cs/security" element={<Keamanan />} />
                                    <Route path="/live-cs/privacy" element={<Privasi />} />
                                    <Route path="/privacy" element={<Navigate to="/live-cs/privacy" replace />} />
                                    <Route path="/security" element={<Navigate to="/live-cs/security" replace />} />
                                    <Route path="/help/panduan/keamanan" element={<Navigate to="/live-cs/security" replace />} />
                                    <Route path="/help/panduan/privasi" element={<Navigate to="/live-cs/privacy" replace />} />

                                    <Route path="/help/chatbot/settings/:tabId?" element={<ChatbotSettingsRoute />} />
                                    <Route path="/year-end" element={<TahunBaru />} />

                                    <Route path="/help/commitment" element={<Komit />} />
                                    <Route path="/help/commitment/:slug" element={<DetailCommitment />} />

                                    {/* 💼 Halaman proyek - DUAL ROUTE SUPPORT */}
                                    <Route path="/projects" element={<Projects />} />
                                    <Route path="/projects/:id" element={<Projects />} />
                                    <Route
                                      path="/project-detail/:id"
                                      element={<ProjectDetail />}
                                    />

                                    {/* 📘 Halaman tambahan dari About */}
                                    <Route
                                      path="/certificates"
                                      element={<Certificates />}
                                    />
                                    <Route path="/SoftSkills" element={<SoftSkills />} />
                                    <Route path="/softskills" element={<SoftSkills />} />
                                    {/* 🧠 Detail Soft Skill */}
                                    <Route path="/SoftSkills/:id" element={<SoftSkills />} />
                                    <Route path="/softskills/:id" element={<SoftSkills />} />
                                    <Route path="/education" element={<Education />} />
                                    <Route path="/cv-saya" element={<CVsaya />} />
                                    <Route path="/visi" element={<Visi />} />

                                    <Route path="/hobbies/:slug" element={<HobbiesDetail />} />
                                    <Route path="/hobbies" element={<Hobbies />} />

                                    <Route path="/blog" element={<Blog />} />
                                    <Route path="/blog/:slug" element={<BlogDetail />} />
                                    <Route path="/blog/authors/:slug" element={<Detailusers />} />

                                    {/* 🛡️ Halaman Rahasia: Login & Dashboard Khusus Manajemen Blog */}
                                    <Route path="/blog-admin/login" element={<BlogAdminLogin />} />
                                    <Route path="/blog/secret-login" element={<BlogAdminLogin />} />
                                    <Route path="/blog/admin/login" element={<BlogAdminLogin />} />
                                    <Route
                                      path="/blog-admin/dashboard"
                                      element={
                                        <BlogAdminProtectedRoute>
                                          <BlogAdminDashboard />
                                        </BlogAdminProtectedRoute>
                                      }
                                    />
                                    <Route
                                      path="/blog/admin/dashboard"
                                      element={
                                        <BlogAdminProtectedRoute>
                                          <BlogAdminDashboard />
                                        </BlogAdminProtectedRoute>
                                      }
                                    />
                                    <Route path="/blog-admin" element={<Navigate to="/blog-admin/dashboard" replace />} />
                                    <Route path="/blog/admin" element={<Navigate to="/blog-admin/dashboard" replace />} />

                                    <Route path="/bahasa" element={<Bahasa />} />
                                    <Route path="/bahasa/detail/:slug" element={<DetailBahasa />} />
                                    <Route path="/owner" element={<Owner />} />

                                    <Route path="/S1-PGMI" element={<S1PGMI />} />
                                    <Route path="/kkn" element={<KKN />} />
                                    <Route path="/kkn-desa-kundan-haruyan-dayak" element={<KKN />} />
                                    <Route path="/sempro-skripsi" element={<Sempro />} />
                                    <Route path="/sidang-skripsi" element={<Sidang />} />
                                    <Route path="/wisuda" element={<Wisuda />} />

                                    {/* website tambahan & daftar aplikasi */}
                                    <Route path="/qodam" element={<Qodam />} />
                                    <Route path="/zodiak" element={<Zodiak />} />
                                    <Route path="/buat-kamu" element={<BuatKamu />} />
                                    <Route path="/apps" element={<DaftarListApp />} />
                                    <Route path="/apps/detail/:id" element={<AppDetailPage />} />
                                    <Route path="/daftar-aplikasi" element={<DaftarListApp />} />
                                    <Route path="/daftar-aplikasi/detail/:id" element={<AppDetailPage />} />
                                    <Route path="/daftar-app" element={<DaftarListApp />} />
                                    <Route path="/daftarlistApp" element={<DaftarListApp />} />
                                    <Route path="/coming-soon" element={<Comingsoon />} />
                                    <Route path="/coming-soon/:slug" element={<Comingsoon />} />
                                    <Route path="/streming" element={<RequireAuth><Streming /></RequireAuth>} />

                                    {/* Live rooms feature */}
                                    <Route path="/Live-Discussion" element={<Live />} />
                                    <Route path="/Live-Discussion/login" element={<LiveLogin />} />
                                    <Route path="/Live-Discussion/reset-password" element={<LiveResetPassword />} />
                                    <Route path="/Live-Discussion/daftar" element={<LiveDaftar />} />
                                    <Route path="/Live-Discussion/profile" element={<ProfileLive />} />
                                    <Route path="/Live-Discussion/profile/:email" element={<ProfileLive />} />
                                    <Route path="/Live-Discussion/dashboard" element={<DashboardLive />} />

                                    <Route path="/login" element={<Login />} />
                                    <Route path="/register" element={<Register />} />
                                    <Route path="/profile" element={<RequireAuth><Profile /></RequireAuth>} />
                                    <Route path="/portal" element={<Portal />} />
                                    <Route path="/status" element={<SystemStatus />} />

                                    {/* ⚠️ Halaman error */}
                                    <Route
                                      path="/401"
                                      element={
                                        <ProtectedErrorPage component={Unauthorized} />
                                      }
                                    />
                                    <Route
                                      path="/403"
                                      element={<ProtectedErrorPage component={Forbidden} />}
                                    />
                                    <Route
                                      path="/408"
                                      element={<ProtectedErrorPage component={Timeout} />}
                                    />
                                    <Route
                                      path="/500"
                                      element={<ProtectedErrorPage component={ServerError} />}
                                    />
                                    <Route
                                      path="/502"
                                      element={<ProtectedErrorPage component={BadGateway} />}
                                    />
                                    <Route
                                      path="/503"
                                      element={
                                        <ProtectedErrorPage component={Maintenance} />
                                      }
                                    />

                                    {/* 🕳️ Fallback 404 */}
                                    <Route path="*" element={<NotFound />} />
                                  </Routes>
                                </DefaultLayout>
                              </LaunchGuard>
                            }
                          />

                          {/* ✅ Route khusus tanpa Navbar & Footer */}
                          {/* 🛡️ Discord dengan LaunchGuard tapi tanpa layout standar */}
                          <Route
                            path="/discord/*"
                            element={
                              <LaunchGuard>
                                <PlainLayout>
                                  <KomonitiWrapper />
                                </PlainLayout>
                              </LaunchGuard>
                            }
                          />

                          {/* 🛡️ Komunitas dengan LaunchGuard tapi tanpa layout standar */}
                          <Route
                            path="/komunitas"
                            element={
                              <LaunchGuard>
                                <PlainLayout>
                                  <Komunitas />
                                </PlainLayout>
                              </LaunchGuard>
                            }
                          />
                        </Routes>
                      </Suspense>
                    </MaintenanceGuard>
                  </motion.div>
                </div>
              </CommunityProvider>
            </RecaptchaProvider>
            </AdsProvider>
          </MaintenanceProvider>
        </AppAuthProvider>
      </ErrorProvider>
    </Router>
  );
}