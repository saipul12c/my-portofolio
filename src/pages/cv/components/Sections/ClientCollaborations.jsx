import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Quote, Building2, Star, ArrowRight, CheckCircle2 } from 'lucide-react';
import SectionWrapper from '../UI/SectionWrapper';
import collaborationsData from '../../../../data/about/collaborations.json';
import testimonialsData from '../../../../data/testimoni/testimonials.json';

const ClientCollaborations = () => {
  const [activeTab, setActiveTab] = useState('testimonials'); // 'testimonials' | 'partners'

  const partners = collaborationsData?.partners || [];
  const featuredTestimonials = useMemo(
    () =>
      (Array.isArray(testimonialsData) ? testimonialsData : [])
        .filter((t) => t.verified && t.rating >= 4.8)
        .slice(0, 4),
    []
  );

  return (
    <SectionWrapper>
      <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
        <h2 className="text-2xl font-bold text-white flex items-center gap-3">
          <div className="w-2 h-8 bg-gradient-to-b from-cyan-400 to-blue-500 rounded-full"></div>
          Kolaborasi &amp; Testimoni
        </h2>

        <div className="flex items-center gap-3">
          <div className="inline-flex bg-slate-800/80 p-1 rounded-lg border border-blue-900/40">
            <button
              type="button"
              onClick={() => setActiveTab('testimonials')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'testimonials'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              Testimoni ({testimonialsData.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('partners')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'partners'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              Mitra ({partners.length})
            </button>
          </div>

          <Link
            to="/testimoni"
            className="text-cyan-400 hover:text-cyan-300 text-sm font-medium inline-flex items-center gap-1 transition-colors"
          >
            Semua <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {activeTab === 'testimonials' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {featuredTestimonials.map((item) => (
            <div
              key={item.id}
              className="p-4 rounded-xl bg-slate-800/50 border border-blue-900/40 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Quote className="w-4 h-4 text-cyan-400 shrink-0" />
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-white truncate">
                        {item.name}
                      </h3>
                      <p className="text-[11px] text-cyan-400 truncate">
                        {item.company}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-yellow-300 bg-yellow-500/15 px-2 py-0.5 rounded-full border border-yellow-500/30 shrink-0">
                    <Star className="w-3 h-3 fill-current" />
                    {item.rating}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-gray-300 leading-relaxed line-clamp-3 mb-3">
                  &ldquo;{item.text}&rdquo;
                </p>
              </div>

              {item.key_achievements && item.key_achievements.length > 0 && (
                <div className="pt-2.5 border-t border-slate-700/50 space-y-1">
                  {item.key_achievements.slice(0, 2).map((ach, idx) => (
                    <div key={idx} className="flex items-start gap-1.5 text-[11px] text-gray-400">
                      <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0 mt-0.5" />
                      <span className="line-clamp-1">{ach}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {partners.slice(0, 8).map((partner) => (
            <div
              key={partner.id}
              className="p-3.5 rounded-xl bg-slate-800/50 border border-blue-900/40 flex items-start gap-3"
            >
              <div className="p-2 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 shrink-0">
                <Building2 className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-white truncate">
                    {partner.name}
                  </h3>
                  <span className="text-[11px] text-yellow-300 font-medium shrink-0">
                    ★ {partner.rating}
                  </span>
                </div>
                <p className="text-xs text-cyan-400/90 truncate">{partner.project}</p>
                <p className="text-[11px] text-gray-400 mt-1 line-clamp-2">{partner.desc}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </SectionWrapper>
  );
};

export default ClientCollaborations;
