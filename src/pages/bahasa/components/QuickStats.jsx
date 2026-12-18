import React, { useMemo, memo } from "react";
import { Link } from "react-router-dom";

const QuickStatsComponent = ({ bahasaSehariHari, bahasaPemrograman }) => {
  const summary = useMemo(() => {
    const allBahasa = [...bahasaSehariHari, ...bahasaPemrograman];
    const total = allBahasa.length;
    const totalLevel = allBahasa.reduce((acc, b) => acc + (b.level || 0), 0);
    const avg = total > 0 ? Math.round(totalLevel / total) : 0;

    const advanced = allBahasa.filter((b) => b.level >= 85);
    const intermediate = allBahasa.filter((b) => b.level >= 70 && b.level < 85);
    const foundation = allBahasa.filter((b) => b.level < 70);

    const topItems = [...allBahasa]
      .sort((a, b) => (b.level || 0) - (a.level || 0))
      .slice(0, 3);

    return {
      total,
      avg,
      techCount: bahasaPemrograman.length,
      humanCount: bahasaSehariHari.length,
      advancedCount: advanced.length,
      intermediateCount: intermediate.length,
      foundationCount: foundation.length,
      advancedPct: total > 0 ? Math.round((advanced.length / total) * 100) : 0,
      intermediatePct: total > 0 ? Math.round((intermediate.length / total) * 100) : 0,
      foundationPct: total > 0 ? Math.round((foundation.length / total) * 100) : 0,
      topItems,
    };
  }, [bahasaSehariHari, bahasaPemrograman]);

  return (
    <div className="bg-gradient-to-br from-[#1e293b]/90 to-[#0f172a]/95 rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-cyan-500/25 shadow-lg">
      {/* Top Metric Row */}
      <div className="flex items-start justify-between gap-4 mb-5">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-cyan-300">
            Ringkasan Kemahiran
          </p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-3xl sm:text-4xl font-bold bg-gradient-to-r from-cyan-400 via-blue-400 to-purple-400 bg-clip-text text-transparent">
              {summary.avg}%
            </span>
            <span className="text-xs sm:text-sm text-gray-300">
              rata-rata dari {summary.total} entri
            </span>
          </div>
        </div>

        <div className="flex gap-2 text-right">
          <div className="bg-[#0f172a]/80 border border-cyan-500/20 rounded-xl px-3 py-2">
            <div className="text-base sm:text-lg font-bold text-cyan-300">{summary.humanCount}</div>
            <div className="text-[11px] text-gray-300">Komunikasi</div>
          </div>
          <div className="bg-[#0f172a]/80 border border-purple-500/25 rounded-xl px-3 py-2">
            <div className="text-base sm:text-lg font-bold text-purple-300">{summary.techCount}</div>
            <div className="text-[11px] text-gray-300">Teknologi</div>
          </div>
        </div>
      </div>

      {/* Tier Distribution Segmented Bar */}
      <div className="mb-4">
        <div className="flex justify-between text-xs text-gray-300 mb-2">
          <span>Distribusi Tingkat Penguasaan</span>
          <span className="text-gray-400">{summary.total} total</span>
        </div>
        <div className="w-full h-3 rounded-full bg-[#0f172a] overflow-hidden flex border border-white/10">
          {summary.advancedPct > 0 && (
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-green-500 transition-all duration-500"
              style={{ width: `${summary.advancedPct}%` }}
              title={`Mahir (85%+): ${summary.advancedCount}`}
            />
          )}
          {summary.intermediatePct > 0 && (
            <div
              className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 transition-all duration-500"
              style={{ width: `${summary.intermediatePct}%` }}
              title={`Menengah (70-84%): ${summary.intermediateCount}`}
            />
          )}
          {summary.foundationPct > 0 && (
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-orange-500 transition-all duration-500"
              style={{ width: `${summary.foundationPct}%` }}
              title={`Fondasi (<70%): ${summary.foundationCount}`}
            />
          )}
        </div>

        <div className="grid grid-cols-3 gap-2 mt-3 text-[11px] sm:text-xs">
          <div className="flex items-center gap-1.5 text-gray-300">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 flex-shrink-0" aria-hidden="true" />
            <span>Mahir: <strong className="text-white">{summary.advancedCount}</strong></span>
          </div>
          <div className="flex items-center gap-1.5 text-gray-300">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 flex-shrink-0" aria-hidden="true" />
            <span>Menengah: <strong className="text-white">{summary.intermediateCount}</strong></span>
          </div>
          <div className="flex items-center gap-1.5 text-gray-300">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 flex-shrink-0" aria-hidden="true" />
            <span>Fondasi: <strong className="text-white">{summary.foundationCount}</strong></span>
          </div>
        </div>
      </div>

      {/* Top Mastery Quick Links */}
      <div className="pt-3 border-t border-white/10">
        <div className="text-[11px] sm:text-xs text-gray-400 mb-2">Penguasaan Tertinggi</div>
        <div className="flex flex-wrap gap-2">
          {summary.topItems.map((item) => (
            <Link
              key={item.nama}
              to={`/bahasa/detail/${item._slug}`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0f172a]/80 border border-cyan-500/20 hover:border-cyan-400/60 text-xs text-gray-200 hover:text-cyan-300 transition-colors min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <span aria-hidden="true">{item.icon}</span>
              <span className="font-medium">{item.nama}</span>
              <span className="text-emerald-400 font-semibold">{item.level}%</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
};

export const QuickStats = memo(QuickStatsComponent);
QuickStatsComponent.displayName = "QuickStats";
