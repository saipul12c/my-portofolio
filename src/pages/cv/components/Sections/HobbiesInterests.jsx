import React from 'react';
import { Link } from 'react-router-dom';
import { Heart, ArrowRight } from 'lucide-react';
import SectionWrapper from '../UI/SectionWrapper';
import hobbiesData from '../../../../data/hub/hobbiesData.json';
import interestsData from '../../../../data/about/interests.json';

const HobbiesInterests = () => {
  const activeHobbies = (Array.isArray(hobbiesData) ? hobbiesData : [])
    .filter((h) => h.metadata?.isActive !== false)
    .slice(0, 8);

  return (
    <SectionWrapper>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-3">
          <div className="w-2 h-8 bg-gradient-to-b from-cyan-400 to-blue-500 rounded-full"></div>
          Hobbies &amp; Interests
        </h2>
        <Link
          to="/hobbies"
          className="text-cyan-400 hover:text-cyan-300 text-sm font-medium inline-flex items-center gap-1 transition-colors"
        >
          Details <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {interestsData?.description && (
        <p className="text-xs sm:text-sm text-gray-400 leading-relaxed mb-4">
          {interestsData.description}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {activeHobbies.map((hobby) => (
          <div
            key={hobby.id}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800/60 border border-slate-700/60 text-xs text-gray-200"
            title={hobby.desc}
          >
            <Heart className="w-3 h-3 text-cyan-400 shrink-0" />
            <span>{hobby.title}</span>
          </div>
        ))}
      </div>
    </SectionWrapper>
  );
};

export default HobbiesInterests;
