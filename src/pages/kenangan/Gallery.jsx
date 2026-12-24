import { useState, useRef, useCallback, useMemo, useEffect, lazy, Suspense } from "react";
import { useSearchParams } from "react-router-dom";

import GalleryShorts from "./gallery/GalleryShorts";
import GalleryPhotos from "./gallery/GalleryPhotos";
import GalleryVideos from "./gallery/GalleryVideos";
import GalleryFilter from "./gallery/GalleryFilter";
import GalleryNavigator from "./gallery/GalleryNavigator";
import GalleryStats from "./gallery/GalleryStats";
import GalleryRelatedContent from "./gallery/GalleryRelatedContent";
import { useGalleryData } from "./hooks/useGalleryData";
import { getMediaPoster } from "./utils/mediaEmbed";

import { Sparkles } from "lucide-react";
import SEO from "../../components/SEO";
import AdSlot from "../../components/ads/AdSlot";

const loadShortModal = () => import("./gallery/modals/GalleryShortModal");
const loadMediaModal = () => import("./gallery/modals/GalleryMediaModal");
const GalleryShortModal = lazy(loadShortModal);
const GalleryMediaModal = lazy(loadMediaModal);

export default function Gallery() {
  const [selectedMedia, setSelectedMedia] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [shortsList, setShortsList] = useState([]);
  const [filterSettings, setFilterSettings] = useState({ searchTerm: "", tags: [] });
  const [searchParams, setSearchParams] = useSearchParams();
  const videoRef = useRef(null);
  const shortModalLoadedRef = useRef(false);
  const mediaModalLoadedRef = useRef(false);

  const { shorts, images, videos, albums, allTags, allMedia, filterMedia } = useGalleryData();

  const prefetchShortModal = useCallback(() => {
    if (shortModalLoadedRef.current) return;
    shortModalLoadedRef.current = true;
    loadShortModal().catch(() => {
      shortModalLoadedRef.current = false;
    });
  }, []);

  const prefetchMediaModal = useCallback(() => {
    if (mediaModalLoadedRef.current) return;
    mediaModalLoadedRef.current = true;
    loadMediaModal().catch(() => {
      mediaModalLoadedRef.current = false;
    });
  }, []);

  // Warm up modal chunks on browser idle so first open is instant
  useEffect(() => {
    const timer = setTimeout(() => {
      if (typeof window !== "undefined" && "requestIdleCallback" in window) {
        const id = window.requestIdleCallback(() => {
          prefetchShortModal();
          prefetchMediaModal();
        }, { timeout: 3000 });
        return () => window.cancelIdleCallback(id);
      }
      prefetchShortModal();
      prefetchMediaModal();
    }, 2200);
    return () => clearTimeout(timer);
  }, [prefetchShortModal, prefetchMediaModal]);

  useEffect(() => {
    const mediaId = searchParams.get("media");
    const mediaType = searchParams.get("type");
    if (mediaId && allMedia.length > 0) {
      const found = allMedia.find(
        (m) => String(m.id) === String(mediaId) && (!mediaType || m.type === mediaType)
      );
      if (found) {
        setSelectedMedia(found);
        if (found.type === "short") {
          const idx = shorts.findIndex((s) => String(s.id) === String(found.id));
          setShortsList(shorts);
          setCurrentIndex(idx >= 0 ? idx : 0);
        } else {
          setCurrentIndex(0);
        }
      }
    }
  }, [searchParams, allMedia, shorts]);

  const handleCloseModal = useCallback(() => {
    setSelectedMedia(null);
    if (searchParams.get("media")) {
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const handleNext = useCallback(() => {
    if (!shortsList.length) return;
    setCurrentIndex((prev) => {
      const nextIndex = (prev + 1) % shortsList.length;
      setSelectedMedia(shortsList[nextIndex]);
      return nextIndex;
    });
  }, [shortsList]);

  const handlePrev = useCallback(() => {
    if (!shortsList.length) return;
    setCurrentIndex((prev) => {
      const prevIndex = (prev - 1 + shortsList.length) % shortsList.length;
      setSelectedMedia(shortsList[prevIndex]);
      return prevIndex;
    });
  }, [shortsList]);

  const handleFilter = useCallback((settings) => {
    setFilterSettings(settings);
  }, []);

  const filteredShorts = useMemo(
    () => filterMedia(shorts, filterSettings.searchTerm, filterSettings.tags),
    [filterMedia, shorts, filterSettings.searchTerm, filterSettings.tags]
  );

  const filteredImages = useMemo(
    () => filterMedia(images, filterSettings.searchTerm, filterSettings.tags),
    [filterMedia, images, filterSettings.searchTerm, filterSettings.tags]
  );

  const filteredVideos = useMemo(
    () => filterMedia(videos, filterSettings.searchTerm, filterSettings.tags),
    [filterMedia, videos, filterSettings.searchTerm, filterSettings.tags]
  );

  const filteredAlbums = useMemo(
    () => filterMedia(albums, filterSettings.searchTerm, filterSettings.tags),
    [filterMedia, albums, filterSettings.searchTerm, filterSettings.tags]
  );

  const combinedFilteredMedia = useMemo(
    () => [...filteredShorts, ...filteredImages, ...filteredVideos, ...filteredAlbums],
    [filteredShorts, filteredImages, filteredVideos, filteredAlbums]
  );

  const handleSelectShort = useCallback((media, list, index) => {
    setSelectedMedia(media);
    setShortsList(list || []);
    setCurrentIndex(index || 0);
  }, []);

  const handleSelectMedia = useCallback((media) => {
    setSelectedMedia(media);
    setCurrentIndex(0);
  }, []);

  const nextShortPosterSrc = useMemo(() => {
    if (!selectedMedia || selectedMedia.type !== "short" || shortsList.length <= 1) return "";
    const nextItem = shortsList[(currentIndex + 1) % shortsList.length];
    return nextItem ? getMediaPoster(nextItem) : "";
  }, [selectedMedia, shortsList, currentIndex]);

  return (
    <div className="min-h-screen bg-[#0f172a] text-white flex flex-col items-center px-6 sm:px-10 md:px-20 py-24 relative overflow-x-clip">
      <SEO
        title="Galeri Kenangan & Album"
        description="Koleksi foto, video dokumentasi, shorts, dan album kenangan Muhammad Syaiful Mukmin."
        keywords="Galeri, Foto, Video, Shorts, Album Kenangan, Syaiful Mukmin"
        canonicalPath="/gallery"
      />
      {/* Static single-layer radial ambient glow (zero blur-3xl GPU overhead) */}
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-10 pointer-events-none"
        style={{
          contain: "strict",
          backgroundImage: [
            "radial-gradient(520px circle at 12% 12%, rgba(6, 182, 212, 0.14), transparent 65%)",
            "radial-gradient(560px circle at 88% 82%, rgba(168, 85, 247, 0.14), transparent 65%)",
          ].join(", "),
        }}
      />

      <div className="text-center max-w-3xl mx-auto space-y-6 mb-16">
        <h1 className="text-5xl sm:text-6xl font-extrabold leading-tight bg-gradient-to-r from-cyan-400 via-blue-400 to-purple-500 bg-clip-text text-transparent flex items-center justify-center gap-3">
          <Sparkles className="w-10 h-10 text-cyan-300 flex-shrink-0" />
          Galeri Gen Z
        </h1>
        <p className="text-gray-300 text-lg sm:text-xl leading-relaxed">
          Eksplor vibe dunia visual — short, video, dan foto kekinian ✨📸🎬
        </p>
      </div>

      <GalleryFilter onFilter={handleFilter} allTags={allTags} allMedia={allMedia} />
      <GalleryStats mediaList={combinedFilteredMedia} />

      <GalleryShorts
        items={filteredShorts}
        filterSettings={filterSettings}
        onSelect={handleSelectShort}
        onPrefetchModal={prefetchShortModal}
      />
      <GalleryPhotos
        photos={filteredImages}
        albums={filteredAlbums}
        filterSettings={filterSettings}
        onSelect={handleSelectMedia}
        onPrefetchModal={prefetchMediaModal}
      />
      <GalleryVideos
        items={filteredVideos}
        filterSettings={filterSettings}
        onSelect={handleSelectMedia}
        onPrefetchModal={prefetchMediaModal}
      />

      <AdSlot placement="gallery-inline" containerClassName="w-full max-w-5xl mx-auto my-16" />

      <GalleryRelatedContent />
      <GalleryNavigator />

      <Suspense fallback={null}>
        {selectedMedia?.type === "short" && (
          <GalleryShortModal
            selectedMedia={selectedMedia}
            setSelectedMedia={handleCloseModal}
            videoRef={videoRef}
            handleNext={handleNext}
            handlePrev={handlePrev}
            nextPosterSrc={nextShortPosterSrc}
          />
        )}
        {selectedMedia && selectedMedia.type !== "short" && (
          <GalleryMediaModal
            selectedMedia={selectedMedia}
            setSelectedMedia={handleCloseModal}
            currentIndex={currentIndex}
            setCurrentIndex={setCurrentIndex}
          />
        )}
      </Suspense>
    </div>
  );
}
