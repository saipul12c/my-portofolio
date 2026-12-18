import React, { useState, useMemo, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { ArrowRight, RotateCcw, Send, ChevronUp, Search } from "lucide-react";

import { APPS_DATA } from "./data/appsData";
import AppStats from "./components/AppStats";
import AppFilters from "./components/AppFilters";
import AppCard from "./components/AppCard";
import SEO from "../../components/SEO";

export default function DaftarListApp() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [sortBy, setSortBy] = useState("popular");
  const [viewMode, setViewMode] = useState("grid");
  const [showScrollTop, setShowScrollTop] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });

    let ticking = false;
    let currentShow = false;
    const handleScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(() => {
          const shouldShow = window.scrollY > 400;
          if (shouldShow !== currentShow) {
            currentShow = shouldShow;
            setShowScrollTop(shouldShow);
          }
          ticking = false;
        });
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const filteredApps = useMemo(() => {
    let result = [...APPS_DATA];

    if (selectedCategory !== "all") {
      result = result.filter((app) => app.category === selectedCategory);
    }

    if (selectedStatus !== "all") {
      result = result.filter((app) => app.status === selectedStatus);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter((app) => {
        const titleMatch = app.title.toLowerCase().includes(q);
        const subMatch = app.subtitle?.toLowerCase().includes(q);
        const descMatch = app.description?.toLowerCase().includes(q);
        const catMatch = app.categoryLabel?.toLowerCase().includes(q);
        const techMatch = app.techStack?.some((t) => t.toLowerCase().includes(q));
        const featMatch = app.keyFeatures?.some((f) => f.toLowerCase().includes(q));
        return titleMatch || subMatch || descMatch || catMatch || techMatch || featMatch;
      });
    }

    if (sortBy === "popular") {
      result.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    } else if (sortBy === "newest") {
      result.sort((a, b) => b.releaseYear.localeCompare(a.releaseYear));
    } else if (sortBy === "name") {
      result.sort((a, b) => a.title.localeCompare(b.title));
    }

    return result;
  }, [searchQuery, selectedCategory, selectedStatus, sortBy]);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: shouldReduceMotion ? "auto" : "smooth" });
  };

  return (
    <div className="min-h-screen bg-[#0f172a] text-white pt-24 pb-20 px-4 sm:px-6 lg:px-8 relative overflow-x-clip">
      <SEO
        title="Daftar Aplikasi & Web Tools"
        description="Direktori aplikasi web interaktif, tools produktivitas, dan mini-apps karya Muhammad Syaiful Mukmin."
        keywords="Apps Hub, Daftar Aplikasi, Web Tools, Syaiful Mukmin"
        canonicalPath="/daftar-aplikasi"
      />

      {/* Subtle Ambient Top Wash */}
      <div
        className="absolute top-0 left-1/2 -translate-x-1/2 w-[640px] h-[320px] pointer-events-none opacity-20"
        style={{
          background:
            "radial-gradient(ellipse at top, rgba(6, 182, 212, 0.35) 0%, rgba(59, 130, 246, 0.12) 50%, transparent 75%)",
        }}
        aria-hidden="true"
      />

      <div className="max-w-6xl mx-auto relative z-10 space-y-10">
        {/* Asymmetric Hero Header + Compact 2x2 Stats */}
        <header className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
              Daftar Aplikasi{" "}
              <span className="bg-gradient-to-r from-cyan-400 via-teal-300 to-blue-500 bg-clip-text text-transparent">
                Karya Saya
              </span>
            </h1>
            <p className="text-gray-300 text-sm sm:text-base md:text-lg leading-relaxed max-w-2xl">
              Jelajahi koleksi aplikasi web interaktif, mini tools, platform komunitas, dan
              proyek teknologi. Pilih{" "}
              <strong className="text-cyan-300 font-semibold">Lihat Detail</strong> untuk
              membuka halaman detail lengkap setiap aplikasi.
            </p>
          </div>

          <div className="lg:col-span-5">
            <AppStats apps={APPS_DATA} />
          </div>
        </header>

        {/* Search & Filter Bar */}
        <AppFilters
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          selectedCategory={selectedCategory}
          setSelectedCategory={setSelectedCategory}
          selectedStatus={selectedStatus}
          setSelectedStatus={setSelectedStatus}
          sortBy={sortBy}
          setSortBy={setSortBy}
          viewMode={viewMode}
          setViewMode={setViewMode}
          totalResults={filteredApps.length}
        />

        {/* Spacious 2-Column Grid / List */}
        {filteredApps.length > 0 ? (
          <div
            className={
              viewMode === "grid"
                ? "grid grid-cols-1 md:grid-cols-2 gap-6"
                : "space-y-4"
            }
          >
            {filteredApps.map((app, idx) => (
              <AppCard
                key={app.id}
                app={app}
                index={idx + 1}
                viewMode={viewMode}
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-16 px-4 rounded-3xl bg-[#1e293b]/60 border border-cyan-500/20 max-w-lg mx-auto">
            <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center">
              <Search className="w-6 h-6 text-cyan-400" aria-hidden="true" />
            </div>
            <h2 className="text-xl font-bold text-white mb-2">Aplikasi Tidak Ditemukan</h2>
            <p className="text-sm text-gray-300 mb-6">
              Tidak ada aplikasi yang cocok dengan kata kunci &ldquo;{searchQuery}&rdquo; atau
              filter yang dipilih.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setSelectedCategory("all");
                setSelectedStatus("all");
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-900 font-bold text-sm transition-colors min-h-[44px]"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Reset Semua Filter</span>
            </button>
          </div>
        )}

        {/* Collaboration Call to Action */}
        <section className="p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-[#1e293b]/90 to-[#0f172a]/95 border border-cyan-500/25 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <span className="text-xs uppercase tracking-widest text-cyan-300 font-bold">
              Kolaborasi & Pengembangan
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
              Punya Ide Aplikasi atau Ingin Bekerja Sama?
            </h2>
            <p className="text-sm text-gray-300 leading-relaxed">
              Saya terbuka untuk mendiskusikan pembuatan aplikasi baru, integrasi web
              interaktif, atau proyek kolaboratif lainnya.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-500 hover:from-cyan-300 hover:to-blue-400 text-slate-900 font-bold text-sm transition-colors min-h-[44px]"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span>Hubungi Saya</span>
            </Link>
            <Link
              to="/projects"
              className="inline-flex items-center px-6 py-3 rounded-2xl bg-white/5 hover:bg-white/10 text-white font-semibold text-sm border border-white/15 transition-colors min-h-[44px]"
            >
              <span>Katalog Proyek</span>
            </Link>
          </div>
        </section>
      </div>

      {/* Scroll to Top */}
      <AnimatePresence>
        {showScrollTop && (
          <motion.button
            type="button"
            initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
            onClick={scrollToTop}
            className="fixed bottom-6 right-6 p-3 rounded-2xl bg-cyan-500/20 hover:bg-cyan-500/40 text-cyan-300 border border-cyan-400/40 shadow-xl transition-colors z-40 min-w-[44px] min-h-[44px] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            aria-label="Kembali ke atas"
          >
            <ChevronUp className="w-5 h-5" aria-hidden="true" />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
