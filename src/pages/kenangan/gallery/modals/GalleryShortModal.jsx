import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Music,
  Heart,
  MessageCircle,
  Share2,
  Eye,
  Tag,
  Volume2,
  VolumeX,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  Sparkles,
} from "lucide-react";
import { useState, useRef, useEffect, useCallback } from "react";
import UniversalMediaPlayer from "../../components/UniversalMediaPlayer";
import { sanitizeUrl } from "../../utils/sanitizers";
import { getMediaPoster } from "../../utils/mediaEmbed";
import { getThumbnailUrl } from "../../../foto/utils/imageUrl";

export default function GalleryShortModal({
  selectedMedia,
  setSelectedMedia,
  videoRef,
  handleNext,
  handlePrev,
  nextPosterSrc,
}) {
  const [isMuted, setIsMuted] = useState(true);
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [copied, setCopied] = useState(false);
  const newRef = useRef(null);
  const localVideoRef = videoRef || newRef;
  const mediaId = selectedMedia?.id;
  const initialLikes = selectedMedia?.engagement?.likes || 0;

  useEffect(() => {
    if (selectedMedia && selectedMedia.type === "short") {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [selectedMedia]);

  useEffect(() => {
    if (mediaId) {
      setLiked(false);
      setLikeCount(initialLikes);
      setCopied(false);
    }
  }, [mediaId, initialLikes]);

  // Prefetch hanya poster thumbnail (bukan video .webm) dari short berikutnya
  useEffect(() => {
    if (!selectedMedia || selectedMedia.type !== "short" || !nextPosterSrc) return;
    const conn = typeof navigator !== "undefined" ? navigator.connection : null;
    if (conn?.saveData) return;

    const thumb = getThumbnailUrl(sanitizeUrl(nextPosterSrc, ""));
    if (!thumb) return;
    const img = new window.Image();
    img.decoding = "async";
    img.src = thumb;
    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, [selectedMedia, nextPosterSrc]);

  const handleToggleLike = useCallback(() => {
    setLiked((prev) => {
      const next = !prev;
      setLikeCount((c) => (next ? c + 1 : Math.max(0, c - 1)));
      return next;
    });
  }, []);

  const handleCopyLink = async () => {
    const url = `${window.location.origin}/gallery?media=${selectedMedia?.id || ""}&type=${selectedMedia?.type || ""}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Gagal menyalin tautan:", err);
    }
  };

  const handleNativeShare = async () => {
    const url = `${window.location.origin}/gallery?media=${selectedMedia?.id || ""}&type=${selectedMedia?.type || ""}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: selectedMedia?.title || "Gallery Short",
          text: selectedMedia?.desc || "Tonton short seru ini di Galeri Kenangan!",
          url,
        });
      } catch (err) {
        if (err.name !== "AbortError") console.error("Share failed:", err);
      }
    } else {
      handleCopyLink();
    }
  };

  useEffect(() => {
    if (!selectedMedia || selectedMedia.type !== "short") return;

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setSelectedMedia(null);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        handlePrev?.();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleNext?.();
      } else if (e.key === "m" || e.key === "M") {
        e.preventDefault();
        setIsMuted((prev) => !prev);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedMedia, handlePrev, handleNext, setSelectedMedia]);

  if (!selectedMedia || selectedMedia.type !== "short") return null;

  const poster = getMediaPoster(selectedMedia);

  return (
    <AnimatePresence>
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="short-modal-title"
        className="fixed inset-0 bg-black/92 flex items-center justify-center z-50 p-2 sm:p-4 md:p-6"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        onClick={() => setSelectedMedia(null)}
      >
        {handlePrev && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handlePrev();
            }}
            aria-label="Short sebelumnya"
            className="hidden lg:flex absolute left-4 sm:left-8 top-1/2 -translate-y-1/2 text-white/80 hover:text-white bg-black/75 hover:bg-black/95 p-3 rounded-full border border-white/15 transition shadow-2xl z-50 cursor-pointer active:scale-95"
            title="Short Sebelumnya (←)"
          >
            <ChevronLeft size={28} />
          </button>
        )}

        {handleNext && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleNext();
            }}
            aria-label="Short berikutnya"
            className="hidden lg:flex absolute right-4 sm:right-8 top-1/2 -translate-y-1/2 text-white/80 hover:text-white bg-black/75 hover:bg-black/95 p-3 rounded-full border border-white/15 transition shadow-2xl z-50 cursor-pointer active:scale-95"
            title="Short Selanjutnya (→)"
          >
            <ChevronRight size={28} />
          </button>
        )}

        <motion.div
          className="relative bg-[#0b1329] border border-white/10 rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl w-full max-w-4xl max-h-[94vh] md:max-h-[88vh] flex flex-col md:flex-row"
          initial={{ scale: 0.96, opacity: 0, y: 10 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.96, opacity: 0, y: 10 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="absolute top-3 right-3 z-50 flex items-center gap-2">
            {copied && (
              <span className="bg-emerald-500 text-white text-xs font-semibold px-2.5 py-1 rounded-full shadow-lg flex items-center gap-1 border border-emerald-400">
                <Check size={12} /> Tersalin!
              </span>
            )}

            <button
              type="button"
              onClick={() => setIsMuted((prev) => !prev)}
              className="text-white/80 hover:text-white bg-black/75 hover:bg-black/95 p-2 rounded-full border border-white/15 transition shadow-lg cursor-pointer active:scale-95"
              title={isMuted ? "Bunyikan (M)" : "Bisukan (M)"}
              aria-label={isMuted ? "Bunyikan suara" : "Bisukan suara"}
            >
              {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>

            <button
              type="button"
              onClick={handleNativeShare}
              className="text-white/80 hover:text-white bg-black/75 hover:bg-black/95 p-2 rounded-full border border-white/15 transition shadow-lg cursor-pointer active:scale-95"
              title="Bagikan Short"
              aria-label="Bagikan Short"
            >
              <Share2 size={16} />
            </button>

            <button
              type="button"
              onClick={() => setSelectedMedia(null)}
              aria-label="Tutup modal"
              className="text-white/80 hover:text-white bg-black/75 hover:bg-black/95 p-2 rounded-full border border-white/15 transition shadow-lg cursor-pointer active:scale-95"
              title="Tutup (ESC)"
            >
              <X size={18} />
            </button>
          </div>

          <div className="w-full md:w-[50%] lg:w-[52%] bg-black flex items-center justify-center p-2.5 sm:p-4 relative select-none min-h-[300px] md:min-h-0">
            <div className="relative w-full max-w-[270px] sm:max-w-[320px] aspect-[9/16] flex items-center justify-center rounded-xl overflow-hidden shadow-2xl border border-white/10">
              <UniversalMediaPlayer
                key={selectedMedia.id}
                ref={localVideoRef}
                src={selectedMedia.src}
                poster={poster}
                title={selectedMedia.title}
                isShort={true}
                muted={isMuted}
                loop
                autoPlay={true}
                controls={true}
                className="w-full h-full object-cover"
              />

              <div className="absolute inset-x-2 top-1/2 -translate-y-1/2 flex justify-between pointer-events-none lg:hidden">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handlePrev?.();
                  }}
                  className="pointer-events-auto bg-black/75 hover:bg-black/95 text-white/90 p-2 rounded-full border border-white/15 shadow-lg transition cursor-pointer"
                  title="Sebelumnya"
                  aria-label="Short sebelumnya"
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleNext?.();
                  }}
                  className="pointer-events-auto bg-black/75 hover:bg-black/95 text-white/90 p-2 rounded-full border border-white/15 shadow-lg transition cursor-pointer"
                  title="Selanjutnya"
                  aria-label="Short berikutnya"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
          </div>

          <div className="w-full md:w-[50%] lg:w-[48%] flex-shrink-0 flex flex-col bg-[#0f172a] border-t md:border-t-0 md:border-l border-white/10 text-gray-200 overflow-y-auto p-4 sm:p-5 space-y-3.5">
            {selectedMedia.creator && (
              <div className="flex items-center gap-3 pb-3 border-b border-white/10">
                {selectedMedia.creator.avatar && (
                  <img
                    src={sanitizeUrl(selectedMedia.creator.avatar, "/default-avatar.jpg")}
                    alt={selectedMedia.creator.display_name}
                    loading="lazy"
                    decoding="async"
                    className="w-9 h-9 rounded-full object-cover border border-cyan-400/40 shadow-md"
                  />
                )}
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-cyan-300 text-sm flex items-center gap-1 truncate">
                    {selectedMedia.creator.display_name}
                    {selectedMedia.creator.verified && <span className="text-cyan-400 text-xs">✔</span>}
                  </h3>
                  <p className="text-xs text-gray-400 truncate">@{selectedMedia.creator.username}</p>
                </div>
              </div>
            )}

            <div>
              <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-pink-500/20 text-pink-300 border border-pink-400/30 text-[11px] font-semibold mb-1.5">
                <Sparkles size={11} /> Short Video
              </div>
              <h2 id="short-modal-title" className="text-base sm:text-lg font-bold text-white leading-snug mb-1">
                {selectedMedia.title}
              </h2>
              <p className="text-xs sm:text-sm text-gray-300 leading-relaxed">{selectedMedia.desc}</p>
            </div>

            {selectedMedia.music && (
              <div className="flex items-center gap-2 text-xs text-cyan-300 p-2 rounded-xl bg-cyan-500/10 border border-cyan-400/20">
                <Music size={13} className="text-cyan-400 flex-shrink-0" />
                <span className="truncate">
                  {selectedMedia.music.title || "Sound Asli"} —{" "}
                  <span className="text-gray-400">{selectedMedia.music.artist || "Original"}</span>
                </span>
              </div>
            )}

            {selectedMedia.tags?.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {selectedMedia.tags.map((tag, i) => (
                  <span
                    key={i}
                    className="text-[11px] bg-white/5 border border-white/10 text-gray-300 px-2 py-0.5 rounded-full flex items-center gap-1"
                  >
                    <Tag size={10} className="text-cyan-400" /> {tag}
                  </span>
                ))}
              </div>
            )}

            <div className="pt-3 border-t border-white/10 space-y-2.5">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={handleToggleLike}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer active:scale-95 ${
                    liked
                      ? "bg-pink-500/30 text-pink-300 border-pink-400/60 shadow-md shadow-pink-500/20"
                      : "bg-white/5 hover:bg-white/10 text-gray-300 border-white/10 hover:text-pink-300"
                  }`}
                  title="Sukai short ini"
                >
                  <Heart size={14} className={liked ? "fill-pink-400 text-pink-400" : "text-pink-400"} />
                  <span>{likeCount.toLocaleString()}</span>
                </button>

                <div className="flex items-center gap-3 text-xs text-gray-400">
                  <span className="flex items-center gap-1">
                    <MessageCircle size={14} />
                    {(selectedMedia.engagement?.comments || 0).toLocaleString()}
                  </span>
                  <span className="flex items-center gap-1">
                    <Eye size={14} />
                    {(selectedMedia.engagement?.views || 0).toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/30 text-cyan-300 text-xs font-medium transition cursor-pointer"
                >
                  {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                  <span>{copied ? "Tersalin!" : "Salin Link"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 border border-purple-400/30 text-purple-300 text-xs font-medium transition cursor-pointer"
                >
                  <Share2 size={14} />
                  <span>Bagikan</span>
                </button>
              </div>
            </div>

            {selectedMedia.comments_preview && selectedMedia.comments_preview.length > 0 && (
              <div className="pt-3 border-t border-white/10">
                <h4 className="text-xs font-semibold text-gray-300 mb-2 flex items-center gap-1.5">
                  <MessageCircle size={13} className="text-cyan-400" /> Komentar
                </h4>
                <div className="space-y-2">
                  {selectedMedia.comments_preview.slice(0, 2).map((c, i) => (
                    <div key={i} className="flex items-start gap-2 p-2 rounded-xl bg-white/5 border border-white/5 text-xs">
                      <img
                        src={sanitizeUrl(c.avatar, "/default-avatar.jpg")}
                        alt={c.user}
                        className="w-6 h-6 rounded-full object-cover border border-white/10 flex-shrink-0"
                        loading="lazy"
                        decoding="async"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="font-semibold text-cyan-300 text-[11px] truncate">{c.user}</span>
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

            <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs lg:hidden">
              <button
                type="button"
                onClick={handlePrev}
                className="flex items-center gap-1 text-gray-400 hover:text-white transition py-1 px-2 rounded-lg hover:bg-white/5 cursor-pointer"
              >
                <ChevronLeft size={16} /> Sebelumnya
              </button>
              <span className="text-[10px] text-gray-500">Geser atau gunakan tombol</span>
              <button
                type="button"
                onClick={handleNext}
                className="flex items-center gap-1 text-gray-400 hover:text-white transition py-1 px-2 rounded-lg hover:bg-white/5 cursor-pointer"
              >
                Selanjutnya <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
