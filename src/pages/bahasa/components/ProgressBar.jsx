import React, { useMemo } from "react";

const ProgressBarComponent = ({ level, showLabel = true }) => {
  const colorClass = useMemo(() => {
    if (level >= 90) return "from-emerald-500 to-green-500";
    if (level >= 80) return "from-cyan-500 to-blue-500";
    if (level >= 70) return "from-amber-500 to-orange-500";
    if (level >= 60) return "from-orange-500 to-red-500";
    return "from-gray-500 to-gray-700";
  }, [level]);

  const clamped = Math.min(100, Math.max(0, level || 0));

  return (
    <div className="w-full">
      {showLabel && (
        <div className="flex justify-between text-xs sm:text-sm text-gray-300 mb-1.5">
          <span>Kemahiran</span>
          <span className="font-bold text-white">{clamped}%</span>
        </div>
      )}
      <div
        className="w-full bg-[#0f172a]/90 rounded-full h-2 overflow-hidden border border-white/10"
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Tingkat kemahiran ${clamped}%`}
      >
        <div
          className={`h-full rounded-full bg-gradient-to-r ${colorClass} transition-all duration-500 ease-out`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
};

export const ProgressBar = React.memo(ProgressBarComponent);
ProgressBarComponent.displayName = "ProgressBar";
