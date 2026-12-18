import React from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Zap, Camera, Heart, ArrowRight } from 'lucide-react';
import SectionWrapper from '../UI/SectionWrapper';
import specializationsData from '../../../../data/skills/specializations.json';

const iconMap = {
  Sparkles,
  Zap,
  Camera,
  Heart
};

const Specializations = () => {
  const items = specializationsData?.specializations || [];

  return (
    <SectionWrapper>
      <div className="flex flex-wrap justify-between items-center gap-2 mb-5">
        <div>
          <h2 className="text-2xl font-bold text-white flex items-center gap-3">
            <div className="w-2 h-8 bg-gradient-to-b from-cyan-400 to-blue-500 rounded-full"></div>
            {specializationsData?.sectionTitle || 'Keahlian & Spesialisasi'}
          </h2>
          {specializationsData?.sectionSubtitle && (
            <p className="text-xs sm:text-sm text-gray-400 mt-1.5 ml-5">
              {specializationsData.sectionSubtitle}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {items.map((spec) => {
          const IconComponent = iconMap[spec.icon] || Sparkles;
          return (
            <Link
              key={spec.id}
              to={spec.link || '/projects'}
              className="p-4 rounded-xl bg-slate-800/50 border border-blue-900/40 hover:border-cyan-400/40 transition-colors group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-lg bg-cyan-500/10 border border-cyan-500/25 text-cyan-400">
                      <IconComponent className="w-4 h-4" />
                    </div>
                    <h3 className="text-base font-semibold text-white group-hover:text-cyan-300 transition-colors">
                      {spec.title}
                    </h3>
                  </div>
                  <ArrowRight className="w-4 h-4 text-gray-500 group-hover:text-cyan-400 transition-colors" />
                </div>

                <p className="text-xs sm:text-sm text-gray-400 leading-relaxed mb-3">
                  {spec.description}
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(spec.skills || []).map((skill, idx) => (
                  <span
                    key={idx}
                    className="text-[11px] px-2 py-0.5 rounded-md bg-slate-900/80 text-cyan-300 border border-slate-700/60"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </Link>
          );
        })}
      </div>
    </SectionWrapper>
  );
};

export default Specializations;
