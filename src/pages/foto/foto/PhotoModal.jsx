import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  MapPin,
  Calendar,
  FileText,
  Image as ImageIcon,
  Zap,
  Share2,
  Download,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Loader2,
  Camera,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useState, useEffect, useMemo, useRef } from "react";
import { getPreviewUrl, getThumbnailUrl, getDownloadFilename } from "../utils/imageUrl";

const MAX_DOTS = 9;

export default function PhotoModal({ photo, onClose, onNavigate }) {
  const navigate = useNavigate();
  const [isZoomed, setIsZoomed] = useState(false);
  const [showCopied, setShowCopied] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [albumIndex, setAlbumIndex] = useState(0);

  const isAlbum = Boolean(photo.isAlbum && photo.albumPhotos && photo.albumPhotos.length > 0);
  const currentImg = isAlbum ? photo.albumPhotos[albumIndex] : photo.img;

  const previewUrl = useMemo(() => getPreviewUrl(currentImg), [currentImg]);
  const thumbUrl = useMemo(() => getThumbnailUrl(currentImg), [currentImg]);

  const [displaySrc, setDisplaySrc] = useState(previewUrl);
  const [isImgLoaded, setIsImgLoaded] = useState(false);
  const [hasImgError, setHasImgError] = useState(false);
  const fallbackTriedRef = useRef(false);
  const imgRef = useRef(null);

  useEffect(() => {
    setAlbumIndex(0);
    setIsZoomed(false);
  }, [photo?.id]);

  useEffect(() => {
    fallbackTriedRef.current = false;
    setDisplaySrc(previewUrl);
    setHasImgError(false);
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setIsImgLoaded(true);
    } else {
      setIsImgLoaded(false);
    }
  }, [previewUrl]);

  // Lock body scroll while modal is open to avoid background scroll/repaints
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Preload only the next 1 slide in album (at preview resolution) without bloating memory
  useEffect(() => {
    if (!isAlbum || photo.albumPhotos.length <= 1) return;
    const conn = typeof navigator !== "undefined" ? navigator.connection : null;
    if (conn?.saveData) return;

    const nextIdx = (albumIndex + 1) % photo.albumPhotos.length;
    const nextUrl = getPreviewUrl(photo.albumPhotos[nextIdx]);
    if (!nextUrl || nextUrl === previewUrl) return;

    const img = new window.Image();
    img.decoding = "async";
    img.src = nextUrl;
    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, [isAlbum, photo.albumPhotos, albumIndex, previewUrl]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && onNavigate) onNavigate("prev");
      if (e.key === "ArrowRight" && onNavigate) onNavigate("next");
      if (e.key === "z" || e.key === "Z") setIsZoomed((prev) => !prev);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, onNavigate]);

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: photo.title,
          text: photo.description,
          url: window.location.href,
        });
      } catch {
        // User cancelled share
      }
    } else {
      try {
        await navigator.clipboard.writeText(window.location.href);
        setShowCopied(true);
        setTimeout(() => setShowCopied(false), 2000);
      } catch (err) {
        console.error("Clipboard error:", err);
      }
    }
  };

  // Unduh gambar resolusi asli
  const handleDownload = async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    try {
      const response = await fetch(currentImg, { mode: "cors" });
      if (!response.ok) throw new Error("Gagal mengambil data gambar");
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = getDownloadFilename(
        photo.title,
        currentImg,
        isAlbum ? `_${albumIndex + 1}` : ""
      );

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setTimeout(() => window.URL.revokeObjectURL(blobUrl), 1000);
    } catch (err) {
      console.warn("Blob download dibatasi oleh browser, membuka di tab baru:", err);
      window.open(currentImg, "_blank", "noopener,noreferrer");
    } finally {
      setIsDownloading(false);
    }
  };

  const handleModalImageError = () => {
    if (!fallbackTriedRef.current && currentImg && displaySrc !== currentImg) {
      fallbackTriedRef.current = true;
      setDisplaySrc(currentImg);
      return;
    }
    setHasImgError(true);
    setIsImgLoaded(true);
  };

  // Windowed dots so 78-photo albums never overflow mobile viewports
  const visibleDotIndices = useMemo(() => {
    if (!isAlbum) return [];
    const total = photo.albumPhotos.length;
    if (total <= MAX_DOTS) {
      return Array.from({ length: total }, (_, i) => i);
    }
    const half = Math.floor(MAX_DOTS / 2);
    let start = Math.max(0, albumIndex - half);
    let end = start + MAX_DOTS;
    if (end > total) {
      end = total;
      start = Math.max(0, end - MAX_DOTS);
    }
    return Array.from({ length: end - start }, (_, i) => start + i);
  }, [isAlbum, photo.albumPhotos, albumIndex]);

  return (
    <motion.div
      className="fixed inset-0 bg-black/92 flex items-center justify-center z-50 p-2 sm:p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onClick={onClose}
    >
      <motion.div
        className="relative flex flex-col md:flex-row bg-[#0b1120] rounded-xl sm:rounded-2xl overflow-hidden border border-white/10 max-w-6xl w-full max-h-[90vh] md:max-h-[82vh]"
        initial={{ scale: 0.96, opacity: 0, y: 10 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.96, opacity: 0, y: 10 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Action Buttons */}
        <div className="absolute top-2 right-2 z-50 flex gap-2">
          <button
            type="button"
            onClick={handleShare}
            className="text-white/80 hover:text-white transition-colors bg-black/75 rounded-full p-2 cursor-pointer active:scale-95"
            title="Bagikan Foto"
            aria-label="Bagikan Foto"
          >
            <Share2 size={18} />
          </button>

          <button
            type="button"
            onClick={handleDownload}
            disabled={isDownloading}
            className="text-white/80 hover:text-white transition-colors bg-black/75 rounded-full p-2 disabled:opacity-50 cursor-pointer active:scale-95"
            title={isDownloading ? "Sedang Mengunduh..." : "Unduh Foto"}
            aria-label="Unduh Foto"
          >
            {isDownloading ? (
              <Loader2 size={18} className="animate-spin text-cyan-400" />
            ) : (
              <Download size={18} />
            )}
          </button>

          <button
            type="button"
            onClick={() => setIsZoomed((z) => !z)}
            className="text-white/80 hover:text-white transition-colors bg-black/75 rounded-full p-2 cursor-pointer active:scale-95"
            title={isZoomed ? "Perkecil (Z)" : "Perbesar (Z)"}
            aria-label={isZoomed ? "Perkecil" : "Perbesar"}
          >
            {isZoomed ? <ZoomOut size={18} /> : <ZoomIn size={18} />}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="text-white/80 hover:text-white transition-colors bg-black/75 rounded-full p-2 cursor-pointer active:scale-95"
            title="Tutup (ESC)"
            aria-label="Tutup modal"
          >
            <X size={20} />
          </button>
        </div>

        {/* Navigation Arrows */}
        {onNavigate && (
          <>
            <button
              type="button"
              onClick={() => onNavigate("prev")}
              className="absolute left-2 top-1/2 -translate-y-1/2 z-50 text-white/80 hover:text-white transition-colors bg-black/75 rounded-full p-2 cursor-pointer active:scale-95"
              title="Foto Sebelumnya (←)"
              aria-label="Foto sebelumnya"
            >
              <ChevronLeft size={24} />
            </button>
            <button
              type="button"
              onClick={() => onNavigate("next")}
              className="absolute right-2 top-1/2 -translate-y-1/2 z-50 text-white/80 hover:text-white transition-colors bg-black/75 rounded-full p-2 md:right-[412px] cursor-pointer active:scale-95"
              title="Foto Selanjutnya (→)"
              aria-label="Foto selanjutnya"
            >
              <ChevronRight size={24} />
            </button>
          </>
        )}

        {/* Copied Notification */}
        <AnimatePresence>
          {showCopied && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="absolute top-14 right-2 z-50 bg-green-500 text-white px-4 py-2 rounded-lg shadow-lg text-sm font-medium"
            >
              Link disalin! ✓
            </motion.div>
          )}
        </AnimatePresence>

        {/* Image Section */}
        <div className="flex-1 bg-black flex items-center justify-center overflow-hidden min-h-[42vh] md:min-h-0 relative select-none">
          {/* Instant cached thumbnail base layer while preview image loads */}
          {!isImgLoaded && !hasImgError && thumbUrl && (
            <img
              src={thumbUrl}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-contain opacity-65 pointer-events-none"
            />
          )}

          {!isImgLoaded && !hasImgError && (
            <div className="absolute top-3 left-3 z-20 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/75 text-xs text-cyan-300 pointer-events-none">
              <Loader2 size={13} className="animate-spin" />
              <span>Memuat...</span>
            </div>
          )}

          {hasImgError ? (
            <div className="text-center p-6 text-red-300">
              <Camera className="w-12 h-12 mx-auto mb-2 opacity-60" />
              <p className="text-sm">Gagal memuat foto ini</p>
            </div>
          ) : (
            <motion.img
              ref={imgRef}
              key={displaySrc}
              src={displaySrc}
              alt={photo.title}
              className="relative z-10 h-full w-full object-contain pointer-events-auto"
              loading="eager"
              decoding="async"
              fetchPriority="high"
              onLoad={() => setIsImgLoaded(true)}
              onError={handleModalImageError}
              animate={{ scale: isZoomed ? 1.5 : 1 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              drag={isZoomed}
              dragConstraints={{ top: -180, bottom: 180, left: -180, right: 180 }}
              dragElastic={0.1}
            />
          )}

          {isZoomed && !hasImgError && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 bg-black/80 text-white px-3 py-1.5 rounded-full text-xs pointer-events-none">
              Drag untuk menggeser gambar
            </div>
          )}

          {/* Album Slide Controls */}
          {isAlbum && photo.albumPhotos?.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setAlbumIndex((prev) => (prev > 0 ? prev - 1 : photo.albumPhotos.length - 1));
                }}
                className="absolute left-3 top-1/2 -translate-y-1/2 bg-black/75 hover:bg-black/95 text-white p-2 rounded-full transition-colors z-20 cursor-pointer"
                title="Foto sebelumnya dalam album"
                aria-label="Foto sebelumnya dalam album"
              >
                <ChevronLeft size={20} />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setAlbumIndex((prev) => (prev < photo.albumPhotos.length - 1 ? prev + 1 : 0));
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 bg-black/75 hover:bg-black/95 text-white p-2 rounded-full transition-colors z-20 cursor-pointer"
                title="Foto berikutnya dalam album"
                aria-label="Foto berikutnya dalam album"
              >
                <ChevronRight size={20} />
              </button>

              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-3 py-1 bg-black/80 rounded-full border border-white/10 z-20 max-w-[90%]">
                <span className="text-[11px] text-pink-300 font-semibold mr-1 whitespace-nowrap">
                  {albumIndex + 1} / {photo.albumPhotos.length}
                </span>
                {visibleDotIndices.map((idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Slide ${idx + 1}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setAlbumIndex(idx);
                    }}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === albumIndex ? "w-4 bg-pink-400" : "w-1.5 bg-white/40 hover:bg-white/70"
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        {/* Info Section */}
        <div className="w-full md:w-[400px] flex flex-col bg-[#111827] p-4 sm:p-6 text-gray-200 overflow-y-auto">
          <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
            {photo.isAlbum && (
              <span className="px-2.5 py-0.5 bg-pink-500/20 text-pink-300 border border-pink-400/30 rounded-full text-[11px] font-semibold flex items-center gap-1">
                🗂️ Koleksi Album ({photo.albumCount || photo.albumPhotos?.length} Foto)
              </span>
            )}
            {photo.isFromGallery && !photo.isAlbum && (
              <span className="px-2.5 py-0.5 bg-cyan-500/20 text-cyan-300 border border-cyan-400/30 rounded-full text-[11px] font-semibold flex items-center gap-1">
                ✨ Dari Galeri Kenangan
              </span>
            )}
            {photo.featured && (
              <span className="px-2.5 py-0.5 bg-yellow-500/20 text-yellow-300 border border-yellow-400/30 rounded-full text-[11px] font-semibold">
                ⭐ Featured
              </span>
            )}
          </div>

          <h2 className="text-lg sm:text-xl font-semibold text-cyan-300 mb-2">{photo.title}</h2>
          <p className="text-xs sm:text-sm text-gray-300 leading-relaxed mb-3">{photo.description}</p>

          <div className="space-y-2 text-xs text-gray-400 mb-4">
            <p className="flex items-center gap-2">
              <MapPin size={14} className="text-cyan-400 flex-shrink-0" />
              <span className="truncate">{photo.location}</span>
            </p>
            <p className="flex items-center gap-2">
              <Calendar size={14} className="text-cyan-400 flex-shrink-0" />
              {new Date(photo.date_taken).toLocaleDateString("id-ID", {
                day: "2-digit",
                month: "long",
                year: "numeric",
              })}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs border-t border-white/10 pt-3 mb-4">
            <p><span className="text-gray-400">Kamera:</span> {photo.camera}</p>
            <p><span className="text-gray-400">Lensa:</span> {photo.lens}</p>
            <p><span className="text-gray-400">Focal:</span> {photo.focal_length}</p>
            <p><span className="text-gray-400">Aperture:</span> {photo.aperture}</p>
            <p><span className="text-gray-400">Shutter:</span> {photo.shutter_speed}</p>
            <p><span className="text-gray-400">ISO:</span> {photo.iso}</p>
          </div>

          <div className="border-t border-white/10 pt-3">
            <p className="text-xs mb-2 text-gray-400">
              Mood: <span className="text-cyan-300">{photo.mood}</span>
            </p>
            <div className="flex gap-1">
              {photo.color_palette?.map((color, i) => (
                <div
                  key={i}
                  className="w-5 h-5 rounded-full border border-white/20 shadow-md flex-shrink-0"
                  style={{ backgroundColor: color }}
                  title={color}
                />
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-white/10 mt-4">
            <p className="text-xs text-gray-400 mb-3 font-medium">Jelajahi Konten Terkait:</p>
            <div className="grid grid-cols-1 gap-2">
              {photo.isFromGallery && (
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      `/gallery?media=${photo.originalGalleryId}&type=${photo.isAlbum ? "album" : "image"}`
                    )
                  }
                  className="flex items-center gap-2 px-3 py-2 bg-gradient-to-r from-pink-500/20 to-purple-500/20 hover:from-pink-500/30 hover:to-purple-500/30 border border-pink-400/40 rounded-lg transition-all hover:translate-x-1 text-xs text-pink-200 font-medium cursor-pointer"
                >
                  <ImageIcon size={14} className="text-pink-400" />
                  <span>Buka di Galeri Kenangan ➔</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => navigate("/gallery")}
                className="flex items-center gap-2 px-3 py-2 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-400/30 hover:border-blue-400/60 rounded-lg transition-all hover:translate-x-1 text-xs text-blue-300 cursor-pointer"
              >
                <ImageIcon size={14} />
                <span>Galeri Kenangan Utama</span>
              </button>

              <button
                type="button"
                onClick={() => navigate("/blog")}
                className="flex items-center gap-2 px-3 py-2 bg-purple-500/10 hover:bg-purple-500/20 border border-purple-400/30 hover:border-purple-400/60 rounded-lg transition-all hover:translate-x-1 text-xs text-purple-300 cursor-pointer"
              >
                <FileText size={14} />
                <span>Blog & Cerita</span>
              </button>

              <button
                type="button"
                onClick={() => navigate("/projects")}
                className="flex items-center gap-2 px-3 py-2 bg-green-500/10 hover:bg-green-500/20 border border-green-400/30 hover:border-green-400/60 rounded-lg transition-all hover:translate-x-1 text-xs text-green-300 cursor-pointer"
              >
                <Zap size={14} />
                <span>Proyek & Portfolio</span>
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-white/10 text-xs text-gray-500 text-center italic mt-4">
            © Syaiful Mukmin Photography
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
