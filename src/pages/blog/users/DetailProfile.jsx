import { useState, useEffect, useMemo } from "react";
import { useParams, useLocation, Link, useNavigate } from "react-router-dom";
import { fetchAllPosts } from "../services/blogSupabase";
import { getAuthorProfile, normalizeAuthorSlug } from "../services/authorProfileService";
import SEO from "../../../components/SEO";
import {
  FiArrowLeft,
  FiCalendar,
  FiBook,
  FiEye,
  FiHeart,
  FiStar,
  FiMessageSquare,
  FiShare2,
  FiMail,
  FiGlobe,
  FiAward,
  FiCheckCircle,
  FiInstagram,
  FiLinkedin,
  FiGithub,
  FiUser,
  FiClock,
  FiTrendingUp,
  FiBookOpen,
  FiMapPin,
  FiBriefcase,
  FiSearch,
  FiExternalLink,
  FiCamera,
  FiImage,
  FiLayers,
  FiFileText,
  FiCheck,
  FiX,
  FiCompass,
  FiTag,
  FiArrowRight
} from "react-icons/fi";

function ShimmerImage({ src, alt, className = "", containerClassName = "", priority = false, fallbackText = "IMG" }) {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);

  return (
    <div className={`relative overflow-hidden bg-slate-800 ${containerClassName}`}>
      {!loaded && !error && (
        <div className="absolute inset-0 bg-slate-800 animate-shimmer" />
      )}

      {error ? (
        <div className="w-full h-full min-h-[140px] flex items-center justify-center bg-slate-800/80 text-slate-400 text-xs font-medium px-3 text-center">
          {fallbackText}
        </div>
      ) : (
        <img
          src={src}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          {...(priority ? { fetchpriority: "high" } : {})}
          onLoad={() => setLoaded(true)}
          onError={() => setError(true)}
          className={`w-full h-full object-cover transition-all duration-500 ${
            loaded ? "opacity-100 scale-100" : "opacity-0 scale-105"
          } ${className}`}
        />
      )}
    </div>
  );
}

export default function DetailProfile() {
  const { slug } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [authorData, setAuthorData] = useState(null);
  const [authorPosts, setAuthorPosts] = useState([]);
  const [activeTab, setActiveTab] = useState("articles");
  const [isLoading, setIsLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [showContactModal, setShowContactModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  const authorNameFromSlug = slug
    ? slug.replace(/-/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())
    : null;
  const authorName = location.state?.authorName || authorNameFromSlug;

  const generateSocialLinks = (name) => {
    const username = (name || "creator").toLowerCase().replace(/\s+/g, "");
    return {
      twitter: `https://twitter.com/${username}`,
      instagram: `https://instagram.com/${username}`,
      linkedin: `https://linkedin.com/in/${username}`,
      github: `https://github.com/${username}`,
      website: `https://${username}.com`
    };
  };

  const handleShareProfile = () => {
    const profileUrl = window.location.href;
    navigator.clipboard.writeText(profileUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  useEffect(() => {
    document.body.style.overflow = "auto";
    return () => {
      document.body.style.overflow = "auto";
    };
  }, []);

  useEffect(() => {
    if (!showContactModal) return;
    const handleKey = (e) => {
      if (e.key === "Escape") setShowContactModal(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [showContactModal]);

  useEffect(() => {
    if (authorName) {
      setIsLoading(true);
      fetchAllPosts()
        .then((allPosts) => {
          const customProfile = getAuthorProfile(slug || authorName);
          const targetSlug = normalizeAuthorSlug(customProfile?.slug || customProfile?.name || slug || authorName);
          const authorBlogs = (Array.isArray(allPosts) ? allPosts : []).filter((blog) => {
            if (!blog.author) return false;
            const postAuthorSlug = normalizeAuthorSlug(blog.author);
            return (
              (targetSlug && postAuthorSlug === targetSlug) ||
              blog.author.toLowerCase().trim() === authorName.toLowerCase().trim() ||
              (customProfile?.name && blog.author.toLowerCase().trim() === customProfile.name.toLowerCase().trim())
            );
          });

          const firstBlog = authorBlogs[0] || {};
          const fallbackSocials = generateSocialLinks(authorName);

          const finalSocials = customProfile?.socialLinks
            ? {
                twitter: customProfile.socialLinks.twitter || fallbackSocials.twitter,
                instagram: customProfile.socialLinks.instagram || fallbackSocials.instagram,
                linkedin: customProfile.socialLinks.linkedin || fallbackSocials.linkedin,
                github: customProfile.socialLinks.github || fallbackSocials.github,
                website: customProfile.socialLinks.website || fallbackSocials.website
              }
            : fallbackSocials;

          setAuthorData({
            name: customProfile?.name || firstBlog.author || authorName,
            avatar:
              customProfile?.avatar ||
              firstBlog.authorAvatar ||
              `https://ui-avatars.com/api/?name=${encodeURIComponent(authorName)}&background=0284c7&color=fff&size=256&bold=true`,
            bio:
              customProfile?.bio ||
              firstBlog.authorBio ||
              `Penulis berdedikasi di bidang ${firstBlog.category || "Teknologi & Kreatif"}, aktif membagikan panduan, opini mendalam, serta karya visual dan inovasi digital.`,
            joinDate: firstBlog.date || "2024-01-01",
            expertise: customProfile?.expertise || firstBlog.category || "Teknologi & Kreatif",
            location: customProfile?.location || "Indonesia",
            company: customProfile?.company || "Creator & Tech Enthusiast",
            email: customProfile?.email || "kontak@portofolio.id",
            verified: customProfile ? customProfile.verified !== false : true,
            socialLinks: finalSocials
          });

          setAuthorPosts(authorBlogs);
          setIsLoading(false);
        })
        .catch(() => {
          setIsLoading(false);
        });
    }

    const handleProfileUpdated = (e) => {
      const updated = e.detail;
      const updatedSlug = normalizeAuthorSlug(updated?.slug || updated?.name);
      const currentSlug = normalizeAuthorSlug(slug || authorName);
      if (
        updated &&
        ((currentSlug && updatedSlug === currentSlug) ||
          updated.name?.toLowerCase().trim() === authorName?.toLowerCase().trim())
      ) {
        setAuthorData((prev) =>
          prev
            ? {
                ...prev,
                name: updated.name,
                avatar: updated.avatar || prev.avatar,
                bio: updated.bio || prev.bio,
                expertise: updated.expertise || prev.expertise,
                location: updated.location || prev.location,
                company: updated.company || prev.company,
                email: updated.email || prev.email,
                verified: updated.verified !== false,
                socialLinks: { ...prev.socialLinks, ...(updated.socialLinks || {}) }
              }
            : prev
        );
      }
    };

    window.addEventListener("author_profile_updated", handleProfileUpdated);
    return () => window.removeEventListener("author_profile_updated", handleProfileUpdated);
  }, [authorName, slug]);

  const authorStats = useMemo(() => {
    const stats = authorPosts.reduce(
      (acc, post) => ({
        totalViews: acc.totalViews + (post.views || 0),
        totalLikes: acc.totalLikes + (post.likes || 0),
        totalPosts: acc.totalPosts + 1,
        totalComments: acc.totalComments + (post.commentCount || 0),
        sumRating: acc.sumRating + (post.rating || 0)
      }),
      {
        totalViews: 0,
        totalLikes: 0,
        totalPosts: 0,
        totalComments: 0,
        sumRating: 0
      }
    );

    const avgRating = stats.totalPosts > 0 ? (stats.sumRating / stats.totalPosts).toFixed(1) : "5.0";
    const qualityPercent = stats.totalPosts > 0 ? ((Number(avgRating) / 5) * 100).toFixed(1) : "0.0";
    return { ...stats, avgRating, qualityPercent };
  }, [authorPosts]);

  const formatNumber = (num) => {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + "M";
    if (num >= 1000) return (num / 1000).toFixed(1) + "k";
    return num || 0;
  };

  const categories = useMemo(() => {
    const set = new Set();
    authorPosts.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return ["all", ...Array.from(set)];
  }, [authorPosts]);

  const filteredPosts = useMemo(() => {
    return authorPosts.filter((post) => {
      const matchQuery =
        !searchQuery ||
        post.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        post.excerpt?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        post.category?.toLowerCase().includes(searchQuery.toLowerCase());

      const matchCat = selectedCategory === "all" || post.category === selectedCategory;
      return matchQuery && matchCat;
    });
  }, [authorPosts, searchQuery, selectedCategory]);

  const popularPosts = useMemo(() => {
    return [...authorPosts].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 6);
  }, [authorPosts]);

  const getLabelColor = (label) => {
    switch (label) {
      case "Baru":
        return "bg-emerald-500/20 border-emerald-500/40 text-emerald-300";
      case "Rekomendasi":
        return "bg-cyan-500/20 border-cyan-500/40 text-cyan-300";
      case "Hot":
        return "bg-amber-500/20 border-amber-500/40 text-amber-300";
      case "Premium":
        return "bg-purple-500/20 border-purple-500/40 text-purple-300";
      default:
        return "bg-slate-700/50 border-slate-600/50 text-slate-300";
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0f172a] flex items-center justify-center px-4">
        <div className="text-center p-8 bg-slate-900/80 rounded-3xl border border-white/10 shadow-2xl">
          <div className="w-12 h-12 mx-auto mb-4 rounded-full border-2 border-cyan-500/20 border-t-cyan-400 animate-spin" />
          <p className="text-slate-200 font-medium">Memuat profil penulis...</p>
          <span className="text-xs text-slate-500 mt-1 block">Menyiapkan karya &amp; integrasi portofolio</span>
        </div>
      </div>
    );
  }

  if (!authorName || !authorData) {
    return (
      <div className="min-h-screen bg-[#0f172a] flex items-center justify-center p-4">
        <SEO title="Penulis Tidak Ditemukan" noindex={true} />
        <div className="text-center text-white max-w-md mx-auto p-8 bg-slate-900/90 rounded-3xl border border-white/10 shadow-2xl">
          <div className="w-14 h-14 bg-rose-500/10 text-rose-400 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-rose-500/20">
            <FiUser className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold mb-2">Penulis Tidak Ditemukan</h1>
          <p className="text-slate-400 text-sm mb-6">
            Profil penulis "{authorName || slug}" belum terdaftar atau belum mempublikasikan artikel.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="bg-slate-800 hover:bg-slate-700 text-white px-5 py-2.5 rounded-xl transition-colors text-sm font-medium border border-white/10 flex items-center justify-center gap-2 cursor-pointer"
            >
              <FiArrowLeft className="w-4 h-4" />
              Kembali
            </button>
            <Link
              to="/blog"
              className="bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white px-5 py-2.5 rounded-xl transition-all text-sm font-medium flex items-center justify-center gap-2"
            >
              <FiBookOpen className="w-4 h-4" />
              Katalog Blog
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-100 selection:bg-cyan-500/30 selection:text-cyan-200">
      <SEO
        title={`${authorData?.name || "Profil Penulis"} - Blog`}
        description={
          authorData?.bio ||
          `Artikel dan profil penulis ${authorData?.name || ""} di Blog Muhammad Syaiful Mukmin.`
        }
        type="profile"
        canonicalPath={`/blog/authors/${slug}`}
      />

      {/* Sticky Top Navigation */}
      <header className="border-b border-white/10 bg-slate-950/85 backdrop-blur-xl sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 text-slate-300 hover:text-white transition-colors bg-slate-900 hover:bg-slate-800 px-3.5 py-2 rounded-xl border border-white/10 text-xs sm:text-sm font-medium cursor-pointer"
          >
            <FiArrowLeft className="w-4 h-4" />
            <span>Kembali</span>
          </button>

          <nav aria-label="Navigasi portofolio" className="flex items-center gap-2 sm:gap-2.5">
            <Link
              to="/photography"
              className="hidden md:flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-cyan-400 bg-slate-900/70 px-3 py-2 rounded-xl border border-white/10 transition-colors"
            >
              <FiCamera className="w-3.5 h-3.5" />
              Fotografi
            </Link>
            <Link
              to="/gallery"
              className="hidden md:flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-purple-400 bg-slate-900/70 px-3 py-2 rounded-xl border border-white/10 transition-colors"
            >
              <FiImage className="w-3.5 h-3.5" />
              Galeri
            </Link>
            <Link
              to="/projek"
              className="hidden md:flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-emerald-400 bg-slate-900/70 px-3 py-2 rounded-xl border border-white/10 transition-colors"
            >
              <FiLayers className="w-3.5 h-3.5" />
              Proyek
            </Link>
            <Link
              to="/blog"
              className="flex items-center gap-1.5 text-xs font-semibold text-cyan-300 bg-cyan-500/15 hover:bg-cyan-500/25 px-3.5 py-2 rounded-xl border border-cyan-500/30 transition-colors"
            >
              <FiBookOpen className="w-3.5 h-3.5" />
              Semua Blog
            </Link>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
        {/* HERO PROFILE DOSSIER */}
        <section className="relative rounded-3xl overflow-hidden border border-white/10 bg-slate-900/80 shadow-2xl">
          {/* Editorial Cover Gradient */}
          <div className="relative h-36 sm:h-48 w-full bg-gradient-to-r from-cyan-950/80 via-slate-900 to-purple-950/80 overflow-hidden border-b border-white/10">
            <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-transparent to-transparent" />
          </div>

          {/* Core Identity */}
          <div className="relative px-5 sm:px-8 pb-8 -mt-16 sm:-mt-20">
            <div className="flex flex-col lg:flex-row items-center lg:items-end justify-between gap-6">
              {/* Avatar + Name */}
              <div className="flex flex-col sm:flex-row items-center sm:items-end gap-5 text-center sm:text-left">
                <div className="relative shrink-0">
                  <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-3xl overflow-hidden border-4 border-slate-900 bg-slate-950 shadow-2xl ring-1 ring-white/15">
                    <ShimmerImage
                      src={authorData.avatar}
                      alt={authorData.name}
                      priority={true}
                      containerClassName="w-full h-full"
                      fallbackText={authorData.name?.charAt(0) || "A"}
                    />
                  </div>
                  {authorData.verified && (
                    <div
                      className="absolute -bottom-1 -right-1 bg-gradient-to-tr from-cyan-500 to-blue-600 rounded-xl p-1.5 border-2 border-slate-900 shadow-lg text-white"
                      title="Penulis Terverifikasi"
                    >
                      <FiCheckCircle className="w-4 h-4" />
                    </div>
                  )}
                </div>

                <div className="space-y-1.5 pb-1">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                    <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                      {authorData.name}
                    </h1>
                    {authorData.verified && (
                      <span className="inline-flex items-center gap-1 bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 text-xs px-2.5 py-0.5 rounded-lg font-medium">
                        <FiCheck className="w-3.5 h-3.5" />
                        Terverifikasi
                      </span>
                    )}
                  </div>

                  <p className="text-sm text-cyan-400 font-medium flex items-center justify-center sm:justify-start gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5">
                      <FiBriefcase className="w-3.5 h-3.5" />
                      {authorData.expertise}
                    </span>
                    <span className="text-slate-600">•</span>
                    <span className="text-slate-300">{authorData.company}</span>
                  </p>

                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 text-xs text-slate-400 pt-1">
                    <span className="flex items-center gap-1.5">
                      <FiMapPin className="w-3.5 h-3.5 text-slate-500" />
                      {authorData.location}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <FiCalendar className="w-3.5 h-3.5 text-slate-500" />
                      Bergabung{" "}
                      {new Date(authorData.joinDate).toLocaleDateString("id-ID", {
                        month: "short",
                        year: "numeric"
                      })}
                    </span>
                  </div>
                </div>
              </div>

              {/* Actions & Socials */}
              <div className="flex flex-wrap items-center justify-center gap-2.5 w-full lg:w-auto">
                <button
                  type="button"
                  onClick={() => setShowContactModal(true)}
                  className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-semibold text-sm transition-all shadow-lg shadow-cyan-500/20 cursor-pointer"
                >
                  <FiMail className="w-4 h-4" />
                  <span>Hubungi Penulis</span>
                </button>

                <button
                  type="button"
                  onClick={handleShareProfile}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-950/80 hover:bg-slate-800 text-slate-200 border border-white/10 text-sm font-medium transition-colors cursor-pointer"
                  title="Bagikan Tautan Profil"
                >
                  {copied ? (
                    <>
                      <FiCheck className="w-4 h-4 text-emerald-400" />
                      <span className="text-emerald-400 text-xs">Tersalin</span>
                    </>
                  ) : (
                    <>
                      <FiShare2 className="w-4 h-4" />
                      <span className="hidden sm:inline">Bagikan</span>
                    </>
                  )}
                </button>

                <div className="flex items-center gap-1 bg-slate-950/80 p-1 rounded-xl border border-white/10">
                  {authorData.socialLinks?.github && (
                    <a
                      href={authorData.socialLinks.github}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors"
                      title="GitHub"
                    >
                      <FiGithub className="w-4 h-4" />
                    </a>
                  )}
                  {authorData.socialLinks?.linkedin && (
                    <a
                      href={authorData.socialLinks.linkedin}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-lg text-slate-400 hover:text-blue-400 hover:bg-white/5 transition-colors"
                      title="LinkedIn"
                    >
                      <FiLinkedin className="w-4 h-4" />
                    </a>
                  )}
                  {authorData.socialLinks?.instagram && (
                    <a
                      href={authorData.socialLinks.instagram}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-lg text-slate-400 hover:text-pink-400 hover:bg-white/5 transition-colors"
                      title="Instagram"
                    >
                      <FiInstagram className="w-4 h-4" />
                    </a>
                  )}
                  {authorData.socialLinks?.website && (
                    <a
                      href={authorData.socialLinks.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-white/5 transition-colors"
                      title="Website Pribadi"
                    >
                      <FiGlobe className="w-4 h-4" />
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Bio */}
            <div className="mt-6 pt-6 border-t border-white/10">
              <p className="text-slate-300 text-sm sm:text-base leading-relaxed max-w-4xl">
                {authorData.bio}
              </p>
            </div>

            {/* Metrics Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mt-6">
              <div className="p-4 rounded-2xl bg-slate-950/70 border border-white/10">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-slate-400 font-medium">Total Artikel</span>
                  <FiBook className="w-4 h-4 text-cyan-400" />
                </div>
                <div className="text-2xl font-bold text-white">{authorStats.totalPosts}</div>
                <span className="text-[11px] text-cyan-400/80">Karya terpublikasi</span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-950/70 border border-white/10">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-slate-400 font-medium">Total Pembaca</span>
                  <FiEye className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="text-2xl font-bold text-white">{formatNumber(authorStats.totalViews)}</div>
                <span className="text-[11px] text-emerald-400/80">Penayangan blog</span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-950/70 border border-white/10">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-slate-400 font-medium">Apresiasi</span>
                  <FiHeart className="w-4 h-4 text-rose-400" />
                </div>
                <div className="text-2xl font-bold text-white">{formatNumber(authorStats.totalLikes)}</div>
                <span className="text-[11px] text-rose-400/80">Dukungan pembaca</span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-950/70 border border-white/10">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-slate-400 font-medium">Rating Konten</span>
                  <FiStar className="w-4 h-4 text-amber-400" />
                </div>
                <div className="text-2xl font-bold text-white flex items-baseline gap-1">
                  <span>{authorStats.avgRating}</span>
                  <span className="text-xs text-slate-500 font-normal">/ 5.0</span>
                </div>
                <span className="text-[11px] text-amber-400/80">Rata-rata ulasan</span>
              </div>
            </div>
          </div>
        </section>

        {/* TABBED WORKSPACE */}
        <section className="rounded-3xl border border-white/10 bg-slate-900/75 shadow-2xl overflow-hidden">
          <div className="border-b border-white/10 bg-slate-950/50 px-4 sm:px-6">
            <div className="flex overflow-x-auto scrollbar-none gap-2 py-3">
              {[
                { id: "articles", label: "Daftar Artikel", icon: FiBook, count: authorPosts.length },
                { id: "popular", label: "Populer", icon: FiAward, count: popularPosts.length },
                { id: "integrated", label: "Karya Terkait", icon: FiLayers },
                { id: "stats", label: "Statistik", icon: FiTrendingUp },
                { id: "about", label: "Profil Lengkap", icon: FiUser }
              ].map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-xs sm:text-sm whitespace-nowrap transition-colors cursor-pointer border ${
                      isActive
                        ? "bg-gradient-to-r from-cyan-500/20 to-purple-500/20 text-cyan-300 border-cyan-400/40"
                        : "text-slate-400 hover:text-slate-200 hover:bg-white/5 border-transparent"
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${isActive ? "text-cyan-400" : "text-slate-500"}`} />
                    <span>{tab.label}</span>
                    {tab.count !== undefined && (
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                          isActive ? "bg-cyan-500/20 text-cyan-200" : "bg-slate-800 text-slate-400"
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-5 sm:p-8">
            {/* TAB 1: ARTIKEL */}
            {activeTab === "articles" && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 p-4 rounded-2xl bg-slate-950/60 border border-white/10">
                  <div className="relative flex-1">
                    <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input
                      type="text"
                      placeholder="Cari artikel dari judul atau topik..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-10 pr-9 py-2.5 bg-slate-900 border border-white/10 rounded-xl text-xs sm:text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-400/50"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        aria-label="Hapus pencarian"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white cursor-pointer"
                      >
                        <FiX className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1 sm:pb-0">
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-colors cursor-pointer border ${
                          selectedCategory === cat
                            ? "bg-cyan-500/20 text-cyan-300 border-cyan-400/40"
                            : "bg-slate-900 text-slate-400 hover:text-slate-200 border-white/10"
                        }`}
                      >
                        {cat === "all" ? "Semua Topik" : cat}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredPosts.length === 0 ? (
                  <div className="text-center py-12 px-4 rounded-2xl bg-slate-950/40 border border-dashed border-white/10">
                    <FiBookOpen className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                    <p className="text-slate-200 font-medium">Tidak ada artikel yang cocok</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Coba ubah kata kunci pencarian atau pilih kategori lain.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {filteredPosts.map((post, idx) => (
                      <article
                        key={post.slug || idx}
                        onClick={() => navigate(`/blog/${post.slug}`)}
                        className="group flex flex-col justify-between rounded-2xl border border-white/10 bg-slate-950/50 hover:bg-slate-900 hover:border-cyan-400/40 transition-all duration-300 cursor-pointer overflow-hidden"
                      >
                        <div className="relative aspect-video w-full overflow-hidden">
                          <ShimmerImage
                            src={post.thumbnail}
                            alt={post.title}
                            priority={idx < 4}
                            containerClassName="w-full h-full"
                            className="group-hover:scale-105 transition-transform duration-500"
                            fallbackText={post.title}
                          />
                          <div className="absolute top-3 left-3 z-10">
                            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg backdrop-blur-md bg-slate-950/80 text-cyan-300 border border-cyan-500/30">
                              {post.category || "Artikel"}
                            </span>
                          </div>
                          {post.labels && post.labels.length > 0 && (
                            <div className="absolute top-3 right-3 flex flex-wrap gap-1 z-10">
                              {post.labels.slice(0, 2).map((label, lIdx) => (
                                <span
                                  key={lIdx}
                                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-lg border backdrop-blur-md ${getLabelColor(label)}`}
                                >
                                  {label}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                          <div className="space-y-2">
                            <div className="flex items-center gap-3 text-xs text-slate-400">
                              <span className="flex items-center gap-1">
                                <FiCalendar className="w-3.5 h-3.5 text-slate-500" />
                                {new Date(post.date).toLocaleDateString("id-ID", {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric"
                                })}
                              </span>
                              <span>•</span>
                              <span className="flex items-center gap-1">
                                <FiClock className="w-3.5 h-3.5 text-slate-500" />
                                {post.readTime || "5 menit baca"}
                              </span>
                            </div>

                            <h4 className="text-base sm:text-lg font-bold text-white group-hover:text-cyan-300 transition-colors line-clamp-2 leading-snug">
                              {post.title}
                            </h4>

                            <p className="text-xs sm:text-sm text-slate-400 line-clamp-2 leading-relaxed">
                              {post.excerpt ||
                                post.content?.replace(/<[^>]+>/g, "") ||
                                "Baca selengkapnya pembahasan menarik dalam artikel ini."}
                            </p>
                          </div>

                          <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
                            <div className="flex items-center gap-3">
                              <span className="flex items-center gap-1">
                                <FiEye className="w-3.5 h-3.5 text-cyan-400" />
                                {formatNumber(post.views || 0)}
                              </span>
                              <span className="flex items-center gap-1">
                                <FiHeart className="w-3.5 h-3.5 text-rose-400" />
                                {formatNumber(post.likes || 0)}
                              </span>
                              {post.rating && (
                                <span className="flex items-center gap-1 text-amber-300">
                                  <FiStar className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                                  {post.rating}
                                </span>
                              )}
                            </div>

                            <span className="text-cyan-400 font-semibold group-hover:translate-x-0.5 transition-transform inline-flex items-center gap-1">
                              Baca
                              <FiArrowRight className="w-3.5 h-3.5" />
                            </span>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: POPULER */}
            {activeTab === "popular" && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-xl font-bold text-white mb-1">Artikel Terpopuler</h3>
                  <p className="text-sm text-slate-400">
                    Tulisan dengan pembaca dan keterlibatan tertinggi dari {authorData.name}.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {popularPosts.map((post, idx) => (
                    <article
                      key={post.slug || idx}
                      onClick={() => navigate(`/blog/${post.slug}`)}
                      className="group flex flex-col justify-between rounded-2xl border border-white/10 bg-slate-950/60 hover:bg-slate-900 hover:border-cyan-400/40 transition-all duration-300 cursor-pointer overflow-hidden"
                    >
                      <div className="relative aspect-video w-full overflow-hidden">
                        <ShimmerImage
                          src={post.thumbnail}
                          alt={post.title}
                          containerClassName="w-full h-full"
                          className="group-hover:scale-105 transition-transform duration-500"
                        />
                        <div
                          className={`absolute top-3 left-3 px-2.5 py-1 rounded-lg text-xs font-bold text-white flex items-center gap-1 ${
                            idx === 0
                              ? "bg-amber-500 text-slate-950"
                              : idx === 1
                                ? "bg-slate-300 text-slate-950"
                                : idx === 2
                                  ? "bg-amber-700 text-white"
                                  : "bg-slate-900/90 border border-white/10"
                          }`}
                        >
                          <FiAward className="w-3.5 h-3.5" />
                          <span>#{idx + 1}</span>
                        </div>

                        <div className="absolute top-3 right-3 bg-slate-950/85 px-2.5 py-1 rounded-lg border border-white/10 text-xs font-semibold text-amber-300 flex items-center gap-1">
                          <FiStar className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                          <span>{post.rating || "5.0"}</span>
                        </div>
                      </div>

                      <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                        <div>
                          <span className="text-[11px] font-semibold text-cyan-400 uppercase tracking-wider block mb-1">
                            {post.category}
                          </span>
                          <h4 className="text-base font-bold text-white group-hover:text-cyan-300 transition-colors line-clamp-2">
                            {post.title}
                          </h4>
                        </div>

                        <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
                          <span className="flex items-center gap-1">
                            <FiEye className="w-3.5 h-3.5 text-cyan-400" />
                            {formatNumber(post.views || 0)} views
                          </span>
                          <span className="flex items-center gap-1">
                            <FiHeart className="w-3.5 h-3.5 text-rose-400" />
                            {formatNumber(post.likes || 0)}
                          </span>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 3: KARYA TERKAIT */}
            {activeTab === "integrated" && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-xl font-bold text-white mb-2">Integrasi Lintas Halaman &amp; Portofolio</h3>
                  <p className="text-sm text-slate-400">
                    Eksplorasi domain kreatif dari {authorData.name}, mulai dari fotografi hingga proyek perangkat lunak.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="p-6 rounded-2xl bg-slate-950/70 border border-cyan-500/20 flex flex-col justify-between space-y-4 hover:border-cyan-400/50 transition-colors">
                    <div>
                      <div className="w-11 h-11 rounded-xl bg-cyan-500/10 border border-cyan-500/25 text-cyan-400 flex items-center justify-center mb-4">
                        <FiCamera className="w-5 h-5" />
                      </div>
                      <h4 className="text-lg font-bold text-white mb-1.5">Fotografi &amp; Karya Visual</h4>
                      <p className="text-sm text-slate-400 leading-relaxed">
                        Galeri visual beresolusi tinggi dengan komposisi estetik dan metadata kamera terperinci.
                      </p>
                    </div>
                    <div className="pt-2 flex items-center justify-between">
                      <span className="text-xs text-cyan-400 font-medium">Bidikan Lensa</span>
                      <Link
                        to="/photography"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs transition-colors"
                      >
                        Buka Fotografi
                        <FiExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>

                  <div className="p-6 rounded-2xl bg-slate-950/70 border border-purple-500/20 flex flex-col justify-between space-y-4 hover:border-purple-400/50 transition-colors">
                    <div>
                      <div className="w-11 h-11 rounded-xl bg-purple-500/10 border border-purple-500/25 text-purple-400 flex items-center justify-center mb-4">
                        <FiImage className="w-5 h-5" />
                      </div>
                      <h4 className="text-lg font-bold text-white mb-1.5">Galeri Kenangan &amp; Video</h4>
                      <p className="text-sm text-slate-400 leading-relaxed">
                        Dokumentasi arsip perjalanan, kegiatan berkesan, dan kompilasi video singkat.
                      </p>
                    </div>
                    <div className="pt-2 flex items-center justify-between">
                      <span className="text-xs text-purple-400 font-medium">Arsip Momen</span>
                      <Link
                        to="/gallery"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-500 hover:bg-purple-400 text-white font-semibold text-xs transition-colors"
                      >
                        Buka Galeri
                        <FiExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>

                  <div className="p-6 rounded-2xl bg-slate-950/70 border border-emerald-500/20 flex flex-col justify-between space-y-4 hover:border-emerald-400/50 transition-colors">
                    <div>
                      <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 flex items-center justify-center mb-4">
                        <FiLayers className="w-5 h-5" />
                      </div>
                      <h4 className="text-lg font-bold text-white mb-1.5">Showcase Portofolio Proyek</h4>
                      <p className="text-sm text-slate-400 leading-relaxed">
                        Kompilasi aplikasi web interaktif, sistem otomasi, dan perancangan antarmuka.
                      </p>
                    </div>
                    <div className="pt-2 flex items-center justify-between">
                      <span className="text-xs text-emerald-400 font-medium">Rekayasa &amp; Desain</span>
                      <Link
                        to="/projek"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors"
                      >
                        Buka Proyek
                        <FiExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>

                  <div className="p-6 rounded-2xl bg-slate-950/70 border border-blue-500/20 flex flex-col justify-between space-y-4 hover:border-blue-400/50 transition-colors">
                    <div>
                      <div className="w-11 h-11 rounded-xl bg-blue-500/10 border border-blue-500/25 text-blue-400 flex items-center justify-center mb-4">
                        <FiFileText className="w-5 h-5" />
                      </div>
                      <h4 className="text-lg font-bold text-white mb-1.5">Tentang Saya &amp; CV</h4>
                      <p className="text-sm text-slate-400 leading-relaxed">
                        Pelajari riwayat karir, latar belakang pendidikan, keahlian, serta sertifikasi resmi.
                      </p>
                    </div>
                    <div className="pt-2 flex items-center justify-between">
                      <span className="text-xs text-blue-400 font-medium">Profil &amp; Kredensial</span>
                      <Link
                        to="/about"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs transition-colors"
                      >
                        Tentang Saya
                        <FiExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: STATISTIK & METRIK */}
            {activeTab === "stats" && (
              <div className="space-y-8 max-w-4xl mx-auto">
                <div className="space-y-1">
                  <h3 className="text-2xl font-bold text-white">Analitik &amp; Performa Tulisan</h3>
                  <p className="text-sm text-slate-400">
                    Statistik kumulatif dari artikel yang ditulis oleh {authorData.name}.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {[
                    { label: "Total Artikel", value: authorStats.totalPosts, icon: FiBook, desc: "Jumlah postingan aktif", color: "text-cyan-400", bg: "bg-cyan-500/10" },
                    { label: "Total Pembaca", value: formatNumber(authorStats.totalViews), icon: FiEye, desc: "Jangkauan pembaca tulisan", color: "text-emerald-400", bg: "bg-emerald-500/10" },
                    { label: "Total Apresiasi", value: formatNumber(authorStats.totalLikes), icon: FiHeart, desc: "Jumlah tanda suka", color: "text-rose-400", bg: "bg-rose-500/10" },
                    { label: "Komentar Diskusi", value: formatNumber(authorStats.totalComments), icon: FiMessageSquare, desc: "Interaksi percakapan", color: "text-blue-400", bg: "bg-blue-500/10" },
                    { label: "Rata-rata Rating", value: `${authorStats.avgRating} / 5.0`, icon: FiStar, desc: "Penilaian kualitas keseluruhan", color: "text-amber-400", bg: "bg-amber-500/10" },
                    { label: "Status Verifikasi", value: authorData.verified ? "Terverifikasi" : "Reguler", icon: FiCheckCircle, desc: "Validasi kredibilitas profil", color: "text-purple-400", bg: "bg-purple-500/10" }
                  ].map((item, i) => {
                    const Icon = item.icon;
                    return (
                      <div key={i} className="p-5 rounded-2xl bg-slate-950/70 border border-white/10">
                        <div className={`w-10 h-10 rounded-xl ${item.bg} ${item.color} flex items-center justify-center mb-3`}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="text-2xl font-bold text-white mb-0.5">{item.value}</div>
                        <div className="text-xs font-semibold text-slate-300">{item.label}</div>
                        <div className="text-[11px] text-slate-500 mt-1">{item.desc}</div>
                      </div>
                    );
                  })}
                </div>

                <div className="p-6 rounded-2xl bg-slate-950/80 border border-white/10 space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h4 className="text-sm font-bold text-white flex items-center gap-2">
                        <FiTrendingUp className="w-4 h-4 text-cyan-400" />
                        Indeks Kualitas Ulasan Pembaca
                      </h4>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Persentase dihitung langsung dari rata-rata rating ({authorStats.avgRating} dari 5.0 bintang).
                      </p>
                    </div>
                    <span className="text-lg font-bold text-cyan-400">{authorStats.qualityPercent}%</span>
                  </div>
                  <div className="w-full bg-slate-800 rounded-full h-2.5 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-500 via-blue-500 to-purple-500 rounded-full transition-all duration-500"
                      style={{ width: `${authorStats.qualityPercent}%` }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: PROFIL LENGKAP */}
            {activeTab === "about" && (
              <div className="space-y-6 max-w-4xl mx-auto">
                <div className="p-6 rounded-2xl bg-slate-950/70 border border-white/10 space-y-3">
                  <h4 className="text-base font-bold text-white flex items-center gap-2">
                    <FiUser className="w-4 h-4 text-cyan-400" />
                    Biografi &amp; Rekam Jejak
                  </h4>
                  <p className="text-sm text-slate-300 leading-relaxed">{authorData.bio}</p>
                </div>

                <div className="p-6 rounded-2xl bg-slate-950/70 border border-white/10 space-y-4">
                  <h4 className="text-base font-bold text-white flex items-center gap-2">
                    <FiTag className="w-4 h-4 text-purple-400" />
                    Keahlian &amp; Bidang Fokus
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {[
                      authorData.expertise,
                      "Content Strategy",
                      "Visual Storytelling",
                      "Web Development",
                      "UI/UX Design",
                      "Research & Writing"
                    ].map((skill, sIdx) => (
                      <span
                        key={sIdx}
                        className="px-3.5 py-1.5 rounded-xl text-xs font-medium bg-slate-900 border border-white/10 text-slate-200"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="p-6 rounded-2xl bg-slate-950/70 border border-white/10 space-y-4">
                  <h4 className="text-base font-bold text-white flex items-center gap-2">
                    <FiGlobe className="w-4 h-4 text-emerald-400" />
                    Koneksi &amp; Tautan Resmi
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {authorData.email && (
                      <a
                        href={`mailto:${authorData.email}`}
                        className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-xs text-slate-300 hover:text-white transition-colors"
                      >
                        <FiMail className="w-4 h-4 text-cyan-400 shrink-0" />
                        <span className="truncate">{authorData.email}</span>
                      </a>
                    )}
                    {authorData.socialLinks?.linkedin && (
                      <a
                        href={authorData.socialLinks.linkedin}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-xs text-slate-300 hover:text-white transition-colors"
                      >
                        <FiLinkedin className="w-4 h-4 text-blue-400 shrink-0" />
                        <span>Profil LinkedIn</span>
                      </a>
                    )}
                    {authorData.socialLinks?.github && (
                      <a
                        href={authorData.socialLinks.github}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-xs text-slate-300 hover:text-white transition-colors"
                      >
                        <FiGithub className="w-4 h-4 text-slate-300 shrink-0" />
                        <span>Katalog GitHub</span>
                      </a>
                    )}
                    {authorData.socialLinks?.instagram && (
                      <a
                        href={authorData.socialLinks.instagram}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-xs text-slate-300 hover:text-white transition-colors"
                      >
                        <FiInstagram className="w-4 h-4 text-pink-400 shrink-0" />
                        <span>Akun Instagram</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* BOTTOM COLLABORATION CTA */}
        <section className="rounded-3xl border border-white/10 bg-gradient-to-r from-cyan-950/40 via-slate-900 to-purple-950/40 p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-start gap-4 text-center md:text-left">
            <div className="hidden sm:flex w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 items-center justify-center shrink-0">
              <FiCompass className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg sm:text-xl font-bold text-white">
                Tertarik Berkolaborasi dengan {authorData.name}?
              </h3>
              <p className="text-xs sm:text-sm text-slate-400 max-w-xl">
                Diskusikan proyek penulisan, fotografi, atau pengembangan aplikasi web melalui jalur komunikasi langsung.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setShowContactModal(true)}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-semibold text-sm transition-all shadow-lg shadow-cyan-500/20 cursor-pointer"
            >
              Kirim Pesan Langsung
            </button>
            <Link
              to="/blog"
              className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 text-sm font-medium transition-colors"
            >
              Kembali ke Blog
            </Link>
          </div>
        </section>
      </main>

      {/* MODAL KONTAK PENULIS */}
      {showContactModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setShowContactModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md bg-slate-900 border border-white/10 rounded-3xl p-6 sm:p-7 shadow-2xl space-y-5"
          >
            <button
              type="button"
              onClick={() => setShowContactModal(false)}
              aria-label="Tutup modal"
              className="absolute top-5 right-5 text-slate-400 hover:text-white p-1.5 rounded-xl hover:bg-white/5 transition-colors cursor-pointer"
            >
              <FiX className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-cyan-500/10 border border-cyan-500/25 text-cyan-400 flex items-center justify-center">
                <FiMail className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Hubungi {authorData.name}</h3>
                <p className="text-xs text-slate-400">Pilih media komunikasi yang tersedia</p>
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              {authorData.email && (
                <a
                  href={`mailto:${authorData.email}?subject=Halo%20${encodeURIComponent(authorData.name)}`}
                  className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-950/70 border border-white/10 hover:border-cyan-400/50 text-slate-200 hover:text-white transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <FiMail className="w-4 h-4 text-cyan-400" />
                    <div>
                      <div className="text-xs font-semibold text-white">Email Langsung</div>
                      <div className="text-[11px] text-slate-400">{authorData.email}</div>
                    </div>
                  </div>
                  <FiExternalLink className="w-4 h-4 text-slate-500 group-hover:text-cyan-400 transition-colors" />
                </a>
              )}

              {authorData.socialLinks?.linkedin && (
                <a
                  href={authorData.socialLinks.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-950/70 border border-white/10 hover:border-blue-400/50 text-slate-200 hover:text-white transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <FiLinkedin className="w-4 h-4 text-blue-400" />
                    <div>
                      <div className="text-xs font-semibold text-white">LinkedIn</div>
                      <div className="text-[11px] text-slate-400">Hubungkan jaringan profesional</div>
                    </div>
                  </div>
                  <FiExternalLink className="w-4 h-4 text-slate-500 group-hover:text-blue-400 transition-colors" />
                </a>
              )}

              {authorData.socialLinks?.instagram && (
                <a
                  href={authorData.socialLinks.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-950/70 border border-white/10 hover:border-pink-400/50 text-slate-200 hover:text-white transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <FiInstagram className="w-4 h-4 text-pink-400" />
                    <div>
                      <div className="text-xs font-semibold text-white">Instagram Direct Message</div>
                      <div className="text-[11px] text-slate-400">Pesan personal &amp; kolaborasi kreatif</div>
                    </div>
                  </div>
                  <FiExternalLink className="w-4 h-4 text-slate-500 group-hover:text-pink-400 transition-colors" />
                </a>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowContactModal(false)}
              className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-medium transition-colors cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
