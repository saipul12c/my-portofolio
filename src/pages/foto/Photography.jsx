import { useState, useMemo, useCallback, useRef, useEffect, lazy, Suspense } from "react";
import { AnimatePresence } from "framer-motion";
import { getSynchronizedPhotos } from "./utils/syncGalleryToPhotos";
import { getThumbnailUrl } from "./utils/imageUrl";
import useSequentialCardRotation from "../../hooks/useSequentialCardRotation";

import BackgroundGlow from "./foto/BackgroundGlow";
import PhotoHeader from "./foto/PhotoHeader";
import PhotoSearch from "./foto/PhotoSearch";
import PhotoGrid from "./foto/PhotoGrid";
import PhotoPhilosophy from "./foto/PhotoPhilosophy";
import PhotoRelatedContent from "./foto/PhotoRelatedContent";
import PhotoSearchRelated from "./foto/PhotoSearchRelated";
import Pagination from "./foto/Pagination";
import PhotoStats from "./foto/PhotoStats";
import SEO from "../../components/SEO";

const loadPhotoModal = () => import("./foto/PhotoModal");
const PhotoModal = lazy(loadPhotoModal);

const PHOTOS_PER_PAGE = 9;
const PREFETCH_LIMIT = 6;
const CARD_ROTATE_INTERVAL_MS = 3000;

export default function Photography() {
  const allPhotos = useMemo(() => getSynchronizedPhotos(), []);
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [filterOptions, setFilterOptions] = useState({ category: "all", sortBy: "date" });
  const [viewMode, setViewMode] = useState("grid");
  const galleryRef = useRef(null);
  const prefetchedUrlsRef = useRef(new Set());
  const modalPreloadedRef = useRef(false);

  const handlePrefetchModal = useCallback(() => {
    if (modalPreloadedRef.current) return;
    modalPreloadedRef.current = true;
    loadPhotoModal().catch(() => {
      modalPreloadedRef.current = false;
    });
  }, []);

  // 🔍 Filter dan sort O(N) menggunakan precomputed lowercase index & numeric timestamp
  const filteredAndSortedPhotos = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const { category, sortBy } = filterOptions;

    let result = allPhotos;

    if (term || category !== "all") {
      result = allPhotos.filter((photo) => {
        if (category !== "all" && photo.category !== category) return false;
        if (term && !photo._searchText.includes(term)) return false;
        return true;
      });
    } else {
      result = [...allPhotos];
    }

    switch (sortBy) {
      case "title":
        result.sort((a, b) => a._titleLower.localeCompare(b._titleLower));
        break;
      case "category":
        result.sort((a, b) => a._categoryLower.localeCompare(b._categoryLower));
        break;
      case "date":
      default:
        result.sort((a, b) => b._timestamp - a._timestamp);
        break;
    }

    return result;
  }, [allPhotos, searchTerm, filterOptions]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSortedPhotos.length / PHOTOS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PHOTOS_PER_PAGE;

  const currentPhotos = useMemo(
    () => filteredAndSortedPhotos.slice(startIndex, startIndex + PHOTOS_PER_PAGE),
    [filteredAndSortedPhotos, startIndex]
  );

  const albumPhotoIndexRef = useRef(new Map());

  useEffect(() => {
    albumPhotoIndexRef.current.clear();
  }, [currentPhotos]);

  const handleAlbumFallback = useCallback((prev, { slotCursorRef }) => {
    for (let offset = 0; offset < prev.length; offset++) {
      const slotIndex = (slotCursorRef.current + offset) % prev.length;
      const item = prev[slotIndex];
      if (item.isAlbum && Array.isArray(item.albumPhotos) && item.albumPhotos.length > 1) {
        const currentAlbIdx = albumPhotoIndexRef.current.get(item.id) ?? 0;
        const nextAlbIdx = (currentAlbIdx + 1) % item.albumPhotos.length;
        albumPhotoIndexRef.current.set(item.id, nextAlbIdx);
        slotCursorRef.current = (slotIndex + 1) % prev.length;

        const next = [...prev];
        next[slotIndex] = { ...item, img: item.albumPhotos[nextAlbIdx] };
        return next;
      }
    }
    return prev;
  }, []);

  const { displayedItems: displayedPhotos, hoverHandlers } = useSequentialCardRotation({
    baseItems: currentPhotos,
    allItems: filteredAndSortedPhotos,
    startIndex,
    containerRef: galleryRef,
    isPaused: Boolean(selectedPhoto),
    intervalMs: CARD_ROTATE_INTERVAL_MS,
    onCycleFallback: handleAlbumFallback,
  });

  // Prefetch lightweight thumbnails for a target page (capped & connection-aware)
  const prefetchPageThumbnails = useCallback(
    (targetPage) => {
      if (targetPage < 1 || targetPage > totalPages) return;
      const conn = typeof navigator !== "undefined" ? navigator.connection : null;
      if (conn?.saveData || conn?.effectiveType === "2g" || conn?.effectiveType === "slow-2g") {
        return;
      }

      const start = (targetPage - 1) * PHOTOS_PER_PAGE;
      const slice = filteredAndSortedPhotos.slice(start, start + PREFETCH_LIMIT);
      const activeImgs = [];

      for (let i = 0; i < slice.length; i++) {
        const src = getThumbnailUrl(slice[i].img);
        if (!src || prefetchedUrlsRef.current.has(src)) continue;
        prefetchedUrlsRef.current.add(src);
        const img = new window.Image();
        img.decoding = "async";
        img.onload = img.onerror = () => {
          img.onload = img.onerror = null;
        };
        img.src = src;
        activeImgs.push(img);
      }

      return () => {
        for (let i = 0; i < activeImgs.length; i++) {
          activeImgs[i].onload = null;
          activeImgs[i].onerror = null;
        }
      };
    },
    [filteredAndSortedPhotos, totalPages]
  );

  // Idle prefetch next page thumbnails & modal chunk only after current page has settled
  useEffect(() => {
    let cancelPrefetch;
    let idleId;

    const timer = setTimeout(() => {
      const runIdleTasks = () => {
        handlePrefetchModal();
        if (safePage < totalPages) {
          cancelPrefetch = prefetchPageThumbnails(safePage + 1);
        }
      };

      if (typeof window !== "undefined" && "requestIdleCallback" in window) {
        idleId = window.requestIdleCallback(runIdleTasks, { timeout: 3000 });
      } else {
        runIdleTasks();
      }
    }, 1800);

    return () => {
      clearTimeout(timer);
      if (idleId && typeof window !== "undefined" && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleId);
      }
      if (cancelPrefetch) cancelPrefetch();
    };
  }, [safePage, totalPages, prefetchPageThumbnails, handlePrefetchModal]);

  const handleSearch = useCallback((value) => {
    setSearchTerm(value);
    setCurrentPage(1);
  }, []);

  const handleFilterChange = useCallback((options) => {
    setFilterOptions(options);
    setCurrentPage(1);
  }, []);

  const handleViewChange = useCallback((mode) => {
    setViewMode(mode);
  }, []);

  const handlePageChange = useCallback((page) => {
    setCurrentPage(page);
    if (galleryRef.current) {
      galleryRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  const handlePhotoNavigate = useCallback(
    (direction) => {
      if (!selectedPhoto || !filteredAndSortedPhotos.length) return;
      const currentIndex = filteredAndSortedPhotos.findIndex((p) => p.id === selectedPhoto.id);
      if (currentIndex === -1) return;

      const newIndex =
        direction === "next"
          ? (currentIndex + 1) % filteredAndSortedPhotos.length
          : (currentIndex - 1 + filteredAndSortedPhotos.length) % filteredAndSortedPhotos.length;

      setSelectedPhoto(filteredAndSortedPhotos[newIndex]);
    },
    [filteredAndSortedPhotos, selectedPhoto]
  );

  const handleSelectCategoryFromRelated = useCallback((category) => {
    setFilterOptions((prev) => ({ ...prev, category }));
    setSearchTerm("");
    setCurrentPage(1);
  }, []);

  return (
    <div className="min-h-screen bg-[var(--color-gray-900)] text-white flex flex-col items-center px-4 sm:px-6 md:px-8 lg:px-20 py-6 md:py-10 lg:py-16 relative overflow-x-clip">
      <SEO
        title="Fotografi"
        description="Showcase karya fotografi, potret alam, human interest, dan dokumentasi visual oleh Muhammad Syaiful Mukmin."
        keywords="Fotografi, Photography, Portfolio Foto, Syaiful Mukmin"
        canonicalPath="/photography"
      />
      <BackgroundGlow />

      <div className="w-full max-w-7xl">
        <div className="flex flex-col items-center w-full">
          <PhotoHeader />
          <PhotoStats photos={allPhotos} />
          <PhotoSearch
            onSearch={handleSearch}
            allPhotos={allPhotos}
            onFilterChange={handleFilterChange}
            onViewChange={handleViewChange}
            currentView={viewMode}
            externalSearchTerm={searchTerm}
          />
        </div>

        <div
          ref={galleryRef}
          {...hoverHandlers}
          className="w-full scroll-mt-24 flex flex-col items-center"
        >
          {displayedPhotos.length > 0 ? (
            <PhotoGrid
              photos={displayedPhotos}
              setSelectedPhoto={setSelectedPhoto}
              onPrefetchModal={handlePrefetchModal}
              viewMode={viewMode}
            />
          ) : (
            <div className="text-center py-16">
              <p className="text-gray-400 italic text-base md:text-lg mb-2">
                Tidak ada foto yang cocok dengan pencarianmu 😅
              </p>
              <p className="text-gray-500 text-sm">
                Coba kata kunci lain atau ubah filter
              </p>
            </div>
          )}
        </div>

        {filteredAndSortedPhotos.length > PHOTOS_PER_PAGE && (
          <Pagination
            currentPage={safePage}
            totalPages={totalPages}
            onPageChange={handlePageChange}
            onPrefetchPage={prefetchPageThumbnails}
          />
        )}

        {searchTerm && currentPhotos.length === 0 && (
          <PhotoSearchRelated
            searchTerm={searchTerm}
            filteredPhotos={currentPhotos}
            allPhotos={allPhotos}
            onSelectCategory={handleSelectCategoryFromRelated}
          />
        )}

        <div className="flex justify-center w-full">
          <PhotoPhilosophy />
        </div>

        <PhotoRelatedContent />

        <Suspense fallback={null}>
          <AnimatePresence>
            {selectedPhoto && (
              <PhotoModal
                key="photo-modal"
                photo={selectedPhoto}
                onClose={() => setSelectedPhoto(null)}
                onNavigate={handlePhotoNavigate}
              />
            )}
          </AnimatePresence>
        </Suspense>
      </div>
    </div>
  );
}
