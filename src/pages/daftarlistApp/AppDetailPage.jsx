import React, { useState, useMemo, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  Check,
  Copy,
  Star,
  Calendar,
  Layers,
  Code2,
  ShieldCheck,
  FolderGit2,
} from "lucide-react";
import { APPS_DATA } from "./data/appsData";
import { getTechLanguageInfo } from "../../utils/techRouteHelper";
import SEO from "../../components/SEO";

export default function AppDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [id]);

  const { app, appNumber, relatedApps } = useMemo(() => {
    const idx = APPS_DATA.findIndex((item) => item.id === id);
    const found = idx >= 0 ? APPS_DATA[idx] : null;
    const related = found
      ? APPS_DATA.filter((item) => item.id !== found.id && item.category === found.category).slice(
          0,
          3
        )
      : [];
    return {
      app: found,
      appNumber: idx >= 0 ? String(idx + 1).padStart(2, "0") : null,
      relatedApps: related,
    };
  }, [id]);

  if (!app) {
    return (
      <div className="min-h-screen bg-[#0f172a] text-white flex items-center justify-center px-4 py-20">
        <div className="max-w-lg w-full text-center bg-[#1e293b]/80 border border-cyan-500/20 rounded-3xl p-8">
          <h1 className="text-2xl font-bold mb-2">Aplikasi Tidak Ditemukan</h1>
          <p className="text-gray-300 text-sm mb-6">
            Entri aplikasi dengan ID tersebut tidak tersedia di direktori.
          </p>
          <button
            type="button"
            onClick={() => navigate("/daftar-aplikasi")}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-semibold text-sm min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Kembali ke Daftar Aplikasi</span>
          </button>
        </div>
      </div>
    );
  }

  const handleCopyLink = () => {
    const fullUrl = window.location.href;
    navigator.clipboard.writeText(fullUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    });
  };

  return (
    <div className="min-h-screen bg-[#0f172a] text-white pt-24 pb-20 px-4 sm:px-6 lg:px-8 relative overflow-x-clip">
      <SEO
        title={`${app.title} - Detail Aplikasi`}
        description={app.description}
        keywords={`${app.title}, ${app.categoryLabel}, ${(app.techStack || []).join(", ")}`}
        canonicalPath={`/daftar-aplikasi/detail/${app.id}`}
      />

      {/* Subtle Ambient Wash */}
      <div
        className="absolute top-0 left-1/2 -translate-x-1/2 w-[640px] h-[320px] pointer-events-none opacity-20"
        style={{
          background:
            "radial-gradient(ellipse at top, rgba(6, 182, 212, 0.35) 0%, rgba(59, 130, 246, 0.12) 50%, transparent 75%)",
        }}
        aria-hidden="true"
      />

      <div className="max-w-5xl mx-auto relative z-10 space-y-8">
        {/* Back Navigation */}
        <div className="flex items-center justify-between gap-4">
          <Link
            to="/daftar-aplikasi"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1e293b]/80 border border-cyan-500/20 hover:border-cyan-400/50 text-gray-200 hover:text-cyan-300 text-xs sm:text-sm font-semibold transition-colors min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Kembali ke Daftar Aplikasi</span>
          </Link>

          {appNumber && (
            <span className="px-3 py-1.5 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs font-bold">
              Aplikasi #{appNumber}
            </span>
          )}
        </div>

        {/* Hero Header Card */}
        <header className="rounded-3xl bg-gradient-to-br from-[#1e293b]/90 to-[#0f172a]/95 border border-cyan-500/25 p-6 sm:p-8 shadow-xl">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
            <div className="flex items-start gap-4 sm:gap-5">
              <div
                className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br ${app.themeGradient} flex items-center justify-center text-3xl sm:text-4xl shrink-0 shadow-lg`}
                aria-hidden="true"
              >
                {app.emoji || "🚀"}
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                    {app.categoryLabel}
                  </span>
                  {app.badge && (
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${app.badgeColor}`}
                    >
                      {app.badge}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    {app.status}
                  </span>
                </div>

                <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
                  {app.title}
                </h1>
                <p className="text-sm sm:text-base text-cyan-300 font-medium">{app.subtitle}</p>
              </div>
            </div>

            {/* Primary Actions */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                to={app.path}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-xs sm:text-sm shadow-md transition-all min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <span>{app.category === "projects" ? "Buka Halaman Proyek" : "Buka Aplikasi"}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>

              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-gray-200 border border-white/15 text-xs sm:text-sm font-semibold transition-colors min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                    <span className="text-emerald-300">Disalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" aria-hidden="true" />
                    <span>Salin Tautan</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Quick Metrics Strip */}
          <div className="grid grid-cols-3 gap-3 mt-6 pt-6 border-t border-white/10">
            <div className="bg-[#0f172a]/80 rounded-2xl p-3.5 border border-white/10">
              <div className="text-xs text-gray-400">Rating</div>
              <div className="font-bold text-amber-300 flex items-center gap-1.5 mt-1 text-sm sm:text-base">
                <Star className="w-4 h-4 fill-amber-400 text-amber-400" aria-hidden="true" />
                <span>{app.rating || "4.8"}</span>
              </div>
            </div>
            <div className="bg-[#0f172a]/80 rounded-2xl p-3.5 border border-white/10">
              <div className="text-xs text-gray-400">Tahun Rilis</div>
              <div className="font-bold text-cyan-300 flex items-center gap-1.5 mt-1 text-sm sm:text-base">
                <Calendar className="w-4 h-4" aria-hidden="true" />
                <span>{app.releaseYear || "2026"}</span>
              </div>
            </div>
            <div className="bg-[#0f172a]/80 rounded-2xl p-3.5 border border-white/10">
              <div className="text-xs text-gray-400">Akses</div>
              <div className="font-bold text-emerald-300 flex items-center gap-1.5 mt-1 text-sm sm:text-base">
                <Layers className="w-4 h-4" aria-hidden="true" />
                <span>{app.isInternal ? "Internal Web" : "Eksternal"}</span>
              </div>
            </div>
          </div>
        </header>

        {/* Preview Image + External Links */}
        {app.image && (
          <div className="rounded-3xl overflow-hidden border border-cyan-500/20 bg-[#1e293b]/60">
            <img
              src={app.image}
              alt={`Pratinjau ${app.title}`}
              width={1200}
              height={600}
              className="w-full h-56 sm:h-80 object-cover"
            />
          </div>
        )}

        {/* Description & Highlights */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 bg-[#1e293b]/75 border border-cyan-500/20 rounded-3xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-white">Tentang Aplikasi</h2>
            <p className="text-gray-200 leading-relaxed text-sm sm:text-base">
              {app.description}
            </p>

            {app.highlights && (
              <div className="p-4 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-200 text-xs sm:text-sm leading-relaxed">
                <strong className="text-cyan-300 block mb-1">Sorotan Utama</strong>
                {Array.isArray(app.highlights) ? app.highlights.join(", ") : app.highlights}
              </div>
            )}

            {(app.externalLink || app.repoLink) && (
              <div className="flex flex-wrap gap-3 pt-2">
                {app.externalLink && (
                  <a
                    href={app.externalLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-cyan-300 border border-cyan-500/30 text-xs sm:text-sm font-semibold min-h-[44px]"
                  >
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    <span>Kunjungi Demo Eksternal</span>
                  </a>
                )}
                {app.repoLink && (
                  <a
                    href={app.repoLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-200 border border-white/15 text-xs sm:text-sm font-semibold min-h-[44px]"
                  >
                    <FolderGit2 className="w-4 h-4" aria-hidden="true" />
                    <span>Lihat Repositori</span>
                  </a>
                )}
              </div>
            )}
          </section>

          {/* Tech Stack */}
          <section className="lg:col-span-5 bg-[#1e293b]/75 border border-cyan-500/20 rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Code2 className="w-5 h-5 text-cyan-400" aria-hidden="true" />
              <h2 className="text-lg font-bold text-white">Teknologi & Stack</h2>
            </div>
            <p className="text-xs text-gray-300">
              Pilih teknologi di bawah untuk melihat detail penguasaannya di halaman Bahasa.
            </p>
            <div className="flex flex-wrap gap-2">
              {(app.techStack || []).map((tech) => {
                const techInfo = getTechLanguageInfo(tech);
                return (
                  <Link
                    key={tech}
                    to={techInfo.url}
                    className="px-3 py-2 rounded-xl text-xs font-medium bg-cyan-950/60 hover:bg-cyan-900/80 text-cyan-200 hover:text-white border border-cyan-500/30 hover:border-cyan-400 transition-colors min-h-[44px] inline-flex items-center"
                  >
                    {tech}
                  </Link>
                );
              })}
            </div>
          </section>
        </div>

        {/* Key Features */}
        {app.keyFeatures && app.keyFeatures.length > 0 && (
          <section className="bg-[#1e293b]/75 border border-cyan-500/20 rounded-3xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-white">Fitur Unggulan</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {app.keyFeatures.map((feat, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#0f172a]/80 border border-white/10 text-gray-200 text-xs sm:text-sm"
                >
                  <span className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <span className="leading-relaxed">{feat}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Related Apps */}
        {relatedApps.length > 0 && (
          <section className="space-y-4 pt-4">
            <h2 className="text-xl font-bold text-white">Aplikasi Sejenis</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {relatedApps.map((rel) => (
                <Link
                  key={rel.id}
                  to={`/daftar-aplikasi/detail/${rel.id}`}
                  className="p-4 rounded-2xl bg-[#1e293b]/75 border border-cyan-500/20 hover:border-cyan-400/50 transition-colors flex flex-col justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl" aria-hidden="true">
                      {rel.emoji || "🚀"}
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-bold text-sm text-white truncate">{rel.title}</h3>
                      <p className="text-xs text-cyan-300 truncate">{rel.categoryLabel}</p>
                    </div>
                  </div>
                  <p className="text-xs text-gray-300 line-clamp-2">{rel.description}</p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
