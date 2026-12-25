import { Search, X, LayoutGrid, List, RotateCcw } from 'lucide-react';

const CommunityFilters = ({
  searchTerm,
  onSearchChange,
  onClearSearch,
  selectedCategory,
  onCategoryFilter,
  showActiveOnly,
  onActiveOnlyChange,
  sortBy,
  sortOrder,
  onSortChange,
  categories,
  categoryCounts,
  viewMode,
  onViewModeChange,
  totalResults,
  totalAll,
  hasActiveFilters,
  onResetFilters,
}) => {
  const sortValue = `${sortBy}:${sortOrder}`;

  const handleSortSelect = (e) => {
    const [nextBy, nextOrder] = e.target.value.split(':');
    onSortChange(nextBy, nextOrder);
  };

  return (
    <section
      className="border-b border-[var(--theme-border)] bg-[var(--theme-surface)]"
      aria-label="Pencarian dan filter komunitas"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-3">
        {/* Top control row */}
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          {/* Search */}
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-4 h-4 text-[var(--theme-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="komunitas-search" className="sr-only">
              Cari komunitas berdasarkan nama, deskripsi, atau lokasi
            </label>
            <input
              id="komunitas-search"
              type="search"
              placeholder="Cari nama, topik, atau kota..."
              value={searchTerm}
              onChange={onSearchChange}
              className="w-full h-11 pl-10 pr-10 rounded-lg bg-[var(--theme-bg)] border border-[var(--theme-border-strong)] text-sm text-[var(--theme-text)] placeholder:text-[var(--theme-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)] focus:border-transparent transition-colors"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={onClearSearch}
                aria-label="Hapus kata kunci pencarian"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Right controls */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
            {/* Category select */}
            <div className="flex-1 sm:flex-none min-w-[140px]">
              <label htmlFor="komunitas-category-select" className="sr-only">
                Filter kategori
              </label>
              <select
                id="komunitas-category-select"
                value={selectedCategory}
                onChange={(e) => onCategoryFilter(e.target.value)}
                className="w-full h-11 px-3 rounded-lg bg-[var(--theme-bg)] border border-[var(--theme-border-strong)] text-sm text-[var(--theme-text)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)] focus:border-transparent transition-colors"
              >
                <option value="" className="bg-[var(--theme-surface)] text-[var(--theme-text)]">
                  Semua Kategori
                </option>
                {categories.map((category) => (
                  <option
                    key={category}
                    value={category}
                    className="bg-[var(--theme-surface)] text-[var(--theme-text)]"
                  >
                    {category}
                  </option>
                ))}
              </select>
            </div>

            {/* Sort select */}
            <div className="flex-1 sm:flex-none min-w-[155px]">
              <label htmlFor="komunitas-sort-select" className="sr-only">
                Urutkan komunitas
              </label>
              <select
                id="komunitas-sort-select"
                value={sortValue}
                onChange={handleSortSelect}
                className="w-full h-11 px-3 rounded-lg bg-[var(--theme-bg)] border border-[var(--theme-border-strong)] text-sm text-[var(--theme-text)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)] focus:border-transparent transition-colors"
              >
                <option value="name:asc" className="bg-[var(--theme-surface)] text-[var(--theme-text)]">
                  Nama: A - Z
                </option>
                <option value="name:desc" className="bg-[var(--theme-surface)] text-[var(--theme-text)]">
                  Nama: Z - A
                </option>
                <option value="members:desc" className="bg-[var(--theme-surface)] text-[var(--theme-text)]">
                  Anggota Terbanyak
                </option>
                <option value="members:asc" className="bg-[var(--theme-surface)] text-[var(--theme-text)]">
                  Anggota Tersedikit
                </option>
                <option value="created_at:desc" className="bg-[var(--theme-surface)] text-[var(--theme-text)]">
                  Terbaru Ditambahkan
                </option>
                <option value="created_at:asc" className="bg-[var(--theme-surface)] text-[var(--theme-text)]">
                  Terlama Ditambahkan
                </option>
              </select>
            </div>

            {/* Active only toggle */}
            <label
              htmlFor="komunitas-active-only"
              className="inline-flex items-center gap-2 h-11 px-3.5 rounded-lg border border-[var(--theme-border-strong)] bg-[var(--theme-bg)] text-sm text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] transition-colors whitespace-nowrap select-none"
            >
              <input
                id="komunitas-active-only"
                type="checkbox"
                checked={showActiveOnly}
                onChange={(e) => onActiveOnlyChange(e.target.checked)}
                className="w-4 h-4 rounded border-[var(--theme-border-strong)] accent-[var(--theme-accent)]"
              />
              <span>Aktif saja</span>
            </label>

            {/* View mode toggle */}
            <div
              className="inline-flex items-center p-1 rounded-lg border border-[var(--theme-border-strong)] bg-[var(--theme-bg)] h-11 shrink-0"
              role="group"
              aria-label="Mode tampilan"
            >
              <button
                type="button"
                onClick={() => onViewModeChange('grid')}
                aria-label="Tampilan kartu"
                aria-pressed={viewMode === 'grid'}
                className={`h-9 w-9 inline-flex items-center justify-center rounded-md transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)]'
                    : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                }`}
              >
                <LayoutGrid className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onViewModeChange('list')}
                aria-label="Tampilan daftar"
                aria-pressed={viewMode === 'list'}
                className={`h-9 w-9 inline-flex items-center justify-center rounded-md transition-colors ${
                  viewMode === 'list'
                    ? 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)]'
                    : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                }`}
              >
                <List className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Bottom row: quick category tabs + result summary */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          {categories.length > 0 ? (
            <div
              className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5 -mx-1 px-1"
              role="tablist"
              aria-label="Kategori komunitas"
            >
              <button
                type="button"
                role="tab"
                aria-selected={selectedCategory === ''}
                onClick={() => onCategoryFilter('')}
                className={`h-8 px-3 rounded-md text-xs font-medium whitespace-nowrap transition-colors shrink-0 border ${
                  selectedCategory === ''
                    ? 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] border-[var(--theme-accent)]/40'
                    : 'bg-transparent text-[var(--theme-text-muted)] border-transparent hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)]'
                }`}
              >
                Semua
                <span className="ml-1.5 tabular-nums opacity-75">{totalAll}</span>
              </button>
              {categories.map((category) => {
                const isSelected = selectedCategory === category;
                const count = categoryCounts?.[category] ?? 0;
                return (
                  <button
                    key={category}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => onCategoryFilter(isSelected ? '' : category)}
                    className={`h-8 px-3 rounded-md text-xs font-medium whitespace-nowrap transition-colors shrink-0 border ${
                      isSelected
                        ? 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] border-[var(--theme-accent)]/40'
                        : 'bg-transparent text-[var(--theme-text-muted)] border-transparent hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)]'
                    }`}
                  >
                    {category}
                    <span className="ml-1.5 tabular-nums opacity-75">{count}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-3 text-xs text-[var(--theme-text-muted)] shrink-0">
            <span className="tabular-nums">
              Menampilkan <strong className="font-semibold text-[var(--theme-text)]">{totalResults}</strong> dari {totalAll} komunitas
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex items-center gap-1 text-[var(--theme-accent-text)] hover:underline font-medium"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reset
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default CommunityFilters;
