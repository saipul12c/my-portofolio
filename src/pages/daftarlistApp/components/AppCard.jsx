import React from "react";
import { Link } from "react-router-dom";
import { Star } from "lucide-react";
import { getTechLanguageInfo } from "../../../utils/techRouteHelper";

export default function AppCard({ app, index = 1, viewMode = "grid" }) {
  const formattedNumber = String(index).padStart(2, "0");
  const detailUrl = `/daftar-aplikasi/detail/${app.id}`;

  if (viewMode === "list") {
    return (
      <article className="group flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-5 rounded-2xl bg-[#1e293b]/75 hover:bg-[#1e293b] border border-cyan-500/20 hover:border-cyan-400/50 transition-colors duration-200">
        {/* Left: Number, Icon & Title */}
        <div className="flex items-center gap-4 min-w-0 flex-1">
          <span className="px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs font-bold tabular-nums shrink-0">
            #{formattedNumber}
          </span>

          <div
            className={`w-12 h-12 rounded-xl bg-gradient-to-br ${app.themeGradient} flex items-center justify-center text-2xl shrink-0`}
            aria-hidden="true"
          >
            <span>{app.emoji || "🚀"}</span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base sm:text-lg font-bold text-white group-hover:text-cyan-300 transition-colors truncate">
                <Link
                  to={detailUrl}
                  className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded"
                >
                  {app.title}
                </Link>
              </h3>
              <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-white/5 border border-white/10 text-cyan-300">
                {app.categoryLabel}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-gray-300 line-clamp-1 mt-1">
              {app.subtitle}
            </p>
          </div>
        </div>

        {/* Center: Rating & Tech */}
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {app.techStack?.slice(0, 2).map((tech) => {
            const techInfo = getTechLanguageInfo(tech);
            return (
              <Link
                key={tech}
                to={techInfo.url}
                className="hidden lg:inline-flex items-center px-2.5 py-1.5 rounded-lg text-xs bg-slate-800/80 hover:bg-cyan-500/20 text-gray-200 hover:text-cyan-200 border border-slate-700/60 hover:border-cyan-500/40 transition-colors"
              >
                {tech}
              </Link>
            );
          })}
          <span className="inline-flex items-center gap-1 text-xs text-amber-300 font-bold px-2.5 py-1.5 bg-amber-500/10 rounded-lg">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
            {app.rating}
          </span>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2.5 w-full md:w-auto justify-end border-t md:border-t-0 pt-3 md:pt-0 border-white/10">
          <Link
            to={detailUrl}
            className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-200 hover:text-white text-xs font-semibold border border-white/10 transition-colors min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            Detail
          </Link>
          <Link
            to={app.path}
            className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-xs font-bold transition-all min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <span>{app.category === "projects" ? "Lihat" : "Buka"}</span>
          </Link>
        </div>
      </article>
    );
  }

  // Spacious 2-Column Grid View
  return (
    <article className="group flex flex-col justify-between rounded-3xl bg-gradient-to-br from-[#1e293b]/85 to-[#0f172a]/95 border border-cyan-500/20 hover:border-cyan-400/50 p-6 sm:p-7 transition-colors duration-200">
      <div>
        {/* Top Bar: Number + Avatar + Category/Rating */}
        <div className="flex items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-3.5 min-w-0">
            <span className="px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs font-bold tabular-nums shrink-0">
              #{formattedNumber}
            </span>
            <div
              className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${app.themeGradient} flex items-center justify-center text-2xl shrink-0`}
              aria-hidden="true"
            >
              <span>{app.emoji || "🚀"}</span>
            </div>
            <div className="min-w-0">
              <span className="text-xs font-medium text-cyan-300 block truncate">
                {app.categoryLabel}
              </span>
              <span className="text-[11px] text-gray-400">{app.status}</span>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 text-xs text-amber-300 font-bold px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/20 shrink-0">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
            {app.rating}
          </span>
        </div>

        {/* Title & Subtitle */}
        <div className="space-y-1.5 mb-3">
          <h3 className="text-xl font-extrabold text-white group-hover:text-cyan-300 transition-colors line-clamp-1">
            <Link
              to={detailUrl}
              className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded"
            >
              {app.title}
            </Link>
          </h3>
          <p className="text-xs sm:text-sm font-medium text-cyan-300/90 line-clamp-1">
            {app.subtitle}
          </p>
        </div>

        {/* Concise Description */}
        <p className="text-sm text-gray-300 leading-relaxed line-clamp-2 mb-5">
          {app.description}
        </p>
      </div>

      {/* Bottom Area: Clean Tech Stack + Actions */}
      <div className="border-t border-white/10 pt-4 space-y-4">
        <div className="flex flex-wrap gap-2">
          {app.techStack?.slice(0, 3).map((tech) => {
            const techInfo = getTechLanguageInfo(tech);
            return (
              <Link
                key={tech}
                to={techInfo.url}
                className="px-2.5 py-1 rounded-lg text-xs font-medium bg-white/5 hover:bg-cyan-500/20 text-gray-200 hover:text-cyan-200 border border-white/10 hover:border-cyan-500/40 transition-colors"
              >
                {tech}
              </Link>
            );
          })}
          {app.techStack?.length > 3 && (
            <span className="px-2 py-1 rounded-lg text-xs font-medium bg-white/5 text-gray-300">
              +{app.techStack.length - 3}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <Link
            to={detailUrl}
            className="flex-1 py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-gray-200 hover:text-white border border-white/15 text-xs sm:text-sm font-semibold transition-colors flex items-center justify-center min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            Lihat Detail
          </Link>

          <Link
            to={app.path}
            className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white text-xs sm:text-sm font-bold transition-all flex items-center justify-center min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <span>{app.category === "projects" ? "Lihat" : "Buka"}</span>
          </Link>
        </div>
      </div>
    </article>
  );
}
