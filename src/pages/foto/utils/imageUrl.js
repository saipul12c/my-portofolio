import imageManifest from "./imageManifest.json";

const UNSPLASH_HOST = "images.unsplash.com";

function normalizeLocalAssetRel(src) {
  if (typeof src !== "string" || !src.startsWith("/assets/")) return null;
  const rawRel = src.slice("/assets/".length).split("?")[0].split("#")[0];
  try {
    return decodeURIComponent(rawRel);
  } catch {
    return rawRel;
  }
}

function encodeAssetPath(prefix, rel) {
  return `${prefix}/${rel.split("/").map(encodeURIComponent).join("/")}`;
}

function buildUnsplashUrl(src, width, quality) {
  try {
    const url = new URL(src);
    const origW = Number(url.searchParams.get("w"));
    const origH = Number(url.searchParams.get("h"));
    if (origW > 0 && origH > 0) {
      url.searchParams.set("h", String(Math.max(1, Math.round((origH / origW) * width))));
    }
    url.searchParams.set("auto", "format");
    url.searchParams.set("fit", "crop");
    url.searchParams.set("w", String(width));
    url.searchParams.set("q", String(quality));
    return url.toString();
  } catch {
    return src;
  }
}

/**
 * Returns a lightweight thumbnail URL (~15-30 KB, max 560px) for grid/masonry cards.
 */
export function getThumbnailUrl(src) {
  if (!src) return "";
  if (src.includes(UNSPLASH_HOST)) {
    return buildUnsplashUrl(src, 480, 75);
  }
  const rel = normalizeLocalAssetRel(src);
  if (rel && imageManifest[rel]) {
    return encodeAssetPath("/assets/thumbs", rel);
  }
  return src;
}

/**
 * Returns responsive srcSet for Unsplash thumbnails (undefined for local fixed thumbs).
 */
export function getThumbnailSrcSet(src) {
  if (!src || !src.includes(UNSPLASH_HOST)) return undefined;
  return `${buildUnsplashUrl(src, 400, 72)} 400w, ${buildUnsplashUrl(src, 640, 76)} 640w`;
}

/**
 * Returns a crisp display URL capped at 1600px (avoiding 3K-7K px bitmap OOM in modal).
 */
export function getPreviewUrl(src) {
  if (!src) return "";
  if (src.includes(UNSPLASH_HOST)) {
    return buildUnsplashUrl(src, 1280, 82);
  }
  const rel = normalizeLocalAssetRel(src);
  const entry = rel ? imageManifest[rel] : null;
  if (entry && entry[2] === 1) {
    return encodeAssetPath("/assets/previews", rel);
  }
  return src;
}

/**
 * Returns natural pixel dimensions [width, height] for local manifest assets.
 */
export function getImageDimensions(src) {
  const rel = normalizeLocalAssetRel(src);
  const entry = rel ? imageManifest[rel] : null;
  if (!entry) return null;
  return { width: entry[0], height: entry[1] };
}

/**
 * Derives a clean download filename preserving the actual asset extension.
 */
export function getDownloadFilename(title, src, suffix = "") {
  const safeTitle = (title || "foto").toLowerCase().replace(/[^a-z0-9-_]/g, "_");
  const cleanSrc = typeof src === "string" ? src.split("?")[0].split("#")[0] : "";
  const match = cleanSrc.match(/\.(webp|png|jpe?g)$/i);
  const ext = match ? match[1].toLowerCase() : "jpg";
  return `${safeTitle}${suffix}.${ext}`;
}
