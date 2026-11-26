import { useState, useMemo, useEffect, useRef, useCallback, memo } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Filter, X, Bookmark, Star } from "lucide-react";
import { GALLERY_CONFIG } from "../utils/constants";
import { sanitizeForStorage, sanitizeObjectForStorage } from "../utils/sanitizers";

const HISTORY_KEY = GALLERY_CONFIG.STORAGE_KEYS.SEARCH_HISTORY;
const BOOKMARK_KEY = GALLERY_CONFIG.STORAGE_KEYS.BOOKMARKS;

const ROUTE_SEGMENTS = {
  short: "shorts",
  image: "images",
  video: "videos",
  album: "albums",
};

function readHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (err) {
    console.warn("Failed to read search history:", err.message);
    return [];
  }
}

function writeHistory(arr) {
  try {
    const sanitized = arr.map((item) => sanitizeForStorage(item)).filter(Boolean);
    localStorage.setItem(
      HISTORY_KEY,
      JSON.stringify(sanitized.slice(0, GALLERY_CONFIG.MAX_HISTORY_ITEMS))
    );
  } catch (err) {
    console.warn("Failed to save search history:", err.message);
    if (err.name === "QuotaExceededError") {
      try {
        const reduced = arr.slice(0, 10).map((item) => sanitizeForStorage(item));
        localStorage.setItem(HISTORY_KEY, JSON.stringify(reduced));
      } catch (retryErr) {
        console.error("Failed to save even after reducing history:", retryErr.message);
      }
    }
  }
}

function readBookmarks() {
  try {
    const raw = localStorage.getItem(BOOKMARK_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (err) {
    console.warn("Failed to read bookmarks:", err.message);
    return [];
  }
}

function writeBookmarks(arr) {
  try {
    const sanitized = sanitizeObjectForStorage(arr);
    localStorage.setItem(BOOKMARK_KEY, JSON.stringify(sanitized));
  } catch (err) {
    console.warn("Failed to save bookmarks:", err.message);
    if (err.name === "QuotaExceededError") {
      try {
        const reduced = sanitizeObjectForStorage(arr.slice(0, 20));
        localStorage.setItem(BOOKMARK_KEY, JSON.stringify(reduced));
      } catch (retryErr) {
        console.error("Failed to save even after reducing bookmarks:", retryErr.message);
      }
    }
  }
}

function GalleryFilter({ onFilter, allTags = [], allMedia = [] }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedTags, setSelectedTags] = useState([]);
  const [isExpanded, setIsExpanded] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [isFocused, setIsFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [history, setHistory] = useState(() => readHistory());
  const [bookmarks, setBookmarks] = useState(() => readBookmarks());
  const navigate = useNavigate();

  const uniqueTags = useMemo(() => {
    const tags = new Set(allTags);
    return Array.from(tags)
      .sort()
      .map((t) => ({ raw: t, lower: t.toLowerCase() }));
  }, [allTags]);

  const saveHistoryTerm = (term) => {
    if (!term || !term.trim()) return;
    const sanitized = sanitizeForStorage(term);
    if (!sanitized) return;
    const list = [sanitized, ...history.filter((h) => h !== sanitized)];
    setHistory(list.slice(0, 30));
    writeHistory(list);
  };

  const toggleBookmark = (item) => {
    const normalizedUrl = item.url || "";
    const key = normalizedUrl ? `url:${normalizedUrl}` : `title:${item.title}`;
    const exists = bookmarks.find(
      (b) => b.key === key || b.url === item.url || b.title === item.title
    );
    const next = exists
      ? bookmarks.filter(
          (b) => !(b.key === key || b.url === item.url || b.title === item.title)
        )
      : [{ title: item.title, url: normalizedUrl, key }, ...bookmarks].slice(0, 40);
    setBookmarks(next);
    writeBookmarks(next);
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      const term = (searchTerm || "").toLowerCase().trim();
      const results = [];

      if (term) {
        for (let i = 0; i < uniqueTags.length; i++) {
          if (uniqueTags[i].lower.includes(term)) {
            results.push({ type: "tag", id: `tag-${uniqueTags[i].raw}`, title: uniqueTags[i].raw });
            if (results.length >= 8) break;
          }
        }

        let mediaCount = 0;
        for (let i = 0; i < allMedia.length; i++) {
          const m = allMedia[i];
          const hit =
            m._searchText !== undefined
              ? m._searchText.includes(term)
              : m.title?.toLowerCase().includes(term) ||
                m.desc?.toLowerCase().includes(term) ||
                m.category?.toLowerCase().includes(term) ||
                (m.tags || []).some((tg) => tg.toLowerCase().includes(term));

          if (hit) {
            results.push({
              type: "internal",
              id: m.id,
              title: m.title || m.desc || `${m.type} ${m.id}`,
              mediaType: m.type,
              url: `/gallery/${ROUTE_SEGMENTS[m.type] || m.type}/${m.id}`,
            });
            mediaCount++;
            if (mediaCount >= 12) break;
          }
        }

        let bmCount = 0;
        for (let i = 0; i < bookmarks.length; i++) {
          const b = bookmarks[i];
          if (b.title.toLowerCase().includes(term) || (b.url || "").toLowerCase().includes(term)) {
            results.push({ type: "bookmark", id: `bm-${i}`, title: b.title, url: b.url });
            bmCount++;
            if (bmCount >= 8) break;
          }
        }

        let histCount = 0;
        for (let i = 0; i < history.length; i++) {
          if (history[i].toLowerCase().includes(term)) {
            results.push({ type: "history", id: `hist-${i}`, title: history[i] });
            histCount++;
            if (histCount >= 8) break;
          }
        }
      } else if (isFocused) {
        history.slice(0, 8).forEach((h, i) => results.push({ type: "history", id: `hist-${i}`, title: h }));
        bookmarks
          .slice(0, 8)
          .forEach((b, i) => results.push({ type: "bookmark", id: `bm-${i}`, title: b.title, url: b.url }));
      }

      setSuggestions(results);
      setActiveIndex(-1);
    }, 120);

    return () => clearTimeout(timer);
  }, [searchTerm, allMedia, uniqueTags, history, bookmarks, isFocused]);

  const debounceTimerRef = useRef(null);

  const applyFilterDebounced = useCallback(
    (term, tags) => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => {
        onFilter?.({ searchTerm: term, tags });
      }, 200);
    },
    [onFilter]
  );

  const applyFilter = useCallback(
    (term = searchTerm, tags = selectedTags) => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      onFilter?.({ searchTerm: term, tags });
    },
    [onFilter, searchTerm, selectedTags]
  );

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, []);

  const handleToggleTag = (tag) => {
    const newTags = selectedTags.includes(tag)
      ? selectedTags.filter((t) => t !== tag)
      : [...selectedTags, tag];
    setSelectedTags(newTags);
    applyFilter(searchTerm, newTags);
  };

  const handleClear = () => {
    setSearchTerm("");
    setSelectedTags([]);
    applyFilter("", []);
  };

  const handleSearchChange = (e) => {
    const term = e.target.value;
    setSearchTerm(term);
    applyFilterDebounced(term, selectedTags);
  };

  const handleSelectSuggestion = (sugg) => {
    if (!sugg) return;
    if (sugg.type === "tag") {
      handleToggleTag(sugg.title);
      setSearchTerm(sugg.title);
      saveHistoryTerm(sugg.title);
      return;
    }
    if (sugg.type === "history") {
      setSearchTerm(sugg.title);
      applyFilter(sugg.title, selectedTags);
      saveHistoryTerm(sugg.title);
      return;
    }
    if ((sugg.type === "bookmark" || sugg.type === "internal") && sugg.url) {
      saveHistoryTerm(sugg.title);
      setSuggestions([]);
      setActiveIndex(-1);
      if (sugg.url.startsWith("/")) {
        setTimeout(() => navigate(sugg.url), 0);
      } else {
        window.open(sugg.url, "_blank", "noopener,noreferrer");
      }
      return;
    }

    setSearchTerm(sugg.title || "");
    applyFilter(sugg.title || "", selectedTags);
    saveHistoryTerm(sugg.title || "");
  };

  const inputRef = useRef(null);
  const handleKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, suggestions.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (activeIndex >= 0 && suggestions[activeIndex]) {
        handleSelectSuggestion(suggestions[activeIndex]);
      } else {
        applyFilter(searchTerm, selectedTags);
        saveHistoryTerm(searchTerm);
      }
    } else if (e.key === "Escape") {
      setSuggestions([]);
      setActiveIndex(-1);
    }
  };

  useEffect(() => {
    const onStorage = (ev) => {
      if (ev.key === BOOKMARK_KEY) setBookmarks(readBookmarks());
      if (ev.key === HISTORY_KEY) setHistory(readHistory());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  return (
    <div className="w-full max-w-7xl mx-auto mb-8">
      <div className="bg-gradient-to-r from-cyan-500/10 to-purple-500/10 border border-cyan-400/20 rounded-2xl p-4 sm:p-6 relative">
        <div className="flex items-center gap-2 mb-2">
          <Search className="w-5 h-5 text-cyan-400 flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Cari gallery... (ketik untuk saran) — contoh: animals, travel, tiktok"
            value={searchTerm}
            onChange={handleSearchChange}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setTimeout(() => setIsFocused(false), 140)}
            onKeyDown={handleKeyDown}
            className="flex-1 bg-white/5 border border-white/10 text-white placeholder-gray-400 px-4 py-2 rounded-lg focus:outline-none focus:border-cyan-400 transition-colors"
            aria-autocomplete="list"
            aria-expanded={isFocused && suggestions.length > 0}
          />
          {(searchTerm || selectedTags.length > 0) && (
            <button
              type="button"
              onClick={handleClear}
              className="bg-red-500/20 hover:bg-red-500/40 border border-red-400/30 text-red-300 px-3 py-2 rounded-lg transition flex items-center gap-1 cursor-pointer"
            >
              <X size={16} /> Clear
            </button>
          )}
        </div>

        {suggestions.length > 0 && (isFocused || searchTerm) && (
          <div className="relative z-30 mt-2 bg-[#0b1220] border border-white/10 rounded-xl p-2 shadow-lg max-h-72 overflow-auto">
            {suggestions.map((s, idx) => (
              <div
                key={s.id + idx}
                onMouseEnter={() => setActiveIndex(idx)}
                onMouseLeave={() => setActiveIndex(-1)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleSelectSuggestion(s)}
                className={`flex items-center justify-between gap-3 p-2 rounded-lg cursor-pointer transition-colors ${
                  idx === activeIndex ? "bg-white/10" : "hover:bg-white/5"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="text-sm text-gray-200 font-medium">{s.title}</div>
                  <div className="text-xs text-gray-400">{s.type}</div>
                </div>

                <div className="flex items-center gap-2">
                  {s.url && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (s.url.startsWith("/")) navigate(s.url);
                        else window.open(s.url, "_blank", "noopener,noreferrer");
                      }}
                      title="Open"
                      className="text-cyan-300 hover:text-cyan-200 cursor-pointer"
                    >
                      <Star className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleBookmark(s);
                    }}
                    title="Toggle Bookmark"
                    className="text-amber-300 hover:text-amber-200 cursor-pointer"
                  >
                    <Bookmark className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {uniqueTags.length > 0 && (
          <div className="mt-4">
            <button
              type="button"
              onClick={() => setIsExpanded((v) => !v)}
              className="flex items-center gap-2 text-cyan-300 hover:text-cyan-200 transition text-sm mb-2 cursor-pointer"
            >
              <Filter size={16} /> Filter by Tags {selectedTags.length > 0 && `(${selectedTags.length})`}
            </button>

            {isExpanded && (
              <div className="flex flex-wrap gap-2 mt-2">
                {uniqueTags.map((tag) => (
                  <button
                    key={tag.raw}
                    type="button"
                    onClick={() => handleToggleTag(tag.raw)}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                      selectedTags.includes(tag.raw)
                        ? "bg-cyan-500/30 border border-cyan-400 text-cyan-200"
                        : "bg-white/5 border border-white/10 text-gray-300 hover:border-white/30"
                    }`}
                  >
                    {tag.raw}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default memo(GalleryFilter);
