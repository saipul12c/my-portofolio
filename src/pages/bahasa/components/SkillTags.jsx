import React, { useMemo, useCallback } from "react";
import { generateColor } from "../utils/colorGenerator";

const SkillTagsComponent = ({ skills, isExpanded = false, onToggle, limit = 4 }) => {
  const expanded = !!isExpanded;

  const { displaySkills, hiddenCount } = useMemo(() => {
    const list = skills || [];
    const display = expanded ? list : list.slice(0, limit);
    const hidden = Math.max(0, list.length - limit);
    return { displaySkills: display, hiddenCount: hidden };
  }, [skills, expanded, limit]);

  const handleToggle = useCallback(
    (e) => {
      e.stopPropagation();
      onToggle && onToggle();
    },
    [onToggle]
  );

  if (!skills || skills.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1.5 mt-3">
      {displaySkills.map((skill) => {
        const color = generateColor(skill);
        return (
          <span
            key={skill}
            className={`${color.bg} ${color.text} ${color.border} text-[11px] sm:text-xs px-2 py-0.5 rounded-md border whitespace-nowrap`}
          >
            {skill}
          </span>
        );
      })}
      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={handleToggle}
          className="bg-slate-700/60 text-gray-200 text-[11px] sm:text-xs px-3 py-2 rounded-md border border-white/15 hover:bg-slate-600/70 hover:text-white transition-colors duration-150 min-h-[44px] min-w-[44px] inline-flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          aria-expanded={expanded}
          aria-label={expanded ? "Sembunyikan tag tambahan" : `Lihat ${hiddenCount} item lainnya`}
        >
          {expanded ? "Ringkas" : `+${hiddenCount}`}
        </button>
      )}
    </div>
  );
};

export const SkillTags = React.memo(SkillTagsComponent);
SkillTagsComponent.displayName = "SkillTags";
