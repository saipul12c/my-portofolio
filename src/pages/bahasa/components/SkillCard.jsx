import React, { memo, useMemo } from "react";
import { ProgressBar } from "./ProgressBar";
import { SkillTags } from "./SkillTags";
import { Link } from "react-router-dom";
import { Award, Target } from "lucide-react";

const getLevelMeta = (level = 0) => {
  if (level >= 90) {
    return {
      badge: "bg-gradient-to-r from-emerald-500 to-green-500 text-white",
      stroke: "#10b981",
      tierLabel: "Mahir",
    };
  }
  if (level >= 80) {
    return {
      badge: "bg-gradient-to-r from-cyan-500 to-blue-500 text-white",
      stroke: "#06b6d4",
      tierLabel: "Lanjutan",
    };
  }
  if (level >= 70) {
    return {
      badge: "bg-gradient-to-r from-amber-500 to-orange-500 text-white",
      stroke: "#f59e0b",
      tierLabel: "Menengah",
    };
  }
  return {
    badge: "bg-gradient-to-r from-orange-500 to-red-500 text-white",
    stroke: "#f97316",
    tierLabel: "Fondasi",
  };
};

const ProficiencyRing = ({ level, strokeColor }) => {
  const radius = 24;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, level || 0));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative w-14 h-14 flex-shrink-0 flex items-center justify-center">
      <svg className="w-14 h-14 -rotate-90" viewBox="0 0 60 60" aria-hidden="true">
        <circle
          cx="30"
          cy="30"
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="5"
        />
        <circle
          cx="30"
          cy="30"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="absolute text-xs font-bold text-white">{clamped}%</span>
    </div>
  );
};

const SkillCardComponent = ({
  bahasa,
  isProgramming = false,
  isList = false,
  isExpanded = false,
  onToggle,
}) => {
  const slug = bahasa._slug;
  const detailPath = `/bahasa/detail/${slug}`;
  const meta = getLevelMeta(bahasa.level);

  const stackTags = useMemo(() => {
    if (Array.isArray(bahasa.kemampuan) && bahasa.kemampuan.length > 0) {
      return bahasa.kemampuan;
    }
    return [
      ...(bahasa.framework || []),
      ...(bahasa.libraries || []),
      ...(bahasa.tools || []),
    ];
  }, [bahasa]);

  // Dedicated Linguistic Card for Human Languages (Bahasa Sehari-hari)
  if (!isProgramming) {
    const highlightNote = bahasa.sertifikasi
      ? `${bahasa.sertifikasi.nama}: ${bahasa.sertifikasi.score} (${bahasa.sertifikasi.equivalent})`
      : bahasa.target || null;

    return (
      <article
        className="group relative bg-gradient-to-br from-[#1e293b]/85 to-[#0f172a]/90 rounded-2xl border border-cyan-500/20 hover:border-cyan-400/50 transition-colors duration-200 p-4 sm:p-5 flex flex-col justify-between"
        style={{ contentVisibility: "auto", containIntrinsicSize: "0 210px" }}
      >
        <div>
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="text-2xl sm:text-3xl w-12 h-12 flex items-center justify-center bg-cyan-500/10 border border-cyan-500/20 rounded-xl flex-shrink-0"
                aria-hidden="true"
              >
                {bahasa.icon}
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-white text-base sm:text-lg leading-tight truncate">
                  <Link
                    to={detailPath}
                    className="hover:text-cyan-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded"
                  >
                    {bahasa.nama}
                  </Link>
                </h3>
                <p className="text-cyan-300/90 font-medium mt-0.5 text-xs sm:text-sm truncate">
                  {bahasa.tingkat}
                </p>
              </div>
            </div>

            <ProficiencyRing level={bahasa.level} strokeColor={meta.stroke} />
          </div>

          {bahasa.deskripsi && (
            <p className="text-gray-300 text-xs sm:text-sm leading-relaxed line-clamp-2 mb-3">
              {bahasa.deskripsi}
            </p>
          )}

          {highlightNote && (
            <div className="flex items-center gap-1.5 text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-lg px-2.5 py-1.5 mb-2">
              {bahasa.sertifikasi ? (
                <Award className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
              ) : (
                <Target className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
              )}
              <span className="truncate">{highlightNote}</span>
            </div>
          )}

          <SkillTags
            skills={stackTags}
            isExpanded={isExpanded}
            onToggle={onToggle}
            limit={3}
          />
        </div>

        <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs">
          <span className="text-gray-400 truncate max-w-[60%]">
            {bahasa.seberapaBanyakPengguna || "Bahasa komunikasi"}
          </span>
          <Link
            to={detailPath}
            className="inline-flex items-center text-cyan-300 hover:text-white font-semibold py-2 px-3 rounded-lg hover:bg-cyan-500/15 transition-colors min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <span>Detail</span>
          </Link>
        </div>
      </article>
    );
  }

  // Compact List Layout for Programming & Technologies
  if (isList) {
    return (
      <article
        className="group relative bg-[#1e293b]/75 hover:bg-[#1e293b]/95 rounded-2xl border border-cyan-500/20 hover:border-cyan-400/50 transition-colors duration-200 p-3.5 sm:p-5"
        style={{ contentVisibility: "auto", containIntrinsicSize: "0 115px" }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 sm:gap-4 flex-1 min-w-0">
            <div
              className="text-2xl w-11 h-11 flex items-center justify-center bg-cyan-500/10 border border-cyan-500/20 rounded-xl flex-shrink-0"
              aria-hidden="true"
            >
              {bahasa.icon}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mb-1.5">
                <h3 className="font-bold text-white text-base sm:text-lg truncate">
                  <Link
                    to={detailPath}
                    className="hover:text-cyan-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded"
                  >
                    {bahasa.nama}
                  </Link>
                </h3>
                <span className="text-gray-300 text-xs sm:text-sm font-medium">
                  {bahasa.tingkat}
                </span>
                <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${meta.badge}`}>
                  {bahasa.level}%
                </span>
              </div>

              <div className="max-w-md mb-1">
                <ProgressBar level={bahasa.level} showLabel={false} />
              </div>

              {bahasa.projectContoh && (
                <p className="text-xs text-gray-400 truncate mt-1.5">
                  Proyek: <span className="text-gray-300">{bahasa.projectContoh}</span>
                </p>
              )}

              <SkillTags
                skills={stackTags}
                isExpanded={isExpanded}
                onToggle={onToggle}
                limit={5}
              />
            </div>
          </div>

          <div className="flex sm:flex-col items-center sm:items-end justify-end flex-shrink-0">
            <Link
              to={detailPath}
              className="inline-flex items-center bg-gradient-to-r from-cyan-500/20 to-blue-600/20 hover:from-cyan-500 hover:to-blue-600 text-cyan-200 hover:text-white border border-cyan-500/30 text-xs font-semibold px-4 py-2 rounded-xl transition-all min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <span>Detail</span>
            </Link>
          </div>
        </div>
      </article>
    );
  }

  // Grid Layout for Programming & Technologies
  return (
    <article
      className="group relative bg-gradient-to-br from-[#1e293b]/80 to-[#0f172a]/90 hover:from-[#1e293b] hover:to-[#0f172a] rounded-2xl border border-cyan-500/20 hover:border-cyan-400/50 transition-colors duration-200 p-4 sm:p-5 flex flex-col justify-between overflow-hidden"
      style={{ contentVisibility: "auto", containIntrinsicSize: "0 205px" }}
    >
      {/* Subtle Brand Color Top Accent Line */}
      {bahasa.warna && (
        <div
          className="absolute top-0 left-0 right-0 h-0.5 opacity-75"
          style={{ backgroundColor: bahasa.warna }}
          aria-hidden="true"
        />
      )}

      <div>
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div
              className="text-2xl sm:text-3xl w-11 h-11 sm:w-12 sm:h-12 flex items-center justify-center bg-cyan-500/10 border border-cyan-500/20 rounded-xl flex-shrink-0"
              aria-hidden="true"
            >
              {bahasa.icon}
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-bold text-white text-base sm:text-lg leading-tight truncate">
                <Link
                  to={detailPath}
                  className="hover:text-cyan-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded"
                >
                  {bahasa.nama}
                </Link>
              </h3>
              <p className="text-gray-300 font-medium mt-0.5 text-xs sm:text-sm truncate">
                {bahasa.tingkat}
              </p>
            </div>
          </div>

          <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold flex-shrink-0 ${meta.badge}`}>
            {bahasa.level}%
          </span>
        </div>

        <ProgressBar level={bahasa.level} showLabel={false} />

        {(bahasa.projectContoh || bahasa.pengalaman) && (
          <p className="text-xs text-gray-300 mt-3 line-clamp-2 leading-relaxed">
            {bahasa.projectContoh ? `Contoh: ${bahasa.projectContoh}` : bahasa.pengalaman}
          </p>
        )}

        <SkillTags
          skills={stackTags}
          isExpanded={isExpanded}
          onToggle={onToggle}
          limit={4}
        />
      </div>

      <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs">
        <span className="text-gray-400">
          {stackTags.length > 0 ? `${stackTags.length} ekosistem terkait` : meta.tierLabel}
        </span>
        <Link
          to={detailPath}
          className="inline-flex items-center text-cyan-300 hover:text-white font-semibold py-2 px-3 rounded-lg hover:bg-cyan-500/15 transition-colors min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <span>Lihat Detail</span>
        </Link>
      </div>
    </article>
  );
};

const areEqual = (prev, next) => {
  return (
    prev.bahasa?.nama === next.bahasa?.nama &&
    prev.bahasa?.level === next.bahasa?.level &&
    prev.isProgramming === next.isProgramming &&
    prev.isList === next.isList &&
    prev.isExpanded === next.isExpanded
  );
};

export const SkillCard = memo(SkillCardComponent, areEqual);
SkillCardComponent.displayName = "SkillCard";
