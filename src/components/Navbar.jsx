import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "react-router-dom";
import {
  Menu, X, Home, Info, Camera, Folder, Image, Mail, BookOpen,
  ChevronDown, Sparkles, Compass
} from "lucide-react";
import docsData from "../data/helpbutton/docs/docsSections.json";
import PLANNED_VERSIONS from "./helpbutton/versiWeb/data/plannedVersions";
import { useMaintenance } from "../context/useMaintenance";
import { useSocialMedia } from "../context/useSocialMedia";
import { resolveRouteMaintenance } from "../config/maintenanceRoutes";
import SocialIcon from "./social/SocialIcon";

export default function Navbar() {
  const location = useLocation();
  const { config: maintenanceConfig } = useMaintenance();
  const { getLinksForPlacement } = useSocialMedia();
  const navbarSocialLinks = getLinksForPlacement("navbar");
  const isRouteMaint = (path) => resolveRouteMaintenance(path, maintenanceConfig).isUnderMaintenance;
  const [isOpen, setIsOpen] = useState(false);
  const [portfolioDropdownOpen, setPortfolioDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  const rawVersion =
    import.meta.env.VITE_APP_VERSION ||
    (typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "1.0.0");
  const displayVersion = rawVersion.startsWith("v") ? rawVersion : `v${rawVersion}`;
  const versionSlug = displayVersion.toLowerCase().replace(/\./g, "-").replace(/[^a-z0-9-]/g, "");

  const normalizedVersion = rawVersion.replace(/^v/, "");
  let resolvedVersionSlug = null;

  try {
    const docMatch = docsData.find(d => d && (d.version === normalizedVersion || d.version === rawVersion || d.version === displayVersion.replace(/^v/, '')));
    if (docMatch && docMatch.slug) {
      resolvedVersionSlug = docMatch.slug;
    }
  } catch {
    // ignore if docsData not available
  }

  if (!resolvedVersionSlug) {
    const plannedMatch = PLANNED_VERSIONS.find(p => p.version && p.version.replace(/^v/, "") === normalizedVersion);
    if (plannedMatch) {
      resolvedVersionSlug = plannedMatch.version.toLowerCase().replace(/\./g, "-");
    }
  }

  if (!resolvedVersionSlug) resolvedVersionSlug = versionSlug;

  // Tutup dropdown desktop saat klik di luar
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setPortfolioDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Tutup menu mobile & dropdown saat rute berpindah
  useEffect(() => {
    setIsOpen(false);
    setPortfolioDropdownOpen(false);
  }, [location.pathname]);

  // 1. Menu Utama
  const mainLinks = [
    { to: "/", label: "Home", icon: <Home size={18} /> },
    { to: "/about", label: "About", icon: <Info size={18} /> },
  ];

  // 2. Karya & Portofolio (Showcase)
  const portfolioLinks = [
    { to: "/daftar-aplikasi", label: "Apps Hub", icon: <Sparkles size={18} />, desc: "Semua Aplikasi & Tools" },
    { to: "/projects", label: "Projects", icon: <Folder size={18} />, desc: "Aplikasi & Kode" },
    { to: "/photography", label: "Photography", icon: <Camera size={18} />, desc: "Karya Fotografi" },
    { to: "/gallery", label: "Gallery", icon: <Image size={18} />, desc: "Momen & Album" },
    { to: "/blog", label: "Blog", icon: <BookOpen size={18} />, desc: "Artikel & Tulisan" },
  ];

  // Portfolio items for desktop dropdown (excluding blog as blog is top-level on desktop)
  const desktopPortfolioLinks = portfolioLinks.slice(0, 4);

  // 3. Kontak
  const contactLink = { to: "/contact", label: "Contact", icon: <Mail size={18} /> };

  const isDesktopPortfolioActive = desktopPortfolioLinks.some(link => location.pathname === link.to);
  const hasPortfolioMaintenance = desktopPortfolioLinks.some(link => isRouteMaint(link.to));

  return (
    <nav className="backdrop-blur-md bg-[#0f172a]/90 text-white sticky top-0 z-50 shadow-md border-b border-blue-900/30">
      <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
        {/* LOGO */}
        <Link
          to="/"
          className="text-2xl md:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-blue-400 via-cyan-300 to-blue-500 bg-clip-text text-transparent hover:opacity-80 transition"
        >
          My<span className="text-gray-100">-Portfolio</span>
        </Link>

        {/* Tombol Hamburger (Mobile) */}
        <button
          className="md:hidden focus:outline-none text-blue-300 hover:text-white transition p-1.5 rounded-lg hover:bg-white/5"
          onClick={() => setIsOpen(!isOpen)}
          aria-label="Toggle menu"
        >
          {isOpen ? <X size={26} /> : <Menu size={26} />}
        </button>

        {/* Menu Desktop (Dikelompokkan menjadi 5 tombol rapi) */}
        <ul className="hidden md:flex items-center gap-6">
          {/* Menu Utama: Home & About */}
          {mainLinks.map((item) => {
            const maint = isRouteMaint(item.to);
            return (
              <li key={item.to}>
                <Link
                  to={item.to}
                  className={`relative flex items-center gap-2 text-base font-medium tracking-wide transition-all duration-300 ${
                    location.pathname === item.to
                      ? "text-cyan-400 after:content-[''] after:absolute after:-bottom-1 after:left-0 after:w-full after:h-[2px] after:bg-cyan-400"
                      : "text-gray-300 hover:text-cyan-300 hover:drop-shadow-[0_0_8px_rgba(6,182,212,0.7)]"
                  }`}
                >
                  <span className="text-cyan-300">{item.icon}</span>
                  <span>{item.label}</span>
                  {maint && (
                    <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase bg-amber-500/20 text-amber-300 border border-amber-400/35">
                      Maintenance
                    </span>
                  )}
                </Link>
              </li>
            );
          })}

          {/* Dropdown Karya & Portofolio */}
          <li className="relative" ref={dropdownRef}>
            <button
              onClick={() => setPortfolioDropdownOpen(!portfolioDropdownOpen)}
              onMouseEnter={() => setPortfolioDropdownOpen(true)}
              className={`relative flex items-center gap-1.5 text-base font-medium tracking-wide transition-all duration-300 cursor-pointer ${
                isDesktopPortfolioActive
                  ? "text-cyan-400 after:content-[''] after:absolute after:-bottom-1 after:left-0 after:w-full after:h-[2px] after:bg-cyan-400"
                  : "text-gray-300 hover:text-cyan-300 hover:drop-shadow-[0_0_8px_rgba(6,182,212,0.7)]"
              }`}
            >
              <span className="text-cyan-300"><Folder size={18} /></span>
              <span>Portfolio</span>
              {hasPortfolioMaintenance && (
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" title="Sebagian halaman portofolio sedang Maintenance" />
              )}
              <ChevronDown size={14} className={`transition-transform duration-200 ${portfolioDropdownOpen ? "rotate-180" : ""}`} />
            </button>

            {/* Floating Dropdown Card */}
            {portfolioDropdownOpen && (
              <div
                onMouseLeave={() => setPortfolioDropdownOpen(false)}
                className="absolute top-full left-0 mt-3 w-64 p-2 bg-[#09152b]/95 backdrop-blur-2xl border border-cyan-500/20 rounded-2xl shadow-2xl shadow-cyan-950/50 z-50 animate-in fade-in zoom-in-95 duration-150"
              >
                <div className="text-[10px] font-bold tracking-widest uppercase text-cyan-400/80 px-3 py-1.5">
                  Karya & Galeri
                </div>
                <div className="space-y-1">
                  {desktopPortfolioLinks.map((sub) => {
                    const isActive = location.pathname === sub.to;
                    const subMaint = isRouteMaint(sub.to);
                    return (
                      <Link
                        key={sub.to}
                        to={sub.to}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 ${
                          isActive
                            ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30"
                            : "text-gray-300 hover:text-white hover:bg-white/10"
                        }`}
                      >
                        <div className={`p-1.5 rounded-lg ${isActive ? "bg-cyan-400/20 text-cyan-300" : "bg-white/5 text-cyan-400"}`}>
                          {sub.icon}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-semibold leading-tight flex items-center gap-1.5">
                            <span>{sub.label}</span>
                            {subMaint && (
                              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase bg-amber-500/20 text-amber-300 border border-amber-400/35">
                                Maint.
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-gray-400 leading-tight mt-0.5">{sub.desc}</div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </li>

          {/* Blog */}
          <li>
            <Link
              to="/blog"
              className={`relative flex items-center gap-2 text-base font-medium tracking-wide transition-all duration-300 ${
                location.pathname === "/blog" || location.pathname.startsWith("/blog/")
                  ? "text-cyan-400 after:content-[''] after:absolute after:-bottom-1 after:left-0 after:w-full after:h-[2px] after:bg-cyan-400"
                  : "text-gray-300 hover:text-cyan-300 hover:drop-shadow-[0_0_8px_rgba(6,182,212,0.7)]"
              }`}
            >
              <span className="text-cyan-300"><BookOpen size={18} /></span>
              <span>Blog</span>
              {isRouteMaint("/blog") && (
                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase bg-amber-500/20 text-amber-300 border border-amber-400/35">
                  Maintenance
                </span>
              )}
            </Link>
          </li>

          {/* Contact (CTA Button) */}
          <li>
            <Link
              to={contactLink.to}
              className={`flex items-center gap-2 text-sm font-semibold px-4 py-2 rounded-xl transition-all duration-300 ${
                location.pathname === contactLink.to
                  ? "bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-900 shadow-md shadow-cyan-500/30"
                  : "bg-white/5 border border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/20 hover:border-cyan-400 hover:scale-105"
              }`}
            >
              <span>{contactLink.icon}</span>
              <span>{contactLink.label}</span>
              {isRouteMaint(contactLink.to) && (
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" title="Halaman Contact sedang Maintenance" />
              )}
            </Link>
          </li>
        </ul>
      </div>

      {/* Menu Mobile Drawer (Render via portal agar selalu di atas layer apapun) */}
      {typeof document !== "undefined" &&
        createPortal(
          <>
            {/* Backdrop overlay */}
            <div
              className={`fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${
                isOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
              }`}
              style={{ zIndex: 9998 }}
              onClick={() => setIsOpen(false)}
            />

            {/* Drawer Sidebar */}
            <div
              className={`md:hidden fixed top-0 right-0 h-[100dvh] max-h-[100dvh] w-[82%] sm:w-80 max-w-[340px] bg-gradient-to-b from-[#091124] via-[#07162c] to-[#040a14] backdrop-blur-2xl shadow-2xl border-l border-cyan-500/20 transform transition-transform duration-300 ease-in-out rounded-l-3xl flex flex-col z-[9999] overflow-hidden ${
                isOpen ? "translate-x-0" : "translate-x-full"
              }`}
              style={{ willChange: "transform" }}
            >
              {/* 1. Header (Profil Singkat & Tombol Close) - Flex-shrink-0 */}
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-cyan-500/15 flex-shrink-0 bg-white/[0.02]">
                <Link
                  to="/"
                  className="flex items-center gap-3 min-w-0"
                  onClick={() => setIsOpen(false)}
                >
                  <div className="h-10 w-10 rounded-full bg-gradient-to-br from-cyan-400 via-blue-500 to-indigo-600 flex items-center justify-center text-sm font-bold text-white shadow-md shadow-cyan-500/30 flex-shrink-0">
                    SM
                  </div>
                  <div className="min-w-0">
                    <div className="text-base font-bold text-cyan-200 truncate">Syaiful</div>
                    <div className="text-[11px] text-gray-400 truncate">M. Syaiful Mukmin</div>
                  </div>
                </Link>

                <button
                  onClick={() => setIsOpen(false)}
                  className="text-gray-400 hover:text-white p-2 rounded-xl hover:bg-white/10 transition flex-shrink-0 ml-2"
                  aria-label="Tutup menu"
                >
                  <X size={22} />
                </button>
              </div>

              {/* 2. Scrollable Body (Dikelompokkan rapi & hemat ruang) - Flex-1 Overflow-Y */}
              <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 space-y-4">
                {/* 🧭 Grup 1: Menu Utama */}
                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold tracking-widest uppercase text-cyan-400/80 px-2 flex items-center gap-1.5">
                    <Compass size={13} />
                    <span>Navigasi Utama</span>
                  </div>
                  <div className="space-y-1">
                    {mainLinks.map((item) => {
                      const isActive = location.pathname === item.to;
                      const maint = isRouteMaint(item.to);
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          onClick={() => setIsOpen(false)}
                          className={`flex items-center gap-3 w-full px-3.5 py-2.5 rounded-xl font-medium transition-all duration-200 ${
                            isActive
                              ? "text-cyan-300 bg-cyan-500/15 border border-cyan-500/40 shadow-sm shadow-cyan-500/20"
                              : "text-gray-300 hover:text-white hover:bg-white/5 hover:translate-x-1"
                          }`}
                        >
                          <span className={isActive ? "text-cyan-300" : "text-cyan-400/80"}>{item.icon}</span>
                          <span className="flex-1 text-sm">{item.label}</span>
                          {maint && (
                            <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase bg-amber-500/20 text-amber-300 border border-amber-400/35">
                              Maint.
                            </span>
                          )}
                          <span className="text-xs text-cyan-400/50">›</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>

                {/* ✨ Grup 2: Karya & Portofolio (Grid 2x2 - Menghemat ruang & sangat rapi!) */}
                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold tracking-widest uppercase text-cyan-400/80 px-2 flex items-center gap-1.5">
                    <Sparkles size={13} />
                    <span>Karya & Portofolio</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {portfolioLinks.map((item) => {
                      const isActive = location.pathname === item.to || (item.to === "/blog" && location.pathname.startsWith("/blog/"));
                      const maint = isRouteMaint(item.to);
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          onClick={() => setIsOpen(false)}
                          className={`flex flex-col gap-1.5 p-3 rounded-xl border transition-all duration-200 ${
                            isActive
                              ? "bg-gradient-to-br from-cyan-500/20 to-blue-500/10 border-cyan-400/50 text-cyan-200 shadow-md shadow-cyan-500/10"
                              : "bg-white/[0.03] border-white/10 text-gray-300 hover:text-white hover:bg-white/[0.08] hover:border-cyan-500/30 hover:scale-[1.02]"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className={`p-1.5 rounded-lg ${isActive ? "bg-cyan-400/20 text-cyan-300" : "bg-white/5 text-cyan-400"}`}>
                              {item.icon}
                            </div>
                            {maint ? (
                              <span className="px-1.5 py-0.5 rounded-full text-[8px] font-bold uppercase bg-amber-500/20 text-amber-300 border border-amber-400/35">
                                Maint.
                              </span>
                            ) : (
                              isActive && <div className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                            )}
                          </div>
                          <div>
                            <div className="text-sm font-semibold leading-tight">{item.label}</div>
                            <div className="text-[10px] text-gray-400 mt-0.5 leading-tight">{item.desc}</div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>

                {/* ✉️ Grup 3: Hubungi Saya (Tombol Call to Action) */}
                <div className="pt-1">
                  <Link
                    to={contactLink.to}
                    onClick={() => setIsOpen(false)}
                    className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm transition-all shadow-md ${
                      location.pathname === contactLink.to
                        ? "bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-900 shadow-cyan-500/30 font-bold"
                        : "bg-gradient-to-r from-cyan-500/20 to-blue-600/20 border border-cyan-500/40 text-cyan-200 hover:from-cyan-500/30 hover:to-blue-600/30 hover:border-cyan-400"
                    }`}
                  >
                    <Mail size={16} />
                    <span>Hubungi Saya</span>
                  </Link>
                </div>
              </div>

              {/* 3. Footer (Ikon Medsos & Info Ringkas) - Flex-shrink-0 (Tidak Pernah Terpotong) */}
              <div className="flex-shrink-0 px-4 py-3.5 border-t border-cyan-500/15 bg-black/40 backdrop-blur-md text-center mt-auto">
                {/* Social Media Icons (Dinamis dari database) */}
                {navbarSocialLinks.length > 0 && (
                  <div className="flex flex-wrap justify-center items-center gap-3">
                    {navbarSocialLinks.map((item) => {
                      const isExternal = /^https?:\/\//i.test(item.url);
                      return (
                        <a
                          key={item.id}
                          href={item.url}
                          target={isExternal ? "_blank" : undefined}
                          rel={isExternal ? "noopener noreferrer" : undefined}
                          aria-label={item.label}
                          title={item.label}
                          className="p-2 rounded-full bg-white/5 border border-white/10 hover:border-cyan-400 hover:text-cyan-300 hover:bg-cyan-500/10 transition-all text-gray-300"
                        >
                          <SocialIcon platform={item.platform} className="w-4 h-4" />
                        </a>
                      );
                    })}
                  </div>
                )}

                {/* Ringkasan Status & Versi - Sangat padat & pasti muat */}
                <div className="mt-2.5">
                  <div className="text-[11px] text-cyan-300 font-medium">
                    🚀 Portofolio • <Link to={`/help/version/${resolvedVersionSlug}`} onClick={() => setIsOpen(false)} className="hover:underline">Versi {displayVersion}</Link>
                  </div>
                  <div className="text-[10px] text-gray-400 mt-0.5">
                    © {new Date().getFullYear()} <Link to="/owner" onClick={() => setIsOpen(false)} className="text-gray-300 hover:text-cyan-300 hover:underline">Muhammad Syaiful Mukmin</Link>
                  </div>
                </div>
              </div>
            </div>
          </>,
          document.body
        )}
    </nav>
  );
}
