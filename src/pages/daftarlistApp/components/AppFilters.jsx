import React from "react";
import { Search, X, LayoutGrid, List } from "lucide-react";
import { APP_CATEGORIES } from "../data/appsData";

export default function AppFilters({
  searchQuery,
  setSearchQuery,
  selectedCategory,
  setSelectedCategory,
  selectedStatus,
  setSelectedStatus,
  sortBy,
  setSortBy,
  viewMode,
  setViewMode,
  totalResults,
}) {
  return (
    <div className="bg-gradient-to-r from-[#1e293b]/85 to-[#0f172a]/90 rounded-2xl p-4 sm:p-5 border border-cyan-500/20 space-y-4">
      {/* Top Bar: Search + Sorting + View Mode */}
      <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        {/* Search Bar */}
        <div className="relative flex-1">
          <Search
            className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-cyan-400 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            aria-label="Cari nama aplikasi, fitur, atau teknologi"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama aplikasi, fitur, atau teknologi (misal: Zodiak, AI, React)..."
            className="w-full pl-10 pr-12 py-2.5 rounded-xl bg-[#0f172a]/85 border border-cyan-500/25 hover:border-cyan-400/50 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/25 text-white placeholder-gray-400 text-xs sm:text-sm transition-colors min-h-[44px]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 rounded-lg text-gray-300 hover:text-white hover:bg-white/10 transition flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              aria-label="Bersihkan pencarian"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Status, Sort & View Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter status aplikasi"
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="px-3 py-2.5 rounded-xl bg-[#0f172a]/85 border border-cyan-500/25 text-xs sm:text-sm text-gray-200 focus:outline-none focus:border-cyan-400 cursor-pointer min-h-[44px]"
          >
            <option value="all">Semua Status</option>
            <option value="Aktif">Aktif (Live)</option>
            <option value="Beta">Versi Beta</option>
          </select>

          <select
            aria-label="Urutkan aplikasi"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-3 py-2.5 rounded-xl bg-[#0f172a]/85 border border-cyan-500/25 text-xs sm:text-sm text-gray-200 focus:outline-none focus:border-cyan-400 cursor-pointer min-h-[44px]"
          >
            <option value="popular">Rating Tertinggi</option>
            <option value="newest">Tahun Terbaru</option>
            <option value="name">Nama (A - Z)</option>
          </select>

          <div
            className="flex items-center rounded-xl bg-[#0f172a]/85 border border-cyan-500/25 overflow-hidden"
            role="group"
            aria-label="Mode tampilan"
          >
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-pressed={viewMode === "grid"}
              className={`px-3 py-2.5 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                viewMode === "grid"
                  ? "bg-cyan-500/25 text-cyan-300"
                  : "text-gray-300 hover:text-white"
              }`}
              title="Tampilan Grid"
              aria-label="Tampilan Grid"
            >
              <LayoutGrid className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-pressed={viewMode === "list"}
              className={`px-3 py-2.5 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                viewMode === "list"
                  ? "bg-cyan-500/25 text-cyan-300"
                  : "text-gray-300 hover:text-white"
              }`}
              title="Tampilan List"
              aria-label="Tampilan List"
            >
              <List className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Category Pills (Wrapped cleanly, no horizontal scrollbar) */}
      <div
        className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Kategori aplikasi"
      >
        {APP_CATEGORIES.map((cat) => {
          const isActive = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              aria-pressed={isActive}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors duration-150 inline-flex items-center gap-2 min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                isActive
                  ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-white border border-cyan-400/60"
                  : "bg-[#0f172a]/70 hover:bg-[#0f172a] text-gray-300 hover:text-white border border-white/10 hover:border-cyan-500/35"
              }`}
            >
              <span>{cat.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                  isActive ? "bg-white/20 text-white" : "bg-white/10 text-cyan-300"
                }`}
              >
                {cat.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Results status indicator */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-300 pt-1">
        <span>
          Menampilkan <strong className="text-cyan-300 font-semibold">{totalResults}</strong>{" "}
          aplikasi
          {selectedCategory !== "all" && " pada kategori terpilih"}
          {searchQuery && ` untuk "${searchQuery}"`}
        </span>
        {(searchQuery || selectedCategory !== "all" || selectedStatus !== "all") && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setSelectedCategory("all");
              setSelectedStatus("all");
            }}
            className="px-3 py-1.5 rounded-lg bg-red-500/15 text-red-300 border border-red-500/30 hover:bg-red-500/25 font-medium min-h-[44px] inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
          >
            Reset Filter
          </button>
        )}
      </div>
    </div>
  );
}
