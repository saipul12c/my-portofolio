import React, { memo } from "react";
import { Search, X, LayoutGrid, List, ArrowUpDown } from "lucide-react";

const LEVEL_FILTERS = [
  { id: "all", label: "Semua" },
  { id: "advanced", label: "Mahir (85%+)" },
  { id: "intermediate", label: "Menengah (70-84%)" },
  { id: "beginner", label: "Pemula (<70%)" },
];

const SearchFilterBarComponent = ({
  searchTerm,
  setSearchTerm,
  filterLevel,
  setFilterLevel,
  sortBy,
  setSortBy,
  viewMode,
  setViewMode,
  totalShown,
  totalItems,
  counts = {},
}) => (
  <div className="bg-gradient-to-r from-[#1e293b]/90 to-[#0f172a]/90 backdrop-blur-md rounded-2xl p-3.5 sm:p-5 mb-8 border border-cyan-500/25 shadow-lg">
    <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
      {/* Search Input */}
      <div className="relative flex-1 w-full">
        <Search
          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-cyan-400 w-4 h-4 sm:w-5 sm:h-5 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="text"
          aria-label="Cari bahasa, teknologi, framework, atau kemampuan"
          placeholder="Cari bahasa, framework, tools, atau kemampuan..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          autoComplete="off"
          spellCheck="false"
          className="w-full pl-10 sm:pl-11 pr-10 py-2.5 bg-[#0f172a]/85 border border-cyan-500/30 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/30 transition-colors text-xs sm:text-sm min-h-[44px]"
        />
        {searchTerm && (
          <button
            type="button"
            onClick={() => setSearchTerm("")}
            aria-label="Hapus pencarian"
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-gray-400 hover:text-white rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Sort & View Controls */}
      <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
        <button
          type="button"
          onClick={() => setSortBy(sortBy === "level" ? "name" : "level")}
          className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#0f172a]/85 border border-cyan-500/30 rounded-xl text-xs sm:text-sm text-gray-200 hover:border-cyan-400 hover:text-cyan-300 transition-colors min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          title="Ubah urutan tampilan"
        >
          <ArrowUpDown className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
          <span>{sortBy === "level" ? "Urutan: Level" : "Urutan: A-Z"}</span>
        </button>

        <div
          className="flex bg-[#0f172a]/85 rounded-xl border border-cyan-500/30 overflow-hidden"
          role="group"
          aria-label="Mode tampilan"
        >
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            aria-pressed={viewMode === "grid"}
            className={`inline-flex items-center gap-1.5 px-3 py-2 transition-colors text-xs sm:text-sm font-medium min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              viewMode === "grid"
                ? "bg-cyan-500/25 text-cyan-300"
                : "text-gray-300 hover:text-cyan-300"
            }`}
          >
            <LayoutGrid className="w-4 h-4" aria-hidden="true" />
            <span>Grid</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            aria-pressed={viewMode === "list"}
            className={`inline-flex items-center gap-1.5 px-3 py-2 transition-colors text-xs sm:text-sm font-medium min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              viewMode === "list"
                ? "bg-cyan-500/25 text-cyan-300"
                : "text-gray-300 hover:text-cyan-300"
            }`}
          >
            <List className="w-4 h-4" aria-hidden="true" />
            <span>List</span>
          </button>
        </div>
      </div>
    </div>

    {/* Level Filter Chips & Live Count */}
    <div className="mt-3.5 pt-3.5 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter tingkat penguasaan">
        {LEVEL_FILTERS.map((f) => {
          const active = filterLevel === f.id;
          const count = counts[f.id];
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterLevel(f.id)}
              aria-pressed={active}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-colors min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                active
                  ? "bg-gradient-to-r from-cyan-500/25 to-blue-500/25 border-cyan-400/60 text-cyan-200"
                  : "bg-[#0f172a]/70 border-white/10 text-gray-300 hover:border-cyan-500/40 hover:text-white"
              }`}
            >
              <span>{f.label}</span>
              {typeof count === "number" && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold ${
                    active ? "bg-cyan-500/30 text-cyan-100" : "bg-white/10 text-gray-300"
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}

        {(searchTerm || filterLevel !== "all") && (
          <button
            type="button"
            onClick={() => {
              setSearchTerm("");
              setFilterLevel("all");
            }}
            className="px-3.5 py-2 bg-red-500/20 text-red-300 border border-red-500/30 rounded-xl hover:bg-red-500/30 transition-colors text-xs font-medium min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
          >
            Reset Filter
          </button>
        )}
      </div>

      <p className="text-gray-300 text-xs whitespace-nowrap">
        Menampilkan <strong className="text-cyan-300">{totalShown}</strong> dari {totalItems} item
        {searchTerm ? ` untuk "${searchTerm}"` : ""}
      </p>
    </div>
  </div>
);

export const SearchFilterBar = memo(SearchFilterBarComponent);
SearchFilterBarComponent.displayName = "SearchFilterBar";
