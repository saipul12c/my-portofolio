import React, { memo } from "react";
import { SkillCard } from "./SkillCard";

const LanguageSectionComponent = ({
  id,
  title,
  subtitle,
  data,
  icon,
  isProgramming = false,
  viewMode,
  expandedTags,
  toggleExpandedTags,
  searchTerm,
  filterLevel,
}) => {
  if (data.length === 0 && !searchTerm && filterLevel === "all") return null;

  const gridClass = !isProgramming
    ? "grid grid-cols-1 md:grid-cols-2 gap-4"
    : viewMode === "grid"
      ? "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
      : "space-y-3";

  return (
    <section id={id} className="space-y-4 scroll-mt-20">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-2 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div
            className="text-2xl sm:text-3xl w-11 h-11 flex items-center justify-center rounded-xl bg-[#1e293b]/90 border border-cyan-500/25"
            aria-hidden="true"
          >
            {icon}
          </div>
          <div>
            <h2 className="text-lg sm:text-xl md:text-2xl font-bold text-white">{title}</h2>
            {subtitle && (
              <p className="text-gray-300 text-xs sm:text-sm">{subtitle}</p>
            )}
          </div>
        </div>

        <span className="text-xs font-medium text-cyan-300 bg-cyan-500/10 border border-cyan-500/25 px-3 py-1 rounded-lg self-start sm:self-auto">
          {data.length} item ditampilkan
        </span>
      </div>

      <div className={gridClass}>
        {data.map((item) => {
          const skillId = `${item.nama}-${isProgramming ? "prog" : "lang"}`;
          return (
            <SkillCard
              key={skillId}
              bahasa={item}
              isProgramming={isProgramming}
              isList={viewMode === "list"}
              isExpanded={!!expandedTags[skillId]}
              onToggle={() => toggleExpandedTags(skillId)}
            />
          );
        })}
      </div>

      {data.length === 0 && (
        <div className="text-center py-8 bg-[#1e293b]/40 rounded-2xl border border-white/10 text-gray-300 text-sm">
          Tidak ada item pada kategori ini yang sesuai dengan filter.
        </div>
      )}
    </section>
  );
};

export const LanguageSection = memo(LanguageSectionComponent);
LanguageSectionComponent.displayName = "LanguageSection";
