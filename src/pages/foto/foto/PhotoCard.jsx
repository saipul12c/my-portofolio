import { useState, useMemo, useRef, useEffect, memo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, MapPin } from "lucide-react";
import { getThumbnailUrl, getThumbnailSrcSet, getImageDimensions } from "../utils/imageUrl";

function PhotoCard({ photo, onClick, onHover, priority = false, eager = false, viewMode = "grid" }) {
  const thumbnailSrc = useMemo(() => getThumbnailUrl(photo.img), [photo.img]);
  const thumbnailSrcSet = useMemo(() => getThumbnailSrcSet(photo.img), [photo.img]);
  const dims = useMemo(() => getImageDimensions(photo.img), [photo.img]);

  const [imgSrc, setImgSrc] = useState(thumbnailSrc);
  const [useSrcSet, setUseSrcSet] = useState(Boolean(thumbnailSrcSet));
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const fallbackTriedRef = useRef(false);
  const imgRef = useRef(null);

  useEffect(() => {
    fallbackTriedRef.current = false;
    setImgSrc(thumbnailSrc);
    setUseSrcSet(Boolean(thumbnailSrcSet));
    setHasError(false);

    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setIsLoaded(true);
    } else {
      setIsLoaded(false);
    }
  }, [thumbnailSrc, thumbnailSrcSet]);

  const placeholderStyle = useMemo(() => {
    const baseStyle =
      Array.isArray(photo.color_palette) && photo.color_palette.length > 0
        ? {
            background: `linear-gradient(135deg, ${photo.color_palette[0]}33, ${(photo.color_palette[1] || photo.color_palette[0])}22, #0f172a)`,
          }
        : {
            background: "linear-gradient(135deg, #1e293b, #0f172a)",
          };

    if (viewMode === "masonry") {
      baseStyle.aspectRatio = dims ? `${dims.width} / ${dims.height}` : "4 / 3";
    }
    return baseStyle;
  }, [photo.color_palette, viewMode, dims]);

  const handleImageLoad = () => {
    setIsLoaded(true);
  };

  const handleImageError = () => {
    if (!fallbackTriedRef.current && photo.img && imgSrc !== photo.img) {
      fallbackTriedRef.current = true;
      setUseSrcSet(false);
      setImgSrc(photo.img);
      return;
    }
    setHasError(true);
    setIsLoaded(true);
  };

  const cardStyle =
    viewMode === "grid"
      ? { contentVisibility: "auto", containIntrinsicSize: "auto 260px" }
      : undefined;

  return (
    <div
      onClick={onClick}
      onMouseEnter={onHover}
      onFocus={onHover}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick?.();
        }
      }}
      className="relative overflow-hidden rounded-xl sm:rounded-2xl group shadow-xl bg-slate-900/90 border border-white/10 hover:border-cyan-400/60 transition-[transform,border-color,box-shadow] duration-200 cursor-pointer hover:shadow-cyan-500/20 hover:-translate-y-1 hover:scale-[1.01] active:scale-[0.98]"
      style={cardStyle}
    >
      <div
        className={`${viewMode === "grid" ? "aspect-[4/3]" : "w-full"} overflow-hidden relative`}
        style={placeholderStyle}
      >
        {!isLoaded && !hasError && (
          <div className="absolute inset-0 flex items-center justify-center overflow-hidden pointer-events-none">
            <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer" />
            <Camera className="w-10 h-10 text-cyan-400/30 relative z-10" />
          </div>
        )}

        {hasError && (
          <div className="absolute inset-0 bg-red-950/30 flex items-center justify-center">
            <div className="text-center">
              <Camera className="w-10 h-10 text-red-400/60 mx-auto mb-2" />
              <p className="text-xs text-red-300/80">Gagal memuat gambar</p>
            </div>
          </div>
        )}

        <AnimatePresence mode="wait" initial={false}>
          <motion.img
            key={`${photo.id}-${imgSrc}`}
            ref={imgRef}
            src={imgSrc}
            srcSet={useSrcSet ? thumbnailSrcSet : undefined}
            sizes={useSrcSet ? "(max-width: 640px) 94vw, (max-width: 1024px) 47vw, 400px" : undefined}
            width={dims?.width || 480}
            height={dims?.height || 360}
            alt={photo.title}
            decoding="async"
            loading={priority || eager ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : eager ? "auto" : "low"}
            initial={{ opacity: 0, scale: 1.03 }}
            animate={{ opacity: isLoaded ? 1 : 0, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
            onLoad={handleImageLoad}
            onError={handleImageError}
          />
        </AnimatePresence>
      </div>

      <p className="absolute bottom-2 right-3 text-[10px] text-white/60 italic tracking-wide select-none z-10 pointer-events-none">
        © Syaiful Mukmin
      </p>

      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col justify-end p-4 pointer-events-none">
        <div className="transform translate-y-2 group-hover:translate-y-0 opacity-0 group-hover:opacity-100 transition-all duration-200 ease-out">
          <h3 className="text-sm sm:text-base font-semibold text-white mb-1 line-clamp-1">
            {photo.title}
          </h3>
          <div className="flex items-center gap-2 text-xs text-gray-300">
            <span className="px-2 py-0.5 bg-cyan-500/20 rounded-full border border-cyan-400/30">
              {photo.category}
            </span>
            {photo.location && (
              <span className="flex items-center gap-1 min-w-0">
                <MapPin size={12} className="text-cyan-400 flex-shrink-0" />
                <span className="line-clamp-1">{photo.location}</span>
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="absolute top-2 left-2 z-10 flex flex-col gap-1 pointer-events-none">
        {photo.isAlbum && (
          <div className="px-2 py-0.5 bg-pink-600/90 text-white text-[10px] font-bold rounded-full shadow-lg border border-pink-400/60">
            🗂️ Album ({photo.albumCount})
          </div>
        )}
        {photo.isFromGallery && !photo.isAlbum && (
          <div className="px-2 py-0.5 bg-blue-600/90 text-white text-[10px] font-semibold rounded-full shadow-md border border-blue-400/60">
            ✨ Galeri
          </div>
        )}
        {photo.featured && !photo.isAlbum && (
          <div className="px-2 py-1 bg-gradient-to-r from-yellow-400 to-orange-400 text-black text-[10px] font-bold rounded-full shadow-lg">
            ✨ Featured
          </div>
        )}
      </div>
    </div>
  );
}

export default memo(PhotoCard);
