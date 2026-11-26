import { sanitizeUrl } from "./sanitizers";
import { getThumbnailUrl } from "../../foto/utils/imageUrl";

const MAX_PREFETCH_COUNT = 6;

/**
 * Prefetch thumbnail URLs secara hemat bandwidth (menghormati Save-Data & koneksi 2G).
 */
export function prefetchThumbnails(rawUrls, prefetchedSet) {
  if (!Array.isArray(rawUrls) || rawUrls.length === 0) return () => {};

  const conn = typeof navigator !== "undefined" ? navigator.connection : null;
  if (conn?.saveData || conn?.effectiveType === "2g" || conn?.effectiveType === "slow-2g") {
    return () => {};
  }

  const activeImgs = [];
  const limit = Math.min(rawUrls.length, MAX_PREFETCH_COUNT);

  for (let i = 0; i < limit; i++) {
    const raw = rawUrls[i];
    if (!raw) continue;
    const sanitized = sanitizeUrl(raw, "");
    if (!sanitized) continue;
    const thumb = getThumbnailUrl(sanitized);
    if (!thumb || prefetchedSet?.has(thumb)) continue;
    prefetchedSet?.add(thumb);

    const img = new window.Image();
    img.decoding = "async";
    img.onload = img.onerror = () => {
      img.onload = img.onerror = null;
    };
    img.src = thumb;
    activeImgs.push(img);
  }

  return () => {
    for (let i = 0; i < activeImgs.length; i++) {
      activeImgs[i].onload = null;
      activeImgs[i].onerror = null;
    }
  };
}
