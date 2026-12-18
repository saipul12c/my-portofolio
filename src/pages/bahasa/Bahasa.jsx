import React, { useState, useMemo, useCallback, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import dataBahasa from "../../data/bahasa/data.json";
import { ArrowUp, ArrowRight, Globe, Code2, Search } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

// Import komponen dan hooks
import { useScroll } from "./hooks/useScroll";
import { useDebounce } from "./hooks/useDebounce";
import { SearchFilterBar } from "./components/SearchFilterBar";
import { QuickStats } from "./components/QuickStats";
import { LanguageSection } from "./components/LanguageSection";
import { PageConnections } from "./components/PageConnections";
import SEO from "../../components/SEO";

// Slug generator helper
const slugify = (text = "") =>
  text
    .toString()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-");

// Pre-index and normalize search keywords at module load
const indexData = (list = []) =>
  list.map((item) => ({
    ...item,
    _slug: slugify(item.nama),
    _searchKey: [
      item.nama,
      item.tingkat,
      item.projectContoh,
      ...(item.kemampuan || []),
      ...(item.framework || []),
      ...(item.tools || []),
      ...(item.libraries || []),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase(),
  }));

const indexedSehariHari = indexData(dataBahasa.bahasaSehariHari || []);
const indexedPemrograman = indexData(dataBahasa.bahasaPemrograman || []);
const totalCount = indexedSehariHari.length + indexedPemrograman.length;

const Bahasa = () => {
  const [searchParams] = useSearchParams();
  const queryFromUrl = searchParams.get("q") || "";
  const [searchTerm, setSearchTerm] = useState(queryFromUrl);
  const [filterLevel, setFilterLevel] = useState("all");
  const [sortBy, setSortBy] = useState("level");
  const [viewMode, setViewMode] = useState("grid");
  const [expandedTags, setExpandedTags] = useState({});
  const { showScrollTop } = useScroll();
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    const q = searchParams.get("q");
    if (q !== null) {
      setSearchTerm(q);
    }
  }, [searchParams]);

  const debouncedSearchTerm = useDebounce(searchTerm, 180);

  // Real counts per proficiency tier (unaffected by level filter, respects search)
  const levelCounts = useMemo(() => {
    const term = debouncedSearchTerm.trim().toLowerCase();
    const all = [...indexedSehariHari, ...indexedPemrograman].filter((item) =>
      term ? item._searchKey.includes(term) : true
    );
    return {
      all: all.length,
      advanced: all.filter((i) => i.level >= 85).length,
      intermediate: all.filter((i) => i.level >= 70 && i.level < 85).length,
      beginner: all.filter((i) => i.level < 70).length,
    };
  }, [debouncedSearchTerm]);

  const filteredData = useMemo(() => {
    const term = debouncedSearchTerm.trim().toLowerCase();

    const matches = (item) => {
      if (filterLevel === "beginner" && item.level >= 70) return false;
      if (filterLevel === "intermediate" && (item.level < 70 || item.level >= 85)) return false;
      if (filterLevel === "advanced" && item.level < 85) return false;
      if (term && !item._searchKey.includes(term)) return false;
      return true;
    };

    const sorter = (a, b) => {
      if (sortBy === "name") {
        return (a.nama || "").localeCompare(b.nama || "");
      }
      return (b.level || 0) - (a.level || 0);
    };

    return {
      sehariHari: indexedSehariHari.filter(matches).sort(sorter),
      pemrograman: indexedPemrograman.filter(matches).sort(sorter),
    };
  }, [debouncedSearchTerm, filterLevel, sortBy]);

  const scrollToTop = useCallback(() => {
    window.scrollTo({ top: 0, behavior: shouldReduceMotion ? "auto" : "smooth" });
  }, [shouldReduceMotion]);

  const toggleExpandedTags = useCallback((skillId) => {
    setExpandedTags((prev) => ({
      ...prev,
      [skillId]: !prev[skillId],
    }));
  }, []);

  const totalShown = filteredData.sehariHari.length + filteredData.pemrograman.length;

  return (
    <div className="min-h-screen bg-[#0f172a] py-6 sm:py-10 px-3 sm:px-6 relative overflow-x-clip text-gray-300">
      <SEO
        title="Kemampuan Bahasa & Teknologi"
        description="Daftar bahasa komunikasi dan bahasa pemrograman serta stack teknologi yang dikuasai Muhammad Syaiful Mukmin."
        keywords="Bahasa Pemrograman, Tech Stack, Bahasa, Syaiful Mukmin"
        canonicalPath="/bahasa"
      />

      {/* Subtle Ambient Top Wash */}
      <div
        className="absolute top-0 left-1/2 -translate-x-1/2 w-[520px] sm:w-[760px] h-[280px] sm:h-[340px] pointer-events-none opacity-25"
        style={{
          background:
            "radial-gradient(ellipse at top, rgba(6, 182, 212, 0.35) 0%, rgba(59, 130, 246, 0.15) 45%, rgba(15, 23, 42, 0) 75%)",
        }}
        aria-hidden="true"
      />

      <div className="max-w-7xl mx-auto relative z-10">
        {/* Asymmetric Hero Header + Live Proficiency Breakdown */}
        <header className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center mb-8 sm:mb-10">
          <div className="lg:col-span-7 space-y-4">
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold bg-gradient-to-r from-cyan-400 via-blue-400 to-purple-400 bg-clip-text text-transparent tracking-tight leading-tight">
              Kemampuan Bahasa & Teknologi
            </h1>
            <p className="text-gray-300 text-sm sm:text-base md:text-lg max-w-2xl leading-relaxed">
              Peta lengkap {indexedSehariHari.length} bahasa komunikasi dan{" "}
              {indexedPemrograman.length} bahasa pemrograman, framework, serta infrastruktur
              yang saya gunakan dalam pengembangan perangkat lunak.
            </p>

            {/* Quick Category Jump Links */}
            <div className="flex flex-wrap gap-2.5 pt-1">
              <a
                href="#bahasa-komunikasi"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1e293b]/90 border border-cyan-500/30 hover:border-cyan-400 text-xs sm:text-sm font-medium text-cyan-200 hover:text-white transition-colors min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <Globe className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                <span>Bahasa Komunikasi ({indexedSehariHari.length})</span>
              </a>
              <a
                href="#teknologi-pemrograman"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1e293b]/90 border border-blue-500/30 hover:border-blue-400 text-xs sm:text-sm font-medium text-blue-200 hover:text-white transition-colors min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              >
                <Code2 className="w-4 h-4 text-blue-400" aria-hidden="true" />
                <span>Teknologi & Pemrograman ({indexedPemrograman.length})</span>
              </a>
            </div>
          </div>

          <div className="lg:col-span-5">
            <QuickStats
              bahasaSehariHari={indexedSehariHari}
              bahasaPemrograman={indexedPemrograman}
            />
          </div>
        </header>

        {/* Search, Sort & Filter Bar */}
        <SearchFilterBar
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          filterLevel={filterLevel}
          setFilterLevel={setFilterLevel}
          sortBy={sortBy}
          setSortBy={setSortBy}
          viewMode={viewMode}
          setViewMode={setViewMode}
          totalShown={totalShown}
          totalItems={totalCount}
          counts={levelCounts}
        />

        {/* Language & Technology Sections */}
        <div className="space-y-10 sm:space-y-12">
          <LanguageSection
            id="bahasa-komunikasi"
            title="Bahasa Sehari-hari"
            subtitle="Kemampuan komunikasi lisan, tulisan, dan sertifikasi bahasa."
            data={filteredData.sehariHari}
            icon={<Globe className="w-5 h-5 text-cyan-400" />}
            isProgramming={false}
            viewMode={viewMode}
            expandedTags={expandedTags}
            toggleExpandedTags={toggleExpandedTags}
            searchTerm={searchTerm}
            filterLevel={filterLevel}
          />

          <LanguageSection
            id="teknologi-pemrograman"
            title="Teknologi & Pemrograman"
            subtitle="Bahasa pemrograman, framework, library, dan alat bantu produksi."
            data={filteredData.pemrograman}
            icon={<Code2 className="w-5 h-5 text-blue-400" />}
            isProgramming={true}
            viewMode={viewMode}
            expandedTags={expandedTags}
            toggleExpandedTags={toggleExpandedTags}
            searchTerm={searchTerm}
            filterLevel={filterLevel}
          />
        </div>

        {/* Empty State */}
        {totalShown === 0 && (searchTerm || filterLevel !== "all") && (
          <div className="text-center py-12 sm:py-16 bg-[#1e293b]/50 rounded-2xl border border-cyan-500/20 mt-6">
            <div className="flex justify-center mb-3" aria-hidden="true">
              <Search className="w-10 h-10 text-cyan-400" />
            </div>
            <h3 className="text-lg sm:text-xl font-bold text-white mb-1.5">
              Tidak ada hasil yang cocok
            </h3>
            <p className="text-gray-300 mb-5 text-xs sm:text-sm max-w-md mx-auto">
              Coba ubah kata kunci pencarian atau reset filter tingkat kemahiran.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchTerm("");
                setFilterLevel("all");
              }}
              className="bg-gradient-to-r from-cyan-500 to-blue-600 text-white px-5 py-2.5 rounded-xl font-semibold hover:opacity-95 transition-opacity text-xs sm:text-sm min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              Tampilkan Semua
            </button>
          </div>
        )}

        {/* Asymmetric Call to Action */}
        <section className="mt-12 sm:mt-16 bg-gradient-to-br from-[#1e293b]/90 to-[#0f172a]/95 rounded-2xl sm:rounded-3xl p-6 sm:p-8 border border-cyan-500/25 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-xl">
            <h2 className="text-xl sm:text-2xl font-bold text-white mb-2">
              Siap Berkolaborasi?
            </h2>
            <p className="text-gray-300 text-sm sm:text-base leading-relaxed">
              Butuh bantuan membangun aplikasi web, API backend, atau solusi full-stack dengan
              stack teknologi di atas? Mari diskusikan kebutuhan proyek Anda.
            </p>
          </div>
          <div className="flex-shrink-0">
            <Link
              to="/contact"
              className="bg-gradient-to-r from-cyan-500 to-blue-600 text-white px-6 py-3 rounded-xl font-semibold shadow-md hover:opacity-95 transition-opacity text-sm inline-flex items-center gap-2 min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <span>Hubungi Saya</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </section>

        {/* Page Connections */}
        <PageConnections />
      </div>

      {/* Scroll to Top */}
      <AnimatePresence>
        {showScrollTop && (
          <motion.button
            type="button"
            initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
            transition={{ duration: 0.15 }}
            onClick={scrollToTop}
            className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 bg-gradient-to-r from-cyan-500 to-blue-600 text-white p-3 rounded-xl shadow-lg z-40 min-w-[44px] min-h-[44px] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
            aria-label="Kembali ke atas"
          >
            <ArrowUp className="w-5 h-5" aria-hidden="true" />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Bahasa;
