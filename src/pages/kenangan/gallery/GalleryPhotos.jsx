import React, { useState, useMemo, useEffect, useRef, useCallback } from "react";
import {
  Image,
  Layers,
  Camera,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  Heart,
  Sparkles,
  MoreHorizontal,
} from "lucide-react";
import { filterMediaItems } from "../utils/filterHelpers";
import { sanitizeUrl } from "../utils/sanitizers";
import OptimizedImage from "../components/OptimizedImage";
import { prefetchThumbnails } from "../utils/prefetchThumbs";

const ITEMS_PER_PAGE = 9;

function getCoverSrc(item) {
  const isAlbum = item.type === "album" || Array.isArray(item.src);
  return isAlbum ? (Array.isArray(item.src) ? item.src[0] : item.src) : item.src;
}

const GalleryPhotoCard = React.memo(function GalleryPhotoCard({
  item,
  priority = false,
  eager = false,
  onSelect,
  onPrefetchModal,
}) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  const isAlbum = item.type === "album" || Array.isArray(item.src);
  const rawCoverSrc = useMemo(() => getCoverSrc(item), [item]);
  const photoCount = isAlbum ? (Array.isArray(item.src) ? item.src.length : 1) : 1;
  const isProPhoto = Boolean(item.isFromPhotography);
  const prevCoverRef = useRef(rawCoverSrc);

  useEffect(() => {
    if (prevCoverRef.current !== rawCoverSrc) {
      prevCoverRef.current = rawCoverSrc;
      setIsLoaded(false);
      setHasError(false);
    }
  }, [rawCoverSrc]);

  const handleLoadComplete = useCallback(() => setIsLoaded(true), []);
  const handleFatalError = useCallback(() => {
    setHasError(true);
    setIsLoaded(true);
  }, []);

  const placeholderStyle = useMemo(() => {
    const palette = item.details?.color_palette;
    if (Array.isArray(palette) && palette.length > 0) {
      const c1 = palette[0];
      const c2 = palette[1] || palette[0];
      return {
        background: `linear-gradient(135deg, ${c1}33, ${c2}22, #0d1527)`,
      };
    }
    return {
      background: "linear-gradient(135deg, #1e293b, #0d1527)",
    };
  }, [item.details?.color_palette]);

  return (
    <div
      onClick={() => onSelect && onSelect(item)}
      onMouseEnter={onPrefetchModal}
      onFocus={onPrefetchModal}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect && onSelect(item);
        }
      }}
      className="group relative cursor-pointer hover:-translate-y-1 transition-transform duration-200"
      style={{ contentVisibility: "auto", containIntrinsicSize: "360px 420px" }}
    >
      {isAlbum && (
        <div className="absolute -top-1.5 -right-1.5 w-full h-full rounded-2xl bg-pink-500/10 border border-pink-500/20 -z-10 transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" />
      )}

      <div
        className={`overflow-hidden rounded-2xl bg-[#0d1527]/95 border transition-[border-color,box-shadow] duration-200 shadow-xl ${isAlbum
          ? "border-pink-500/30 hover:border-pink-400 hover:shadow-pink-500/20"
          : isProPhoto
            ? "border-cyan-500/30 hover:border-cyan-400 hover:shadow-cyan-500/20"
            : "border-white/10 hover:border-blue-400/60 hover:shadow-cyan-500/10"
          }`}
      >
        <div className="relative w-full h-64 overflow-hidden bg-black/60" style={placeholderStyle}>
          {!isLoaded && !hasError && (
            <div className="absolute inset-0 flex items-center justify-center overflow-hidden pointer-events-none">
              <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer" />
              <Camera className="w-10 h-10 text-cyan-400/30 relative z-10" />
            </div>
          )}

          {hasError && (
            <div className="absolute inset-0 bg-slate-900/80 flex items-center justify-center">
              <div className="text-center text-gray-500">
                <Camera className="w-10 h-10 mx-auto mb-1 opacity-40 text-red-400/60" />
                <span className="text-[10px] text-red-300/80">Gambar tidak tersedia</span>
              </div>
            </div>
          )}

          <OptimizedImage
            src={rawCoverSrc}
            alt={item.title || "Karya Galeri"}
            priority={priority}
            eager={eager}
            width={480}
            height={320}
            onLoadComplete={handleLoadComplete}
            onFatalError={handleFatalError}
            className={`w-full h-full object-cover transition-[opacity,transform] duration-300 ease-out group-hover:scale-[1.03] ${isLoaded ? "opacity-100" : "opacity-0"
              }`}
          />

          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30 pointer-events-none" />

          <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none z-10">
            <span className="px-2.5 py-1 rounded-full bg-black/70 border border-white/20 text-white text-[11px] font-semibold">
              {item.category || "Foto"}
            </span>

            {isAlbum ? (
              <span className="px-2.5 py-1 rounded-full bg-pink-500/90 border border-pink-400 text-white text-[11px] font-bold flex items-center gap-1.5 shadow-lg shadow-pink-500/30">
                <Layers size={13} />
                {photoCount} Foto
              </span>
            ) : isProPhoto ? (
              <span className="px-2.5 py-1 rounded-full bg-cyan-500/90 border border-cyan-400 text-slate-900 text-[11px] font-bold flex items-center gap-1 shadow-lg shadow-cyan-500/30">
                <Camera size={12} />
                Fotografi
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-full bg-blue-500/40 border border-blue-400/40 text-blue-200 text-[10px] font-medium flex items-center gap-1">
                <Image size={11} />
                Foto
              </span>
            )}
          </div>

          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-gray-300 pointer-events-none z-10">
            {item.details?.camera && (
              <span className="truncate max-w-[65%] text-gray-300 font-medium text-[11px] flex items-center gap-1">
                📷 {item.details.camera}
              </span>
            )}
            {item.details?.location?.name && (
              <span className="truncate max-w-[35%] text-gray-400 text-[10px]">
                📍 {item.details.location.city || item.details.location.name}
              </span>
            )}
          </div>
        </div>

        <div className="p-5 space-y-3">
          <div>
            <h3 className="text-lg font-bold text-white group-hover:text-cyan-300 transition-colors line-clamp-1">
              {item.title}
            </h3>
            {item.desc && (
              <p className="text-gray-400 text-xs mt-1 line-clamp-2 leading-relaxed">
                {item.desc}
              </p>
            )}
          </div>

          <div className="pt-3 border-t border-white/5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <img
                src={sanitizeUrl(
                  item.creator?.avatar || "https://randomuser.me/api/portraits/men/32.jpg"
                )}
                alt={item.creator?.display_name || "Creator"}
                loading="lazy"
                decoding="async"
                className="w-6 h-6 rounded-full object-cover border border-cyan-400/40"
              />
              <span className="text-xs text-gray-300 font-medium truncate max-w-[120px]">
                {item.creator?.display_name || "Syaiful Mukmin"}
              </span>
            </div>

            <div className="flex items-center gap-3 text-xs text-gray-400">
              <span className="flex items-center gap-1">
                <Eye size={13} className="text-cyan-400" />
                {item.engagement?.views?.toLocaleString() || 0}
              </span>
              <span className="flex items-center gap-1">
                <Heart size={13} className="text-pink-400" />
                {item.engagement?.likes?.toLocaleString() || 0}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

function GalleryPhotos({
  photos = [],
  albums = [],
  onSelect,
  onPrefetchModal,
  filterSettings = {},
}) {
  const [subTab, setSubTab] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const sectionRef = useRef(null);
  const prefetchedRef = useRef(new Set());

  const { searchTerm = "", tags: selectedTags = [] } = filterSettings;

  const filteredPhotos = useMemo(() => {
    return filterMediaItems(photos, searchTerm, selectedTags);
  }, [photos, searchTerm, selectedTags]);

  const filteredAlbums = useMemo(() => {
    return filterMediaItems(albums, searchTerm, selectedTags);
  }, [albums, searchTerm, selectedTags]);

  const displayItems = useMemo(() => {
    if (subTab === "photos") return filteredPhotos;
    if (subTab === "albums") return filteredAlbums;

    const combined = [];
    const maxLen = Math.max(filteredPhotos.length, filteredAlbums.length);
    for (let i = 0; i < maxLen; i++) {
      if (i < filteredPhotos.length) combined.push(filteredPhotos[i]);
      if (i < filteredAlbums.length) combined.push(filteredAlbums[i]);
    }
    return combined;
  }, [subTab, filteredPhotos, filteredAlbums]);

  const totalPages = Math.max(1, Math.ceil(displayItems.length / ITEMS_PER_PAGE));

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedTags, subTab]);

  const safePage = Math.min(currentPage, totalPages);

  const prefetchPageThumbs = useCallback(
    (targetPage) => {
      if (targetPage < 1 || targetPage > totalPages) return () => { };
      const start = (targetPage - 1) * ITEMS_PER_PAGE;
      const slice = displayItems.slice(start, start + ITEMS_PER_PAGE);
      return prefetchThumbnails(slice.map(getCoverSrc), prefetchedRef.current);
    },
    [displayItems, totalPages]
  );

  useEffect(() => {
    if (safePage >= totalPages) return;
    let cancel;
    let idleId;
    const timer = setTimeout(() => {
      if (typeof window !== "undefined" && "requestIdleCallback" in window) {
        idleId = window.requestIdleCallback(() => {
          cancel = prefetchPageThumbs(safePage + 1);
        }, { timeout: 2500 });
      } else {
        cancel = prefetchPageThumbs(safePage + 1);
      }
    }, 1800);

    return () => {
      clearTimeout(timer);
      if (idleId && typeof window !== "undefined" && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleId);
      }
      if (cancel) cancel();
    };
  }, [safePage, totalPages, prefetchPageThumbs]);

  const startIndex = (safePage - 1) * ITEMS_PER_PAGE;
  const currentItems = useMemo(
    () => displayItems.slice(startIndex, startIndex + ITEMS_PER_PAGE),
    [displayItems, startIndex]
  );

  const totalAllCount = filteredPhotos.length + filteredAlbums.length;

  const visiblePages = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    if (safePage <= 4) {
      return [1, 2, 3, 4, 5, "ellipsis", totalPages];
    }
    if (safePage >= totalPages - 3) {
      return [1, "ellipsis", totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
    }
    return [1, "ellipsis", safePage - 1, safePage, safePage + 1, "ellipsis", totalPages];
  }, [safePage, totalPages]);

  const handlePageChange = (newPage) => {
    const pageNum = Math.max(1, Math.min(totalPages, newPage));
    setCurrentPage(pageNum);
    sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <section ref={sectionRef} className="w-full max-w-7xl mb-24">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8 pb-4 border-b border-white/10">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold flex items-center gap-2.5 text-transparent bg-gradient-to-r from-cyan-300 via-blue-300 to-pink-300 bg-clip-text">
            <Sparkles className="w-7 h-7 text-cyan-300" />
            Foto & Koleksi Album
          </h2>
          <p className="text-gray-400 text-sm mt-1">
            Koleksi foto tunggal & album kenangan tersinkronisasi dalam satu galeri terpadu
          </p>
        </div>

        <div className="flex items-center gap-2 bg-slate-900/80 border border-white/10 p-1.5 rounded-2xl self-start md:self-auto">
          <button
            type="button"
            onClick={() => setSubTab("all")}
            className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors duration-150 cursor-pointer ${subTab === "all"
              ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md shadow-cyan-500/25"
              : "text-gray-400 hover:text-white hover:bg-white/5"
              }`}
          >
            Semua ({totalAllCount})
          </button>

          <button
            type="button"
            onClick={() => setSubTab("photos")}
            className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors duration-150 cursor-pointer flex items-center gap-1.5 ${subTab === "photos"
              ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md shadow-cyan-500/25"
              : "text-gray-400 hover:text-white hover:bg-white/5"
              }`}
          >
            <Camera size={14} />
            Foto ({filteredPhotos.length})
          </button>

          <button
            type="button"
            onClick={() => setSubTab("albums")}
            className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors duration-150 cursor-pointer flex items-center gap-1.5 ${subTab === "albums"
              ? "bg-gradient-to-r from-pink-500 to-purple-600 text-white shadow-md shadow-pink-500/25"
              : "text-gray-400 hover:text-white hover:bg-white/5"
              }`}
          >
            <Layers size={14} />
            Album ({filteredAlbums.length})
          </button>
        </div>
      </div>

      {displayItems.length === 0 ? (
        <div className="bg-slate-900/80 border border-white/10 rounded-3xl p-12 flex flex-col items-center justify-center text-center">
          <AlertCircle className="w-14 h-14 text-cyan-400 mb-4" />
          <h3 className="text-xl font-bold text-white mb-2">Tidak Ada Foto atau Album Ditemukan</h3>
          <p className="text-gray-400 text-sm max-w-md">
            Tidak ada foto atau album yang sesuai dengan kata kunci pencarian atau tag yang dipilih. Coba reset filter atau gunakan kata kunci lain.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {currentItems.map((item, index) => (
              <GalleryPhotoCard
                key={`${item.type || "media"}-${item.id}`}
                item={item}
                priority={index < 3}
                eager={index < 6}
                onSelect={onSelect}
                onPrefetchModal={onPrefetchModal}
              />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-12 pt-6 border-t border-white/10">
              <div className="text-xs sm:text-sm text-gray-400 order-2 sm:order-1 text-center sm:text-left">
                Menampilkan halaman <span className="text-cyan-300 font-semibold">{safePage}</span> dari{" "}
                <span className="text-white font-semibold">{totalPages}</span>
                <span className="text-gray-500 ml-2 hidden sm:inline">({displayItems.length} karya)</span>
              </div>

              <div className="flex items-center gap-1.5 order-1 sm:order-2">
                <button
                  type="button"
                  onClick={() => handlePageChange(safePage - 1)}
                  onMouseEnter={() => prefetchPageThumbs(safePage - 1)}
                  disabled={safePage === 1}
                  className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs sm:text-sm font-medium text-gray-300 hover:bg-white/10 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition flex items-center gap-1 cursor-pointer"
                  aria-label="Halaman sebelumnya"
                >
                  <ChevronLeft size={16} />
                  <span className="hidden sm:inline">Sebelumnya</span>
                </button>

                <div className="flex items-center gap-1">
                  {visiblePages.map((page, idx) => {
                    if (page === "ellipsis") {
                      return (
                        <div
                          key={`ellipsis-${idx}`}
                          className="w-8 h-8 flex items-center justify-center text-gray-500"
                        >
                          <MoreHorizontal size={14} />
                        </div>
                      );
                    }

                    const isCurrent = safePage === page;
                    return (
                      <button
                        key={page}
                        type="button"
                        onClick={() => handlePageChange(page)}
                        onMouseEnter={() => prefetchPageThumbs(page)}
                        className={`w-9 h-9 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${isCurrent
                          ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md shadow-cyan-500/30"
                          : "bg-white/5 text-gray-400 border border-white/5 hover:border-cyan-400/30 hover:text-white hover:bg-white/10"
                          }`}
                        aria-label={`Ke halaman ${page}`}
                        aria-current={isCurrent ? "page" : undefined}
                      >
                        {page}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => handlePageChange(safePage + 1)}
                  onMouseEnter={() => prefetchPageThumbs(safePage + 1)}
                  disabled={safePage === totalPages}
                  className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs sm:text-sm font-medium text-gray-300 hover:bg-white/10 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition flex items-center gap-1 cursor-pointer"
                  aria-label="Halaman berikutnya"
                >
                  <span className="hidden sm:inline">Selanjutnya</span>
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export default React.memo(GalleryPhotos);
