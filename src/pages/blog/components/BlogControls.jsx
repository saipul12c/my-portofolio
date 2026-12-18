import SearchBar from "./pencarian/SearchBar";
import { SORT_OPTIONS } from "../utils/constants";
import { ArrowUpAZ, Bookmark, ChevronDown, Tag } from "lucide-react";

export default function BlogControls({
  blogs,
  searchTerm,
  setSearchTerm,
  setCurrentPage,
  selectedCategory,
  setSelectedCategory,
  sortBy,
  setSortBy,
  categories,
  onAiClick,
  isAiLoading = false,
  showBookmarkedOnly,
  setShowBookmarkedOnly,
  bookmarkedCount = 0
}) {
  return (
    <div className="relative mb-8 sm:mb-10 z-40 space-y-4">
      {/* Main Search & Actions Bar */}
      <div className="bg-slate-900/80 rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-white/10 shadow-xl">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5 items-end">
          {/* Search Input (7 cols on XL) */}
          <div className="xl:col-span-7 w-full relative z-30">
            <SearchBar
              blogs={blogs}
              searchTerm={searchTerm}
              setSearchTerm={setSearchTerm}
              setCurrentPage={setCurrentPage}
              onAiClick={onAiClick}
              isAiLoading={isAiLoading}
            />
          </div>

          {/* Sort & Bookmark Controls (5 cols on XL) */}
          <div className="xl:col-span-5 flex flex-col sm:flex-row gap-3 w-full">
            {/* Sort Dropdown */}
            <div className="flex-1 relative">
              <label
                htmlFor="blog-sort-select"
                className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider ml-1 mb-1.5 block"
              >
                Urutkan
              </label>
              <div className="relative">
                <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-purple-400 pointer-events-none">
                  <ArrowUpAZ className="w-4 h-4" />
                </div>
                <select
                  id="blog-sort-select"
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full bg-slate-950/80 border border-white/10 hover:border-purple-400/40 rounded-xl pl-10 pr-9 py-3 text-slate-200 appearance-none focus:outline-none focus:ring-2 focus:ring-purple-500/30 focus:border-purple-400/60 transition-colors cursor-pointer text-sm"
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value} className="bg-slate-900 text-slate-200">
                      {option.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* Bookmark Filter Toggle */}
            <div className="flex flex-col justify-end">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider ml-1 mb-1.5 hidden sm:block opacity-0 select-none">
                Koleksi
              </span>
              <button
                type="button"
                onClick={() => {
                  setShowBookmarkedOnly(!showBookmarkedOnly);
                  setCurrentPage(1);
                }}
                aria-pressed={showBookmarkedOnly}
                className={`min-h-[46px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-medium transition-all cursor-pointer ${
                  showBookmarkedOnly
                    ? "bg-amber-500/15 text-amber-300 border-amber-400/50"
                    : "bg-slate-950/80 text-slate-300 border-white/10 hover:border-white/25 hover:text-white"
                }`}
                title="Tampilkan hanya artikel yang disimpan"
              >
                <Bookmark className={`w-4 h-4 ${showBookmarkedOnly ? "fill-current text-amber-400" : "text-slate-400"}`} />
                <span className="whitespace-nowrap">Tersimpan</span>
                {bookmarkedCount > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold ${
                      showBookmarkedOnly ? "bg-amber-400 text-slate-950" : "bg-slate-800 text-slate-300"
                    }`}
                  >
                    {bookmarkedCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Category Filter Strip */}
      {categories.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 pr-2 shrink-0">
            <Tag className="w-3.5 h-3.5 text-cyan-400" />
            Topik:
          </span>
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat);
                  setCurrentPage(1);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap transition-all cursor-pointer border ${
                  active
                    ? "bg-gradient-to-r from-cyan-500/20 to-purple-500/20 text-cyan-300 border-cyan-400/50"
                    : "bg-slate-900/70 text-slate-400 border-white/10 hover:text-slate-200 hover:border-white/20"
                }`}
              >
                {cat === "all" ? "Semua Topik" : cat}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
