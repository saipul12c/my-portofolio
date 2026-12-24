import { useParams, Link, useNavigate, useLocation } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { cleanContent, getLabelColor, formatNumber } from "../utils/blogUtils";
import { useState, useEffect, useRef, useMemo } from "react";
import blogService from "../helpers/BlogService";
import {
  fetchComments,
  addComment,
  getLikeStatus,
  toggleLike,
  getBookmarkStatus,
  toggleBookmark,
  recordView,
  recordShare,
  getUserRating,
  submitRating,
  fetchPostBySlug,
  subscribeToComments
} from "../services/blogSupabase";
import { normalizeAuthorSlug } from "../services/authorProfileService";
import { useMaintenance } from "../../../context/useMaintenance";
import SEO from "../../../components/SEO";
import AdSlot from "../../../components/ads/AdSlot";
import {
  FiArrowLeft,
  FiCalendar,
  FiClock,
  FiEye,
  FiHeart,
  FiStar,
  FiMessageSquare,
  FiShare2,
  FiBookmark,
  FiUser,
  FiTag,
  FiBook,
  FiCheckCircle,
  FiChevronRight,
  FiX,
  FiCopy,
  FiList,
  FiImage,
  FiHome,
  FiZoomIn,
  FiCheck,
  FiChevronDown
} from "react-icons/fi";

function CodeBlock({ children, className }) {
  const [copied, setCopied] = useState(false);
  const codeString = String(children).replace(/\n$/, "");
  const language = className ? className.replace(/language-/, "") : "code";

  const handleCopy = () => {
    navigator.clipboard.writeText(codeString);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative group my-6 rounded-2xl overflow-hidden border border-white/10 bg-slate-950 shadow-xl">
      <div className="flex items-center justify-between px-4 py-2.5 bg-slate-900/90 border-b border-white/10 text-xs text-slate-400 font-mono">
        <span className="uppercase tracking-wider text-cyan-400 font-semibold">{language}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <FiCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-300">Tersalin</span>
            </>
          ) : (
            <>
              <FiCopy className="w-3.5 h-3.5" />
              <span>Salin</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-4 sm:p-5 overflow-x-auto text-sm font-mono text-slate-200 leading-relaxed">
        <code>{children}</code>
      </pre>
    </div>
  );
}

function BlogContentImage({ src, alt, onOpenLightbox, ...props }) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  const isVideo = src && (src.endsWith(".mp4") || src.endsWith(".webm") || src.endsWith(".mov"));
  if (isVideo) {
    return (
      <span className="block my-7 max-w-2xl mx-auto">
        <span className="block relative overflow-hidden rounded-2xl border border-white/10 bg-slate-950 shadow-xl">
          <video
            src={src}
            controls
            playsInline
            preload="metadata"
            className="w-full max-h-[380px] object-cover rounded-2xl"
          />
        </span>
        {alt && (
          <span className="block text-center text-xs text-slate-400 mt-2.5 italic">
            {alt}
          </span>
        )}
      </span>
    );
  }

  return (
    <span className="block my-7 max-w-xl mx-auto group">
      <span
        className="block relative overflow-hidden rounded-2xl border border-white/10 bg-slate-900 shadow-lg cursor-pointer hover:border-cyan-400/50 transition-colors min-h-[160px]"
        onClick={() => onOpenLightbox && onOpenLightbox(src)}
      >
        {!isLoaded && !hasError && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-900 overflow-hidden">
            <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer pointer-events-none" />
            <FiImage className="w-8 h-8 text-cyan-400/30 relative z-10" />
          </div>
        )}

        {hasError && (
          <div className="absolute inset-0 bg-slate-900 flex items-center justify-center text-slate-500 text-xs">
            <FiImage className="w-5 h-5 mr-1.5 opacity-40 text-rose-400/70" />
            Gambar tidak dapat dimuat
          </div>
        )}

        <img
          src={src}
          alt={alt || "Gambar artikel"}
          loading="lazy"
          decoding="async"
          onLoad={() => setIsLoaded(true)}
          onError={() => {
            setHasError(true);
            setIsLoaded(true);
          }}
          className={`w-full max-h-[360px] object-contain sm:object-cover mx-auto transition-all duration-500 group-hover:scale-[1.02] ${
            isLoaded ? "opacity-100" : "opacity-0"
          }`}
          {...props}
        />

        <span className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center pointer-events-none">
          <span className="bg-slate-950/85 text-cyan-300 text-xs font-medium px-3.5 py-1.5 rounded-xl border border-cyan-500/40 flex items-center gap-1.5 shadow-xl">
            <FiZoomIn className="w-3.5 h-3.5" />
            Perbesar gambar
          </span>
        </span>
      </span>
      {alt && (
        <span className="block text-center text-xs text-slate-400 mt-2.5 italic">
          {alt}
        </span>
      )}
    </span>
  );
}

function BlogDetailCover({ post }) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  if (post.coverVideo) {
    return (
      <div className="rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl border border-white/10 bg-slate-900 aspect-video max-h-[480px] w-full">
        <video
          src={post.coverVideo}
          controls
          className="w-full h-full object-cover"
          poster={post.thumbnail}
        />
      </div>
    );
  }

  const imgSrc = post.imageFull || post.thumbnail;
  if (!imgSrc) {
    return (
      <div className="rounded-2xl sm:rounded-3xl overflow-hidden border border-white/10 w-full h-64 sm:h-80 bg-slate-900 flex items-center justify-center text-slate-500">
        <div className="text-center space-y-2">
          <FiImage className="w-10 h-10 mx-auto opacity-40" />
          <p className="text-sm">Tidak ada gambar sampul</p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl border border-white/10 relative bg-slate-900 aspect-[16/9] max-h-[480px] w-full">
      {!isLoaded && !hasError && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-900 overflow-hidden">
          <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer pointer-events-none" />
          <FiImage className="w-12 h-12 text-cyan-400/30 relative z-10" />
        </div>
      )}
      <img
        src={imgSrc}
        alt={post.title}
        loading="eager"
        fetchpriority="high"
        decoding="async"
        onLoad={() => setIsLoaded(true)}
        onError={() => {
          setHasError(true);
          setIsLoaded(true);
        }}
        className={`w-full h-full object-cover transition-opacity duration-700 ${
          isLoaded ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}

function BlogGalleryItem({ img, index, title, onOpenLightbox }) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  return (
    <button
      type="button"
      onClick={() => onOpenLightbox && onOpenLightbox(img)}
      className="group relative overflow-hidden rounded-2xl bg-slate-900 border border-white/10 hover:border-cyan-400/50 transition-all duration-300 cursor-pointer shadow-lg aspect-[4/3] w-full text-left"
    >
      {!isLoaded && !hasError && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-900 overflow-hidden">
          <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer pointer-events-none" />
          <FiImage className="w-7 h-7 text-cyan-400/30 relative z-10" />
        </div>
      )}
      <img
        src={img}
        alt={`${title} - Galeri ${index + 1}`}
        loading={index < 3 ? "eager" : "lazy"}
        fetchpriority={index < 3 ? "high" : "low"}
        decoding="async"
        onLoad={() => setIsLoaded(true)}
        onError={() => {
          setHasError(true);
          setIsLoaded(true);
        }}
        className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ${
          isLoaded ? "opacity-100" : "opacity-0"
        }`}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end justify-center pb-3 pointer-events-none">
        <span className="text-white font-medium text-xs bg-slate-950/80 px-3 py-1.5 rounded-xl border border-white/10 inline-flex items-center gap-1.5">
          <FiZoomIn className="w-3.5 h-3.5 text-cyan-400" />
          Foto {index + 1}
        </span>
      </div>
    </button>
  );
}

function ReadingProgressBar() {
  const barRef = useRef(null);

  useEffect(() => {
    let ticking = false;
    const update = () => {
      const totalHeight = document.documentElement.scrollHeight - window.innerHeight;
      const progress = totalHeight > 0
        ? Math.min(1, Math.max(0, window.scrollY / totalHeight))
        : 0;
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${progress})`;
      }
    };
    const handleScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(() => {
          update();
          ticking = false;
        });
      }
    };
    update();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <div className="fixed top-0 left-0 w-full h-1 z-50 bg-slate-900/70">
      <div
        ref={barRef}
        className="h-full w-full origin-left bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-500"
        style={{ transform: "scaleX(0)" }}
      />
    </div>
  );
}

export default function BlogDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const endRef = useRef(null);

  const [post, setPost] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [likes, setLikes] = useState(0);
  const [views, setViews] = useState(0);
  const [shares, setShares] = useState(0);
  const [rating, setRating] = useState(5.0);
  const [totalRatings, setTotalRatings] = useState(1);
  const [userRating, setUserRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [ratingSuccess, setRatingSuccess] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [lightboxImage, setLightboxImage] = useState(null);
  const [showTOC, setShowTOC] = useState(true);
  const [relatedLimit] = useState(6);

  // Komentar state
  const [comments, setComments] = useState([]);
  const [showCommentForm, setShowCommentForm] = useState(false);
  const [commentName, setCommentName] = useState("");
  const [commentEmail, setCommentEmail] = useState("");
  const [commentMessage, setCommentMessage] = useState("");
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [commentSuccess, setCommentSuccess] = useState(false);
  const { config: maintenanceConfig } = useMaintenance();
  const isCommentsDisabled = Boolean(maintenanceConfig?.readOnlyControls?.blogCommentsDisabled);

  const blogPostingJsonLd = useMemo(() => {
    if (!post) return null;
    const articleTitle = post.metaTitle || post.title;
    const articleDesc = post.metaDescription || post.excerpt || post.summary || post.description || "";
    const articleImage = post.imageFull || post.thumbnail;
    const articleKeywords = Array.isArray(post.keywords) && post.keywords.length > 0
      ? post.keywords
      : (Array.isArray(post.tags) ? post.tags : []);
    return {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: articleTitle,
      description: articleDesc,
      ...(articleImage ? { image: articleImage } : {}),
      ...(post.date ? { datePublished: post.date } : {}),
      ...(post.updatedAt || post.date ? { dateModified: post.updatedAt || post.date } : {}),
      ...(articleKeywords.length > 0 ? { keywords: articleKeywords.join(", ") } : {}),
      author: {
        "@type": "Person",
        name: post.author || "Syaiful Mukmin"
      },
      publisher: {
        "@type": "Person",
        name: "Syaiful Mukmin",
        url: "https://syaiful-mukmin.netlify.app/"
      },
      mainEntityOfPage: {
        "@type": "WebPage",
        "@id": `https://syaiful-mukmin.netlify.app/blog/${post.slug}`
      }
    };
  }, [post]);

  const tableOfContents = useMemo(() => {
    if (!post?.content) return [];
    const raw = cleanContent(post.content);
    const headingRegex = /^(#{2,3})\s+(.+)$/gm;
    const list = [];
    let match;
    while ((match = headingRegex.exec(raw)) !== null) {
      const level = match[1].length;
      const title = match[2].trim();
      const id = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      list.push({ level, title, id });
    }
    return list;
  }, [post?.content]);

  useEffect(() => {
    let ticking = false;
    let currentShow = false;
    const handleScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(() => {
          const shouldShow = window.scrollY > 400;
          if (shouldShow !== currentShow) {
            currentShow = shouldShow;
            setShowScrollTop(shouldShow);
          }
          ticking = false;
        });
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (!lightboxImage) return;
    const handleKey = (e) => {
      if (e.key === "Escape") setLightboxImage(null);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [lightboxImage]);

  const related = useMemo(() => {
    if (!post) return [];
    const posts = blogService.getRelatedPosts(post.slug, relatedLimit || 6) || [];
    return posts.map((r) => ({
      post: r,
      reason: post.relatedPosts?.includes(r.slug) ? "Direkomendasikan" : "Terkait"
    }));
  }, [post, relatedLimit]);

  useEffect(() => {
    document.body.style.overflow = "auto";
    window.scrollTo({ top: 0, behavior: "smooth" });

    fetchPostBySlug(slug)
      .then((p) => {
        if (p) {
          setPost(p);
          setLikes(p.likes || 0);
          setViews(p.views || 0);
          setShares(p.shares || 0);
          setRating(Number(p.rating || 5.0));
          setTotalRatings(p.totalRatings || 1);
        }
        setIsLoading(false);
      })
      .catch(() => {
        setIsLoading(false);
      });

    recordView(slug, 0).then((v) => {
      if (typeof v === "number") {
        setViews(v);
      }
    });

    const curUserRating = getUserRating(slug);
    setUserRating(curUserRating);

    fetchComments(slug).then((cmts) => {
      if (Array.isArray(cmts)) {
        setComments(cmts);
      }
    });

    const unsubComments = subscribeToComments(slug, (newComment) => {
      setComments((prev) => {
        if (prev.some((c) => c.id === newComment.id || (c.name === newComment.name && c.message === newComment.message))) {
          return prev;
        }
        return [newComment, ...prev];
      });
    });

    setIsLiked(getLikeStatus(slug));
    setIsBookmarked(getBookmarkStatus(slug));

    return () => {
      if (typeof unsubComments === "function") unsubComments();
      document.body.style.overflow = "auto";
    };
  }, [slug]);

  useEffect(() => {
    if (!post) return;
    const topicData = {
      name: post.category || (post.tags && post.tags[0]) || "Umum",
      title: post.title,
      timestamp: Date.now()
    };
    localStorage.setItem("saipul_ai_last_topic", JSON.stringify(topicData));
  }, [post]);

  const handleToggleLike = async () => {
    if (!post) return;
    const res = await toggleLike(post.slug, likes);
    setIsLiked(res.isLiked);
    setLikes(res.count);
  };

  const handleToggleBookmark = async () => {
    if (!post) return;
    const res = await toggleBookmark(post.slug);
    setIsBookmarked(res);
  };

  const handleRatingSubmit = async (score) => {
    if (!post) return;
    const res = await submitRating(post.slug, score, rating, totalRatings);
    setUserRating(res.userRating);
    setRating(res.rating);
    setTotalRatings(res.totalRatings);
    setRatingSuccess(true);
    setTimeout(() => setRatingSuccess(false), 3500);
  };

  const handleCommentSubmit = async (e) => {
    e.preventDefault();
    if (isCommentsDisabled) return;
    if (!commentName.trim() || !commentMessage.trim()) return;

    setIsSubmittingComment(true);
    try {
      const newComment = await addComment({
        postSlug: slug,
        name: commentName,
        email: commentEmail,
        message: commentMessage
      });

      setComments((prev) => [newComment, ...prev]);
      setCommentMessage("");
      setCommentSuccess(true);
      setTimeout(() => setCommentSuccess(false), 4000);
    } catch (err) {
      console.error("Gagal menambah komentar:", err);
      alert("Gagal mengirim komentar: " + (err.message || "Silakan coba lagi"));
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    if (location?.state?.scrollToEnd) {
      setTimeout(() => {
        endRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 250);
    }
  }, [location]);

  const handleAuthorClick = (e, author) => {
    e.stopPropagation();
    const authorSlug = normalizeAuthorSlug(author);
    navigate(`/blog/authors/${authorSlug}`, {
      state: { authorName: author }
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0f172a] flex items-center justify-center px-4">
        <div className="text-center p-8 rounded-3xl bg-slate-900/80 border border-white/10">
          <div className="w-11 h-11 border-4 border-cyan-500/20 border-t-cyan-400 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-200 font-medium text-base">Memuat artikel...</p>
          <p className="text-slate-500 text-xs mt-1">Mengambil data terbaru</p>
        </div>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="min-h-screen bg-[#0f172a] flex items-center justify-center px-4">
        <SEO title="Artikel Tidak Ditemukan" noindex={true} />
        <section className="max-w-xl w-full mx-auto text-center">
          <div className="bg-slate-900/90 rounded-3xl p-8 sm:p-12 border border-white/10 shadow-2xl">
            <div className="w-14 h-14 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center mx-auto mb-5">
              <FiBook className="w-6 h-6" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold mb-3 text-white">Artikel Tidak Ditemukan</h1>
            <p className="text-slate-400 mb-8 text-sm sm:text-base">
              Maaf, artikel yang Anda cari tidak tersedia atau telah dipindahkan.
            </p>
            <Link
              to="/blog"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 text-white text-sm font-semibold rounded-xl transition-all"
            >
              <FiArrowLeft className="w-4 h-4" />
              Kembali ke Blog
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const formatReadTime = (time) => {
    if (!time) return "Waktu baca tidak tersedia";
    const num = parseInt(time);
    return isNaN(num) ? time : `${num} menit baca`;
  };

  const formatRelativeTime = (input) => {
    if (!input) return "-";
    const date = new Date(input);
    if (isNaN(date)) return input;
    const now = new Date();
    let diff = Math.floor((now - date) / 1000);

    const units = [
      { name: "tahun", secs: 31536000 },
      { name: "bulan", secs: 2592000 },
      { name: "minggu", secs: 604800 },
      { name: "hari", secs: 86400 },
      { name: "jam", secs: 3600 },
      { name: "menit", secs: 60 },
      { name: "detik", secs: 1 }
    ];

    const isFuture = diff < 0;
    diff = Math.abs(diff);

    for (const u of units) {
      if (diff >= u.secs) {
        const val = Math.floor(diff / u.secs);
        const label = val === 1 ? `satu ${u.name}` : `${val} ${u.name}`;
        return isFuture ? `dalam ${label}` : `${label} lalu`;
      }
    }

    return "baru saja";
  };

  const StatusBadge = ({ status }) => {
    const statusConfig = {
      published: { color: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30", text: "Terbit", icon: FiCheckCircle },
      draft: { color: "bg-amber-500/15 text-amber-300 border-amber-500/30", text: "Draf", icon: FiBook },
      archived: { color: "bg-slate-700/40 text-slate-300 border-slate-600/40", text: "Arsip", icon: FiBookmark }
    };

    const config = statusConfig[status] || statusConfig.published;
    const Icon = config.icon;

    return (
      <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium border ${config.color}`}>
        <Icon className="w-3.5 h-3.5" />
        {config.text}
      </span>
    );
  };

  const handleShare = async () => {
    if (!post) return;
    const nextShares = await recordShare(post.slug, shares);
    setShares(nextShares);

    const shareData = {
      title: post.title,
      text: post.excerpt,
      url: window.location.href
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (err) {
        console.log("Share canceled or error:", err);
      }
    } else {
      navigator.clipboard.writeText(window.location.href);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2500);
    }
  };

  const MarkdownComponents = {
    h1: (props) => (
      <h1 className="text-2xl sm:text-3xl font-bold mt-8 mb-5 text-cyan-300 border-b border-white/10 pb-3" {...props} />
    ),
    h2: (props) => {
      const text = typeof props.children === "string" ? props.children : String(props.children);
      const id = text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      return <h2 id={id} className="scroll-mt-24 text-xl sm:text-2xl font-bold mt-10 mb-4 text-white" {...props} />;
    },
    h3: (props) => {
      const text = typeof props.children === "string" ? props.children : String(props.children);
      const id = text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      return <h3 id={id} className="scroll-mt-24 text-lg sm:text-xl font-bold mt-7 mb-3 text-cyan-300" {...props} />;
    },
    p: (props) => <p className="mb-5 leading-8 text-slate-300" {...props} />,
    strong: (props) => <strong className="font-semibold text-white" {...props} />,
    a: (props) => (
      <a className="text-cyan-400 hover:text-cyan-300 underline underline-offset-4 transition-colors" target="_blank" rel="noopener noreferrer" {...props} />
    ),
    ul: (props) => <ul className="list-disc list-outside pl-5 mb-5 space-y-2 text-slate-300" {...props} />,
    ol: (props) => <ol className="list-decimal list-outside pl-5 mb-5 space-y-2 text-slate-300" {...props} />,
    blockquote: (props) => (
      <blockquote className="border-l-2 border-cyan-400 pl-5 italic bg-slate-950/60 py-4 pr-4 rounded-r-xl my-6 text-slate-200" {...props} />
    ),
    code: ({ inline, className, children, ...props }) =>
      inline ? (
        <code className="bg-slate-800 px-1.5 py-0.5 rounded-md text-cyan-300 text-sm font-mono" {...props}>
          {children}
        </code>
      ) : (
        <CodeBlock className={className} {...props}>
          {children}
        </CodeBlock>
      ),
    img: ({ src, alt, ...props }) => (
      <BlogContentImage src={src} alt={alt} onOpenLightbox={setLightboxImage} {...props} />
    )
  };

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-100 relative">
      {post && (
        <SEO
          title={post.metaTitle || post.title}
          description={post.metaDescription || post.excerpt || post.summary || post.description}
          keywords={
            Array.isArray(post.keywords) && post.keywords.length > 0
              ? post.keywords.join(", ")
              : (Array.isArray(post.tags) && post.tags.length > 0 ? post.tags.join(", ") : undefined)
          }
          image={post.imageFull || post.thumbnail}
          type="article"
          canonicalPath={`/blog/${post.slug}`}
          jsonLd={blogPostingJsonLd}
        />
      )}

      <ReadingProgressBar />

      {showScrollTop && (
        <button
          type="button"
          onClick={scrollToTop}
          aria-label="Kembali ke atas"
          className="fixed bottom-6 right-6 z-40 bg-gradient-to-r from-cyan-500 to-blue-600 text-white p-3 rounded-xl shadow-xl hover:scale-105 transition-transform border border-white/15 cursor-pointer"
        >
          <FiArrowLeft className="w-5 h-5 rotate-90" />
        </button>
      )}

      {/* Editorial Header */}
      <header className="border-b border-white/10 bg-slate-950/40">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-8 pb-8 sm:pt-10 sm:pb-10">
          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs sm:text-sm text-slate-400 mb-6 flex-wrap">
            <Link to="/" className="hover:text-cyan-400 transition-colors inline-flex items-center gap-1.5">
              <FiHome className="w-3.5 h-3.5" />
              <span>Home</span>
            </Link>
            <FiChevronRight className="w-3.5 h-3.5 text-slate-600" />
            <Link to="/blog" className="hover:text-cyan-400 transition-colors inline-flex items-center gap-1.5">
              <FiBook className="w-3.5 h-3.5" />
              <span>Blog</span>
            </Link>
            <FiChevronRight className="w-3.5 h-3.5 text-slate-600" />
            <span className="text-cyan-400 truncate max-w-[220px] sm:max-w-md">{post.title}</span>
          </nav>

          {/* Badges */}
          <div className="flex flex-wrap items-center gap-2 mb-5">
            <StatusBadge status={post.status} />
            {post.category && (
              <span className="bg-purple-500/15 text-purple-300 px-3 py-1 rounded-lg text-xs font-medium border border-purple-500/30 inline-flex items-center gap-1.5">
                <FiTag className="w-3.5 h-3.5" />
                {post.category}
              </span>
            )}
            {post.featured && (
              <span className="bg-amber-500/15 text-amber-300 px-3 py-1 rounded-lg text-xs font-medium border border-amber-500/30 inline-flex items-center gap-1.5">
                <FiStar className="w-3.5 h-3.5 fill-current" />
                Pilihan Editor
              </span>
            )}
            {post.labels?.map((label, idx) => (
              <span key={idx} className={`px-3 py-1 rounded-lg text-xs font-medium border ${getLabelColor(label)}`}>
                {label}
              </span>
            ))}
          </div>

          {/* Title */}
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold mb-6 text-white leading-[1.15] tracking-tight">
            {post.title}
          </h1>

          {/* Author & Metadata */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-5 border-t border-white/10">
            <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs sm:text-sm text-slate-300">
              {post.author && (
                <button
                  type="button"
                  onClick={(e) => handleAuthorClick(e, post.author)}
                  className="flex items-center gap-2.5 group bg-slate-900/80 hover:bg-slate-900 px-3.5 py-2 rounded-xl border border-white/10 hover:border-cyan-400/40 transition-colors cursor-pointer"
                >
                  <div className="w-7 h-7 bg-gradient-to-br from-cyan-500 to-purple-600 rounded-full flex items-center justify-center text-white text-xs font-bold">
                    {post.author.charAt(0)}
                  </div>
                  <span className="font-medium group-hover:text-cyan-400 transition-colors">{post.author}</span>
                  <FiCheckCircle className="w-4 h-4 text-emerald-400" />
                </button>
              )}
              {post.date && (
                <span className="inline-flex items-center gap-1.5 text-slate-400">
                  <FiCalendar className="w-4 h-4 text-cyan-400" />
                  {formatRelativeTime(post.date)}
                </span>
              )}
              {post.readTime && (
                <span className="inline-flex items-center gap-1.5 text-slate-400">
                  <FiClock className="w-4 h-4 text-purple-400" />
                  {formatReadTime(post.readTime)}
                </span>
              )}
            </div>

            {/* Compact Live Metrics */}
            <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <FiEye className="w-4 h-4 text-cyan-400" />
                {formatNumber(views)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FiHeart className="w-4 h-4 text-rose-400" />
                {formatNumber(likes)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FiStar className="w-4 h-4 text-amber-400 fill-current" />
                {Number(rating || 5.0).toFixed(1)} ({totalRatings})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FiMessageSquare className="w-4 h-4 text-blue-400" />
                {comments.length}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Cover Frame */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-8">
        <BlogDetailCover post={post} />
      </div>

      {/* Main 2-Column Reading Workspace */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Main Article Column */}
          <article className="lg:col-span-8 min-w-0 space-y-8">
            {/* Excerpt Callout */}
            {post.excerpt && (
              <div className="bg-slate-900/80 border border-cyan-500/20 rounded-2xl p-5 sm:p-6">
                <p className="text-cyan-100 text-base sm:text-lg leading-relaxed font-medium italic">
                  "{post.excerpt}"
                </p>
              </div>
            )}

            {/* Mobile/Tablet TOC */}
            {tableOfContents.length > 1 && (
              <div className="lg:hidden bg-slate-900/80 rounded-2xl p-5 border border-white/10">
                <button
                  type="button"
                  onClick={() => setShowTOC(!showTOC)}
                  className="w-full flex items-center justify-between text-left cursor-pointer"
                >
                  <span className="flex items-center gap-2 text-cyan-400 font-bold text-sm sm:text-base">
                    <FiList className="w-4 h-4" />
                    Daftar Isi ({tableOfContents.length})
                  </span>
                  <FiChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${showTOC ? "rotate-180" : ""}`} />
                </button>
                {showTOC && (
                  <nav className="mt-4 pt-3 border-t border-white/10 space-y-2 text-sm">
                    {tableOfContents.map((item, idx) => (
                      <a
                        key={idx}
                        href={`#${item.id}`}
                        onClick={(e) => {
                          e.preventDefault();
                          const el = document.getElementById(item.id);
                          if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
                        }}
                        className={`block transition-colors ${
                          item.level === 3
                            ? "pl-5 text-xs text-slate-400 hover:text-cyan-300"
                            : "font-medium text-slate-200 hover:text-cyan-400"
                        }`}
                      >
                        <span className="text-cyan-500 mr-2 font-mono text-xs">{idx + 1}.</span>
                        {item.title}
                      </a>
                    ))}
                  </nav>
                )}
              </div>
            )}

            {/* Markdown Body */}
            <div className="prose prose-invert prose-base sm:prose-lg max-w-none leading-relaxed">
              {post.content ? (
                <div className="bg-slate-900/60 rounded-2xl sm:rounded-3xl p-5 sm:p-8 lg:p-10 border border-white/10">
                  <ReactMarkdown remarkPlugins={[remarkGfm]} components={MarkdownComponents}>
                    {cleanContent(post.content)}
                  </ReactMarkdown>
                  <div ref={endRef} id="scroll-anchor-end" className="w-full h-1" />
                </div>
              ) : (
                <div className="text-center py-12 bg-slate-900/60 rounded-2xl border border-white/10">
                  <FiBook className="w-10 h-10 mx-auto mb-3 text-slate-500" />
                  <p className="text-lg text-slate-400">Konten artikel belum tersedia.</p>
                </div>
              )}
            </div>

            {/* Galeri Gambar */}
            {Array.isArray(post.gallery) && post.gallery.length > 0 && (
              <section className="space-y-5 pt-2">
                <h3 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-3">
                  <span className="w-8 h-8 bg-purple-500/15 border border-purple-500/30 text-purple-400 rounded-xl flex items-center justify-center">
                    <FiImage className="w-4 h-4" />
                  </span>
                  Galeri Foto
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {post.gallery.map((img, i) => (
                    <BlogGalleryItem
                      key={i}
                      img={img}
                      index={i}
                      title={post.title}
                      onOpenLightbox={setLightboxImage}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Tags */}
            {Array.isArray(post.tags) && post.tags.length > 0 && (
              <section className="space-y-3 pt-2">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                  <FiTag className="w-4 h-4 text-cyan-400" />
                  Tag Artikel
                </h3>
                <div className="flex flex-wrap gap-2">
                  {post.tags.map((tag, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => navigate(`/blog?search=${encodeURIComponent(tag)}`)}
                      className="bg-slate-900/80 text-cyan-300 px-3.5 py-2 rounded-xl text-xs sm:text-sm border border-white/10 hover:border-cyan-400/50 transition-colors cursor-pointer font-medium"
                    >
                      #{tag}
                    </button>
                  ))}
                </div>
              </section>
            )}

            <AdSlot placement="blog-article" />

            {/* Profil Penulis */}
            {(post.author || post.authorAvatar || post.authorBio) && (
              <section className="bg-slate-900/80 rounded-2xl sm:rounded-3xl p-6 border border-white/10">
                <div className="flex flex-col sm:flex-row items-start gap-5">
                  <img
                    src={post.authorAvatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(post.author || "A")}&background=0284c7&color=fff&size=128&bold=true`}
                    alt={post.author || "Author"}
                    loading="lazy"
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover ring-2 ring-cyan-500/30 flex-shrink-0"
                  />
                  <div className="flex-1 space-y-2.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-cyan-400">Tentang Penulis</span>
                    </div>
                    {post.author && (
                      <div className="flex items-center gap-2">
                        <h4 className="text-lg sm:text-xl font-bold text-white">{post.author}</h4>
                        <FiCheckCircle className="w-4 h-4 text-emerald-400" />
                      </div>
                    )}
                    {post.authorBio && (
                      <p className="text-slate-300 text-sm leading-relaxed">{post.authorBio}</p>
                    )}
                    <button
                      type="button"
                      onClick={(e) => handleAuthorClick(e, post.author)}
                      className="inline-flex items-center gap-1.5 text-cyan-400 hover:text-cyan-300 text-sm font-medium transition-colors pt-1 cursor-pointer"
                    >
                      <span>Lihat Profil Lengkap</span>
                      <FiChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* Komentar */}
            <section className="space-y-5 pt-2">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <h3 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2.5">
                  <FiMessageSquare className="w-5 h-5 text-cyan-400" />
                  Komentar ({comments.length})
                </h3>
                {!isCommentsDisabled && (
                  <button
                    type="button"
                    onClick={() => setShowCommentForm((prev) => !prev)}
                    className="inline-flex items-center gap-2 text-cyan-300 hover:text-white text-xs sm:text-sm font-semibold bg-cyan-500/10 hover:bg-cyan-500/20 px-4 py-2 rounded-xl border border-cyan-500/30 transition-colors cursor-pointer"
                  >
                    <FiMessageSquare className="w-4 h-4" />
                    {showCommentForm ? "Tutup Form" : "Tulis Komentar"}
                  </button>
                )}
              </div>

              {isCommentsDisabled && (
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-400/30 text-amber-200 text-sm">
                  Kolom komentar baru sedang dalam mode baca-saja selama pemeliharaan sistem.
                </div>
              )}

              {showCommentForm && !isCommentsDisabled && (
                <form onSubmit={handleCommentSubmit} className="bg-slate-900/90 rounded-2xl p-5 sm:p-6 border border-white/10 space-y-4">
                  <h4 className="text-base font-bold text-white">Berikan Tanggapan atau Pertanyaan</h4>

                  {commentSuccess && (
                    <div className="p-3 bg-emerald-500/15 border border-emerald-500/30 rounded-xl text-emerald-300 text-sm flex items-center gap-2">
                      <FiCheckCircle className="w-4 h-4 flex-shrink-0" />
                      Komentar Anda berhasil terkirim.
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                        Nama Anda <span className="text-rose-400">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={commentName}
                        onChange={(e) => setCommentName(e.target.value)}
                        placeholder="Your Name"
                        className="w-full bg-slate-950/80 border border-white/10 rounded-xl px-4 py-2.5 text-slate-200 placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                        Email (Opsional)
                      </label>
                      <input
                        type="email"
                        value={commentEmail}
                        onChange={(e) => setCommentEmail(e.target.value)}
                        placeholder="email@example.com"
                        className="w-full bg-slate-950/80 border border-white/10 rounded-xl px-4 py-2.5 text-slate-200 placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                      Komentar <span className="text-rose-400">*</span>
                    </label>
                    <textarea
                      required
                      rows={4}
                      value={commentMessage}
                      onChange={(e) => setCommentMessage(e.target.value)}
                      placeholder="Tuliskan tanggapan atau pertanyaan Anda..."
                      className="w-full bg-slate-950/80 border border-white/10 rounded-xl px-4 py-2.5 text-slate-200 placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/40 resize-y"
                    />
                  </div>

                  <div className="flex justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setShowCommentForm(false)}
                      className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm transition-colors cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmittingComment}
                      className="px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-semibold text-sm transition-all disabled:opacity-50 cursor-pointer flex items-center gap-2"
                    >
                      {isSubmittingComment ? "Mengirim..." : "Kirim Komentar"}
                    </button>
                  </div>
                </form>
              )}

              {comments.length > 0 ? (
                <div className="space-y-3">
                  {comments.map((c, i) => (
                    <div
                      key={c.id || i}
                      className="bg-slate-900/70 rounded-2xl p-5 border border-white/10"
                    >
                      <div className="flex items-center gap-3 mb-2.5">
                        <div className="w-9 h-9 bg-gradient-to-br from-cyan-600 to-purple-600 rounded-full flex items-center justify-center text-white font-bold text-sm">
                          {(c.name || "U").charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <h4 className="font-semibold text-white text-sm">{c.name}</h4>
                          <p className="text-slate-400 text-xs">
                            {c.date ? formatRelativeTime(c.date) : "Baru saja"}
                          </p>
                        </div>
                      </div>
                      <p className="text-slate-300 text-sm leading-relaxed pl-12 whitespace-pre-wrap">
                        {c.message || ""}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 bg-slate-900/50 rounded-2xl border border-white/10">
                  <FiMessageSquare className="w-7 h-7 mx-auto mb-2 text-slate-500" />
                  <p className="text-slate-400 text-sm mb-3">Belum ada komentar untuk artikel ini.</p>
                  {!isCommentsDisabled && (
                    <button
                      type="button"
                      onClick={() => setShowCommentForm(true)}
                      className="text-cyan-400 hover:text-cyan-300 text-sm font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      Jadilah yang pertama berkomentar
                      <FiChevronRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}
            </section>

            {/* Artikel Terkait */}
            {related.length > 0 && (
              <section className="space-y-5 pt-4">
                <h3 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2.5">
                  <FiBook className="w-5 h-5 text-purple-400" />
                  Artikel Terkait
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {related.map((item) => {
                    const r = item.post;
                    return (
                      <Link
                        key={r.slug}
                        to={`/blog/${r.slug}`}
                        className="group bg-slate-900/80 rounded-2xl p-4 border border-white/10 hover:border-cyan-400/40 transition-colors flex gap-4"
                      >
                        {r.thumbnail && (
                          <div className="w-20 h-20 rounded-xl overflow-hidden flex-shrink-0 bg-slate-800">
                            <img
                              src={r.thumbnail}
                              alt={r.title}
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <span className="text-[11px] font-medium text-cyan-400 block mb-1">{item.reason}</span>
                          <h4 className="font-bold text-white text-sm line-clamp-2 group-hover:text-cyan-300 transition-colors mb-1.5">
                            {r.title}
                          </h4>
                          <div className="flex items-center gap-3 text-xs text-slate-500">
                            {r.readTime && (
                              <span className="inline-flex items-center gap-1">
                                <FiClock className="w-3 h-3" /> {formatReadTime(r.readTime)}
                              </span>
                            )}
                            {r.views && (
                              <span className="inline-flex items-center gap-1">
                                <FiEye className="w-3 h-3" /> {formatNumber(r.views)}
                              </span>
                            )}
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Navigation Footer */}
            <div className="pt-8 border-t border-white/10 flex flex-col sm:flex-row justify-between items-center gap-4">
              <Link
                to="/blog"
                className="inline-flex items-center gap-2.5 text-cyan-300 hover:text-white font-medium bg-slate-900 hover:bg-slate-800 px-5 py-2.5 rounded-xl border border-white/10 transition-colors text-sm"
              >
                <FiArrowLeft className="w-4 h-4" />
                Kembali ke Daftar Blog
              </Link>

              <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-slate-400">
                <span>Diperbarui: {post.updatedAt ? formatRelativeTime(post.updatedAt) : "-"}</span>
                <span>•</span>
                <span>Tingkat: {post.readingLevel || "Umum"}</span>
              </div>
            </div>
          </article>

          {/* Right Sticky Sidebar: Engagement Dock & Desktop TOC */}
          <aside className="lg:col-span-4 lg:sticky lg:top-8 space-y-6">
            {/* Action Dock */}
            <div className="bg-slate-900/85 rounded-2xl p-5 border border-white/10 space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Interaksi Pembaca
              </h3>

              <div className="grid grid-cols-3 lg:grid-cols-1 gap-2.5">
                <button
                  type="button"
                  onClick={handleToggleLike}
                  className={`flex items-center justify-center lg:justify-between gap-2 px-4 py-3 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                    isLiked
                      ? "bg-rose-500/15 text-rose-300 border-rose-500/40"
                      : "bg-slate-950/70 text-slate-300 border-white/10 hover:border-white/25 hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <FiHeart className={`w-4 h-4 ${isLiked ? "fill-current text-rose-400" : "text-rose-400"}`} />
                    <span className="hidden sm:inline">{isLiked ? "Disukai" : "Suka"}</span>
                  </span>
                  <span className="text-xs font-bold">{formatNumber(likes)}</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleBookmark}
                  className={`flex items-center justify-center lg:justify-between gap-2 px-4 py-3 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                    isBookmarked
                      ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
                      : "bg-slate-950/70 text-slate-300 border-white/10 hover:border-white/25 hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <FiBookmark className={`w-4 h-4 ${isBookmarked ? "fill-current text-amber-400" : "text-amber-400"}`} />
                    <span className="hidden sm:inline">{isBookmarked ? "Tersimpan" : "Simpan"}</span>
                  </span>
                  <span className="text-xs text-slate-400 hidden lg:inline">
                    {isBookmarked ? "Aktif" : "Koleksi"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleShare}
                  className={`flex items-center justify-center lg:justify-between gap-2 px-4 py-3 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                    shareCopied
                      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                      : "bg-slate-950/70 text-slate-300 border-white/10 hover:border-white/25 hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {shareCopied ? (
                      <FiCheck className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <FiShare2 className="w-4 h-4 text-purple-400" />
                    )}
                    <span className="hidden sm:inline">{shareCopied ? "Tersalin" : "Bagikan"}</span>
                  </span>
                  <span className="text-xs font-bold">{formatNumber(shares)}</span>
                </button>
              </div>

              {/* Star Rating Widget */}
              <div className="pt-4 border-t border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-300">Beri Nilai Artikel</span>
                  <span className="text-xs font-bold text-amber-300">
                    {(hoverRating || userRating || rating).toFixed(1)} / 5.0
                  </span>
                </div>
                <div className="flex items-center justify-between bg-slate-950/70 px-3 py-2.5 rounded-xl border border-white/10">
                  {[1, 2, 3, 4, 5].map((star) => {
                    const isFilled = (hoverRating || userRating) >= star;
                    return (
                      <button
                        key={star}
                        type="button"
                        onMouseEnter={() => setHoverRating(star)}
                        onMouseLeave={() => setHoverRating(0)}
                        onClick={() => handleRatingSubmit(star)}
                        title={`Beri ${star} Bintang`}
                        className="p-1 hover:scale-110 transition-transform cursor-pointer focus:outline-none"
                      >
                        <FiStar
                          className={`w-5 h-5 transition-colors ${
                            isFilled ? "text-amber-400 fill-amber-400" : "text-slate-600 hover:text-amber-300"
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
                {ratingSuccess && (
                  <p className="text-xs text-emerald-400 flex items-center gap-1.5">
                    <FiCheckCircle className="w-3.5 h-3.5" />
                    Rating berhasil disimpan.
                  </p>
                )}
              </div>
            </div>

            {/* Desktop Table of Contents */}
            {tableOfContents.length > 1 && (
              <div className="hidden lg:block bg-slate-900/85 rounded-2xl p-5 border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-cyan-400">
                    <FiList className="w-4 h-4" />
                    Daftar Isi
                  </span>
                  <span className="text-xs text-slate-500">{tableOfContents.length} bagian</span>
                </div>
                <nav className="space-y-2 text-sm max-h-[45vh] overflow-y-auto pr-1">
                  {tableOfContents.map((item, idx) => (
                    <a
                      key={idx}
                      href={`#${item.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        const el = document.getElementById(item.id);
                        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
                      }}
                      className={`block py-1 transition-colors ${
                        item.level === 3
                          ? "pl-4 text-xs text-slate-400 hover:text-cyan-300"
                          : "font-medium text-slate-300 hover:text-cyan-400"
                      }`}
                    >
                      <span className="text-cyan-500/80 mr-1.5 font-mono text-xs">{idx + 1}.</span>
                      {item.title}
                    </a>
                  ))}
                </nav>
              </div>
            )}
          </aside>
        </div>
      </div>

      {/* Lightbox Modal */}
      {lightboxImage && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[100] bg-slate-950/95 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => setLightboxImage(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            aria-label="Tutup pratinjau"
            className="absolute top-6 right-6 w-11 h-11 bg-slate-900 hover:bg-slate-800 rounded-xl flex items-center justify-center text-white border border-white/15 shadow-2xl transition-colors cursor-pointer"
          >
            <FiX className="w-5 h-5" />
          </button>
          <img
            src={lightboxImage}
            alt="Tampilan penuh"
            className="max-w-full max-h-[90vh] object-contain rounded-2xl shadow-2xl border border-white/10"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
