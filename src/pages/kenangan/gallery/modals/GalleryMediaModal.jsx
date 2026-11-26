import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  ChevronLeft,
  ChevronRight,
  Heart,
  MessageCircle,
  Share2,
  Eye,
  Tag,
  Music,
  Download,
  Copy,
  Check,
  MapPin,
  Calendar,
  Camera,
  Layers,
  Loader2,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import UniversalMediaPlayer from "../../components/UniversalMediaPlayer";
import { sanitizeUrl, generateAltText } from "../../utils/sanitizers";
import { getPreviewUrl, getThumbnailUrl, getDownloadFilename } from "../../../foto/utils/imageUrl";

const MAX_DOTS = 9;

export default function GalleryMediaModal({
  selectedMedia,
  setSelectedMedia,
  currentIndex = 0,
  setCurrentIndex,
}) {
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [copied, setCopied] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const isArraySrc = Array.isArray(selectedMedia?.src);
  const srcLength = isArraySrc ? selectedMedia.src.length : 1;
  const isAlbum = selectedMedia?.type === "album" || isArraySrc;
  const mediaId = selectedMedia?.id;
  const initialLikes = selectedMedia?.engagement?.likes || 0;

  const currentMediaSrc = useMemo(() => {
    if (!selectedMedia) return "";
    return isArraySrc ? selectedMedia.src[currentIndex] || selectedMedia.src[0] : selectedMedia.src;
  }, [selectedMedia, isArraySrc, currentIndex]);

  const sanitizedCurrentSrc = useMemo(
    () => sanitizeUrl(currentMediaSrc, ""),
    [currentMediaSrc]
  );

  const previewImgUrl = useMemo(
    () => (sanitizedCurrentSrc ? getPreviewUrl(sanitizedCurrentSrc) : ""),
    [sanitizedCurrentSrc]
  );

  const thumbImgUrl = useMemo(
    () => (sanitizedCurrentSrc ? getThumbnailUrl(sanitizedCurrentSrc) : ""),
    [sanitizedCurrentSrc]
  );

  const [displayImgSrc, setDisplayImgSrc] = useState(previewImgUrl);
  const [isImgLoaded, setIsImgLoaded] = useState(false);
  const [hasImgError, setHasImgError] = useState(false);
  const fallbackTriedRef = useRef(false);
  const imgRef = useRef(null);

  useEffect(() => {
    if (mediaId) {
      setLiked(false);
      setLikeCount(initialLikes);
      setCopied(false);
    }
  }, [mediaId, initialLikes]);

  useEffect(() => {
    fallbackTriedRef.current = false;
    setDisplayImgSrc(previewImgUrl);
    setHasImgError(false);

    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setIsImgLoaded(true);
    } else {
      setIsImgLoaded(false);
    }
  }, [previewImgUrl]);

  // Preload hanya 1 slide album berikutnya di resolusi preview
  useEffect(() => {
    if (!selectedMedia || !isAlbum || srcLength <= 1) return;
    const conn = typeof navigator !== "undefined" ? navigator.connection : null;
    if (conn?.saveData) return;

    const nextIdx = (currentIndex + 1) % srcLength;
    const rawNext = selectedMedia.src[nextIdx];
    const nextUrl = rawNext ? getPreviewUrl(sanitizeUrl(rawNext, "")) : "";
    if (!nextUrl || nextUrl === previewImgUrl) return;

    const img = new window.Image();
    img.decoding = "async";
    img.src = nextUrl;
    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, [selectedMedia, isAlbum, srcLength, currentIndex, previewImgUrl]);

  const handleToggleLike = useCallback(() => {
    setLiked((prev) => {
      const next = !prev;
      setLikeCount((c) => (next ? c + 1 : Math.max(0, c - 1)));
      return next;
    });
  }, []);

  const handleCopyLink = useCallback(async () => {
    const url = `${window.location.origin}/gallery?media=${selectedMedia?.id || ""}&type=${selectedMedia?.type || ""}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Gagal menyalin link:", err);
    }
  }, [selectedMedia]);

  const handleNativeShare = useCallback(async () => {
    const url = `${window.location.origin}/gallery?media=${selectedMedia?.id || ""}&type=${selectedMedia?.type || ""}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: selectedMedia?.title || "Galeri Kenangan",
          text: selectedMedia?.desc || "Lihat momen istimewa ini di Galeri Kenangan!",
          url,
        });
      } catch (err) {
        if (err.name !== "AbortError") console.error("Share failed:", err);
      }
    } else {
      handleCopyLink();
    }
  }, [selectedMedia, handleCopyLink]);

  const handleDownload = async () => {
    if (isDownloading || !currentMediaSrc) return;
    setIsDownloading(true);

    try {
      const response = await fetch(currentMediaSrc, { mode: "cors" });
      if (!response.ok) throw new Error("Gagal mengambil file media");
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;

      const isVideo = selectedMedia.type === "video";
      const suffix = isArraySrc ? `_${currentIndex + 1}` : "";
      let filename = getDownloadFilename(selectedMedia.title || "galeri_media", currentMediaSrc, suffix);
      if (isVideo && filename.endsWith(".jpg")) {
        filename = filename.replace(/\.jpg$/, ".mp4");
      }
      link.download = filename;

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => window.URL.revokeObjectURL(blobUrl), 1000);
    } catch (err) {
      console.warn("Fallback membuka di tab baru:", err);
      window.open(currentMediaSrc, "_blank", "noopener,noreferrer");
    } finally {
      setIsDownloading(false);
    }
  };

  useEffect(() => {
    if (selectedMedia && selectedMedia.type !== "short") {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [selectedMedia]);

  const handlePrev = useCallback(
    (e) => {
      e?.stopPropagation();
      if (!srcLength || !setCurrentIndex) return;
      setCurrentIndex((prev) => (prev === 0 ? srcLength - 1 : prev - 1));
    },
    [srcLength, setCurrentIndex]
  );

  const handleNext = useCallback(
    (e) => {
      e?.stopPropagation();
      if (!srcLength || !setCurrentIndex) return;
      setCurrentIndex((prev) => (prev === srcLength - 1 ? 0 : prev + 1));
    },
    [srcLength, setCurrentIndex]
  );

  useEffect(() => {
    if (!selectedMedia || selectedMedia.type === "short") return;

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setSelectedMedia(null);
      } else if (e.key === "ArrowLeft" && isAlbum) {
        e.preventDefault();
        handlePrev();
      } else if (e.key === "ArrowRight" && isAlbum) {
        e.preventDefault();
        handleNext();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedMedia, isAlbum, handlePrev, handleNext, setSelectedMedia]);

  const locationText = useMemo(() => {
    if (!selectedMedia?.details?.location) return null;
    const loc = selectedMedia.details.location;
    if (typeof loc === "object") {
      return loc.name || loc.city ? `${loc.city || loc.name}, ${loc.country || "Indonesia"}` : null;
    }
    return String(loc);
  }, [selectedMedia]);

  const formattedDate = useMemo(() => {
    if (!selectedMedia?.uploaded_at) return null;
    try {
      return new Date(selectedMedia.uploaded_at).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    } catch {
      return null;
    }
  }, [selectedMedia]);

  const visibleDotIndices = useMemo(() => {
    if (!isAlbum || srcLength <= 1) return [];
    if (srcLength <= MAX_DOTS) {
      return Array.from({ length: srcLength }, (_, i) => i);
    }
    const half = Math.floor(MAX_DOTS / 2);
    let start = Math.max(0, currentIndex - half);
    let end = start + MAX_DOTS;
    if (end > srcLength) {
      end = srcLength;
      start = Math.max(0, end - MAX_DOTS);
    }
    return Array.from({ length: end - start }, (_, i) => start + i);
  }, [isAlbum, srcLength, currentIndex]);

  const handleImageError = () => {
    if (!fallbackTriedRef.current && sanitizedCurrentSrc && displayImgSrc !== sanitizedCurrentSrc) {
      fallbackTriedRef.current = true;
      setDisplayImgSrc(sanitizedCurrentSrc);
      return;
    }
    setHasImgError(true);
    setIsImgLoaded(true);
  };

  if (!selectedMedia || selectedMedia.type === "short") return null;

  const isVisualMedia = isAlbum || selectedMedia.type === "image";

  return (
    <AnimatePresence>
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="media-modal-title"
        className="fixed inset-0 bg-black/92 flex items-center justify-center z-50 p-2 sm:p-4 md:p-6"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        onClick={() => setSelectedMedia(null)}
      >
        <motion.div
          className="relative bg-[#0b1329] border border-white/10 rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl w-full max-w-6xl max-h-[92vh] md:max-h-[85vh] flex flex-col md:flex-row"
          initial={{ scale: 0.96, opacity: 0, y: 10 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.96, opacity: 0, y: 10 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="absolute top-3 right-3 z-50 flex items-center gap-2">
            {copied && (
              <span className="bg-emerald-500 text-white text-xs font-semibold px-3 py-1.5 rounded-full shadow-lg flex items-center gap-1 border border-emerald-400">
                <Check size={13} /> Link Disalin!
              </span>
            )}

            <button
              type="button"
              onClick={handleNativeShare}
              className="text-white/80 hover:text-white bg-black/75 hover:bg-black/95 p-2 rounded-full border border-white/15 transition shadow-lg cursor-pointer active:scale-95"
              title="Bagikan Tautan Media"
              aria-label="Bagikan Tautan Media"
            >
              <Share2 size={17} />
            </button>

            <button
              type="button"
              onClick={handleDownload}
              disabled={isDownloading}
              className="text-white/80 hover:text-white bg-black/75 hover:bg-black/95 p-2 rounded-full border border-white/15 transition shadow-lg cursor-pointer disabled:opacity-50 active:scale-95"
              title="Unduh Media"
              aria-label="Unduh Media"
            >
              {isDownloading ? <Loader2 size={17} className="animate-spin text-cyan-400" /> : <Download size={17} />}
            </button>

            <button
              type="button"
              onClick={() => setSelectedMedia(null)}
              className="text-white/80 hover:text-white bg-black/75 hover:bg-black/95 p-2 rounded-full border border-white/15 transition shadow-lg cursor-pointer active:scale-95"
              title="Tutup (ESC)"
              aria-label="Tutup modal"
            >
              <X size={18} />
            </button>
          </div>

          <div className="flex-1 bg-black flex items-center justify-center relative p-3 sm:p-5 overflow-hidden min-h-[42vh] md:min-h-0 select-none">
            {isVisualMedia ? (
              <div className="relative w-full h-full flex items-center justify-center">
                {!isImgLoaded && !hasImgError && thumbImgUrl && (
                  <img
                    src={thumbImgUrl}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full max-h-[58vh] md:max-h-[75vh] object-contain opacity-65 pointer-events-none m-auto"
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
                  <img
                    ref={imgRef}
                    key={displayImgSrc}
                    src={displayImgSrc}
                    alt={
                      isAlbum
                        ? `${selectedMedia.title} - Foto ${currentIndex + 1} dari ${srcLength}`
                        : generateAltText(selectedMedia)
                    }
                    loading="eager"
                    decoding="async"
                    fetchPriority="high"
                    onLoad={() => setIsImgLoaded(true)}
                    onError={handleImageError}
                    className="relative z-10 w-full h-full max-h-[58vh] md:max-h-[75vh] object-contain rounded-xl"
                  />
                )}

                {isAlbum && srcLength > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={handlePrev}
                      className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 bg-black/75 hover:bg-black/95 text-white p-2.5 rounded-full border border-white/20 transition shadow-xl z-20 cursor-pointer active:scale-95"
                      title="Foto sebelumnya (Panah Kiri)"
                      aria-label="Foto sebelumnya"
                    >
                      <ChevronLeft size={22} />
                    </button>

                    <button
                      type="button"
                      onClick={handleNext}
                      className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 bg-black/75 hover:bg-black/95 text-white p-2.5 rounded-full border border-white/20 transition shadow-xl z-20 cursor-pointer active:scale-95"
                      title="Foto selanjutnya (Panah Kanan)"
                      aria-label="Foto selanjutnya"
                    >
                      <ChevronRight size={22} />
                    </button>

                    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-3.5 py-1.5 bg-black/80 rounded-full border border-white/15 z-20 shadow-lg max-w-[90%]">
                      <span className="text-[11px] text-pink-300 font-semibold mr-1 flex items-center gap-1 whitespace-nowrap">
                        <Layers size={12} /> {currentIndex + 1} / {srcLength}
                      </span>
                      {visibleDotIndices.map((idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCurrentIndex(idx);
                          }}
                          className={`h-1.5 rounded-full transition-all cursor-pointer ${
                            idx === currentIndex
                              ? "w-4 bg-pink-400"
                              : "w-1.5 bg-white/40 hover:bg-white/80"
                          }`}
                          title={`Foto ke-${idx + 1}`}
                          aria-label={`Foto ke-${idx + 1}`}
                        />
                      ))}
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <UniversalMediaPlayer
                  key={selectedMedia.id}
                  src={selectedMedia.src}
                  poster={selectedMedia.thumbnail || selectedMedia.poster}
                  title={selectedMedia.title}
                  isShort={false}
                  controls
                  muted
                  loop
                  preload="auto"
                  className="max-h-[58vh] md:max-h-[75vh] rounded-xl"
                />
              </div>
            )}
          </div>

          <div className="w-full md:w-[380px] lg:w-[420px] flex-shrink-0 flex flex-col bg-[#0f172a] border-t md:border-t-0 md:border-l border-white/10 text-gray-200 overflow-y-auto p-4 sm:p-6 space-y-4">
            {selectedMedia.creator && (
              <div className="flex items-center gap-3 pb-3.5 border-b border-white/10">
                {selectedMedia.creator.avatar && (
                  <img
                    src={sanitizeUrl(selectedMedia.creator.avatar, "/default-avatar.jpg")}
                    alt={`${selectedMedia.creator.display_name} avatar`}
                    loading="lazy"
                    decoding="async"
                    className="w-10 h-10 rounded-full object-cover border border-cyan-400/40 shadow-md"
                  />
                )}
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-cyan-300 text-sm flex items-center gap-1.5 truncate">
                    {selectedMedia.creator.display_name}
                    {selectedMedia.creator.verified && <span className="text-cyan-400 text-xs">✔</span>}
                  </h3>
                  <p className="text-xs text-gray-400 flex items-center gap-1.5 truncate">
                    @{selectedMedia.creator.username}
                    <span className="text-gray-500">•</span>
                    <span className="text-[11px] text-gray-400">
                      {(selectedMedia.creator.followers || 0).toLocaleString()} followers
                    </span>
                  </p>
                </div>
              </div>
            )}

            <div>
              <div className="flex flex-wrap items-center gap-1.5 mb-2">
                <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-400/30 text-[11px] font-semibold">
                  {selectedMedia.category || "Kenangan"}
                </span>
                {isAlbum && (
                  <span className="px-2.5 py-0.5 rounded-full bg-pink-500/20 text-pink-300 border border-pink-400/30 text-[11px] font-semibold flex items-center gap-1">
                    <Layers size={11} /> Seri Album ({srcLength} Foto)
                  </span>
                )}
              </div>

              {selectedMedia.isFromPhotography && (
                <div className="p-2.5 rounded-xl bg-gradient-to-r from-cyan-500/15 via-blue-500/15 to-transparent border border-cyan-400/30 flex items-center justify-between gap-2 mb-2">
                  <div className="text-xs text-cyan-200">
                    <span className="font-semibold flex items-center gap-1 text-cyan-300">
                      <Camera size={13} /> Dari Portofolio Fotografi
                    </span>
                    <p className="text-[10px] text-gray-400">Tersinkronisasi dua arah otomatis</p>
                  </div>
                  <Link
                    to="/photography"
                    onClick={() => setSelectedMedia(null)}
                    className="text-xs px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/40 text-cyan-300 font-medium transition cursor-pointer flex items-center gap-1 whitespace-nowrap"
                  >
                    Buka Fotografi ➔
                  </Link>
                </div>
              )}

              <h2 id="media-modal-title" className="text-base sm:text-lg font-bold text-white leading-snug mb-1.5">
                {selectedMedia.title}
              </h2>
              <p className="text-xs sm:text-sm text-gray-300 leading-relaxed">{selectedMedia.desc}</p>
            </div>

            {(locationText || formattedDate) && (
              <div className="space-y-1.5 text-xs text-gray-400 pt-3 border-t border-white/10">
                {locationText && (
                  <p className="flex items-center gap-2">
                    <MapPin size={13} className="text-cyan-400 flex-shrink-0" />
                    <span className="truncate">{locationText}</span>
                  </p>
                )}
                {formattedDate && (
                  <p className="flex items-center gap-2">
                    <Calendar size={13} className="text-cyan-400 flex-shrink-0" />
                    <span>{formattedDate}</span>
                  </p>
                )}
              </div>
            )}

            {selectedMedia.details?.camera && (
              <div className="grid grid-cols-2 gap-x-2 gap-y-1.5 text-[11px] text-gray-400 p-2.5 rounded-xl bg-white/5 border border-white/10">
                <p className="truncate"><span className="text-gray-300 font-medium">Kamera:</span> {selectedMedia.details.camera}</p>
                {selectedMedia.details.lens && (
                  <p className="truncate"><span className="text-gray-300 font-medium">Lensa:</span> {selectedMedia.details.lens}</p>
                )}
                {selectedMedia.details.aperture && (
                  <p><span className="text-gray-300 font-medium">Aperture:</span> {selectedMedia.details.aperture}</p>
                )}
                {selectedMedia.details.shutter_speed && (
                  <p><span className="text-gray-300 font-medium">Shutter:</span> {selectedMedia.details.shutter_speed}</p>
                )}
                {selectedMedia.details.iso && (
                  <p><span className="text-gray-300 font-medium">ISO:</span> {selectedMedia.details.iso}</p>
                )}
                {selectedMedia.details.focal_length && (
                  <p><span className="text-gray-300 font-medium">Focal:</span> {selectedMedia.details.focal_length}</p>
                )}
              </div>
            )}

            {selectedMedia.music && (
              <div className="flex items-center gap-2 text-xs text-cyan-300 p-2 rounded-xl bg-cyan-500/10 border border-cyan-400/20">
                <Music size={14} className="text-cyan-400 flex-shrink-0" />
                <span className="truncate">
                  {selectedMedia.music.title} — <span className="text-gray-400">{selectedMedia.music.artist}</span>
                </span>
              </div>
            )}

            {selectedMedia.tags?.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-2">
                {selectedMedia.tags.slice(0, 8).map((tag, i) => (
                  <span
                    key={i}
                    className="text-[11px] bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 px-2 py-0.5 rounded-full flex items-center gap-1 transition"
                  >
                    <Tag size={10} className="text-cyan-400" /> {tag}
                  </span>
                ))}
              </div>
            )}

            <div className="pt-3 border-t border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={handleToggleLike}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer active:scale-95 ${
                    liked
                      ? "bg-pink-500/30 text-pink-300 border-pink-400/60 shadow-md shadow-pink-500/20"
                      : "bg-white/5 hover:bg-white/10 text-gray-300 border-white/10 hover:text-pink-300"
                  }`}
                  title="Sukai media ini"
                >
                  <Heart size={14} className={liked ? "fill-pink-400 text-pink-400" : "text-pink-400"} />
                  <span>{likeCount.toLocaleString()}</span>
                </button>

                <div className="flex items-center gap-3 text-xs text-gray-400">
                  <span className="flex items-center gap-1" title="Komentar">
                    <MessageCircle size={14} />
                    {(selectedMedia.engagement?.comments || 0).toLocaleString()}
                  </span>
                  <span className="flex items-center gap-1" title="Dilihat">
                    <Eye size={14} />
                    {(selectedMedia.engagement?.views || 0).toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/30 text-cyan-300 text-xs font-medium transition cursor-pointer"
                  title="Salin tautan langsung"
                >
                  {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                  <span>{copied ? "Tersalin!" : "Salin Link"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 border border-purple-400/30 text-purple-300 text-xs font-medium transition cursor-pointer"
                  title="Bagikan ke platform lain"
                >
                  <Share2 size={14} />
                  <span>Bagikan</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={isDownloading}
                  className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-emerald-300 text-xs font-medium transition cursor-pointer disabled:opacity-50"
                  title="Unduh file ke perangkat"
                >
                  <Download size={14} />
                  <span>{isDownloading ? "Mengunduh..." : "Unduh"}</span>
                </button>
              </div>
            </div>

            {selectedMedia.comments_preview && selectedMedia.comments_preview.length > 0 && (
              <div className="pt-3 border-t border-white/10">
                <h4 className="text-xs font-semibold text-gray-300 mb-2.5 flex items-center gap-1.5">
                  <MessageCircle size={13} className="text-cyan-400" /> Komentar Terkini
                </h4>
                <div className="space-y-2.5">
                  {selectedMedia.comments_preview.slice(0, 2).map((c, i) => (
                    <div key={i} className="flex items-start gap-2.5 p-2 rounded-xl bg-white/5 border border-white/5 text-xs">
                      <img
                        src={sanitizeUrl(c.avatar, "/default-avatar.jpg")}
                        alt={c.user}
                        className="w-7 h-7 rounded-full object-cover border border-white/10 flex-shrink-0"
                        loading="lazy"
                        decoding="async"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="font-semibold text-cyan-300 truncate">{c.user}</span>
                          <span className="text-[10px] text-gray-500">
                            {new Date(c.posted_at).toLocaleDateString("id-ID")}
                          </span>
                        </div>
                        <p className="text-gray-300 text-[11px] leading-snug line-clamp-2">{c.comment}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-white/10 text-center text-[10px] text-gray-500">
              © Syaiful Mukmin • Galeri Kenangan
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
