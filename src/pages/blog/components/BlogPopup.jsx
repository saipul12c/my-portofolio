import { Link, useNavigate } from "react-router-dom";
import {
  FiX,
  FiCheckCircle,
  FiShare2,
  FiCalendar,
  FiClock,
  FiImage,
  FiArrowRight,
  FiEye,
  FiHeart,
  FiStar,
  FiCheck
} from "react-icons/fi";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useState, useEffect, useMemo } from "react";
import {
  getLabelColor,
  getTagColor,
  cleanContent,
  formatNumber,
  formatDate
} from "../utils/blogUtils";
import { recordShare } from "../services/blogSupabase";

export default function BlogPopup({
  selectedPost,
  onClosePopup,
  onAuthorClick,
  onShowTooltip,
  onHideTooltip,
  showTooltip
}) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        onClosePopup();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "auto";
    };
  }, [onClosePopup]);

  useEffect(() => {
    if (selectedPost) {
      const topicData = {
        name: selectedPost.category || (selectedPost.tags && selectedPost.tags[0]) || "Umum",
        title: selectedPost.title,
        timestamp: Date.now()
      };
      localStorage.setItem("saipul_ai_last_topic", JSON.stringify(topicData));
    }
  }, [selectedPost]);

  if (!selectedPost) return null;

  const handleAuthorClickWithOverflowReset = (e, author) => {
    document.body.style.overflow = "auto";
    if (typeof onAuthorClick === "function") onAuthorClick(e, author);
  };

  return (
    <div
      onClick={onClosePopup}
      role="dialog"
      aria-modal="true"
      aria-labelledby="blog-popup-title"
      className="fixed inset-0 bg-slate-950/85 backdrop-blur-md flex items-center justify-center z-50 p-3 sm:p-6 animate-fadeIn"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        data-popup-slug={selectedPost?.slug}
        className="relative bg-slate-900 rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-4xl max-h-[92vh] overflow-hidden flex flex-col border border-white/10"
      >
        <PopupCoverHeader
          post={selectedPost}
          onClose={onClosePopup}
          onAuthorClick={handleAuthorClickWithOverflowReset}
          onShowTooltip={onShowTooltip}
          onHideTooltip={onHideTooltip}
          showTooltip={showTooltip}
        />

        <div className="p-5 sm:p-7 overflow-y-auto flex-grow space-y-6">
          <StatsBar post={selectedPost} />

          {selectedPost.excerpt && (
            <div className="bg-slate-950/70 border border-cyan-500/20 rounded-2xl p-4 sm:p-5 text-slate-200 text-sm sm:text-base leading-relaxed">
              <p className="font-medium italic">"{selectedPost.excerpt}"</p>
            </div>
          )}

          <ContentPreview post={selectedPost} onClosePopup={onClosePopup} />

          {selectedPost.tags && selectedPost.tags.length > 0 && (
            <TagsSection tags={selectedPost.tags} onClosePopup={onClosePopup} />
          )}
        </div>

        <PopupFooter post={selectedPost} onClosePopup={onClosePopup} />
      </div>
    </div>
  );
}

function PopupCoverHeader({ post, onClose, onAuthorClick, onShowTooltip, onHideTooltip, showTooltip }) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  const imgSrc = post.imageFull || post.thumbnail;

  return (
    <div className="relative h-56 sm:h-64 md:h-72 flex-shrink-0 bg-slate-950 overflow-hidden">
      {!isLoaded && !hasError && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-900 overflow-hidden">
          <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer pointer-events-none" />
          <FiImage className="w-10 h-10 text-cyan-400/30 relative z-10" />
        </div>
      )}

      {imgSrc ? (
        <img
          src={imgSrc}
          alt={post.title}
          loading="eager"
          decoding="async"
          onLoad={() => setIsLoaded(true)}
          onError={() => {
            setHasError(true);
            setIsLoaded(true);
          }}
          className={`w-full h-full object-cover transition-opacity duration-500 ${
            isLoaded ? "opacity-100" : "opacity-0"
          }`}
        />
      ) : (
        <div className="w-full h-full bg-slate-900 flex items-center justify-center text-slate-600">
          <FiImage className="w-12 h-12 opacity-40" />
        </div>
      )}

      <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-950/60 to-black/30 pointer-events-none" />

      <div className="absolute top-4 left-4 right-4 flex items-center justify-between z-10">
        <div className="flex flex-wrap gap-2">
          {post.category && (
            <span className="px-3 py-1 rounded-lg bg-cyan-500 text-slate-950 text-xs font-bold">
              {post.category}
            </span>
          )}
          {post.labels?.map((label, idx) => (
            <span
              key={idx}
              className={`text-[11px] px-2.5 py-1 rounded-lg backdrop-blur-md border font-semibold ${getLabelColor(label)}`}
            >
              {label}
            </span>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup popup"
          className="w-9 h-9 sm:w-10 sm:h-10 bg-slate-950/75 hover:bg-slate-950 backdrop-blur-md rounded-xl flex items-center justify-center text-slate-200 hover:text-white transition-colors border border-white/15 cursor-pointer"
        >
          <FiX className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>
      </div>

      <div className="absolute bottom-4 sm:bottom-5 left-4 sm:left-6 right-4 sm:right-6 z-10">
        <h2
          id="blog-popup-title"
          className="text-xl sm:text-2xl md:text-3xl font-extrabold text-white mb-2.5 leading-snug line-clamp-2"
        >
          {post.title}
        </h2>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs sm:text-sm text-slate-300">
          <div className="relative">
            <button
              type="button"
              onClick={(e) => onAuthorClick(e, post.author)}
              onMouseEnter={() => onShowTooltip("popup-" + post.slug)}
              onMouseLeave={onHideTooltip}
              className="flex items-center gap-1.5 bg-slate-950/70 backdrop-blur-md px-3 py-1 rounded-lg border border-white/10 hover:border-cyan-400/50 transition-colors text-white font-medium cursor-pointer"
            >
              <div className="w-4 h-4 rounded-full bg-gradient-to-br from-cyan-500 to-purple-500 flex items-center justify-center text-[10px] font-bold">
                {post.author?.charAt(0) || "A"}
              </div>
              <span className="hover:text-cyan-300 transition-colors">{post.author}</span>
              <FiCheckCircle className="w-3 h-3 text-emerald-400" />
            </button>

            {showTooltip === "popup-" + post.slug && (
              <div className="absolute bottom-full left-0 mb-2 px-3 py-2 bg-slate-900 border border-emerald-500/30 rounded-xl shadow-xl z-50 min-w-[200px] text-left">
                <div className="flex items-center gap-1.5 text-emerald-400 text-xs font-semibold mb-1">
                  <FiCheckCircle className="w-3 h-3" />
                  <span>Author Terverifikasi</span>
                </div>
                <p className="text-slate-300 text-[11px] leading-tight">
                  Konten dari {post.author} terverifikasi dan terjamin kualitasnya.
                </p>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 bg-slate-950/70 backdrop-blur-md px-3 py-1 rounded-lg border border-white/10 text-slate-300">
            <FiCalendar className="w-3.5 h-3.5 text-cyan-400" />
            <span>{formatDate(post.date)}</span>
          </div>

          {post.readTime && (
            <div className="flex items-center gap-1.5 bg-slate-950/70 backdrop-blur-md px-3 py-1 rounded-lg border border-white/10 text-slate-300">
              <FiClock className="w-3.5 h-3.5 text-purple-400" />
              <span>{post.readTime}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatsBar({ post }) {
  const stats = [
    { icon: FiEye, label: "Dilihat", value: formatNumber(post.views || 0), color: "text-cyan-400" },
    { icon: FiHeart, label: "Disukai", value: formatNumber(post.likes || 0), color: "text-rose-400" },
    { icon: FiShare2, label: "Dibagikan", value: formatNumber(post.shares || 0), color: "text-purple-400" },
    { icon: FiStar, label: "Rating", value: Number(post.rating || 5.0).toFixed(1), color: "text-amber-400" }
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 p-3 bg-slate-950/60 rounded-2xl border border-white/10">
      {stats.map((s, idx) => {
        const Icon = s.icon;
        return (
          <div key={idx} className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-900/70">
            <Icon className={`w-4 h-4 sm:w-5 sm:h-5 ${s.color} flex-shrink-0`} />
            <div className="min-w-0">
              <span className="text-xs sm:text-sm font-bold text-white block leading-tight truncate">
                {s.value}
              </span>
              <span className="text-[11px] text-slate-400 block truncate">{s.label}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ContentPreview({ post, onClosePopup }) {
  const navigate = useNavigate();

  const cleanSnippet = useMemo(() => {
    if (!post?.content) return "";
    const raw = cleanContent(post.content);
    const paragraphs = raw.split(/\n\n+/).filter(Boolean);
    return paragraphs.slice(0, 2).join("\n\n");
  }, [post?.content]);

  const handleOpenFull = () => {
    document.body.style.overflow = "auto";
    if (typeof onClosePopup === "function") onClosePopup();
    navigate(`/blog/${post.slug}`);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between pb-2 border-b border-white/10">
        <h3 className="text-sm sm:text-base font-bold text-white">Cuplikan Artikel</h3>
        <span className="text-xs text-slate-400">Pratinjau Cepat</span>
      </div>

      <div className="relative bg-slate-950/60 rounded-2xl p-4 sm:p-5 border border-white/5 overflow-hidden">
        <div className="text-slate-300 text-xs sm:text-sm leading-relaxed prose prose-invert max-w-none">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{cleanSnippet}</ReactMarkdown>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-950 via-slate-950/80 to-transparent pointer-events-none" />
      </div>

      <div className="text-center pt-1">
        <button
          type="button"
          onClick={handleOpenFull}
          className="text-xs text-cyan-400 hover:text-cyan-300 font-semibold inline-flex items-center gap-1.5 hover:underline cursor-pointer"
        >
          <span>Lanjutkan membaca artikel lengkap</span>
          <FiArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

function TagsSection({ tags, onClosePopup }) {
  const navigate = useNavigate();

  const handleTagClick = (tag) => {
    document.body.style.overflow = "auto";
    if (typeof onClosePopup === "function") onClosePopup();
    navigate(`/blog?search=${encodeURIComponent(tag)}`);
  };

  return (
    <div className="pt-4 border-t border-white/10">
      <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2.5">
        Tag Terkait
      </h4>
      <div className="flex flex-wrap gap-2">
        {tags.map((tag, i) => (
          <button
            key={i}
            type="button"
            onClick={() => handleTagClick(tag)}
            className={`text-xs px-3 py-1 rounded-lg border font-medium transition-transform duration-200 hover:scale-105 cursor-pointer ${getTagColor(tag, i)}`}
          >
            #{tag}
          </button>
        ))}
      </div>
    </div>
  );
}

function PopupFooter({ post, onClosePopup }) {
  const [copied, setCopied] = useState(false);
  const [shares, setShares] = useState(post?.shares || 0);

  const handleShare = async () => {
    const nextShares = await recordShare(post.slug, shares);
    setShares(nextShares);

    const shareUrl = `${window.location.origin}/blog/${post.slug}`;
    const shareData = {
      title: post.title,
      text: post.excerpt,
      url: shareUrl
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (err) {
        console.log("Share canceled:", err);
      }
    } else {
      try {
        await navigator.clipboard.writeText(shareUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch (err) {
        console.error("Clipboard copy failed:", err);
      }
    }
  };

  const handleReadFull = () => {
    document.body.style.overflow = "auto";
    if (typeof onClosePopup === "function") onClosePopup();
  };

  return (
    <div className="p-4 sm:p-5 bg-slate-950/90 border-t border-white/10 flex items-center justify-between gap-3 sm:gap-4 flex-shrink-0">
      <button
        type="button"
        onClick={handleShare}
        className={`px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl border text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2 cursor-pointer ${
          copied
            ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
            : "bg-slate-900 border-white/10 text-slate-300 hover:text-white hover:border-white/25"
        }`}
      >
        {copied ? (
          <FiCheck className="w-4 h-4 text-emerald-400" />
        ) : (
          <FiShare2 className="w-4 h-4 text-purple-400" />
        )}
        <span>{copied ? "Tautan Disalin" : `Bagikan (${formatNumber(shares)})`}</span>
      </button>

      <Link
        to={`/blog/${post.slug}`}
        onClick={handleReadFull}
        className="flex-1 max-w-sm bg-gradient-to-r from-cyan-500 via-blue-600 to-purple-600 hover:from-cyan-400 hover:to-purple-500 text-white font-bold py-2.5 sm:py-3 px-5 sm:px-6 rounded-xl text-center text-xs sm:text-sm transition-all flex items-center justify-center gap-2 group cursor-pointer shadow-lg shadow-cyan-500/20"
      >
        <span>Baca Artikel Lengkap</span>
        <FiArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
      </Link>
    </div>
  );
}
