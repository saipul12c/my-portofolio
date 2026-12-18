import React from "react";
import { Layers, CheckCircle2, Star, Wrench } from "lucide-react";

export default function AppStats({ apps }) {
  const totalApps = apps.length;
  const activeApps = apps.filter((a) => a.status === "Aktif").length;
  const toolsCount = apps.filter((a) => a.category === "tools").length;
  const avgRating = (
    apps.reduce((acc, curr) => acc + (curr.rating || 4.8), 0) / (apps.length || 1)
  ).toFixed(1);

  const stats = [
    {
      label: "Total Aplikasi",
      value: totalApps,
      icon: Layers,
      textColor: "text-cyan-300",
      border: "border-cyan-500/25",
    },
    {
      label: "Tools Interaktif",
      value: toolsCount,
      icon: Wrench,
      textColor: "text-purple-300",
      border: "border-purple-500/25",
    },
    {
      label: "Siap Pakai",
      value: `${activeApps} Aktif`,
      icon: CheckCircle2,
      textColor: "text-emerald-300",
      border: "border-emerald-500/25",
    },
    {
      label: "Rating Rata-rata",
      value: avgRating,
      icon: Star,
      textColor: "text-amber-300",
      border: "border-amber-500/25",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3">
      {stats.map((stat) => {
        const IconComponent = stat.icon;
        return (
          <div
            key={stat.label}
            className={`rounded-2xl bg-[#1e293b]/75 border ${stat.border} p-4 flex flex-col justify-between`}
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-medium text-gray-300">{stat.label}</span>
              <IconComponent className={`w-4 h-4 ${stat.textColor}`} aria-hidden="true" />
            </div>
            <div className={`text-xl sm:text-2xl font-extrabold ${stat.textColor}`}>
              {stat.value}
            </div>
          </div>
        );
      })}
    </div>
  );
}
