import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion, useScroll } from "framer-motion";
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  FileText,
  GraduationCap,
  Layers,
  RotateCcw,
  Search,
  Star,
  X,
} from "lucide-react";
import educationData from "../../data/pendidikan/data.json";
import certificatesData from "../../data/sertif/certificates.json";
import SEO from "../../components/SEO";

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900";

const FORMAL_KEYWORDS = ["S1", "Magister", "SMA", "Sarjana", "Universitas", "UIN", "Negeri"];

function isFormalEducation(item) {
  const text = `${item.degree || ""} ${item.institution || ""}`;
  return FORMAL_KEYWORDS.some((kw) => text.includes(kw));
}

function parseStartYear(yearStr) {
  if (!yearStr) return 0;
  const match = String(yearStr).match(/\d{4}/);
  return match ? parseInt(match[0], 10) : 0;
}

const PRINCIPLES = [
  {
    num: "01",
    title: "Pertumbuhan Berkelanjutan",
    desc: "Belajar tidak berhenti di ruang kuliah. Setiap proyek dan sertifikasi menjadi latihan nyata untuk mengasah kompetensi pedagogik dan teknis.",
  },
  {
    num: "02",
    title: "Teknologi yang Membumi",
    desc: "Integrasi teknologi pendidikan dirancang agar materi lebih mudah dipahami siswa, bukan sekadar mengikuti tren.",
  },
  {
    num: "03",
    title: "Kolaborasi Lintas Disiplin",
    desc: "Menggabungkan dasar pendidikan, desain antarmuka, dan pengembangan web untuk membangun media belajar yang inklusif.",
  },
];

export default function Education() {
  const shouldReduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();

  const [eduFilter, setEduFilter] = useState("all");
  const [eduQuery, setEduQuery] = useState("");
  const [expandedEduIdx, setExpandedEduIdx] = useState(0);

  const [archiveTab, setArchiveTab] = useState("courses");
  const [levelFilter, setLevelFilter] = useState("all");
  const [showAllArchive, setShowAllArchive] = useState(false);

  const rawEducation = useMemo(() => educationData?.education || [], []);
  const rawCourses = useMemo(() => educationData?.courses || [], []);
  const rawCertificates = useMemo(() => certificatesData?.certificates || [], []);

  const sortedEducation = useMemo(() => {
    return [...rawEducation]
      .map((item, idx) => ({
        ...item,
        _id: `${item.degree}-${item.year}-${idx}`,
        isFormal: isFormalEducation(item),
      }))
      .sort((a, b) => {
        if (a.status === "On Going" && b.status !== "On Going") return -1;
        if (b.status === "On Going" && a.status !== "On Going") return 1;
        return parseStartYear(b.year) - parseStartYear(a.year);
      });
  }, [rawEducation]);

  const formalList = useMemo(
    () => sortedEducation.filter((e) => e.isFormal),
    [sortedEducation]
  );

  const filteredEducation = useMemo(() => {
    const q = eduQuery.trim().toLowerCase();
    return sortedEducation.filter((item) => {
      if (eduFilter === "formal" && !item.isFormal) return false;
      if (eduFilter === "specialization" && item.isFormal) return false;
      if (!q) return true;
      const haystack = [
        item.degree,
        item.institution,
        item.description,
        item.thesis,
        ...(item.skills || []),
        ...(item.achievements || []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [sortedEducation, eduFilter, eduQuery]);

  const activeArchiveSource = archiveTab === "courses" ? rawCourses : rawCertificates;

  const filteredArchive = useMemo(() => {
    return activeArchiveSource.filter((item) => {
      if (levelFilter === "all") return true;
      const lvl = (item.level || item.difficulty || "").toLowerCase();
      return lvl === levelFilter.toLowerCase();
    });
  }, [activeArchiveSource, levelFilter]);

  const visibleArchive = showAllArchive ? filteredArchive : filteredArchive.slice(0, 6);

  const totalAchievements = useMemo(
    () => rawEducation.reduce((sum, item) => sum + (item.achievements?.length || 0), 0),
    [rawEducation]
  );

  const uniqueSkillsCount = useMemo(() => {
    const set = new Set();
    rawEducation.forEach((item) => (item.skills || []).forEach((s) => set.add(s)));
    return set.size;
  }, [rawEducation]);

  const resetEduFilters = () => {
    setEduFilter("all");
    setEduQuery("");
  };

  return (
    <main className="relative min-h-screen bg-[var(--color-gray-900)] text-slate-50 overflow-x-clip">
      <SEO
        title="Riwayat Pendidikan"
        description="Perjalanan akademik formal, spesialisasi pedagogik, dan pelatihan profesional Muhammad Syaiful Mukmin."
        keywords="Pendidikan, Education, Akademik, PGMI, EdTech, Syaiful Mukmin"
        canonicalPath="/education"
      />

      {/* Indikator progres baca di bagian atas */}
      {!shouldReduceMotion && (
        <motion.div
          style={{ scaleX: scrollYProgress }}
          aria-hidden="true"
          className="fixed top-0 left-0 right-0 h-[3px] origin-left z-40 bg-cyan-400"
        />
      )}

      {/* === 1. Editorial Split Hero === */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-24 pb-16 border-b border-white/10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            className="lg:col-span-7"
          >
            <p className="text-sm font-medium text-cyan-400 mb-3">
              Rekam Jejak Akademik & Pengembangan Diri
            </p>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-white leading-[1.15]">
              Pendidikan, Riset, dan Spesialisasi Mengajar
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
              Landasan pendidikan formal di bidang Pendidikan Guru Madrasah Ibtidaiyah dan
              Pendidikan Dasar, dipadukan dengan spesialisasi teknologi pembelajaran untuk
              membangun pengalaman belajar yang terstruktur dan relevan.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/certificates"
                className={`inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer ${FOCUS_RING}`}
              >
                <Award size={17} aria-hidden="true" />
                <span>Lihat Semua Sertifikat</span>
              </Link>
              <Link
                to="/cv-saya"
                className={`inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-slate-800/80 hover:bg-slate-800 border border-white/10 text-slate-100 font-medium text-sm transition-colors cursor-pointer ${FOCUS_RING}`}
              >
                <FileText size={17} aria-hidden="true" />
                <span>Buka CV Lengkap</span>
              </Link>
              <Link
                to="/softskills"
                className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/5 font-medium text-sm transition-colors cursor-pointer ${FOCUS_RING}`}
              >
                <span>Soft Skills</span>
                <ExternalLink size={15} aria-hidden="true" />
              </Link>
            </div>
          </motion.div>

          {/* Academic Snapshot Panel */}
          <motion.aside
            initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08, ease: "easeOut" }}
            aria-label="Ringkasan Akademik"
            className="lg:col-span-5 rounded-2xl bg-slate-900/90 border border-white/10 p-6"
          >
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <span className="text-sm font-semibold text-white">Ringkasan Terukur</span>
              <span className="text-xs text-slate-400 tabular-nums">
                {formalList.length} Jenjang Formal
              </span>
            </div>

            <dl className="grid grid-cols-2 gap-4 py-5 border-b border-white/10">
              <div>
                <dt className="text-xs text-slate-400">Program & Spesialisasi</dt>
                <dd className="mt-1 text-2xl font-bold text-white tabular-nums">
                  {rawEducation.length}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Kursus & Sertifikasi</dt>
                <dd className="mt-1 text-2xl font-bold text-cyan-400 tabular-nums">
                  {rawCourses.length + rawCertificates.length}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Capaian Tercatat</dt>
                <dd className="mt-1 text-2xl font-bold text-white tabular-nums">
                  {totalAchievements}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Kompetensi Unik</dt>
                <dd className="mt-1 text-2xl font-bold text-white tabular-nums">
                  {uniqueSkillsCount}
                </dd>
              </div>
            </dl>

            <div className="pt-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-400">Studi Aktif</p>
                  <p className="text-sm font-semibold text-white">
                    Magister Pendidikan Dasar
                  </p>
                  <p className="text-xs text-slate-400">Universitas Negeri Jakarta</p>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-xs font-medium shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                  On Going
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/5">
                <div>
                  <p className="text-xs text-slate-400">Sarjana (2021 - 2025)</p>
                  <p className="text-sm font-medium text-slate-200">
                    S1 PGMI, UIN Antasari Banjarmasin
                  </p>
                </div>
                <span className="text-sm font-bold text-cyan-400 tabular-nums shrink-0">
                  IPK 3.85
                </span>
              </div>
            </div>
          </motion.aside>
        </div>
      </section>

      {/* === 2. Chronological Academic & Specialization Ledger === */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Jalur Pendidikan & Spesialisasi
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-400 max-w-xl">
              Diurutkan kronologis dari studi terkini. Klik baris untuk membuka detail capaian,
              skripsi, dan keterampilan terkait.
            </p>
          </div>

          {/* Filter & Search Controls */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <label htmlFor="edu-search" className="sr-only">
                Cari riwayat pendidikan atau keterampilan
              </label>
              <Search
                size={16}
                aria-hidden="true"
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                id="edu-search"
                type="search"
                value={eduQuery}
                onChange={(e) => setEduQuery(e.target.value)}
                placeholder="Cari gelar, kampus, atau topik..."
                className={`w-full sm:w-64 min-h-[44px] pl-10 pr-9 py-2 rounded-lg bg-slate-900 border border-white/10 text-sm text-white placeholder:text-slate-500 ${FOCUS_RING}`}
              />
              {eduQuery && (
                <button
                  type="button"
                  onClick={() => setEduQuery("")}
                  aria-label="Hapus pencarian"
                  className={`absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-white rounded cursor-pointer ${FOCUS_RING}`}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="inline-flex rounded-lg bg-slate-900 p-1 border border-white/10" role="group" aria-label="Filter kategori pendidikan">
              {[
                { key: "all", label: "Semua" },
                { key: "formal", label: "Formal" },
                { key: "specialization", label: "Spesialisasi" },
              ].map((tab) => {
                const active = eduFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setEduFilter(tab.key)}
                    className={`min-h-[36px] px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? "bg-cyan-500 text-slate-950 font-semibold"
                        : "text-slate-300 hover:text-white"
                    } ${FOCUS_RING}`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Empty State */}
        {filteredEducation.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-10 text-center">
            <p className="text-base font-semibold text-white">
              Tidak ada riwayat pendidikan yang cocok dengan "{eduQuery}".
            </p>
            <p className="mt-1 text-sm text-slate-400">
              Coba ubah kata kunci atau kembalikan filter kategori ke Semua.
            </p>
            <button
              type="button"
              onClick={resetEduFilters}
              className={`mt-5 inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm font-medium text-white border border-white/10 transition-colors cursor-pointer ${FOCUS_RING}`}
            >
              <RotateCcw size={15} aria-hidden="true" />
              <span>Reset Filter</span>
            </button>
          </div>
        ) : (
          <div className="relative border-l border-white/15 ml-2 sm:ml-4 pl-6 sm:pl-8 space-y-6">
            {filteredEducation.map((edu, index) => {
              const isExpanded = expandedEduIdx === index;
              const isOngoing = edu.status === "On Going";
              return (
                <article
                  key={edu._id}
                  className={`relative rounded-2xl border transition-colors ${
                    edu.isFormal
                      ? "bg-slate-900/90 border-white/15"
                      : "bg-slate-900/50 border-white/10"
                  }`}
                >
                  {/* Timeline node */}
                  <span
                    aria-hidden="true"
                    className={`absolute -left-[31px] sm:-left-[39px] top-7 w-3 h-3 rounded-full ring-4 ring-[var(--color-gray-900)] ${
                      isOngoing
                        ? "bg-emerald-400"
                        : edu.isFormal
                          ? "bg-cyan-400"
                          : "bg-slate-500"
                    }`}
                  />

                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => setExpandedEduIdx(isExpanded ? -1 : index)}
                    className={`w-full text-left p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl cursor-pointer hover:bg-white/[0.02] transition-colors ${FOCUS_RING}`}
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-cyan-400 tabular-nums">
                          <Calendar size={13} aria-hidden="true" />
                          {edu.year}
                        </span>
                        <span className="text-slate-600" aria-hidden="true">
                          /
                        </span>
                        <span className="text-slate-400 font-medium">
                          {edu.isFormal ? "Pendidikan Formal" : "Sertifikasi & Spesialisasi"}
                        </span>
                        {edu.status && (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-medium">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                            {edu.status}
                          </span>
                        )}
                        {edu.gpa && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/25 font-medium tabular-nums">
                            <Star size={12} aria-hidden="true" />
                            IPK {edu.gpa}
                          </span>
                        )}
                      </div>

                      <h3 className="text-lg sm:text-xl font-semibold text-white">
                        {edu.degree}
                      </h3>
                      <p className="text-sm text-slate-300 flex items-center gap-2">
                        <GraduationCap size={15} className="text-slate-400 shrink-0" aria-hidden="true" />
                        <span>{edu.institution}</span>
                      </p>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <span className="text-xs text-slate-400">
                        {isExpanded ? "Tutup detail" : "Lihat detail"}
                      </span>
                      <ChevronDown
                        size={18}
                        aria-hidden="true"
                        className={`text-slate-400 transition-transform duration-200 ${
                          isExpanded ? "rotate-180 text-cyan-400" : ""
                        }`}
                      />
                    </div>
                  </button>

                  <AnimatePresence initial={false}>
                    {isExpanded && (
                      <motion.div
                        initial={shouldReduceMotion ? false : { opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                        transition={{ duration: 0.22, ease: "easeOut" }}
                        className="overflow-hidden"
                      >
                        <div className="px-5 sm:px-6 pb-6 pt-2 border-t border-white/10 space-y-5">
                          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                            {edu.description}
                          </p>

                          {edu.thesis && (
                            <div className="p-4 rounded-xl bg-slate-800/70 border border-white/10">
                              <div className="flex items-center gap-2 text-xs font-semibold text-cyan-400 mb-1">
                                <BookOpen size={14} aria-hidden="true" />
                                <span>Fokus Skripsi / Tugas Akhir</span>
                              </div>
                              <p className="text-sm text-slate-200 leading-relaxed">
                                {edu.thesis}
                              </p>
                            </div>
                          )}

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            {edu.achievements && edu.achievements.length > 0 && (
                              <div>
                                <h4 className="flex items-center gap-2 text-xs font-semibold text-slate-300 mb-2.5">
                                  <Award size={14} className="text-cyan-400" aria-hidden="true" />
                                  <span>Pencapaian Utama</span>
                                </h4>
                                <ul className="space-y-2">
                                  {edu.achievements.map((ach, i) => (
                                    <li
                                      key={i}
                                      className="flex items-start gap-2.5 text-sm text-slate-300"
                                    >
                                      <CheckCircle2
                                        size={15}
                                        aria-hidden="true"
                                        className="text-cyan-400 shrink-0 mt-0.5"
                                      />
                                      <span>{ach}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {edu.skills && edu.skills.length > 0 && (
                              <div>
                                <h4 className="flex items-center gap-2 text-xs font-semibold text-slate-300 mb-2.5">
                                  <Layers size={14} className="text-cyan-400" aria-hidden="true" />
                                  <span>Kompetensi yang Dipelajari</span>
                                </h4>
                                <div className="flex flex-wrap gap-2">
                                  {edu.skills.map((skill, i) => (
                                    <span
                                      key={i}
                                      className="px-2.5 py-1 rounded-md text-xs font-medium bg-slate-800 text-slate-200 border border-white/10"
                                    >
                                      {skill}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* === 3. Courses & Technical Certificates Archive === */}
      <section className="bg-slate-950/50 border-y border-white/10 py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Arsip Kursus & Sertifikasi
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-400 max-w-xl">
                Pelatihan terstruktur di bidang pedagogik, manajemen kelas, serta pengembangan web
                dan antarmuka.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div
                className="inline-flex rounded-lg bg-slate-900 p-1 border border-white/10"
                role="tablist"
                aria-label="Pilih arsip kursus atau sertifikat"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={archiveTab === "courses"}
                  onClick={() => {
                    setArchiveTab("courses");
                    setShowAllArchive(false);
                  }}
                  className={`min-h-[38px] px-4 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                    archiveTab === "courses"
                      ? "bg-cyan-500 text-slate-950 font-semibold"
                      : "text-slate-300 hover:text-white"
                  } ${FOCUS_RING}`}
                >
                  Kursus Pedagogik ({rawCourses.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={archiveTab === "certificates"}
                  onClick={() => {
                    setArchiveTab("certificates");
                    setShowAllArchive(false);
                  }}
                  className={`min-h-[38px] px-4 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                    archiveTab === "certificates"
                      ? "bg-cyan-500 text-slate-950 font-semibold"
                      : "text-slate-300 hover:text-white"
                  } ${FOCUS_RING}`}
                >
                  Sertifikat Teknis ({rawCertificates.length})
                </button>
              </div>
            </div>
          </div>

          {/* Level Filter */}
          <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter tingkat kesulitan">
              {["all", "Beginner", "Intermediate", "Advanced"].map((lvl) => {
                const active = levelFilter === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setLevelFilter(lvl);
                      setShowAllArchive(false);
                    }}
                    className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                      active
                        ? "bg-cyan-500/15 border-cyan-400/50 text-cyan-300"
                        : "bg-slate-900 border-white/10 text-slate-400 hover:text-slate-200"
                    } ${FOCUS_RING}`}
                  >
                    {lvl === "all" ? "Semua Tingkat" : lvl}
                  </button>
                );
              })}
            </div>

            <Link
              to="/certificates"
              className={`inline-flex items-center gap-1.5 text-sm font-medium text-cyan-400 hover:text-cyan-300 transition-colors cursor-pointer ${FOCUS_RING}`}
            >
              <span>Buka halaman sertifikat lengkap</span>
              <ExternalLink size={14} aria-hidden="true" />
            </Link>
          </div>

          {filteredArchive.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-8 text-center">
              <p className="text-sm font-semibold text-white">
                Belum ada kursus dengan tingkat "{levelFilter}" pada kategori ini.
              </p>
              <button
                type="button"
                onClick={() => setLevelFilter("all")}
                className={`mt-4 inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white border border-white/10 cursor-pointer ${FOCUS_RING}`}
              >
                <RotateCcw size={14} aria-hidden="true" />
                <span>Tampilkan Semua Tingkat</span>
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {visibleArchive.map((item, idx) => {
                  const title = item.title || item.name;
                  const provider = item.provider || item.issuer;
                  const level = item.level || item.difficulty;
                  const skills = item.skills_learned || item.tags || [];
                  const isVerified = Boolean(item.certificate || item.verified);

                  return (
                    <article
                      key={item.id || `${title}-${idx}`}
                      className="flex flex-col justify-between rounded-2xl bg-slate-900/80 border border-white/10 p-5 hover:border-white/20 transition-colors"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3 mb-3">
                          <span className="text-xs font-semibold text-cyan-400 tabular-nums">
                            {item.year}
                          </span>
                          {level && (
                            <span
                              className={`px-2 py-0.5 rounded text-xs font-medium border ${
                                level === "Advanced"
                                  ? "bg-amber-500/10 text-amber-300 border-amber-500/25"
                                  : level === "Intermediate"
                                    ? "bg-cyan-500/10 text-cyan-300 border-cyan-500/25"
                                    : "bg-emerald-500/10 text-emerald-300 border-emerald-500/25"
                              }`}
                            >
                              {level}
                            </span>
                          )}
                        </div>

                        <h3 className="text-base font-semibold text-white leading-snug">
                          {title}
                        </h3>
                        <p className="mt-1 text-xs text-slate-400">{provider}</p>

                        <p className="mt-3 text-sm text-slate-300 leading-relaxed line-clamp-3">
                          {item.description}
                        </p>
                      </div>

                      <div className="mt-5 pt-4 border-t border-white/10 space-y-3">
                        {skills.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {skills.slice(0, 4).map((skill, sIdx) => (
                              <span
                                key={sIdx}
                                className="px-2 py-0.5 rounded text-xs bg-slate-800 text-slate-300 border border-white/5"
                              >
                                {skill}
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="flex items-center justify-between text-xs text-slate-400">
                          <span className="inline-flex items-center gap-1.5 tabular-nums">
                            <Clock size={13} aria-hidden="true" />
                            {item.duration || "Terverifikasi"}
                          </span>
                          {isVerified && (
                            <span className="inline-flex items-center gap-1 text-emerald-300 font-medium">
                              <CheckCircle2 size={13} aria-hidden="true" />
                              Bersertifikat
                            </span>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {filteredArchive.length > 6 && (
                <div className="mt-8 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setShowAllArchive((prev) => !prev)}
                    className={`inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/15 text-sm font-medium text-white transition-colors cursor-pointer ${FOCUS_RING}`}
                  >
                    <span>
                      {showAllArchive
                        ? "Tampilkan Lebih Ringkas"
                        : `Lihat ${filteredArchive.length - 6} Lainnya`}
                    </span>
                    <ChevronDown
                      size={16}
                      aria-hidden="true"
                      className={`transition-transform ${showAllArchive ? "rotate-180" : ""}`}
                    />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* === 4. Learning Principles Strip === */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
        <div className="mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Prinsip Belajar & Mengajar
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {PRINCIPLES.map((item) => (
            <div key={item.num} className="pt-5 border-t border-white/15">
              <span className="text-xs font-semibold text-cyan-400 tabular-nums">
                {item.num}
              </span>
              <h3 className="mt-2 text-lg font-semibold text-white">{item.title}</h3>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
