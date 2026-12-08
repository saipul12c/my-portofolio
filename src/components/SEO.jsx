import { Helmet } from "react-helmet";
import { useLocation } from "react-router-dom";

const SITE_URL = "https://syaiful-mukmin.netlify.app";
const DEFAULT_TITLE = "Syaiful Mukmin | Portofolio Web Developer & SaipulAI";
const DEFAULT_DESCRIPTION =
  "Portofolio resmi Syaiful Mukmin: Web Developer & AI Enthusiast. Jelajahi projek web, teknologi interaktif 3D, dokumentasi SaipulAI, dan galeri.";
const DEFAULT_IMAGE = `${SITE_URL}/assets/images/IMG_5532.webp`;

/**
 * Komponen SEO terpusat untuk mengelola title, meta description, canonical URL,
 * Open Graph, Twitter Card, structured data JSON-LD, dan directive robots per halaman.
 */
export default function SEO({
  title,
  description,
  image,
  type = "website",
  noindex = false,
  canonicalPath,
  keywords,
  jsonLd,
}) {
  const { pathname } = useLocation();
  const fullTitle = title ? `${title} | Syaiful Mukmin` : DEFAULT_TITLE;
  const metaDescription = description || DEFAULT_DESCRIPTION;
  const resolvedPath = canonicalPath ?? pathname ?? "/";
  const canonicalUrl = `${SITE_URL}${resolvedPath === "/" ? "/" : resolvedPath.replace(/\/+$/, "")}`;
  const rawImage = image || DEFAULT_IMAGE;
  const metaImage = rawImage.startsWith("http") ? rawImage : `${SITE_URL}${rawImage.startsWith("/") ? "" : "/"}${rawImage}`;

  return (
    <Helmet>
      <title>{fullTitle}</title>
      <meta name="title" content={fullTitle} />
      <meta name="description" content={metaDescription} />
      {keywords && <meta name="keywords" content={keywords} />}
      <meta name="robots" content={noindex ? "noindex, nofollow" : "index, follow"} />
      {!noindex && <link rel="canonical" href={canonicalUrl} />}

      <meta property="og:type" content={type} />
      <meta property="og:url" content={canonicalUrl} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={metaDescription} />
      <meta property="og:image" content={metaImage} />

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:url" content={canonicalUrl} />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={metaDescription} />
      <meta name="twitter:image" content={metaImage} />

      {jsonLd && (
        <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
      )}
    </Helmet>
  );
}
