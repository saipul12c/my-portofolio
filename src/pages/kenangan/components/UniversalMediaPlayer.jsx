import { useState, useMemo, useEffect, useRef, useCallback, forwardRef } from "react";
import { parseMediaSource } from "../utils/mediaEmbed";
import { sanitizeUrl, sanitizeVideoUrl } from "../utils/sanitizers";
import { getPreviewUrl } from "../../foto/utils/imageUrl";
import { AlertCircle, ExternalLink, Globe, Sparkles, RotateCw } from "lucide-react";

const BADGE_COLORS = {
  YouTube: "bg-red-500/20 text-red-300 border-red-500/30",
  "YouTube Shorts": "bg-red-500/20 text-red-300 border-red-500/30",
  TikTok: "bg-pink-500/20 text-pink-300 border-pink-500/30",
  Instagram: "bg-purple-500/20 text-purple-300 border-purple-500/30",
  "Instagram Reels": "bg-purple-500/20 text-purple-300 border-purple-500/30",
  "X (Twitter)": "bg-blue-500/20 text-blue-300 border-blue-500/30",
  "Facebook Video": "bg-blue-600/20 text-blue-300 border-blue-500/30",
  "Facebook Reels": "bg-blue-600/20 text-blue-300 border-blue-500/30",
  Vimeo: "bg-cyan-500/20 text-cyan-300 border-cyan-400/30",
  Twitch: "bg-purple-600/20 text-purple-200 border-purple-400/30",
  "Local File": "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
};

/**
 * Universal Media Player
 * - HTML5 <video> untuk file lokal & MP4/WebM langsung, dengan teardown decoder otomatis saat ganti/tutup
 * - Embed <iframe> untuk YouTube, Shorts, TikTok, Instagram, dll.
 */
const UniversalMediaPlayer = forwardRef(function UniversalMediaPlayer(
  {
    src,
    poster,
    title = "Video Player",
    isShort = false,
    autoPlay = false,
    muted = false,
    controls = true,
    loop = true,
    preload = "metadata",
    className = "",
    onLoadStart,
    onLoadedData,
    onError,
  },
  ref
) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const internalVideoRef = useRef(null);

  const setVideoRef = useCallback(
    (node) => {
      internalVideoRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref]
  );

  const mediaInfo = useMemo(() => parseMediaSource(src, isShort), [src, isShort]);
  const isVertical = isShort || mediaInfo.isVertical;

  const resolvedPoster = useMemo(() => {
    if (!poster) return "";
    const optimized = getPreviewUrl(poster);
    return sanitizeUrl(optimized, "");
  }, [poster]);

  const videoSrc = useMemo(() => {
    if (mediaInfo.isEmbed) return "";
    return mediaInfo.isLocal ? src : sanitizeVideoUrl(src);
  }, [mediaInfo.isEmbed, mediaInfo.isLocal, src]);

  // Reset state saat src berubah dan bersihkan buffer/decoder video saat unmount/switch
  useEffect(() => {
    setLoading(true);
    setLoadError(false);

    const videoEl = internalVideoRef.current;
    if (videoEl && videoEl.readyState >= 2) {
      setLoading(false);
    }

    return () => {
      if (!videoEl) return;
      try {
        videoEl.pause();
        videoEl.removeAttribute("src");
        videoEl.load();
      } catch {
        // ignore video teardown error
      }
    };
  }, [src, retryKey]);

  // Sinkronisasi properti muted DOM secara dinamis (React tidak selalu mengupdate attribute muted setelah mount)
  useEffect(() => {
    if (internalVideoRef.current) {
      internalVideoRef.current.muted = Boolean(muted);
    }
  }, [muted, src]);

  const handleIframeLoad = () => {
    setLoading(false);
    onLoadedData?.();
  };

  const handleVideoError = (e) => {
    setLoading(false);
    setLoadError(true);
    onError?.(e);
  };

  const handleVideoReady = (e) => {
    setLoading(false);
    setLoadError(false);
    onLoadedData?.(e);
  };

  const handleRetry = () => {
    setLoadError(false);
    setLoading(true);
    setRetryKey((k) => k + 1);
  };

  const badgeClass =
    BADGE_COLORS[mediaInfo.platform] || "bg-cyan-500/20 text-cyan-300 border-cyan-400/30";

  return (
    <div
      className={`relative overflow-hidden rounded-xl bg-black flex items-center justify-center ${isVertical ? "aspect-[9/16] max-w-[420px] w-full mx-auto" : "aspect-video w-full"
        } ${className}`}
    >
      {mediaInfo.platform && mediaInfo.platform !== "None" && (
        <div className="absolute top-2.5 left-2.5 z-20 pointer-events-none">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border bg-black/70 shadow-md ${badgeClass}`}
          >
            {mediaInfo.isLocal ? (
              <Sparkles size={12} className="text-emerald-400" />
            ) : (
              <Globe size={12} />
            )}
            {mediaInfo.platform}
          </span>
        </div>
      )}

      {/* Non-blocking subtle loading indicator tanpa backdrop-blur agar GPU decoding video tetap ringan */}
      {loading && !loadError && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-black/75 pointer-events-none">
          <div className="animate-spin rounded-full h-9 w-9 border-2 border-cyan-400 border-t-transparent mb-2" />
          <span className="text-xs text-gray-300 font-medium">Memuat player...</span>
        </div>
      )}

      {loadError && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-black/90 p-6 text-center">
          <AlertCircle className="w-12 h-12 text-red-400 mb-2" />
          <p className="text-red-300 font-semibold text-sm">Media gagal dimuat</p>
          <p className="text-gray-400 text-xs mt-1 max-w-xs">
            Periksa tautan atau koneksi internet Anda.
          </p>
          <div className="flex items-center gap-2 mt-3">
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/30 text-cyan-300 transition cursor-pointer"
            >
              <RotateCw size={12} /> Muat ulang
            </button>
            {src && (
              <a
                href={src}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-cyan-300 transition"
              >
                Buka di tab baru <ExternalLink size={12} />
              </a>
            )}
          </div>
        </div>
      )}

      {mediaInfo.isEmbed && mediaInfo.embedUrl ? (
        <iframe
          key={`${mediaInfo.embedUrl}-${retryKey}`}
          src={mediaInfo.embedUrl}
          title={title}
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          onLoad={handleIframeLoad}
          onError={handleVideoError}
          className="w-full h-full border-0 rounded-xl"
        />
      ) : (
        <video
          key={`${videoSrc}-${retryKey}`}
          ref={setVideoRef}
          src={videoSrc || undefined}
          poster={resolvedPoster || undefined}
          controls={controls}
          autoPlay={autoPlay}
          muted={muted}
          loop={loop}
          playsInline
          preload={autoPlay ? "auto" : preload}
          onLoadStart={onLoadStart}
          onLoadedData={handleVideoReady}
          onCanPlay={handleVideoReady}
          onError={handleVideoError}
          aria-label={title}
          className="w-full h-full object-contain rounded-xl"
        />
      )}
    </div>
  );
});

export default UniversalMediaPlayer;
