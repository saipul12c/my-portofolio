import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  FiCalendar,
  FiEye,
  FiHeart,
  FiShare2,
  FiStar,
  FiClock,
  FiCheckCircle,
  FiImage,
  FiArrowRight
} from "react-icons/fi";
import { getLabelColor, formatDate, formatNumber } from "../utils/blogUtils";

export default function BlogGrid({
  currentBlogs,
  handleOpenPopup,
  handleAuthorClick,
  handleShowTooltip,
  handleHideTooltip,
  showTooltip,
  showSpotlight = false
}) {
  const spotlightPost = showSpotlight && currentBlogs.length > 0 ? currentBlogs[0] : null;
  const gridPosts = spotlightPost ? currentBlogs.slice(1) : currentBlogs;

  return (
    <div className="space-y-8 sm:space-y-10">
      {spotlightPost && (
        <SpotlightCard
          post={spotlightPost}
          onOpenPopup={handleOpenPopup}
          onAuthorClick={handleAuthorClick}
          onShowTooltip={handleShowTooltip}
          onHideTooltip={handleHideTooltip}
          showTooltip={showTooltip}
        />
      )}

      {gridPosts.length > 0 && (
        <div className="grid gap-5 sm:gap-6 lg:gap-7 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
          {gridPosts.map((post, index) => (
            <ArticleCard
              key={post.slug}
              post={post}
              priority={!spotlightPost && index < 3}
              onOpenPopup={handleOpenPopup}
              onAuthorClick={handleAuthorClick}
              onShowTooltip={handleShowTooltip}
              onHideTooltip={handleHideTooltip}
              showTooltip={showTooltip}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function useOptimizedThumbnail(thumbnail, width = 600) {
  return useMemo(() => {
    if (!thumbnail) return "";
    if (thumbnail.includes("images.unsplash.com")) {
      return thumbnail.replace(/w=\d+/, `w=${width}`).replace(/q=\d+/, "q=75") + "&auto=format";
    }
    return thumbnail;
  }, [thumbnail, width]);
}

function SpotlightCard({
  post,
  onOpenPopup,
  onAuthorClick,
  onShowTooltip,
  onHideTooltip,
  showTooltip
}) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const optimizedThumbnail = useOptimizedThumbnail(post.imageFull || post.thumbnail, 1000);

  return (
    <article
      onClick={() => onOpenPopup(post)}
      className="group cursor-pointer rounded-2xl sm:rounded-3xl bg-slate-900/90 border border-white/10 hover:border-cyan-400/40 transition-all duration-300 overflow-hidden shadow-2xl grid grid-cols-1 lg:grid-cols-12"
    >
      {/* Left: Cover Media */}
      <div className="lg:col-span-7 relative aspect-[16/10] lg:aspect-auto lg:min-h-[360px] bg-slate-800 overflow-hidden">
        {!isLoaded && !hasError && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-800">
            <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer pointer-events-none" />
            <FiImage className="w-10 h-10 text-cyan-400/30 relative z-10" />
          </div>
        )}

        {hasError ? (
          <div className="absolute inset-0 bg-slate-800 flex items-center justify-center text-slate-500">
            <FiImage className="w-10 h-10 opacity-40" />
          </div>
        ) : (
          <img
            src={optimizedThumbnail}
            alt={post.title}
            decoding="async"
            loading="eager"
            fetchpriority="high"
            onLoad={() => setIsLoaded(true)}
            onError={() => {
              setHasError(true);
              setIsLoaded(true);
            }}
            className={`w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03] ${
              isLoaded ? "opacity-100" : "opacity-0"
            }`}
          />
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-slate-900/40 pointer-events-none" />

        {/* Top Badges */}
        <div className="absolute top-4 left-4 flex flex-wrap items-center gap-2 z-10 pointer-events-none">
          <span className="px-3 py-1 rounded-lg bg-cyan-500 text-slate-950 text-xs font-bold tracking-wide">
            Pilihan Utama
          </span>
          {post.labels?.slice(0, 2).map((label, idx) => (
            <span
              key={idx}
              className={`text-xs px-2.5 py-1 rounded-lg border backdrop-blur-md font-medium ${getLabelColor(label)}`}
            >
              {label}
            </span>
          ))}
        </div>
      </div>

      {/* Right: Editorial Content */}
      <div className="lg:col-span-5 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-400">
            {post.category && (
              <span className="text-cyan-400 font-semibold uppercase tracking-wider">
                {post.category}
              </span>
            )}
            <span>•</span>
            <span className="flex items-center gap-1.5">
              <FiCalendar className="w-3.5 h-3.5 text-slate-500" />
              {formatDate(post.date)}
            </span>
            {post.readTime && (
              <>
                <span>•</span>
                <span className="flex items-center gap-1.5">
                  <FiClock className="w-3.5 h-3.5 text-slate-500" />
                  {post.readTime}
                </span>
              </>
            )}
          </div>

          <h2 className="text-2xl sm:text-3xl font-extrabold text-white group-hover:text-cyan-300 transition-colors leading-tight line-clamp-3">
            {post.title}
          </h2>

          <p className="text-slate-300 text-sm sm:text-base leading-relaxed line-clamp-3">
            {post.excerpt}
          </p>
        </div>

        <div className="space-y-5 pt-4 border-t border-white/10">
          {/* Metrics Row */}
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <FiEye className="w-3.5 h-3.5 text-cyan-400" />
              {formatNumber(post.views || 0)}
            </span>
            <span className="flex items-center gap-1.5">
              <FiHeart className="w-3.5 h-3.5 text-rose-400" />
              {formatNumber(post.likes || 0)}
            </span>
            <span className="flex items-center gap-1.5">
              <FiShare2 className="w-3.5 h-3.5 text-purple-400" />
              {formatNumber(post.shares || 0)}
            </span>
            <span className="flex items-center gap-1.5 text-amber-300 font-semibold ml-auto">
              <FiStar className="w-3.5 h-3.5 text-amber-400 fill-current" />
              {Number(post.rating || 5.0).toFixed(1)}
            </span>
          </div>

          {/* Author & Primary CTA */}
          <div className="flex items-center justify-between gap-4">
            <AuthorButton
              author={post.author}
              slug={`spotlight-${post.slug}`}
              onAuthorClick={onAuthorClick}
              onShowTooltip={onShowTooltip}
              onHideTooltip={onHideTooltip}
              showTooltip={showTooltip}
            />

            <Link
              to={`/blog/${post.slug}`}
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-xs sm:text-sm font-semibold transition-all shadow-lg shadow-cyan-500/20"
            >
              <span>Baca Artikel</span>
              <FiArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}

function ArticleCard({
  post,
  priority = false,
  onOpenPopup,
  onAuthorClick,
  onShowTooltip,
  onHideTooltip,
  showTooltip
}) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const optimizedThumbnail = useOptimizedThumbnail(post.thumbnail, 600);

  return (
    <article
      className="group cursor-pointer rounded-2xl bg-slate-900/85 border border-white/10 hover:border-cyan-400/40 transition-all duration-300 overflow-hidden flex flex-col justify-between hover:-translate-y-1 shadow-lg"
      style={{ contentVisibility: "auto", containIntrinsicSize: "350px 410px" }}
      onClick={() => onOpenPopup(post)}
    >
      <div>
        {/* Cover Thumbnail */}
        <div className="relative overflow-hidden aspect-[16/10] bg-slate-800">
          {!isLoaded && !hasError && (
            <div className="absolute inset-0 flex items-center justify-center overflow-hidden bg-slate-800">
              <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer pointer-events-none" />
              <FiImage className="w-8 h-8 text-cyan-400/30 relative z-10" />
            </div>
          )}

          {hasError ? (
            <div className="absolute inset-0 bg-slate-800 flex items-center justify-center text-slate-500">
              <div className="text-center">
                <FiImage className="w-8 h-8 mx-auto mb-1 opacity-40" />
                <span className="text-[11px]">Gambar tidak tersedia</span>
              </div>
            </div>
          ) : (
            <img
              src={optimizedThumbnail}
              alt={post.title}
              decoding="async"
              loading={priority ? "eager" : "lazy"}
              fetchpriority={priority ? "high" : "low"}
              className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 ${
                isLoaded ? "opacity-100" : "opacity-0"
              }`}
              onLoad={() => setIsLoaded(true)}
              onError={() => {
                setHasError(true);
                setIsLoaded(true);
              }}
            />
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent pointer-events-none" />

          {/* Top-left Labels */}
          {post.labels?.length > 0 && (
            <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 pointer-events-none z-10">
              {post.labels.slice(0, 2).map((label, idx) => (
                <span
                  key={idx}
                  className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-lg border backdrop-blur-md ${getLabelColor(label)}`}
                >
                  {label}
                </span>
              ))}
            </div>
          )}

          {/* Top-right Rating */}
          <div className="absolute top-3 right-3 pointer-events-none z-10">
            <span className="inline-flex items-center gap-1 bg-slate-950/80 backdrop-blur-md px-2.5 py-1 rounded-lg text-[11px] text-amber-300 font-semibold border border-white/10">
              <FiStar className="w-3 h-3 text-amber-400 fill-current" />
              {Number(post.rating || 5.0).toFixed(1)}
            </span>
          </div>
        </div>

        {/* Card Body */}
        <div className="p-5 pb-4 space-y-3">
          <div className="flex items-center flex-wrap gap-2 text-[11px] sm:text-xs text-slate-400">
            {post.category && (
              <span className="text-cyan-400 font-semibold">{post.category}</span>
            )}
            <span>•</span>
            <span className="flex items-center gap-1">
              <FiCalendar className="w-3 h-3 text-slate-500" />
              {formatDate(post.date)}
            </span>
            {post.readTime && (
              <>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <FiClock className="w-3 h-3 text-slate-500" />
                  {post.readTime}
                </span>
              </>
            )}
          </div>

          <h2 className="text-lg sm:text-xl font-bold text-white group-hover:text-cyan-300 transition-colors line-clamp-2 leading-snug">
            {post.title}
          </h2>

          <p className="text-slate-400 text-xs sm:text-sm line-clamp-2 leading-relaxed">
            {post.excerpt}
          </p>
        </div>
      </div>

      {/* Card Footer */}
      <div className="px-5 pb-5 pt-3 border-t border-white/5 space-y-3">
        <div className="flex items-center gap-3 text-[11px] text-slate-400">
          <span className="flex items-center gap-1">
            <FiEye className="w-3.5 h-3.5 text-cyan-400" />
            {formatNumber(post.views || 0)}
          </span>
          <span className="flex items-center gap-1">
            <FiHeart className="w-3.5 h-3.5 text-rose-400" />
            {formatNumber(post.likes || 0)}
          </span>
          <span className="flex items-center gap-1">
            <FiShare2 className="w-3.5 h-3.5 text-purple-400" />
            {formatNumber(post.shares || 0)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <AuthorButton
            author={post.author}
            slug={post.slug}
            onAuthorClick={onAuthorClick}
            onShowTooltip={onShowTooltip}
            onHideTooltip={onHideTooltip}
            showTooltip={showTooltip}
          />

          <Link
            to={`/blog/${post.slug}`}
            onClick={(e) => e.stopPropagation()}
            className="text-cyan-400 hover:text-cyan-300 text-xs sm:text-sm font-semibold transition-colors py-1 px-2 -mr-2 rounded-lg hover:bg-cyan-500/10"
          >
            Baca Selengkapnya
          </Link>
        </div>
      </div>
    </article>
  );
}

function AuthorButton({ author, slug, onAuthorClick, onShowTooltip, onHideTooltip, showTooltip }) {
  return (
    <div className="relative">
      <button
        type="button"
        onClick={(e) => onAuthorClick(e, author)}
        onMouseEnter={() => onShowTooltip(slug)}
        onMouseLeave={onHideTooltip}
        className="flex items-center gap-2 group/author cursor-pointer py-1"
      >
        <div className="w-6 h-6 bg-gradient-to-br from-cyan-600 to-purple-600 rounded-full flex items-center justify-center text-white text-[11px] font-bold">
          {author?.charAt(0) || "A"}
        </div>
        <span className="text-xs text-slate-300 group-hover/author:text-cyan-400 transition-colors truncate max-w-[110px] sm:max-w-[150px]">
          {author}
        </span>
        <FiCheckCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
      </button>

      {showTooltip === slug && (
        <div className="absolute bottom-full left-0 mb-2 px-3 py-2.5 bg-slate-900 border border-emerald-500/30 rounded-xl shadow-xl z-50 min-w-[210px] text-left">
          <div className="flex items-center gap-1.5 text-emerald-400 text-xs font-semibold mb-1">
            <FiCheckCircle className="w-3.5 h-3.5" />
            <span>Author Terverifikasi</span>
          </div>
          <p className="text-slate-300 text-[11px] leading-snug">
            Klik untuk melihat profil lengkap &amp; karya dari {author}.
          </p>
        </div>
      )}
    </div>
  );
}
