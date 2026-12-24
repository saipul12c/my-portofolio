import { useState, useMemo, useEffect, useCallback } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  Search,
  Star,
  ArrowUpRight,
  SlidersHorizontal,
  X,
  Bot,
  Layers,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  RotateCcw,
} from "lucide-react";
import { useNavigate, useParams, Link } from "react-router-dom";
import data from "../../data/projects.json";
import { APPS_DATA } from "../daftarlistApp/data/appsData";
import ProjectPopup from "./ProjectPopup";
import AdSlot from "../../components/ads/AdSlot";
import ProjectAI from "./pencarian/AI/ProjectAI";
import SEO from "../../components/SEO";

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f172a]";

const ITEMS_PER_PAGE = 9;

const LABEL_BADGE_STYLES = {
  Rekomendasi: "bg-amber-500/15 text-amber-300 border-amber-400/30",
  Hot: "bg-rose-500/15 text-rose-300 border-rose-400/30",
  Unggulan: "bg-cyan-500/15 text-cyan-300 border-cyan-400/30",
  Baru: "bg-emerald-500/15 text-emerald-300 border-emerald-400/30",
};

function FeaturedSpotlight({ project, onPreview }) {
  if (!project) return null;

  return (
    <section aria-label="Proyek Unggulan" className="w-full max-w-7xl mb-10 sm:mb-14">
      <div className="rounded-2xl bg-[#131c31] border border-white/10 overflow-hidden shadow-xl">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Media */}
          <div className="lg:col-span-7 relative aspect-[16/10] lg:aspect-auto lg:min-h-[360px] bg-slate-900 overflow-hidden">
            <img
              src={project.image || "/placeholder.jpg"}
              alt={`Tampilan proyek ${project.title}`}
              width={900}
              height={560}
              fetchPriority="high"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#131c31]/80 via-transparent to-transparent lg:bg-gradient-to-r lg:from-transparent lg:via-transparent lg:to-[#131c31]/40 pointer-events-none" />
            <div className="absolute top-4 left-4 flex items-center gap-2">
              <span className="px-3 py-1 rounded-md text-xs font-semibold bg-[#0f172a]/90 text-cyan-300 border border-cyan-400/30">
                Sorotan Utama
              </span>
              {project.label && (
                <span
                  className={`px-2.5 py-1 rounded-md text-xs font-medium border ${
                    LABEL_BADGE_STYLES[project.label] ||
                    "bg-slate-800/90 text-slate-200 border-white/15"
                  }`}
                >
                  {project.label}
                </span>
              )}
            </div>
          </div>

          {/* Editorial Content */}
          <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <span className="font-semibold text-cyan-300">{project.category}</span>
                <div className="flex items-center gap-3">
                  {project.status && <span>{project.status}</span>}
                  {project.rating && (
                    <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                      {project.rating}
                    </span>
                  )}
                </div>
              </div>

              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight leading-snug">
                  {project.title}
                </h2>
                {project.subtitle && (
                  <p className="text-sm text-cyan-300/90 font-medium mt-1">
                    {project.subtitle}
                  </p>
                )}
              </div>

              <p className="text-sm text-slate-300 leading-relaxed line-clamp-3">
                {project.overview || project.description}
              </p>

              {Array.isArray(project.tech) && project.tech.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {project.tech.slice(0, 4).map((item) => (
                    <span
                      key={item}
                      className="px-2.5 py-1 rounded-md text-xs font-medium bg-[#0f172a] text-slate-200 border border-white/10"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-white/10">
              <button
                type="button"
                onClick={() => onPreview(project)}
                className={`min-h-[44px] px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 active:bg-cyan-600 text-slate-950 font-semibold text-sm transition-colors cursor-pointer ${FOCUS_RING}`}
              >
                Pratinjau Cepat
              </button>
              <Link
                to={`/project-detail/${project.id}`}
                state={{ fromProjects: true }}
                className={`min-h-[44px] px-5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white border border-white/15 font-medium text-sm inline-flex items-center gap-1.5 transition-colors ${FOCUS_RING}`}
              >
                <span>Detail Lengkap</span>
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function ProjectCard({ project, isSelected, onPreview }) {
  const techList = Array.isArray(project.tech) ? project.tech : [];
  const visibleTech = techList.slice(0, 3);
  const extraTechCount = techList.length - visibleTech.length;

  return (
    <article
      className={`group flex flex-col rounded-2xl bg-[#131c31] border overflow-hidden transition-colors duration-200 ${
        isSelected
          ? "border-cyan-400 ring-2 ring-cyan-400/25"
          : "border-white/10 hover:border-cyan-400/50"
      }`}
    >
      {/* Thumbnail */}
      <div className="relative aspect-[16/10] bg-slate-900 overflow-hidden">
        <img
          src={project.image || "/placeholder.jpg"}
          alt={`Tampilan proyek ${project.title}`}
          width={640}
          height={400}
          loading="lazy"
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#131c31]/60 via-transparent to-transparent pointer-events-none" />

        {project.label && (
          <span
            className={`absolute top-3 left-3 px-2.5 py-1 text-xs font-medium border rounded-md backdrop-blur-sm bg-[#0f172a]/75 ${
              LABEL_BADGE_STYLES[project.label] ||
              "text-slate-200 border-white/15"
            }`}
          >
            {project.label}
          </span>
        )}

        {project.rating && (
          <div className="absolute top-3 right-3 inline-flex items-center gap-1 bg-[#0f172a]/85 border border-white/10 px-2 py-1 rounded-md text-xs font-semibold text-amber-300">
            <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" aria-hidden="true" />
            <span>{project.rating}</span>
          </div>
        )}
      </div>

      {/* Card Body */}
      <div className="flex-1 p-5 flex flex-col justify-between gap-4">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
            <span className="font-semibold text-cyan-300 truncate">{project.category}</span>
            {project.duration && <span className="shrink-0">{project.duration}</span>}
          </div>

          <h3 className="text-lg font-bold text-white leading-snug line-clamp-1 group-hover:text-cyan-300 transition-colors">
            {project.title}
          </h3>

          <p className="text-sm text-slate-300 leading-relaxed line-clamp-2">
            {project.overview || project.description}
          </p>

          {visibleTech.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {visibleTech.map((tech) => (
                <span
                  key={tech}
                  className="px-2 py-0.5 rounded text-xs bg-[#0f172a] text-slate-300 border border-white/10"
                >
                  {tech}
                </span>
              ))}
              {extraTechCount > 0 && (
                <span className="px-2 py-0.5 rounded text-xs bg-[#0f172a] text-slate-400 border border-white/10">
                  +{extraTechCount}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Card Actions */}
        <div className="pt-3.5 border-t border-white/10 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onPreview(project)}
            className={`min-h-[44px] px-4 py-2 rounded-xl bg-white/5 hover:bg-cyan-500/15 hover:text-cyan-300 text-slate-200 border border-white/10 hover:border-cyan-400/40 text-xs font-semibold transition-colors cursor-pointer ${FOCUS_RING}`}
          >
            Pratinjau
          </button>
          <Link
            to={`/project-detail/${project.id}`}
            state={{ fromProjects: true }}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold text-cyan-300 hover:text-cyan-200 hover:bg-white/5 inline-flex items-center gap-1 transition-colors ${FOCUS_RING}`}
          >
            <span>Detail Lengkap</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}

export default function Projects() {
  const [searchTerm, setSearchTerm] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [sortBy, setSortBy] = useState("default");
  const [showAI, setShowAI] = useState(false);
  const [selectedProject, setSelectedProject] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [isFromUrl, setIsFromUrl] = useState(false);

  const shouldReduceMotion = useReducedMotion();
  const navigate = useNavigate();
  const { id } = useParams();
  const { projects = [], categories = [] } = data;

  const renderStars = useCallback((rating) => {
    if (!rating) return null;
    const stars = [];
    const full = Math.floor(rating);
    const half = rating % 1 >= 0.5;
    for (let i = 0; i < full; i++) {
      stars.push(
        <Star
          key={i}
          className="w-3.5 h-3.5 text-amber-400 fill-amber-400"
          aria-hidden="true"
        />
      );
    }
    if (half) {
      stars.push(
        <Star key="half" className="w-3.5 h-3.5 text-amber-400/60" aria-hidden="true" />
      );
    }
    return stars;
  }, []);

  // Sync URL param /projects/:id
  useEffect(() => {
    if (id) {
      const projectId = parseInt(id, 10);
      if (!Number.isNaN(projectId)) {
        const foundProject = projects.find((p) => p.id === projectId);
        if (foundProject) {
          setIsFromUrl(true);
          setSelectedProject(foundProject);
          window.scrollTo({ top: 0, behavior: shouldReduceMotion ? "auto" : "smooth" });
        }
      }
    }
  }, [id, projects, shouldReduceMotion]);

  const handleCloseModal = useCallback(() => {
    setSelectedProject(null);
    if (isFromUrl) {
      navigate("/projects", { replace: true });
      setIsFromUrl(false);
    }
  }, [navigate, isFromUrl]);

  const handleSelectProject = useCallback(
    (project) => {
      setSelectedProject(project);
      navigate(`/projects/${project.id}`, { replace: true });
    },
    [navigate]
  );

  const handleViewFullDetail = useCallback(() => {
    if (selectedProject) {
      handleCloseModal();
      navigate(`/project-detail/${selectedProject.id}`, {
        state: { fromProjects: true },
      });
    }
  }, [selectedProject, handleCloseModal, navigate]);

  // Count per category
  const categoryCounts = useMemo(() => {
    const counts = { All: projects.length };
    for (const p of projects) {
      counts[p.category] = (counts[p.category] || 0) + 1;
    }
    return counts;
  }, [projects]);

  // Flagship spotlight (shown only on unfiltered default view page 1)
  const featuredProject = useMemo(() => {
    return (
      projects.find((p) => p.label === "Unggulan") ||
      projects.find((p) => p.label === "Rekomendasi") ||
      projects[0] ||
      null
    );
  }, [projects]);

  const showSpotlight =
    activeCategory === "All" &&
    searchTerm.trim() === "" &&
    sortBy === "default" &&
    currentPage === 1 &&
    featuredProject !== null;

  // Filter + sort projects
  const filteredProjects = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = projects.filter((project) => {
      const matchCategory =
        activeCategory === "All" || project.category === activeCategory;
      if (!matchCategory) return false;
      if (!q) return true;

      const haystack = [
        project.title,
        project.subtitle,
        project.category,
        project.overview,
        ...(Array.isArray(project.tech) ? project.tech : []),
        ...(Array.isArray(project.tags) ? project.tags : []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(q);
    });

    if (sortBy === "rating") {
      return [...list].sort((a, b) => (b.rating || 0) - (a.rating || 0));
    }
    if (sortBy === "newest") {
      return [...list].sort(
        (a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime()
      );
    }
    if (sortBy === "title") {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    return list;
  }, [projects, searchTerm, activeCategory, sortBy]);

  // Avoid duplicating spotlight item in the first grid when spotlight is active
  const gridSourceProjects = useMemo(() => {
    if (!showSpotlight) return filteredProjects;
    return filteredProjects.filter((p) => p.id !== featuredProject.id);
  }, [filteredProjects, showSpotlight, featuredProject]);

  const totalPages = Math.max(1, Math.ceil(gridSourceProjects.length / ITEMS_PER_PAGE));

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, activeCategory, sortBy]);

  const currentProjects = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return gridSourceProjects.slice(start, start + ITEMS_PER_PAGE);
  }, [gridSourceProjects, currentPage]);

  const handlePageChange = (page) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: shouldReduceMotion ? "auto" : "smooth" });
  };

  const resetFilters = () => {
    setSearchTerm("");
    setActiveCategory("All");
    setSortBy("default");
    setCurrentPage(1);
  };

  const getVisiblePages = useCallback(() => {
    const maxPagesToShow = 7;
    if (totalPages <= maxPagesToShow) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    let startPage = Math.max(currentPage - 3, 1);
    let endPage = startPage + maxPagesToShow - 1;
    if (endPage > totalPages) {
      endPage = totalPages;
      startPage = endPage - maxPagesToShow + 1;
    }
    return Array.from({ length: endPage - startPage + 1 }, (_, i) => startPage + i);
  }, [currentPage, totalPages]);

  const availableCategories = categories.length > 0 ? categories : ["All"];

  return (
    <main className="min-h-screen bg-[#0f172a] text-slate-100 flex flex-col items-center px-4 sm:px-6 lg:px-12 py-10 sm:py-14 lg:py-16">
      <SEO
        title="Proyek & Karya"
        description="Kumpulan proyek web development, aplikasi interaktif, desain UI/UX, dan inovasi AI oleh Syaiful Mukmin."
        canonicalPath="/projects"
      />

      {/* Editorial Header */}
      <header className="w-full max-w-7xl mb-8 sm:mb-10 pb-8 border-b border-white/10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight">
              Proyek & Karya Pilihan
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Arsip eksplorasi di bidang pengembangan web, media edukasi interaktif, dan visualisasi 3D. Pilih salah satu karya untuk pratinjau cepat atau buka studi kasus lengkapnya.
            </p>
          </div>

          {/* Mode & Assistant Controls */}
          <div className="flex flex-wrap items-center gap-3">
            <div
              role="navigation"
              aria-label="Navigasi katalog"
              className="inline-flex p-1 rounded-xl bg-[#131c31] border border-white/10"
            >
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-cyan-500 text-slate-950">
                <Layers className="w-4 h-4" aria-hidden="true" />
                <span>Katalog Proyek</span>
                <span className="px-1.5 py-0.5 rounded bg-slate-950/15 text-xs font-bold">
                  {projects.length}
                </span>
              </span>
              <Link
                to="/daftar-aplikasi"
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors ${FOCUS_RING}`}
              >
                <span>Direktori Aplikasi</span>
                <span className="px-1.5 py-0.5 rounded bg-white/10 text-cyan-300 text-xs font-semibold">
                  {APPS_DATA.length}
                </span>
              </Link>
            </div>

            <button
              type="button"
              onClick={() => setShowAI((prev) => !prev)}
              aria-expanded={showAI}
              className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                showAI
                  ? "bg-cyan-500/15 border-cyan-400/50 text-cyan-300"
                  : "bg-[#131c31] border-white/10 text-slate-200 hover:border-cyan-400/40 hover:text-white"
              } ${FOCUS_RING}`}
            >
              <Bot className="w-4 h-4 text-cyan-400" aria-hidden="true" />
              <span>{showAI ? "Tutup Asisten AI" : "Tanya Asisten AI"}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Collapsible AI Assistant Panel */}
      <AnimatePresence initial={false}>
        {showAI && (
          <motion.section
            aria-label="Asisten Pencarian AI"
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
            transition={{ duration: 0.2 }}
            className="w-full max-w-7xl mb-10"
          >
            <div className="rounded-2xl bg-[#131c31] border border-cyan-400/25 pt-6 pb-2">
              <ProjectAI onSelectProject={handleSelectProject} />
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Flagship Project Spotlight */}
      {showSpotlight && (
        <FeaturedSpotlight
          project={featuredProject}
          onPreview={handleSelectProject}
        />
      )}

      {/* Filter, Search & Sort Toolbar */}
      <section aria-label="Filter dan pencarian proyek" className="w-full max-w-7xl mb-8 space-y-4">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          {/* Search Input */}
          <div className="relative flex-1 max-w-xl">
            <label htmlFor="project-search-input" className="sr-only">
              Cari proyek berdasarkan judul, kategori, atau teknologi
            </label>
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="project-search-input"
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari judul proyek, React, Three.js, atau topik..."
              className={`w-full min-h-[44px] pl-10 pr-10 py-2.5 rounded-xl bg-[#131c31] border border-white/10 text-sm text-white placeholder:text-slate-400 focus:border-cyan-400/60 ${FOCUS_RING}`}
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                aria-label="Hapus kata kunci pencarian"
                className={`absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer ${FOCUS_RING}`}
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Sort Select */}
          <div className="flex items-center gap-2 shrink-0">
            <SlidersHorizontal className="w-4 h-4 text-slate-400" aria-hidden="true" />
            <label htmlFor="project-sort-select" className="text-xs text-slate-400 font-medium">
              Urutkan:
            </label>
            <select
              id="project-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className={`min-h-[44px] px-3 py-2 rounded-xl bg-[#131c31] border border-white/10 text-xs sm:text-sm text-slate-200 cursor-pointer ${FOCUS_RING}`}
            >
              <option value="default">Urutan Kurasi</option>
              <option value="rating">Rating Tertinggi</option>
              <option value="newest">Terbaru</option>
              <option value="title">Judul (A-Z)</option>
            </select>
          </div>
        </div>

        {/* Category Filter Tabs + Result Count */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Filter kategori proyek"
            className="flex flex-wrap items-center gap-2"
          >
            {availableCategories.map((category) => {
              const isActive = activeCategory === category;
              const count = categoryCounts[category] ?? 0;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveCategory(category)}
                  className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-medium border transition-colors inline-flex items-center gap-2 cursor-pointer ${
                    isActive
                      ? "bg-cyan-500 text-slate-950 border-cyan-400 font-semibold"
                      : "bg-[#131c31] text-slate-300 border-white/10 hover:border-white/25 hover:text-white"
                  } ${FOCUS_RING}`}
                >
                  <span>{category === "All" ? "Semua" : category}</span>
                  <span
                    className={`text-xs px-1.5 py-0.5 rounded ${
                      isActive ? "bg-slate-950/15 text-slate-950" : "bg-white/5 text-slate-400"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="text-xs text-slate-400 shrink-0">
            Menampilkan <span className="text-slate-200 font-semibold">{filteredProjects.length}</span> dari{" "}
            {projects.length} proyek
          </p>
        </div>
      </section>

      {/* Project Grid or Empty State */}
      <section aria-label="Daftar proyek" className="w-full max-w-7xl">
        {filteredProjects.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {currentProjects.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                isSelected={selectedProject?.id === project.id}
                onPreview={handleSelectProject}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl bg-[#131c31] border border-white/10 p-10 sm:p-14 text-center max-w-xl mx-auto my-8 space-y-4">
            <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto text-slate-400">
              <FolderOpen className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-white">
                Proyek tidak ditemukan
              </h2>
              <p className="text-sm text-slate-400">
                Tidak ada karya yang cocok dengan kata kunci{" "}
                {searchTerm ? `"${searchTerm}"` : "terpilih"} pada kategori{" "}
                {activeCategory === "All" ? "Semua" : activeCategory}.
              </p>
            </div>
            <button
              type="button"
              onClick={resetFilters}
              className={`min-h-[44px] px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer ${FOCUS_RING}`}
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Reset Semua Filter</span>
            </button>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <nav
            aria-label="Navigasi halaman proyek"
            className="flex flex-wrap justify-center items-center gap-2 mt-10 sm:mt-12"
          >
            <button
              type="button"
              onClick={() => handlePageChange(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              aria-label="Halaman sebelumnya"
              className={`min-h-[44px] min-w-[44px] px-3 rounded-xl border border-white/10 bg-[#131c31] text-slate-200 hover:border-cyan-400/40 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>

            {getVisiblePages().map((page) => {
              const isCurrent = page === currentPage;
              return (
                <button
                  key={page}
                  type="button"
                  onClick={() => handlePageChange(page)}
                  aria-current={isCurrent ? "page" : undefined}
                  className={`min-h-[44px] min-w-[44px] px-3.5 rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${
                    isCurrent
                      ? "bg-cyan-500 text-slate-950 border-cyan-400"
                      : "bg-[#131c31] text-slate-300 border-white/10 hover:border-cyan-400/40 hover:text-white"
                  } ${FOCUS_RING}`}
                >
                  {page}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => handlePageChange(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages}
              aria-label="Halaman berikutnya"
              className={`min-h-[44px] min-w-[44px] px-3 rounded-xl border border-white/10 bg-[#131c31] text-slate-200 hover:border-cyan-400/40 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </nav>
        )}
      </section>

      <AdSlot placement="projects-inline" className="w-full max-w-7xl mt-12" />

      {/* Quick Preview Modal */}
      <ProjectPopup
        selectedProject={selectedProject}
        isFromUrl={isFromUrl}
        onClose={handleCloseModal}
        onViewFullDetail={handleViewFullDetail}
        renderStars={renderStars}
      />

      {/* Web Tools & Mini Apps Section */}
      <section
        aria-label="Web Tools dan Mini Apps"
        className="w-full max-w-7xl mt-16 sm:mt-20 pt-12 sm:pt-14 border-t border-white/10"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div className="space-y-2 max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Web Tools & Mini Apps
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Selain studi kasus proyek di atas, tersedia berbagai aplikasi web interaktif yang dapat langsung dijalankan di peramban.
            </p>
          </div>

          <Link
            to="/daftar-aplikasi"
            className={`min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm transition-colors shrink-0 self-start md:self-auto ${FOCUS_RING}`}
          >
            <span>Buka Direktori ({APPS_DATA.length} Aplikasi)</span>
            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {APPS_DATA.slice(0, 4).map((app) => (
            <article
              key={app.id}
              className="rounded-2xl bg-[#131c31] border border-white/10 hover:border-cyan-400/40 p-5 flex flex-col justify-between gap-4 transition-colors"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-cyan-300">
                    {app.categoryLabel}
                  </span>
                  {app.badge && (
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-medium border ${app.badgeColor}`}
                    >
                      {app.badge}
                    </span>
                  )}
                </div>

                <h3 className="font-bold text-white text-base line-clamp-1">
                  {app.title}
                </h3>

                <p className="text-xs sm:text-sm text-slate-300 line-clamp-2 leading-relaxed">
                  {app.description}
                </p>
              </div>

              <div className="pt-3 border-t border-white/10">
                <Link
                  to={app.path}
                  className={`min-h-[44px] w-full inline-flex items-center justify-between px-3 py-2 rounded-xl bg-white/5 hover:bg-cyan-500/15 text-xs font-semibold text-slate-200 hover:text-cyan-300 transition-colors ${FOCUS_RING}`}
                >
                  <span>Jalankan Aplikasi</span>
                  <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
