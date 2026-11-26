import { useState, useMemo, useRef, useEffect, memo } from "react";
import { sanitizeUrl } from "../utils/sanitizers";
import { getThumbnailUrl, getThumbnailSrcSet, getPreviewUrl } from "../../foto/utils/imageUrl";

/**
 * Komponen gambar teroptimasi untuk Gallery:
 * - Memakai WebP thumbnail (grid) atau preview max 1600px (detail/modal)
 * - Fallback otomatis ke URL asli jika thumbnail belum tersedia
 * - Deteksi cache instan (imgRef.current.complete) agar tidak tertahan opacity-0
 */
function OptimizedImage({
  src,
  fallbackSrc = "/placeholder.jpg",
  alt = "Gallery media",
  className = "",
  priority = false,
  eager = false,
  usePreview = false,
  width,
  height,
  sizes = "(max-width: 640px) 94vw, (max-width: 1024px) 47vw, 400px",
  onLoadComplete,
  onFatalError,
}) {
  const sanitizedOriginal = useMemo(() => sanitizeUrl(src, fallbackSrc), [src, fallbackSrc]);

  const optimizedSrc = useMemo(() => {
    if (!sanitizedOriginal) return fallbackSrc;
    return usePreview ? getPreviewUrl(sanitizedOriginal) : getThumbnailUrl(sanitizedOriginal);
  }, [sanitizedOriginal, usePreview, fallbackSrc]);

  const srcSet = useMemo(
    () => (usePreview ? undefined : getThumbnailSrcSet(sanitizedOriginal)),
    [sanitizedOriginal, usePreview]
  );

  const [imgSrc, setImgSrc] = useState(optimizedSrc);
  const [useSrcSet, setUseSrcSet] = useState(Boolean(srcSet));
  const fallbackTriedRef = useRef(false);
  const imgRef = useRef(null);

  useEffect(() => {
    fallbackTriedRef.current = false;
    setImgSrc(optimizedSrc);
    setUseSrcSet(Boolean(srcSet));
  }, [optimizedSrc, srcSet]);

  useEffect(() => {
    const el = imgRef.current;
    if (imgSrc === optimizedSrc && el && el.complete && el.naturalWidth > 0) {
      onLoadComplete?.();
    }
  }, [imgSrc, optimizedSrc, onLoadComplete]);

  const handleError = () => {
    if (!fallbackTriedRef.current && sanitizedOriginal && imgSrc !== sanitizedOriginal) {
      fallbackTriedRef.current = true;
      setUseSrcSet(false);
      setImgSrc(sanitizedOriginal);
      return;
    }
    onFatalError?.();
  };

  return (
    <img
      ref={imgRef}
      src={imgSrc}
      srcSet={useSrcSet ? srcSet : undefined}
      sizes={useSrcSet ? sizes : undefined}
      width={width}
      height={height}
      alt={alt}
      decoding="async"
      loading={priority || eager ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : eager ? "auto" : "low"}
      onLoad={() => onLoadComplete?.()}
      onError={handleError}
      className={className}
    />
  );
}

export default memo(OptimizedImage);
