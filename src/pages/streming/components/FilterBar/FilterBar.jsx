import React, { useRef, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { FILTERS } from '../../utils/constants';

const FilterBar = ({ activeFilter, onFilterChange, extraCategories = [] }) => {
  const scrollerRef = useRef(null);

  const allFilters = React.useMemo(() => {
    const merged = ['All', ...FILTERS, ...extraCategories];
    return Array.from(new Set(merged.filter(Boolean)));
  }, [extraCategories]);

  const scrollByAmount = (direction) => {
    if (!scrollerRef.current) return;
    scrollerRef.current.scrollBy({
      left: direction === 'left' ? -260 : 260,
      behavior: 'smooth'
    });
  };

  useEffect(() => {
    if (!scrollerRef.current || !activeFilter) return;
    const escaped = activeFilter.replace(/"/g, '\\"');
    const activeBtn = scrollerRef.current.querySelector(`[data-filter="${escaped}"]`);
    if (activeBtn) {
      activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    }
  }, [activeFilter]);

  return (
    <div
      className="sticky top-16 z-20 border-b px-2 sm:px-4 lg:px-6 py-2.5"
      style={{
        backgroundColor: 'var(--theme-bg)',
        borderColor: 'var(--theme-border)'
      }}
    >
      <div className="relative flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => scrollByAmount('left')}
          aria-label="Geser kategori ke kiri"
          className="hidden sm:flex w-8 h-8 rounded-lg items-center justify-center shrink-0 transition-colors hover:bg-[var(--theme-surface-hover)]"
          style={{
            color: 'var(--theme-text-muted)',
            backgroundColor: 'var(--theme-surface)'
          }}
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </button>

        <div
          ref={scrollerRef}
          className="flex-1 flex items-center gap-2 overflow-x-auto scrollbar-none py-0.5"
          role="tablist"
          aria-label="Filter kategori video"
        >
          {allFilters.map((filter) => {
            const isActive = activeFilter === filter;
            return (
              <button
                key={filter}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-filter={filter}
                onClick={() => onFilterChange(filter)}
                className="h-9 px-3.5 rounded-lg text-sm whitespace-nowrap shrink-0 transition-colors font-medium"
                style={{
                  backgroundColor: isActive ? 'var(--theme-accent)' : 'var(--theme-surface)',
                  color: isActive ? '#041219' : 'var(--theme-text)',
                  border: `1px solid ${isActive ? 'var(--theme-accent)' : 'var(--theme-border)'}`
                }}
              >
                {filter === 'All' ? 'Semua' : filter}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => scrollByAmount('right')}
          aria-label="Geser kategori ke kanan"
          className="hidden sm:flex w-8 h-8 rounded-lg items-center justify-center shrink-0 transition-colors hover:bg-[var(--theme-surface-hover)]"
          style={{
            color: 'var(--theme-text-muted)',
            backgroundColor: 'var(--theme-surface)'
          }}
        >
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

export default FilterBar;
