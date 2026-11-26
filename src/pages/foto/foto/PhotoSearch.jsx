import { useState, useEffect, useMemo, useRef, memo } from "react";
import { Search, X, SlidersHorizontal, Grid3x3, Grid2x2 } from "lucide-react";

const PHRASES = [
  "Cari foto berdasarkan judul atau kategori...",
  "Cari foto berdasarkan tema (Nature, City, Portrait...)",
  "Cari foto berdasarkan mood (Dark, Bright, Warm...)",
  "Cari foto berdasarkan lokasi...",
];

const SORT_OPTIONS = [
  { value: "date", label: "Terbaru" },
  { value: "title", label: "Judul" },
  { value: "category", label: "Kategori" },
];

// Subkomponen terisolasi untuk efek ketik; berhenti otomatis saat di luar viewport / tab tersembunyi / reduced motion
const TypewriterPlaceholder = memo(function TypewriterPlaceholder({ active }) {
  const [text, setText] = useState("");
  const [isVisible, setIsVisible] = useState(true);
  const hostRef = useRef(null);

  useEffect(() => {
    if (!active) return;
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        setIsVisible(entries[0]?.isIntersecting ?? true);
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [active]);

  useEffect(() => {
    if (!active || !isVisible) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

    if (prefersReducedMotion) {
      setText(PHRASES[0]);
      return;
    }

    let currentPhrase = 0;
    let currentChar = 0;
    let deleting = false;
    let timeout;
    let stopped = false;

    const tick = () => {
      if (stopped || document.hidden) return;
      const fullText = PHRASES[currentPhrase];

      if (!deleting) {
        currentChar++;
        setText(fullText.slice(0, currentChar));
        if (currentChar >= fullText.length) {
          deleting = true;
          timeout = setTimeout(tick, 2200);
          return;
        }
      } else {
        currentChar--;
        setText(fullText.slice(0, currentChar));
        if (currentChar <= 0) {
          deleting = false;
          currentPhrase = (currentPhrase + 1) % PHRASES.length;
        }
      }
      timeout = setTimeout(tick, deleting ? 40 : 75);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        clearTimeout(timeout);
      } else if (!stopped) {
        timeout = setTimeout(tick, 300);
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    timeout = setTimeout(tick, 150);

    return () => {
      stopped = true;
      clearTimeout(timeout);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [active, isVisible]);

  if (!active) return null;

  return (
    <span
      ref={hostRef}
      style={{ contain: "layout style" }}
      className="pointer-events-none absolute left-10 right-10 top-2.5 text-sm text-gray-400 select-none flex items-center truncate"
    >
      <span className="truncate">{text}</span>
      <span className="inline-block w-1 h-3.5 ml-0.5 bg-cyan-400 flex-shrink-0" />
    </span>
  );
});

function PhotoSearch({
  onSearch,
  allPhotos = [],
  onFilterChange,
  onViewChange,
  currentView = "grid",
  externalSearchTerm = "",
}) {
  const [query, setQuery] = useState(externalSearchTerm);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [sortBy, setSortBy] = useState("date");
  const [isFocused, setIsFocused] = useState(false);
  const queryRef = useRef(query);
  queryRef.current = query;
  const didMountRef = useRef(false);

  useEffect(() => {
    if (externalSearchTerm !== undefined && externalSearchTerm !== queryRef.current) {
      setQuery(externalSearchTerm);
    }
  }, [externalSearchTerm]);

  const categories = useMemo(() => {
    const cats = new Set(["all"]);
    for (let i = 0; i < allPhotos.length; i++) {
      if (allPhotos[i].category) cats.add(allPhotos[i].category);
    }
    return Array.from(cats);
  }, [allPhotos]);

  // Precompute lowercase tokens once so autocomplete typing is O(1) allocation
  const allTerms = useMemo(() => {
    const seen = new Set();
    const list = [];
    const addTerm = (val) => {
      if (!val || seen.has(val)) return;
      seen.add(val);
      list.push({ raw: val, lower: val.toLowerCase() });
    };
    for (let i = 0; i < allPhotos.length; i++) {
      const p = allPhotos[i];
      addTerm(p.title);
      addTerm(p.category);
      addTerm(p.mood);
      addTerm(p.location);
    }
    return list;
  }, [allPhotos]);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const matches = [];
    for (let i = 0; i < allTerms.length; i++) {
      if (allTerms[i].lower.includes(q)) {
        matches.push(allTerms[i].raw);
        if (matches.length >= 6) break;
      }
    }
    return matches;
  }, [allTerms, query]);

  // Debounced search trigger; skip initial mount empty callback
  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    const timer = setTimeout(() => {
      onSearch(query);
    }, 180);

    return () => clearTimeout(timer);
  }, [query, onSearch]);

  const handleChange = (e) => {
    setQuery(e.target.value);
    setShowSuggestions(true);
  };

  const handleSelect = (value) => {
    setQuery(value);
    setShowSuggestions(false);
    onSearch(value);
  };

  const clearSearch = () => {
    setQuery("");
    setShowSuggestions(false);
    onSearch("");
  };

  const handleCategoryChange = (category) => {
    setSelectedCategory(category);
    if (onFilterChange) {
      onFilterChange({ category, sortBy });
    }
  };

  const handleSortChange = (sort) => {
    setSortBy(sort);
    if (onFilterChange) {
      onFilterChange({ category: selectedCategory, sortBy: sort });
    }
  };

  return (
    <div className="w-full max-w-4xl mb-8 mx-auto space-y-4">
      <div className="flex gap-2 items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 text-gray-400 z-10 pointer-events-none" size={18} />

          <input
            type="text"
            value={query}
            onChange={handleChange}
            onFocus={() => {
              setShowSuggestions(true);
              setIsFocused(true);
            }}
            onBlur={() => {
              setTimeout(() => setShowSuggestions(false), 180);
              setIsFocused(false);
            }}
            aria-label="Cari foto"
            className="w-full bg-white/5 border border-white/10 rounded-full py-2.5 pl-10 pr-10 text-sm text-gray-200 focus:outline-none focus:ring-2 focus:ring-cyan-400 placeholder-transparent transition-colors"
          />

          <TypewriterPlaceholder active={!query && !isFocused} />

          {query && (
            <button
              type="button"
              onClick={clearSearch}
              className="absolute right-3 top-2.5 text-gray-400 hover:text-white transition-colors z-10 cursor-pointer"
              title="Hapus pencarian"
              aria-label="Hapus pencarian"
            >
              <X size={16} />
            </button>
          )}

          {showSuggestions && suggestions.length > 0 && (
            <ul className="absolute mt-2 w-full bg-[#0f172a]/98 border border-white/10 rounded-xl shadow-lg overflow-hidden z-50">
              {suggestions.map((item) => (
                <li
                  key={item}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelect(item);
                  }}
                  className="px-4 py-2 text-sm text-gray-300 hover:text-white hover:bg-cyan-400/15 cursor-pointer flex items-center gap-2 transition-colors"
                >
                  <Search size={14} className="text-cyan-400 flex-shrink-0" />
                  <span className="truncate">{item}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowFilters((prev) => !prev)}
          className={`p-2.5 rounded-full border transition-colors active:scale-95 cursor-pointer ${
            showFilters
              ? "bg-cyan-500/20 border-cyan-400/60 text-cyan-300 shadow-lg shadow-cyan-500/10"
              : "bg-white/5 border-white/10 text-gray-400 hover:border-cyan-400/30"
          }`}
          title="Filter & Urutkan"
          aria-label="Filter dan Urutkan"
        >
          <SlidersHorizontal size={18} />
        </button>

        {onViewChange && (
          <button
            type="button"
            onClick={() => onViewChange(currentView === "grid" ? "masonry" : "grid")}
            className="p-2.5 rounded-full border bg-white/5 border-white/10 text-gray-400 hover:border-cyan-400/30 transition-colors active:scale-95 cursor-pointer"
            title={currentView === "grid" ? "Ubah ke Masonry View" : "Ubah ke Grid View"}
            aria-label={currentView === "grid" ? "Ubah ke Masonry View" : "Ubah ke Grid View"}
          >
            {currentView === "grid" ? <Grid2x2 size={18} /> : <Grid3x3 size={18} />}
          </button>
        )}
      </div>

      {showFilters && (
        <div className="bg-slate-900/90 border border-white/10 rounded-2xl p-4 space-y-4">
          <div>
            <label className="text-xs text-gray-400 mb-2 block font-medium">Kategori</label>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCategoryChange(cat)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors active:scale-95 cursor-pointer ${
                    selectedCategory === cat
                      ? "bg-cyan-500/30 border border-cyan-400/60 text-cyan-300 shadow-lg shadow-cyan-500/20"
                      : "bg-white/5 border border-white/10 text-gray-400 hover:border-cyan-400/30"
                  }`}
                >
                  {cat === "all" ? "Semua" : cat}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs text-gray-400 mb-2 block font-medium">Urutkan</label>
            <div className="flex flex-wrap gap-2">
              {SORT_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => handleSortChange(option.value)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors active:scale-95 cursor-pointer ${
                    sortBy === option.value
                      ? "bg-purple-500/30 border border-purple-400/60 text-purple-300 shadow-lg shadow-purple-500/20"
                      : "bg-white/5 border border-white/10 text-gray-400 hover:border-purple-400/30"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default memo(PhotoSearch);
