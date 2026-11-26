import React, { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { Film, Calendar, MapPin, Tag, Play, AlertCircle } from "lucide-react";
import { filterMediaItems } from "../utils/filterHelpers";
import { GALLERY_CONFIG } from "../utils/constants";
import { getMediaPoster } from "../utils/mediaEmbed";
import OptimizedImage from "../components/OptimizedImage";
import { prefetchThumbnails } from "../utils/prefetchThumbs";

const ShortCardItem = React.memo(function ShortCardItem({
  short,
  index,
  currentData,
  onSelect,
  onPrefetchModal,
}) {
  const [imgError, setImgError] = useState(false);
  const posterUrl = useMemo(() => getMediaPoster(short), [short]);
  const isVideoPoster = /\.(mp4|webm|ogg|mov)$/i.test(posterUrl);

  useEffect(() => {
    setImgError(false);
  }, [posterUrl]);

  const handleFatalError = useCallback(() => setImgError(true), []);

  return (
    <div
      onClick={() => onSelect && onSelect(short, currentData, index)}
      onMouseEnter={onPrefetchModal}
      onFocus={onPrefetchModal}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect && onSelect(short, currentData, index);
        }
      }}
      style={{ contentVisibility: "auto", containIntrinsicSize: "auto 460px" }}
      className="relative rounded-2xl overflow-hidden cursor-pointer group bg-gray-900 border border-white/10 hover:border-cyan-400/50 transition-[transform,border-color] duration-200 hover:scale-[1.015] active:scale-[0.985] shadow-lg"
    >
      <div className="relative aspect-[9/16] overflow-hidden bg-black">
        {isVideoPoster || imgError ? (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-950 via-cyan-950/40 to-slate-900 p-4 text-center">
            <div className="w-14 h-14 rounded-full bg-cyan-500/85 flex items-center justify-center text-black shadow-xl transform scale-95 group-hover:scale-105 transition-transform mb-2">
              <Play className="w-7 h-7 fill-current ml-1" />
            </div>
            <span className="text-xs text-cyan-300 font-medium line-clamp-1">{short.title}</span>
          </div>
        ) : (
          <OptimizedImage
            src={posterUrl}
            alt={short.title}
            priority={index < 3}
            width={360}
            height={640}
            onFatalError={handleFatalError}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03] opacity-90 group-hover:opacity-100"
          />
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent pointer-events-none" />
        <div className="absolute bottom-0 left-0 right-0 p-4 text-white z-10 flex flex-col gap-2 pointer-events-none">
          <h3 className="font-semibold text-base leading-tight line-clamp-2">{short.title}</h3>
          <p className="text-sm text-cyan-300 font-medium">
            @{short.creator?.username || "anonim"}
          </p>
          <div className="flex items-center gap-2 text-xs text-gray-300">
            <Calendar size={13} className="text-cyan-400 flex-shrink-0" />
            <span>{short.date || "2024"}</span>
            <span className="text-gray-500">•</span>
            <MapPin size={13} className="text-pink-400 flex-shrink-0" />
            <span className="truncate">{short.location || "Indonesia"}</span>
          </div>
          {short.tags && (
            <div className="flex flex-wrap gap-2 mt-1">
              {short.tags.slice(0, 3).map((tag, idx) => (
                <span
                  key={idx}
                  className="text-xs bg-white/10 border border-white/20 rounded-full px-2 py-0.5 text-cyan-300 flex items-center gap-1"
                >
                  <Tag size={12} /> {tag}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
          <div className="w-16 h-16 rounded-full bg-cyan-500/85 flex items-center justify-center text-black shadow-xl transform scale-90 group-hover:scale-100 transition-transform">
            <Play className="w-8 h-8 fill-current ml-1" />
          </div>
        </div>
      </div>
    </div>
  );
});

function GalleryShortsComponent({ items, onSelect, onPrefetchModal, filterSettings = {} }) {
  const ITEMS_PER_PAGE = GALLERY_CONFIG.ITEMS_PER_PAGE.SHORTS;
  const MAX_PAGES_DISPLAY = GALLERY_CONFIG.MAX_PAGES_DISPLAY;
  const [currentPage, setCurrentPage] = useState(1);
  const [localData, setLocalData] = useState([]);
  const prefetchedRef = useRef(new Set());

  const { searchTerm = "", tags: selectedTags = [] } = filterSettings;

  useEffect(() => {
    if (items) return;
    let mounted = true;
    import("../../../data/gallery/shorts.json")
      .then((m) => {
        if (!mounted) return;
        setLocalData(m.default || []);
      })
      .catch((err) => console.error("Failed to load shorts.json", err));
    return () => {
      mounted = false;
    };
  }, [items]);

  const rawData = items || localData;

  const { pages, allFilteredData } = useMemo(() => {
    const filtered = filterMediaItems(rawData, searchTerm, selectedTags);
    const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
    const chunks = [];
    for (let i = 0; i < totalPages; i++) {
      chunks.push(filtered.slice(i * ITEMS_PER_PAGE, (i + 1) * ITEMS_PER_PAGE));
    }
    return { pages: chunks, allFilteredData: filtered };
  }, [rawData, searchTerm, selectedTags, ITEMS_PER_PAGE]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedTags]);

  const safePage = Math.min(currentPage, Math.max(1, pages.length));
  const currentData = pages[safePage - 1] || [];
  const hasNoData = allFilteredData.length === 0;

  const prefetchPagePosters = useCallback(
    (targetPage) => {
      const list = pages[targetPage - 1];
      if (!list || !list.length) return () => {};
      return prefetchThumbnails(
        list.map((s) => getMediaPoster(s)),
        prefetchedRef.current
      );
    },
    [pages]
  );

  // Idle prefetch hanya poster thumbnail (bukan video .webm) halaman berikutnya
  useEffect(() => {
    if (safePage >= pages.length) return;
    let cancel;
    let idleId;
    const timer = setTimeout(() => {
      if (typeof window !== "undefined" && "requestIdleCallback" in window) {
        idleId = window.requestIdleCallback(() => {
          cancel = prefetchPagePosters(safePage + 1);
        }, { timeout: 2500 });
      } else {
        cancel = prefetchPagePosters(safePage + 1);
      }
    }, 1800);

    return () => {
      clearTimeout(timer);
      if (idleId && typeof window !== "undefined" && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleId);
      }
      if (cancel) cancel();
    };
  }, [safePage, pages.length, prefetchPagePosters]);

  return (
    <section className="w-full max-w-7xl mx-auto mb-24">
      <h2 className="text-2xl font-semibold mb-6 flex items-center gap-2 text-cyan-300">
        <Film className="w-6 h-6" /> Shorts Video 🎬
      </h2>

      {hasNoData ? (
        <div className="bg-cyan-500/10 border border-cyan-400/30 rounded-2xl p-8 flex flex-col items-center justify-center text-center">
          <AlertCircle className="w-12 h-12 text-cyan-400 mb-3" />
          <h3 className="text-lg font-semibold text-cyan-300 mb-2">Tidak Ada Short Video</h3>
          <p className="text-gray-400">
            Tidak ada short video yang ditemukan sesuai dengan pencarian Anda. Coba ubah filter atau cari istilah lain.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {currentData.map((short, index) => (
              <ShortCardItem
                key={short.id}
                short={short}
                index={index}
                currentData={currentData}
                onSelect={onSelect}
                onPrefetchModal={onPrefetchModal}
              />
            ))}
          </div>

          {pages.length > 1 && (
            <div className="flex justify-center mt-10 gap-2 flex-wrap">
              {Array.from({ length: Math.min(pages.length, MAX_PAGES_DISPLAY) }).map((_, index) => {
                const pageNum = index + 1;
                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setCurrentPage(pageNum)}
                    onMouseEnter={() => prefetchPagePosters(pageNum)}
                    className={`w-9 h-9 rounded-md border text-sm font-medium transition-colors duration-150 cursor-pointer ${
                      safePage === pageNum
                        ? "bg-cyan-400 text-black border-cyan-400 font-bold"
                        : "border-cyan-400/40 text-cyan-300 hover:bg-cyan-400/10"
                    }`}
                    aria-label={`Go to page ${pageNum}`}
                    aria-current={safePage === pageNum ? "page" : undefined}
                  >
                    {pageNum}
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}

export default React.memo(GalleryShortsComponent);
