import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  Camera, Code2, ArrowRight,
  BookOpen, Award, Heart,
  ChevronRight, ChevronLeft,
  Zap, Star,
  Briefcase, Calendar, Rocket, CheckCircle,
  Eye, Clock, Tag,
  Video, Pause, Play, RefreshCw, AlertCircle
} from "lucide-react";
import {
  FaRocket, FaUsers, FaVideo, FaUpload, FaCode,
  FaTwitter, FaGithub, FaLinkedin, FaInstagram, FaYoutube,
  FaFacebook, FaDiscord
} from "react-icons/fa";
import { Link } from "react-router-dom";
import { useState, useEffect, useRef, useMemo } from "react";
import SEO from "../components/SEO";
import AdSlot from "../components/ads/AdSlot";

import projectsData from "../data/projects.json";
import { fetchAllPosts } from "./blog/services/blogSupabase";
import { getSynchronizedPhotos } from "./foto/utils/syncGalleryToPhotos";
import galleryShorts from "../data/gallery/shorts.json";
import comingSoonData from "../data/comingsoon/data.json";
import certificatesData from "../data/sertif/certificates.json";
import softskillsData from "../data/skills/softskills.json";
import specializationsData from "../data/skills/specializations.json";
import experiencesData from "../data/pengalaman/experiences.json";

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900";

function LazyPlayVideo({ src, poster, className, onLoadedData, onError, reducedMotion }) {
  const videoRef = useRef(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || reducedMotion) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.play().catch(() => { });
        } else {
          el.pause();
        }
      },
      { threshold: 0.25 }
    );
    observer.observe(el);
    const handleVisibility = () => {
      if (document.hidden) el.pause();
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [reducedMotion]);

  return (
    <video
      ref={videoRef}
      src={src}
      poster={poster}
      muted
      loop
      playsInline
      preload="none"
      onLoadedData={onLoadedData}
      onError={onError}
      className={className}
    />
  );
}

function LaunchCountdown({ launchDate, labels, themeClasses, IconComponent }) {
  const [remaining, setRemaining] = useState({ years: 0, days: 0, hours: 0, minutes: 0, seconds: 0 });

  useEffect(() => {
    if (!launchDate) return;
    const launch = new Date(launchDate).getTime();
    const update = () => {
      const distance = launch - Date.now();
      if (distance <= 0) {
        setRemaining({ years: 0, days: 0, hours: 0, minutes: 0, seconds: 0 });
        return;
      }
      const dayMs = 1000 * 60 * 60 * 24;
      const yearMs = dayMs * 365;
      const y = Math.floor(distance / yearMs);
      const remainder = distance % yearMs;
      setRemaining({
        years: y,
        days: Math.floor(remainder / dayMs),
        hours: Math.floor((remainder % dayMs) / (1000 * 60 * 60)),
        minutes: Math.floor((remainder % (1000 * 60 * 60)) / (1000 * 60)),
        seconds: Math.floor((remainder % (1000 * 60)) / 1000),
      });
    };
    update();
    const interval = setInterval(() => {
      if (!document.hidden) update();
    }, 1000);
    return () => clearInterval(interval);
  }, [launchDate]);

  const items = remaining.years > 0
    ? [
      { value: remaining.years, label: labels?.years || "Tahun" },
      { value: remaining.days, label: labels?.days || "Hari" },
      { value: remaining.hours, label: labels?.hours || "Jam" },
      { value: remaining.minutes, label: labels?.minutes || "Menit" },
    ]
    : [
      { value: remaining.days, label: labels?.days || "Hari" },
      { value: remaining.hours, label: labels?.hours || "Jam" },
      { value: remaining.minutes, label: labels?.minutes || "Menit" },
      { value: remaining.seconds, label: labels?.seconds || "Detik" },
    ];

  return (
    <div className={`bg-slate-950/60 rounded-xl p-4 sm:p-5 border ${themeClasses.boxBorder}`}>
      <div className="flex items-center gap-2 mb-3">
        <IconComponent className={`w-4 h-4 ${themeClasses.accentText}`} aria-hidden="true" />
        <p className={`text-xs sm:text-sm ${themeClasses.accentText} font-semibold`}>
          Hitungan Mundur Rilis
        </p>
      </div>
      <div className="grid grid-cols-4 gap-2 sm:gap-3 text-center">
        {items.map((item, index) => (
          <div
            key={index}
            className={`${themeClasses.boxBg} rounded-lg p-2.5 sm:p-3 border ${themeClasses.boxBorder}`}
          >
            <div className="text-xl sm:text-2xl font-bold text-white tabular-nums">{item.value}</div>
            <div className="text-xs text-slate-300 mt-0.5">{item.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function OptimizedGalleryCard({ item, isActive, reducedMotion }) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [useFallback, setUseFallback] = useState(false);

  const rawSrc = useMemo(() => {
    if (!item) return "";
    if (item.thumbnail && typeof item.thumbnail === "string") return item.thumbnail;
    if (item.img && typeof item.img === "string") return item.img;
    if (Array.isArray(item.src) && item.src.length > 0) return item.src[0];
    if (typeof item.src === "string") return item.src;
    return "";
  }, [item]);

  const fallbackUrl =
    "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=800&q=80";
  const displaySrc = useFallback ? fallbackUrl : rawSrc;

  const isVideo = useMemo(() => {
    if (useFallback) return false;
    return (
      item?.type === "video" ||
      item?.type === "short" ||
      (typeof rawSrc === "string" && (rawSrc.endsWith(".mp4") || rawSrc.endsWith(".webm")))
    );
  }, [item, rawSrc, useFallback]);

  useEffect(() => {
    setIsLoaded(false);
    setHasError(false);
    setUseFallback(false);
  }, [item?.id, rawSrc]);

  const handleMediaError = () => {
    if (!useFallback && rawSrc && rawSrc !== fallbackUrl) {
      setUseFallback(true);
    } else {
      setHasError(true);
      setIsLoaded(true);
    }
  };

  return (
    <Link to="/photography" className={`block h-full group rounded-xl ${FOCUS_RING}`}>
      <div
        className={`relative h-56 rounded-xl overflow-hidden cursor-pointer bg-slate-900 border transition-colors duration-300 ${isActive
            ? "border-cyan-400/70"
            : "border-slate-700/80 hover:border-cyan-400/60"
          }`}
      >
        {!isLoaded && !hasError && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-900 overflow-hidden">
            <Camera className="w-7 h-7 text-cyan-400/50" aria-hidden="true" />
          </div>
        )}

        {hasError ? (
          <div className="absolute inset-0 z-10 bg-slate-900 flex flex-col items-center justify-center p-4 text-center">
            <Camera className="w-6 h-6 text-cyan-400 mb-2" aria-hidden="true" />
            <span className="text-xs font-semibold text-cyan-300 mb-1">
              {item?.category || "Fotografi"}
            </span>
            <h3 className="text-sm font-bold text-white line-clamp-1 max-w-[90%]">
              {item?.title || "Foto Galeri"}
            </h3>
          </div>
        ) : isVideo ? (
          <LazyPlayVideo
            src={typeof item?.src === "string" ? item.src : displaySrc}
            poster={item?.poster || item?.thumbnail || undefined}
            onLoadedData={() => setIsLoaded(true)}
            onError={handleMediaError}
            reducedMotion={reducedMotion}
            className={`w-full h-full object-cover ${reducedMotion ? "" : "group-hover:scale-105 transition-transform duration-500"
              } ${isLoaded ? "opacity-100" : "opacity-0"}`}
          />
        ) : (
          <img
            src={displaySrc}
            alt={item?.title || "Foto Galeri"}
            width={640}
            height={360}
            loading="lazy"
            decoding="async"
            onLoad={() => setIsLoaded(true)}
            onError={handleMediaError}
            className={`w-full h-full object-cover ${reducedMotion ? "" : "group-hover:scale-105 transition-transform duration-500"
              } ${isLoaded ? "opacity-100" : "opacity-0"}`}
          />
        )}

        <div className="absolute inset-0 z-20 bg-gradient-to-t from-slate-950/95 via-slate-950/45 to-transparent flex flex-col justify-end p-4">
          <h3 className="text-white font-semibold text-sm mb-1 line-clamp-1 group-hover:text-cyan-300 transition-colors">
            {item?.title || "Dokumentasi"}
          </h3>
          <div className="flex items-center justify-between text-xs text-slate-200">
            <span className="flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
              {item?.category || "Foto"}
            </span>
            {item?.type === "video" && (
              <span className="bg-cyan-700 text-white px-2 py-0.5 rounded text-[11px] font-semibold flex items-center gap-1">
                <Video className="w-3 h-3" aria-hidden="true" />
                {item.duration || "Video"}
              </span>
            )}
            {item?.type === "album" && (
              <span className="bg-purple-600 text-white px-2 py-0.5 rounded text-[11px] font-semibold">
                Album
              </span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}

export default function Home() {
  const prefersReducedMotion = useReducedMotion();

  const [projects, setProjects] = useState([]);
  const [blogs, setBlogs] = useState([]);
  const [blogsLoading, setBlogsLoading] = useState(true);
  const [blogsError, setBlogsError] = useState(false);
  const [currentBlogIndex, setCurrentBlogIndex] = useState(0);
  const [isPausedBlog, setIsPausedBlog] = useState(false);
  const [isUserPausedBlog, setIsUserPausedBlog] = useState(false);

  const [gallery, setGallery] = useState([]);
  const [displayedGalleryIndices, setDisplayedGalleryIndices] = useState([0, 1, 2, 3, 4, 5]);
  const [activeGallerySlot, setActiveGallerySlot] = useState(0);
  const [isPausedGallery, setIsPausedGallery] = useState(false);
  const [isUserPausedGallery, setIsUserPausedGallery] = useState(false);
  const galleryCursorRef = useRef(6);

  const [shorts, setShorts] = useState([]);
  const [displayedShortIndices, setDisplayedShortIndices] = useState([0, 1, 2, 3]);
  const [activeShortSlot, setActiveShortSlot] = useState(0);
  const [isPausedShorts, setIsPausedShorts] = useState(false);
  const [isUserPausedShorts, setIsUserPausedShorts] = useState(false);
  const shortsCursorRef = useRef(4);

  const [comingSoon, setComingSoon] = useState([]);
  const [currentComingSoonIndex, setCurrentComingSoonIndex] = useState(0);
  const [isPausedComingSoon, setIsPausedComingSoon] = useState(false);
  const [isUserPausedComingSoon, setIsUserPausedComingSoon] = useState(false);

  const loadBlogs = () => {
    setBlogsLoading(true);
    setBlogsError(false);
    fetchAllPosts()
      .then((liveBlogs) => {
        if (Array.isArray(liveBlogs)) {
          setBlogs(liveBlogs.slice(0, 6));
        } else {
          setBlogs([]);
        }
        setBlogsLoading(false);
      })
      .catch(() => {
        setBlogsError(true);
        setBlogsLoading(false);
      });
  };

  useEffect(() => {
    try {
      setProjects(projectsData.projects?.slice(0, 3) || []);
      loadBlogs();

      const synchronizedGallery = getSynchronizedPhotos();
      if (Array.isArray(synchronizedGallery) && synchronizedGallery.length > 0) {
        setGallery(synchronizedGallery);
        const count = Math.min(6, synchronizedGallery.length);
        setDisplayedGalleryIndices(Array.from({ length: count }, (_, idx) => idx));
        galleryCursorRef.current = count % synchronizedGallery.length;
      } else {
        setGallery([]);
      }

      if (Array.isArray(galleryShorts) && galleryShorts.length > 0) {
        setShorts(galleryShorts);
        const shortCount = Math.min(4, galleryShorts.length);
        setDisplayedShortIndices(Array.from({ length: shortCount }, (_, idx) => idx));
        shortsCursorRef.current = shortCount % galleryShorts.length;
      } else {
        setShorts([]);
      }

      setComingSoon(Array.isArray(comingSoonData) ? comingSoonData : []);
    } catch {
      setProjects([]);
    }
  }, []);

  useEffect(() => {
    if (prefersReducedMotion || !comingSoon || comingSoon.length <= 1 || isPausedComingSoon || isUserPausedComingSoon) {
      return;
    }
    const rotateInterval = setInterval(() => {
      if (document.hidden) return;
      setCurrentComingSoonIndex((prev) => (prev + 1) % comingSoon.length);
    }, 6000);
    return () => clearInterval(rotateInterval);
  }, [comingSoon, isPausedComingSoon, isUserPausedComingSoon, prefersReducedMotion]);

  useEffect(() => {
    if (prefersReducedMotion || !blogs || blogs.length <= 1 || isPausedBlog || isUserPausedBlog) {
      return;
    }
    const blogInterval = setInterval(() => {
      if (document.hidden) return;
      setCurrentBlogIndex((prev) => (prev + 1) % blogs.length);
    }, 5000);
    return () => clearInterval(blogInterval);
  }, [blogs, isPausedBlog, isUserPausedBlog, prefersReducedMotion]);

  const nextBlog = () => {
    if (!blogs || blogs.length === 0) return;
    setCurrentBlogIndex((prev) => (prev + 1) % blogs.length);
  };

  const prevBlog = () => {
    if (!blogs || blogs.length === 0) return;
    setCurrentBlogIndex((prev) => (prev - 1 + blogs.length) % blogs.length);
  };

  useEffect(() => {
    if (prefersReducedMotion || !gallery || gallery.length <= 1 || isPausedGallery || isUserPausedGallery) {
      return;
    }
    const slotCount = Math.min(6, gallery.length);
    const galleryInterval = setInterval(() => {
      if (document.hidden) return;
      setActiveGallerySlot((currentSlot) => {
        const slotToUpdate = currentSlot % slotCount;
        const nextSlot = (slotToUpdate + 1) % slotCount;
        setDisplayedGalleryIndices((prevIndices) => {
          const nextIndices = [...prevIndices];
          const nextItemIdx = galleryCursorRef.current % gallery.length;
          galleryCursorRef.current = (galleryCursorRef.current + 1) % gallery.length;
          nextIndices[slotToUpdate] = nextItemIdx;
          return nextIndices;
        });
        return nextSlot;
      });
    }, 4500);
    return () => clearInterval(galleryInterval);
  }, [gallery, isPausedGallery, isUserPausedGallery, prefersReducedMotion]);

  const rotateNextGalleryCard = () => {
    if (!gallery || gallery.length <= 1) return;
    const slotCount = Math.min(6, gallery.length);
    setActiveGallerySlot((currentSlot) => {
      const slotToUpdate = currentSlot % slotCount;
      const nextSlot = (slotToUpdate + 1) % slotCount;
      setDisplayedGalleryIndices((prevIndices) => {
        const nextIndices = [...prevIndices];
        const nextItemIdx = galleryCursorRef.current % gallery.length;
        galleryCursorRef.current = (galleryCursorRef.current + 1) % gallery.length;
        nextIndices[slotToUpdate] = nextItemIdx;
        return nextIndices;
      });
      return nextSlot;
    });
  };

  useEffect(() => {
    if (prefersReducedMotion || !shorts || shorts.length <= 1 || isPausedShorts || isUserPausedShorts) {
      return;
    }
    const slotCount = Math.min(4, shorts.length);
    const shortsInterval = setInterval(() => {
      if (document.hidden) return;
      setActiveShortSlot((currentSlot) => {
        const slotToUpdate = currentSlot % slotCount;
        const nextSlot = (slotToUpdate + 1) % slotCount;
        setDisplayedShortIndices((prevIndices) => {
          const nextIndices = [...prevIndices];
          const nextItemIdx = shortsCursorRef.current % shorts.length;
          shortsCursorRef.current = (shortsCursorRef.current + 1) % shorts.length;
          nextIndices[slotToUpdate] = nextItemIdx;
          return nextIndices;
        });
        return nextSlot;
      });
    }, 5500);
    return () => clearInterval(shortsInterval);
  }, [shorts, isPausedShorts, isUserPausedShorts, prefersReducedMotion]);

  const rotateNextShortCard = () => {
    if (!shorts || shorts.length <= 1) return;
    const slotCount = Math.min(4, shorts.length);
    setActiveShortSlot((currentSlot) => {
      const slotToUpdate = currentSlot % slotCount;
      const nextSlot = (slotToUpdate + 1) % slotCount;
      setDisplayedShortIndices((prevIndices) => {
        const nextIndices = [...prevIndices];
        const nextItemIdx = shortsCursorRef.current % shorts.length;
        shortsCursorRef.current = (shortsCursorRef.current + 1) % shorts.length;
        nextIndices[slotToUpdate] = nextItemIdx;
        return nextIndices;
      });
      return nextSlot;
    });
  };

  const getIconComponent = (iconName) => {
    const iconMap = {
      FaRocket, FaUsers, FaVideo, FaUpload, FaCode,
      FaTwitter, FaGithub, FaLinkedin, FaInstagram, FaYoutube,
      FaFacebook, FaDiscord
    };
    return iconMap[iconName] || FaRocket;
  };

  // Hitungan riil langsung dari sumber data (tanpa pengali atau angka buatan)
  const totalProjectsCount = projectsData.projects?.length ?? 0;
  const totalGalleryCount = gallery.length;
  const totalCertCount = certificatesData.certificates?.length ?? 0;

  const stats = [
    { icon: Code2, label: "Proyek Portofolio", value: String(totalProjectsCount), to: "/projects" },
    { icon: Camera, label: "Item Galeri", value: String(totalGalleryCount), to: "/photography" },
    {
      icon: BookOpen,
      label: "Artikel Blog",
      value: blogsLoading ? "..." : blogsError ? "-" : String(blogs.length),
      to: "/blog",
    },
    { icon: Award, label: "Sertifikasi", value: String(totalCertCount), to: "/certificates" },
  ];

  const getSpecializationIcon = (iconName) => {
    const iconMap = {
      Zap,
      Camera,
      Heart,
      Code2,
      BookOpen,
      Award,
      Rocket,
    };
    const IconComponent = iconMap[iconName] || Code2;
    return <IconComponent className="w-6 h-6" aria-hidden="true" />;
  };

  const specializations = (specializationsData.specializations || []).map((spec) => ({
    ...spec,
    icon: getSpecializationIcon(spec.icon),
  }));

  const experiences = (experiencesData.experiences || []).map((exp) => {
    const dynamicAchievements = (exp.tags || []).map((tag) => {
      if (exp.metricKey === "projects" && tag.includes("Project")) {
        return `${totalProjectsCount} Proyek`;
      }
      if (exp.metricKey === "blogs" && tag.includes("Article")) {
        return blogsLoading ? "Blog" : `${blogs.length} Artikel`;
      }
      if (exp.metricKey === "photos" && tag.includes("Photo")) {
        return `${totalGalleryCount} Foto`;
      }
      return tag;
    });

    return {
      ...exp,
      displayAchievements: dynamicAchievements.length > 0 ? dynamicAchievements : (exp.achievements || []).slice(0, 3),
    };
  });

  const softSkills = (softskillsData.skills || []).slice(0, 6).map((skill) => ({
    id: skill.id,
    name: skill.name,
    level: skill.experience || 0,
  }));

  const certifications = (certificatesData.certificates || []).slice(0, 4);

  const leadProject = projects[0];
  const secondaryProjects = projects.slice(1, 3);

  const sectionMotionProps = prefersReducedMotion
    ? {}
    : {
      initial: { opacity: 0, y: 24 },
      whileInView: { opacity: 1, y: 0 },
      transition: { duration: 0.5 },
      viewport: { once: true, amount: 0.15 },
    };

  return (
    <div className="min-h-screen bg-[var(--color-gray-900)] text-white flex flex-col px-5 sm:px-10 md:px-16 lg:px-20 relative overflow-x-clip">
      <SEO
        canonicalPath="/"
        description="Portofolio resmi Syaiful Mukmin: Pendidik, Pengembang Web, dan Fotografer. Jelajahi proyek web, tulisan blog, dan dokumentasi galeri."
      />

      {/* Satu wash atmosferik halus di bagian atas untuk membingkai hero */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] -z-10 bg-[radial-gradient(ellipse_at_top,_rgba(6,182,212,0.14),_rgba(59,130,246,0.06)_45%,_transparent_75%)]"
      />

      {/* ━━━ 1. HERO & RINGKASAN DATA RIIL (ASYMMETRIC SPLIT) ━━━ */}
      <section className="max-w-6xl mx-auto w-full pt-14 pb-12 sm:pt-20 sm:pb-16 border-b border-slate-800/90">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <p className="text-cyan-300 text-sm font-semibold tracking-wide">
              Pendidik · Pengembang · Fotografer
            </p>
            <h1 className="text-3xl sm:text-5xl font-extrabold leading-tight bg-gradient-to-r from-cyan-300 via-blue-300 to-purple-400 bg-clip-text text-transparent">
              Muhammad Syaiful Mukmin
            </h1>
            <p className="text-slate-300 text-base sm:text-lg leading-relaxed max-w-2xl">
              Calon pendidik yang memadukan pengembangan perangkat lunak, seni visual fotografi, dan pembelajaran digital menjadi karya yang dapat langsung dipakai.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/projects"
                className={`min-h-[44px] px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-semibold inline-flex items-center gap-2 transition-colors shadow-lg shadow-cyan-950/60 ${FOCUS_RING}`}
              >
                Jelajahi Proyek
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/about"
                className={`min-h-[44px] px-6 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-semibold inline-flex items-center transition-colors ${FOCUS_RING}`}
              >
                Tentang &amp; Profil
              </Link>
              <Link
                to="/cv-saya"
                className={`min-h-[44px] px-4 py-3 rounded-xl text-cyan-300 hover:text-cyan-200 font-semibold inline-flex items-center transition-colors ${FOCUS_RING}`}
              >
                Lihat CV
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-slate-800/70 border border-slate-700/80 rounded-2xl p-5 sm:p-6">
              <h2 className="text-sm font-semibold text-slate-200 mb-4">
                Ringkasan Arsip Portofolio
              </h2>
              <div className="grid grid-cols-2 gap-3">
                {stats.map((stat) => {
                  const Icon = stat.icon;
                  return (
                    <Link
                      key={stat.label}
                      to={stat.to}
                      className={`group rounded-xl bg-slate-900/90 border border-slate-700/70 hover:border-cyan-400/60 p-4 transition-colors ${FOCUS_RING}`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <Icon className="w-5 h-5 text-cyan-400" aria-hidden="true" />
                        <span className="text-2xl font-bold text-white tabular-nums">{stat.value}</span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-300 group-hover:text-cyan-300 transition-colors">
                        {stat.label}
                      </p>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ━━━ 2. PROYEK UNGGULAN (HIERARKI: 1 UTAMA + 2 PENDUKUNG) ━━━ */}
      <motion.section className="max-w-6xl mx-auto w-full py-14 sm:py-16" {...sectionMotionProps}>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">Proyek Unggulan</h2>
            <p className="text-slate-300 text-sm sm:text-base mt-1">
              Karya perangkat lunak dan eksperimen web pilihan yang telah dirilis.
            </p>
          </div>
          <Link
            to="/projects"
            className={`min-h-[44px] inline-flex items-center gap-2 text-cyan-300 hover:text-cyan-200 font-semibold text-sm ${FOCUS_RING}`}
          >
            Semua Proyek ({totalProjectsCount})
          </Link>
        </div>

        {projects.length === 0 ? (
          <div className="bg-slate-800/60 border border-slate-700 rounded-2xl p-8 text-center text-slate-300">
            Belum ada data proyek yang tersedia saat ini.
          </div>
        ) : (
          <div className="space-y-6">
            {leadProject && (
              <Link
                to={`/projects/${leadProject.id}`}
                className={`block group rounded-2xl bg-slate-800/70 border border-slate-700/80 hover:border-cyan-400/70 overflow-hidden transition-colors ${FOCUS_RING}`}
              >
                <div className="grid md:grid-cols-12 items-stretch">
                  <div className="md:col-span-6 relative min-h-[220px] md:min-h-[280px] bg-slate-900 overflow-hidden">
                    <img
                      src={leadProject.image || "https://images.unsplash.com/photo-1557804506-669a67965ba0?auto=format&fit=crop&w=900&q=80"}
                      alt={leadProject.title}
                      width={800}
                      height={480}
                      className={`w-full h-full object-cover ${prefersReducedMotion ? "" : "group-hover:scale-105 transition-transform duration-500"
                        }`}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" />
                    {leadProject.label && (
                      <span className="absolute top-3 left-3 bg-cyan-700 text-white px-3 py-1 rounded-md text-xs font-semibold">
                        {leadProject.label}
                      </span>
                    )}
                  </div>
                  <div className="md:col-span-6 p-6 sm:p-8 flex flex-col justify-between">
                    <div>
                      <p className="text-xs font-semibold text-cyan-300 mb-2">
                        {leadProject.category || "Proyek Utama"}
                      </p>
                      <h3 className="text-xl sm:text-2xl font-bold text-white group-hover:text-cyan-300 transition-colors mb-3">
                        {leadProject.title}
                      </h3>
                      <p className="text-slate-300 text-sm sm:text-base leading-relaxed mb-5">
                        {leadProject.overview || leadProject.description}
                      </p>
                      <div className="flex flex-wrap gap-2 mb-5">
                        {leadProject.tech?.slice(0, 4).map((tech, j) => (
                          <span
                            key={j}
                            className="text-xs bg-slate-900 text-cyan-300 px-2.5 py-1 rounded-md border border-slate-700"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-4 border-t border-slate-700/80 text-xs sm:text-sm text-slate-300">
                      <span className="inline-flex items-center gap-1.5">
                        <Star className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                        Rating: {leadProject.rating || "N/A"}
                      </span>
                      <span className="text-cyan-300 font-semibold">Buka Detail Proyek</span>
                    </div>
                  </div>
                </div>
              </Link>
            )}

            {secondaryProjects.length > 0 && (
              <div className="grid md:grid-cols-2 gap-6">
                {secondaryProjects.map((project) => (
                  <Link
                    key={project.id}
                    to={`/projects/${project.id}`}
                    className={`block group rounded-2xl bg-slate-800/60 border border-slate-700/80 hover:border-cyan-400/70 overflow-hidden transition-colors ${FOCUS_RING}`}
                  >
                    <div className="relative h-48 bg-slate-900 overflow-hidden">
                      <img
                        src={project.image || "https://images.unsplash.com/photo-1557804506-669a67965ba0?auto=format&fit=crop&w=900&q=80"}
                        alt={project.title}
                        width={640}
                        height={360}
                        loading="lazy"
                        className={`w-full h-full object-cover ${prefersReducedMotion ? "" : "group-hover:scale-105 transition-transform duration-500"
                          }`}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" />
                      {project.label && (
                        <span className="absolute top-3 right-3 bg-slate-900/90 text-cyan-300 px-2.5 py-1 rounded-md text-xs font-semibold border border-slate-700">
                          {project.label}
                        </span>
                      )}
                    </div>
                    <div className="p-6">
                      <h3 className="text-lg font-bold text-white mb-2 group-hover:text-cyan-300 transition-colors">
                        {project.title}
                      </h3>
                      <p className="text-slate-300 text-sm mb-4 line-clamp-2">
                        {project.overview || project.description}
                      </p>
                      <div className="flex flex-wrap gap-2 mb-4">
                        {project.tech?.slice(0, 3).map((tech, j) => (
                          <span
                            key={j}
                            className="text-xs bg-slate-900 text-cyan-300 px-2 py-1 rounded border border-slate-700"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                      <div className="flex items-center justify-between text-xs text-slate-300">
                        <span className="flex items-center gap-1">
                          <Star className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
                          {project.rating || "N/A"}
                        </span>
                        <span>{project.category}</span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </motion.section>

      <AdSlot placement="home-inline" containerClassName="max-w-6xl mx-auto w-full py-10" />

      {/* ━━━ 3. KEAHLIAN & PENGALAMAN (TWO-COLUMN EDITORIAL SPLIT) ━━━ */}
      <motion.section
        className="max-w-6xl mx-auto w-full py-14 sm:py-16 border-t border-slate-800/90"
        {...sectionMotionProps}
      >
        <div className="grid lg:grid-cols-12 gap-10">
          {/* Kolom Kiri: Keahlian & Spesialisasi */}
          <div className="lg:col-span-5 space-y-6">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white">
                {specializationsData.sectionTitle || "Keahlian & Spesialisasi"}
              </h2>
              {specializationsData.sectionSubtitle && (
                <p className="text-slate-300 text-sm mt-2 leading-relaxed">
                  {specializationsData.sectionSubtitle}
                </p>
              )}
            </div>

            <div className="space-y-4">
              {specializations.map((spec, i) => (
                <div
                  key={spec.id || i}
                  className="bg-slate-800/60 border border-slate-700/80 rounded-xl p-5"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="p-2 rounded-lg bg-cyan-500/15 text-cyan-300 shrink-0">
                      {spec.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-base font-bold text-white mb-1">{spec.title}</h3>
                      {spec.description && (
                        <p className="text-slate-300 text-xs sm:text-sm mb-3 leading-relaxed">
                          {spec.description}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-1.5">
                        {(spec.skills || []).map((skill, j) => (
                          <span
                            key={j}
                            className="inline-flex items-center gap-1 text-xs text-slate-200 bg-slate-900 px-2.5 py-1 rounded border border-slate-700"
                          >
                            <ChevronRight className="w-3 h-3 text-cyan-400" aria-hidden="true" />
                            {skill}
                          </span>
                        ))}
                      </div>
                      {spec.link && (
                        <Link
                          to={spec.link}
                          className={`inline-flex items-center mt-3 min-h-[36px] text-xs text-cyan-300 hover:text-cyan-200 font-semibold ${FOCUS_RING}`}
                        >
                          Buka halaman terkait
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Kolom Kanan: Pengalaman & Pencapaian */}
          <div className="lg:col-span-7 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-white">
                  Pengalaman &amp; Pencapaian
                </h2>
                <p className="text-slate-300 text-sm mt-1">
                  Rekam jejak peran, proyek, dan kontribusi.
                </p>
              </div>
              <Link
                to="/cv-saya"
                className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-cyan-300 text-xs sm:text-sm font-semibold transition-colors ${FOCUS_RING}`}
              >
                <Briefcase className="w-4 h-4" aria-hidden="true" />
                Buka CV Lengkap
              </Link>
            </div>

            <div className="space-y-4">
              {experiences.map((exp, i) => (
                <article
                  key={exp.id || i}
                  className="bg-slate-800/60 border border-slate-700/80 rounded-xl p-5 sm:p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
                    <div>
                      <div className="text-cyan-300 text-xs font-semibold mb-1 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                        {exp.period}
                      </div>
                      <h3 className="text-lg font-bold text-white">{exp.title || exp.position}</h3>
                      <p className="text-slate-300 text-sm">{exp.company}</p>
                    </div>
                    <Briefcase className="w-5 h-5 text-purple-300 shrink-0" aria-hidden="true" />
                  </div>
                  <p className="text-slate-300 text-sm leading-relaxed mb-4">{exp.description}</p>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-2">
                      {(exp.displayAchievements || exp.achievements || []).map((achievement, j) => (
                        <span
                          key={j}
                          className="text-xs bg-slate-900 text-cyan-300 px-2.5 py-1 rounded border border-slate-700 font-medium"
                        >
                          {achievement}
                        </span>
                      ))}
                    </div>
                    {exp.link && (
                      <Link
                        to={exp.link}
                        className={`text-xs text-cyan-300 hover:text-cyan-200 font-semibold min-h-[36px] inline-flex items-center ${FOCUS_RING}`}
                      >
                        Detail pengalaman
                      </Link>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </motion.section>

      {/* ━━━ 4. PROYEK MENDATANG (SPOTLIGHT INTERAKTIF) ━━━ */}
      {comingSoon && comingSoon.length > 0 && (
        <motion.section
          className="max-w-6xl mx-auto w-full py-14 sm:py-16 border-t border-slate-800/90"
          {...sectionMotionProps}
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white">Proyek Mendatang</h2>
              <p className="text-slate-300 text-sm sm:text-base mt-1">
                Platform dan fitur yang sedang dalam tahap pengembangan.
              </p>
            </div>

            {comingSoon.length > 1 && (
              <div className="flex flex-wrap items-center gap-2">
                {comingSoon.map((item, idx) => {
                  const isSelected = idx === currentComingSoonIndex;
                  return (
                    <button
                      key={item.id || idx}
                      type="button"
                      onClick={() => setCurrentComingSoonIndex(idx)}
                      className={`min-h-[44px] px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer ${FOCUS_RING} ${isSelected
                          ? "bg-cyan-500/20 text-white border border-cyan-400/70"
                          : "bg-slate-800 text-slate-300 hover:text-white border border-slate-700"
                        }`}
                    >
                      {item.brand?.name || `Proyek ${idx + 1}`}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setIsUserPausedComingSoon((prev) => !prev)}
                  aria-label={isUserPausedComingSoon ? "Putar rotasi proyek" : "Jeda rotasi proyek"}
                  className={`min-h-[44px] min-w-[44px] p-2.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 hover:border-cyan-400/60 inline-flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
                >
                  {isUserPausedComingSoon ? (
                    <Play className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Pause className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            )}
          </div>

          {(() => {
            const project = comingSoon[currentComingSoonIndex] || comingSoon[0];
            const projectSlug =
              project?.slug ||
              (project?.id === 1 ? "komunitas-id" : project?.id === 2 ? "sinyal-live" : project?.id === 3 ? "discond" : project?.id);
            const targetUrl = `/coming-soon/${projectSlug}`;

            const IconComponent = getIconComponent(project?.brand?.logo || "FaRocket");
            const CommunityIcon = getIconComponent(project?.pages?.community?.icon || "FaUsers");
            const LivestreamIcon = getIconComponent(project?.pages?.livestream?.icon || "FaVideo");

            const isPurple = project?.themeColor === "purple";
            const themeClasses = isPurple
              ? {
                cardBg: "bg-slate-800/80",
                border: "border-purple-400/40",
                badge: "bg-purple-500/20 text-purple-200 border-purple-400/40",
                accentText: "text-purple-300",
                button: "from-purple-500 to-blue-600 hover:from-purple-400 hover:to-blue-500",
                boxBorder: "border-slate-700",
                boxBg: "bg-slate-900/90",
                iconColor: "text-purple-300",
              }
              : {
                cardBg: "bg-slate-800/80",
                border: "border-cyan-400/40",
                badge: "bg-cyan-500/20 text-cyan-200 border-cyan-400/40",
                accentText: "text-cyan-300",
                button: "from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500",
                boxBorder: "border-slate-700",
                boxBg: "bg-slate-900/90",
                iconColor: "text-cyan-300",
              };

            const validSocials = (project?.socialLinks || [])
              .filter((s) => s?.url && s.url !== "#")
              .slice(0, 5);

            const totalMembers = project?.pages?.community?.sections?.memberStats?.totalMembers;
            const totalForums = project?.pages?.community?.sections?.forum?.categories?.length;
            const totalEvents = project?.pages?.community?.sections?.events?.upcomingEvents?.length;

            return (
              <div
                onMouseEnter={() => setIsPausedComingSoon(true)}
                onMouseLeave={() => setIsPausedComingSoon(false)}
                onFocus={() => setIsPausedComingSoon(true)}
                onBlur={() => setIsPausedComingSoon(false)}
              >
                <AnimatePresence mode="wait">
                  <motion.div
                    key={project?.id || currentComingSoonIndex}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, y: -12 }}
                    transition={{ duration: 0.3 }}
                    className={`${themeClasses.cardBg} border ${themeClasses.border} rounded-2xl p-6 sm:p-8`}
                  >
                    <div className="grid lg:grid-cols-2 gap-8 items-start">
                      <div className="space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <Link to={targetUrl} className={`flex items-center gap-3 group rounded-lg ${FOCUS_RING}`}>
                            <div className="p-2.5 bg-slate-900 border border-slate-700 rounded-xl">
                              <IconComponent className={`w-6 h-6 ${themeClasses.iconColor}`} aria-hidden="true" />
                            </div>
                            <div>
                              <h3 className="text-xl sm:text-2xl font-bold text-white group-hover:text-cyan-300 transition-colors">
                                {project?.brand?.name || "Proyek"}
                              </h3>
                              <p className="text-slate-300 text-sm">
                                {project?.brand?.slogan || "Dalam pengembangan"}
                              </p>
                            </div>
                          </Link>
                          <span className={`px-3 py-1 ${themeClasses.badge} text-xs font-semibold rounded-md border`}>
                            Coming Soon
                          </span>
                        </div>

                        <div className="space-y-2">
                          <h4 className={`text-lg font-semibold ${themeClasses.accentText}`}>
                            {project?.content?.title || "Ringkasan Rencana"}
                          </h4>
                          <p className="text-slate-300 leading-relaxed text-sm sm:text-base">
                            {project?.content?.description || "Informasi proyek sedang disiapkan."}
                          </p>
                        </div>

                        {project?.content?.features && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {project.content.features.slice(0, 2).map((feature, index) => {
                              const FeatureIcon = getIconComponent(feature?.icon || "FaRocket");
                              return (
                                <div key={index} className={`bg-slate-900/80 rounded-lg p-3 border ${themeClasses.boxBorder}`}>
                                  <div className="flex items-center gap-2">
                                    <FeatureIcon className={`w-4 h-4 ${themeClasses.iconColor}`} aria-hidden="true" />
                                    <span className="text-sm text-white font-medium">{feature?.title || "Fitur"}</span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        <LaunchCountdown
                          launchDate={project?.launchDate}
                          labels={project?.countdownLabels}
                          themeClasses={themeClasses}
                          IconComponent={IconComponent}
                        />

                        <Link
                          to={targetUrl}
                          className={`min-h-[44px] w-full bg-gradient-to-r ${themeClasses.button} text-white py-3 px-5 rounded-xl font-semibold transition-colors inline-flex items-center justify-center gap-2 ${FOCUS_RING}`}
                        >
                          Buka Rincian {project?.brand?.name || "Proyek"}
                        </Link>
                      </div>

                      <div className="space-y-4">
                        <div className="bg-slate-900/80 rounded-xl p-5 border border-slate-700">
                          <div className="flex items-center gap-3 mb-3">
                            <div className="p-2 bg-cyan-500/15 rounded-lg">
                              <CommunityIcon className="w-5 h-5 text-cyan-300" aria-hidden="true" />
                            </div>
                            <div>
                              <span className="font-semibold text-white text-base">
                                {project?.pages?.community?.title || "Komunitas"}
                              </span>
                              <p className="text-xs sm:text-sm text-slate-300">
                                {project?.pages?.community?.description || "Ruang diskusi dan kolaborasi."}
                              </p>
                            </div>
                          </div>
                          {(totalMembers != null || totalForums != null || totalEvents != null) && (
                            <div className="grid grid-cols-3 gap-2 text-center pt-2 border-t border-slate-800">
                              {totalMembers != null && (
                                <div className="p-2">
                                  <div className="text-cyan-300 font-bold text-sm">
                                    {Number(totalMembers).toLocaleString("id-ID")}
                                  </div>
                                  <div className="text-xs text-slate-300">Anggota</div>
                                </div>
                              )}
                              {totalForums != null && (
                                <div className="p-2">
                                  <div className="text-cyan-300 font-bold text-sm">{totalForums}</div>
                                  <div className="text-xs text-slate-300">Forum</div>
                                </div>
                              )}
                              {totalEvents != null && (
                                <div className="p-2">
                                  <div className="text-cyan-300 font-bold text-sm">{totalEvents}</div>
                                  <div className="text-xs text-slate-300">Acara</div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="bg-slate-900/80 rounded-xl p-5 border border-slate-700">
                          <div className="flex items-center gap-3 mb-3">
                            <div className="p-2 bg-blue-500/15 rounded-lg">
                              <LivestreamIcon className="w-5 h-5 text-blue-300" aria-hidden="true" />
                            </div>
                            <div>
                              <span className="font-semibold text-white text-base">
                                {project?.pages?.livestream?.title || "Siaran Langsung"}
                              </span>
                              <p className="text-xs sm:text-sm text-slate-300">
                                {project?.pages?.livestream?.description || "Dukungan video & siaran."}
                              </p>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {(project?.pages?.livestream?.contentCategories?.slice(0, 3) || []).map((category, index) => {
                              const CategoryIcon = getIconComponent(category?.icon || "FaVideo");
                              return (
                                <span
                                  key={index}
                                  className="text-xs bg-slate-800 text-slate-200 px-2.5 py-1 rounded border border-slate-700 flex items-center gap-1.5"
                                >
                                  <CategoryIcon className="w-3 h-3 text-cyan-300" aria-hidden="true" />
                                  {category?.name || "Kategori"}
                                </span>
                              );
                            })}
                          </div>
                        </div>

                        {project?.technology && (
                          <div className="bg-slate-900/80 rounded-xl p-5 border border-slate-700">
                            <div className="flex items-center gap-2.5 mb-3">
                              <FaCode className="w-4 h-4 text-cyan-300" aria-hidden="true" />
                              <span className="font-semibold text-white text-sm">Teknologi Utama</span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {[
                                project.technology.frontend?.framework,
                                project.technology.backend?.framework,
                                project.technology.backend?.database,
                              ]
                                .filter(Boolean)
                                .map((itemTech, idx) => (
                                  <span
                                    key={idx}
                                    className="text-xs bg-slate-800 text-cyan-300 px-2.5 py-1 rounded border border-slate-700"
                                  >
                                    {itemTech}
                                  </span>
                                ))}
                            </div>
                          </div>
                        )}

                        {validSocials.length > 0 && (
                          <div className="flex justify-start gap-2 pt-1">
                            {validSocials.map((social, index) => {
                              const SocialIcon = getIconComponent(social?.icon || "FaTwitter");
                              return (
                                <a
                                  key={index}
                                  href={social.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  aria-label={`Ikuti ${project?.brand?.name || "Proyek"} di ${social?.name || "Media Sosial"}`}
                                  className={`min-h-[44px] min-w-[44px] p-2.5 bg-slate-900 hover:bg-slate-700 border border-slate-700 rounded-lg inline-flex items-center justify-center text-slate-300 hover:text-cyan-300 transition-colors ${FOCUS_RING}`}
                                >
                                  <SocialIcon className="w-4 h-4" aria-hidden="true" />
                                </a>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            );
          })()}
        </motion.section>
      )}

      {/* ━━━ 5. ARTIKEL TERBARU (DENGAN LOADING, ERROR, EMPTY STATE) ━━━ */}
      <motion.section
        className="max-w-6xl mx-auto w-full py-14 sm:py-16 border-t border-slate-800/90"
        {...sectionMotionProps}
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">Artikel Terbaru</h2>
            <p className="text-slate-300 text-sm sm:text-base mt-1">
              Catatan teknis, refleksi pendidikan, dan dokumentasi proyek.
            </p>
          </div>
          <Link
            to="/blog"
            className={`min-h-[44px] inline-flex items-center text-cyan-300 hover:text-cyan-200 font-semibold text-sm ${FOCUS_RING}`}
          >
            Semua Artikel
          </Link>
        </div>

        {blogsLoading ? (
          <div className="bg-slate-800/60 border border-slate-700 rounded-2xl p-8 text-center text-slate-300">
            Memuat daftar artikel...
          </div>
        ) : blogsError ? (
          <div className="bg-slate-800/60 border border-slate-700 rounded-2xl p-8 text-center space-y-3">
            <AlertCircle className="w-6 h-6 text-cyan-300 mx-auto" aria-hidden="true" />
            <p className="text-slate-200 text-sm">Gagal memuat artikel terbaru.</p>
            <button
              type="button"
              onClick={loadBlogs}
              className={`min-h-[44px] px-5 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-sm font-semibold cursor-pointer ${FOCUS_RING}`}
            >
              Muat Ulang Artikel
            </button>
          </div>
        ) : blogs.length === 0 ? (
          <div className="bg-slate-800/60 border border-slate-700 rounded-2xl p-8 text-center text-slate-300">
            Belum ada artikel yang dipublikasikan.
          </div>
        ) : (
          (() => {
            const currentBlog = blogs[currentBlogIndex % blogs.length] || blogs[0];
            return (
              <div
                onMouseEnter={() => setIsPausedBlog(true)}
                onMouseLeave={() => setIsPausedBlog(false)}
                onFocus={() => setIsPausedBlog(true)}
                onBlur={() => setIsPausedBlog(false)}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div className="flex items-center gap-2">
                    {blogs.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={prevBlog}
                          aria-label="Artikel Sebelumnya"
                          className={`min-h-[44px] min-w-[44px] p-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 inline-flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
                        >
                          <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={nextBlog}
                          aria-label="Artikel Selanjutnya"
                          className={`min-h-[44px] min-w-[44px] p-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 inline-flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
                        >
                          <ChevronRight className="w-5 h-5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsUserPausedBlog((prev) => !prev)}
                          aria-label={isUserPausedBlog ? "Putar rotasi artikel" : "Jeda rotasi artikel"}
                          className={`min-h-[44px] min-w-[44px] p-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 inline-flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
                        >
                          {isUserPausedBlog ? (
                            <Play className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <Pause className="w-4 h-4" aria-hidden="true" />
                          )}
                        </button>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5" role="tablist" aria-label="Pilih artikel">
                    {blogs.map((item, idx) => {
                      const isSelected = idx === currentBlogIndex % blogs.length;
                      return (
                        <button
                          key={item.id || idx}
                          type="button"
                          role="tab"
                          aria-selected={isSelected}
                          onClick={() => setCurrentBlogIndex(idx)}
                          aria-label={`Artikel ${idx + 1}: ${item.title || ""}`}
                          className={`min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer rounded-lg ${FOCUS_RING}`}
                        >
                          <span
                            className={`block h-2 rounded-full transition-all ${isSelected ? "w-6 bg-cyan-400" : "w-2 bg-slate-600 hover:bg-slate-400"
                              }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentBlog.id || currentBlog.slug || currentBlogIndex}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, y: -10 }}
                    transition={{ duration: 0.3 }}
                  >
                    <Link
                      to={currentBlog.url || `/blog/${currentBlog.slug}`}
                      className={`block group rounded-2xl bg-slate-800/70 border border-slate-700/80 hover:border-cyan-400/70 overflow-hidden transition-colors ${FOCUS_RING}`}
                    >
                      <div className="flex flex-col md:flex-row">
                        <div className="relative md:w-5/12 h-56 md:h-auto min-h-[220px] overflow-hidden bg-slate-900">
                          <img
                            src={
                              currentBlog.thumbnail ||
                              "https://images.unsplash.com/photo-1516979187457-637abb4f9353?auto=format&fit=crop&w=900&q=80"
                            }
                            alt={currentBlog.title}
                            width={640}
                            height={400}
                            className={`w-full h-full object-cover ${prefersReducedMotion ? "" : "group-hover:scale-105 transition-transform duration-500"
                              }`}
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />
                          {currentBlog.featured && (
                            <span className="absolute top-3 left-3 bg-blue-600 text-white px-2.5 py-1 rounded-md text-xs font-semibold">
                              Featured
                            </span>
                          )}
                        </div>

                        <div className="p-6 md:p-8 md:w-7/12 flex flex-col justify-between">
                          <div>
                            <div className="flex items-center gap-2 mb-3">
                              <Tag className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
                              <span className="text-xs text-cyan-300 font-semibold">
                                {currentBlog.category || "Artikel"}
                              </span>
                            </div>
                            <h3 className="text-xl md:text-2xl font-bold mb-3 group-hover:text-cyan-300 transition-colors line-clamp-2 text-white">
                              {currentBlog.title}
                            </h3>
                            <p className="text-slate-300 text-sm md:text-base mb-6 line-clamp-3 leading-relaxed">
                              {currentBlog.excerpt || currentBlog.description}
                            </p>
                          </div>

                          <div className="flex items-center justify-between text-xs sm:text-sm text-slate-300 pt-4 border-t border-slate-700/80">
                            <div className="flex items-center gap-4">
                              <span className="flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
                                {currentBlog.readTime}
                              </span>
                              <span className="flex items-center gap-1.5">
                                <Eye className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
                                {currentBlog.views || "0"}
                              </span>
                            </div>
                            <span className="text-cyan-300 font-semibold">Baca Artikel</span>
                          </div>
                        </div>
                      </div>
                    </Link>
                  </motion.div>
                </AnimatePresence>
              </div>
            );
          })()
        )}
      </motion.section>

      {/* ━━━ 6. GALERI FOTOGRAFI & VIDEO SHORTS ━━━ */}
      {gallery.length > 0 && (
        <motion.section
          className="max-w-6xl mx-auto w-full py-14 sm:py-16 border-t border-slate-800/90"
          {...sectionMotionProps}
          onMouseEnter={() => setIsPausedGallery(true)}
          onMouseLeave={() => setIsPausedGallery(false)}
          onFocus={() => setIsPausedGallery(true)}
          onBlur={() => setIsPausedGallery(false)}
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white">Galeri Fotografi</h2>
              <p className="text-sm sm:text-base text-slate-300 mt-1">
                Koleksi dokumentasi dan potret pilihan ({totalGalleryCount} item tersedia).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {gallery.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={rotateNextGalleryCard}
                    aria-label="Ganti Foto Berikutnya"
                    className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-semibold text-cyan-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 inline-flex items-center gap-1.5 cursor-pointer ${FOCUS_RING}`}
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    Acak Foto
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsUserPausedGallery((prev) => !prev)}
                    aria-label={isUserPausedGallery ? "Putar rotasi galeri" : "Jeda rotasi galeri"}
                    className={`min-h-[44px] min-w-[44px] p-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 inline-flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
                  >
                    {isUserPausedGallery ? (
                      <Play className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Pause className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </>
              )}
              <Link
                to="/photography"
                className={`min-h-[44px] px-3 py-2 text-cyan-300 hover:text-cyan-200 font-semibold inline-flex items-center text-sm ${FOCUS_RING}`}
              >
                Buka Galeri Foto
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {displayedGalleryIndices.map((galleryIdx, slotIndex) => {
              const item = gallery[galleryIdx];
              if (!item) return null;
              const isActive =
                slotIndex ===
                (activeGallerySlot - 1 + displayedGalleryIndices.length) % displayedGalleryIndices.length;

              return (
                <div key={slotIndex} className="relative h-56 rounded-xl overflow-hidden">
                  <OptimizedGalleryCard item={item} isActive={isActive} reducedMotion={prefersReducedMotion} />
                </div>
              );
            })}
          </div>
        </motion.section>
      )}

      {shorts.length > 0 && (
        <motion.section
          className="max-w-6xl mx-auto w-full py-12 sm:py-14 border-t border-slate-800/90"
          {...sectionMotionProps}
          onMouseEnter={() => setIsPausedShorts(true)}
          onMouseLeave={() => setIsPausedShorts(false)}
          onFocus={() => setIsPausedShorts(true)}
          onBlur={() => setIsPausedShorts(false)}
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white">Video Shorts</h2>
              <p className="text-sm sm:text-base text-slate-300 mt-1">
                Cuplikan video singkat acara dan dokumentasi di balik layar.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {shorts.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={rotateNextShortCard}
                    aria-label="Ganti Video Short Berikutnya"
                    className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-semibold text-cyan-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 inline-flex items-center gap-1.5 cursor-pointer ${FOCUS_RING}`}
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    Acak Klip
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsUserPausedShorts((prev) => !prev)}
                    aria-label={isUserPausedShorts ? "Putar rotasi shorts" : "Jeda rotasi shorts"}
                    className={`min-h-[44px] min-w-[44px] p-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 inline-flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
                  >
                    {isUserPausedShorts ? (
                      <Play className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Pause className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </>
              )}
              <Link
                to="/gallery"
                className={`min-h-[44px] px-3 py-2 text-cyan-300 hover:text-cyan-200 font-semibold inline-flex items-center text-sm ${FOCUS_RING}`}
              >
                Buka Semua Shorts
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {displayedShortIndices.map((shortIdx, slotIndex) => {
              const item = shorts[shortIdx];
              if (!item) return null;
              const isActive =
                slotIndex ===
                (activeShortSlot - 1 + displayedShortIndices.length) % displayedShortIndices.length;

              return (
                <div key={slotIndex} className="relative mx-auto w-full max-w-[340px] aspect-[9/16] rounded-xl overflow-hidden">
                  <Link to={`/gallery/shorts/${item.id}`} className={`block h-full group rounded-xl ${FOCUS_RING}`}>
                    <div
                      className={`relative h-full rounded-xl overflow-hidden cursor-pointer bg-slate-900 border transition-colors ${isActive ? "border-cyan-400/70" : "border-slate-700/80 hover:border-cyan-400/60"
                        }`}
                    >
                      <LazyPlayVideo
                        src={item.src}
                        poster={item.poster || item.thumbnail}
                        reducedMotion={prefersReducedMotion}
                        className={`w-full h-full object-cover ${prefersReducedMotion ? "" : "group-hover:scale-105 transition-transform duration-500"
                          }`}
                      />

                      <div className="absolute top-3 left-3 z-20 flex items-center gap-1.5">
                        <span className="bg-cyan-700/95 backdrop-blur-sm text-white px-2.5 py-0.5 rounded text-[11px] font-semibold flex items-center gap-1">
                          <Video className="w-3 h-3" aria-hidden="true" />
                          Short
                        </span>
                        {item.duration && (
                          <span className="bg-slate-950/85 text-slate-100 px-2 py-0.5 rounded text-[11px] font-medium">
                            {item.duration}
                          </span>
                        )}
                      </div>

                      <div className="absolute inset-0 z-20 bg-gradient-to-t from-slate-950/95 via-slate-950/35 to-transparent flex flex-col justify-end p-4">
                        <h3 className="text-white font-semibold text-sm mb-1.5 line-clamp-2 group-hover:text-cyan-300 transition-colors">
                          {item.title}
                        </h3>
                        <div className="flex items-center justify-between text-xs text-slate-200">
                          <span className="flex items-center gap-1 truncate">
                            <Tag className="w-3 h-3 text-cyan-400 shrink-0" aria-hidden="true" />
                            <span className="truncate">{item.category || "Shorts"}</span>
                          </span>
                          {item.engagement?.views != null && (
                            <span className="flex items-center gap-1 text-slate-200 shrink-0 ml-2">
                              <Eye className="w-3 h-3 text-cyan-400" aria-hidden="true" />
                              {Number(item.engagement.views).toLocaleString("id-ID")}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </Link>
                </div>
              );
            })}
          </div>
        </motion.section>
      )}

      {/* ━━━ 7. SOFT SKILLS, SERTIFIKASI & MINI APLIKASI (COMPACT SUMMARY) ━━━ */}
      <motion.section
        className="max-w-6xl mx-auto w-full py-14 sm:py-16 border-t border-slate-800/90 space-y-12"
        {...sectionMotionProps}
      >
        <div className="grid lg:grid-cols-2 gap-10">
          {/* Soft Skills */}
          <div className="space-y-5">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold text-white">Soft Skills</h2>
                <p className="text-slate-300 text-sm mt-1">Kompetensi interpersonal dan kolaborasi.</p>
              </div>
              <Link
                to="/SoftSkills"
                className={`min-h-[44px] inline-flex items-center text-cyan-300 hover:text-cyan-200 text-sm font-semibold ${FOCUS_RING}`}
              >
                Semua Soft Skills
              </Link>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              {softSkills.map((skill, i) => (
                <Link
                  key={skill.id || i}
                  to={`/SoftSkills/${skill.id}`}
                  className={`block p-4 rounded-xl bg-slate-800/60 hover:bg-slate-800 border border-slate-700/80 hover:border-cyan-400/60 transition-colors ${FOCUS_RING}`}
                >
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-semibold text-sm text-white">{skill.name}</span>
                    <span className="text-cyan-300 font-bold text-xs tabular-nums">{skill.level}%</span>
                  </div>
                  <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-400 to-blue-500 rounded-full"
                      style={{ width: `${skill.level}%` }}
                    />
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Sertifikasi */}
          <div className="space-y-5">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold text-white">Sertifikasi</h2>
                <p className="text-slate-300 text-sm mt-1">Pelatihan terverifikasi yang telah diselesaikan.</p>
              </div>
              <Link
                to="/certificates"
                className={`min-h-[44px] inline-flex items-center text-cyan-300 hover:text-cyan-200 text-sm font-semibold ${FOCUS_RING}`}
              >
                Semua Sertifikasi ({totalCertCount})
              </Link>
            </div>
            <div className="space-y-3">
              {certifications.map((cert, i) => (
                <div
                  key={i}
                  className="bg-slate-800/60 border border-slate-700/80 rounded-xl p-4 flex items-center gap-3.5"
                >
                  <Award className="w-6 h-6 text-cyan-400 shrink-0" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-sm text-white truncate">
                      {cert.title || cert.name}
                    </h3>
                    <div className="flex items-center justify-between text-xs text-slate-300 mt-0.5">
                      <span className="truncate">{cert.issuer || cert.provider}</span>
                      <span className="text-cyan-300 font-medium shrink-0 ml-2">{cert.year}</span>
                    </div>
                  </div>
                  <CheckCircle className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Utility Bar: Mini Aplikasi */}
        <div className="bg-slate-800/50 border border-slate-700/80 rounded-2xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-xl font-bold text-white">Aplikasi &amp; Alat Interaktif</h2>
              <p className="text-sm text-slate-300">Mini aplikasi web yang dapat dicoba langsung di browser.</p>
            </div>
            <Link
              to="/daftar-aplikasi"
              className={`min-h-[44px] px-4 py-2 rounded-lg bg-slate-900 border border-slate-700 hover:border-cyan-400/60 text-cyan-300 text-sm font-semibold inline-flex items-center ${FOCUS_RING}`}
            >
              Buka Direktori Aplikasi
            </Link>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <Link
              to="/zodiak"
              className={`group rounded-xl bg-slate-900/90 border border-slate-700/80 hover:border-cyan-400/60 p-4 transition-colors flex flex-col justify-between ${FOCUS_RING}`}
            >
              <div>
                <h3 className="font-bold text-base text-white group-hover:text-cyan-300 transition-colors mb-1">
                  Zodiak Calculator
                </h3>
                <p className="text-slate-300 text-xs sm:text-sm">
                  Bacaan horoskop, tarot harian, dan kecocokan zodiak.
                </p>
              </div>
              <span className="mt-3 text-xs font-semibold text-cyan-300">Buka Kalkulator Zodiak</span>
            </Link>

            <Link
              to="/qodam"
              className={`group rounded-xl bg-slate-900/90 border border-slate-700/80 hover:border-cyan-400/60 p-4 transition-colors flex flex-col justify-between ${FOCUS_RING}`}
            >
              <div>
                <h3 className="font-bold text-base text-white group-hover:text-cyan-300 transition-colors mb-1">
                  Cek Qodam Online
                </h3>
                <p className="text-slate-300 text-xs sm:text-sm">
                  Aplikasi hiburan persona dengan efek visual 4 elemen.
                </p>
              </div>
              <span className="mt-3 text-xs font-semibold text-cyan-300">Buka Cek Qodam</span>
            </Link>

            <Link
              to="/daftar-aplikasi"
              className={`group rounded-xl bg-slate-900/90 border border-slate-700/80 hover:border-cyan-400/60 p-4 transition-colors flex flex-col justify-between ${FOCUS_RING}`}
            >
              <div>
                <h3 className="font-bold text-base text-white group-hover:text-cyan-300 transition-colors mb-1">
                  Direktori Aplikasi
                </h3>
                <p className="text-slate-300 text-xs sm:text-sm">
                  Seluruh koleksi mini aplikasi dan eksperimen interaktif.
                </p>
              </div>
              <span className="mt-3 text-xs font-semibold text-cyan-300">Lihat Direktori</span>
            </Link>
          </div>
        </div>
      </motion.section>

      {/* ━━━ 8. CTA PENUTUP ━━━ */}
      <motion.section className="max-w-5xl mx-auto w-full py-12 pb-20" {...sectionMotionProps}>
        <div className="bg-slate-800/80 border border-cyan-500/35 rounded-2xl p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-bold text-white">
              Tertarik Berkolaborasi atau Berdiskusi?
            </h2>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              Terbuka untuk diskusi pengembangan web, proyek edukasi digital, maupun dokumentasi fotografi.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to="/contact"
              className={`min-h-[44px] px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-semibold inline-flex items-center transition-colors ${FOCUS_RING}`}
            >
              Hubungi Saya
            </Link>
            <Link
              to="/blog"
              className={`min-h-[44px] px-6 py-3 rounded-xl bg-slate-900 hover:bg-slate-700 border border-slate-600 text-slate-100 font-semibold inline-flex items-center transition-colors ${FOCUS_RING}`}
            >
              Baca Blog
            </Link>
          </div>
        </div>
      </motion.section>
    </div>
  );
}
