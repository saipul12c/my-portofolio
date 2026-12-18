import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Target, Compass, User } from 'lucide-react';
import SectionWrapper from '../UI/SectionWrapper';
import profileData from '../../../../data/about/profile.json';
import aboutCardsData from '../../../../data/about/cards.json';
import visiData from '../../../../data/visi/data.json';

const ProfessionalSummary = () => {
  const [activeTab, setActiveTab] = useState('ringkasan'); // 'ringkasan' | 'visi'

  const visiText = (visiData?.visi?.segments || []).map((s) => s.text).join('');
  const misiItems = visiData?.misi?.items || [];
  const pillars = aboutCardsData?.cards || [];

  return (
    <SectionWrapper>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <h2 className="text-2xl font-bold text-white flex items-center gap-3">
          <div className="w-2 h-8 bg-gradient-to-b from-cyan-400 to-blue-500 rounded-full"></div>
          Professional Summary
        </h2>

        <div className="flex items-center gap-2">
          <div className="inline-flex bg-slate-800/80 p-1 rounded-lg border border-blue-900/40">
            <button
              type="button"
              onClick={() => setActiveTab('ringkasan')}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'ringkasan'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              Ringkasan
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('visi')}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'visi'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              <Target className="w-3.5 h-3.5" />
              Visi &amp; Misi
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'ringkasan' ? (
        <div className="space-y-5">
          <p className="text-gray-300 leading-relaxed text-base sm:text-lg">
            {profileData.description}
          </p>

          {pillars.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
              {pillars.map((card) => (
                <Link
                  key={card.id}
                  to={card.link}
                  className="p-4 rounded-xl bg-slate-800/50 border border-blue-900/40 hover:border-cyan-400/40 transition-colors group"
                >
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-semibold text-white group-hover:text-cyan-300 transition-colors">
                      {card.title}
                    </h3>
                    <ArrowRight className="w-3.5 h-3.5 text-gray-500 group-hover:text-cyan-400 transition-colors" />
                  </div>
                  {card.type === 'list' && Array.isArray(card.content) ? (
                    <ul className="space-y-1 text-xs text-gray-400">
                      {card.content.slice(0, 3).map((item, idx) => (
                        <li key={idx} className="truncate">• {item}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-gray-400 line-clamp-3 leading-relaxed">
                      {card.content}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          )}

          <div className="flex justify-end">
            <Link
              to="/about"
              className="text-cyan-400 hover:text-cyan-300 text-xs font-medium inline-flex items-center gap-1 transition-colors"
            >
              Profil Lengkap <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="p-4 rounded-xl bg-slate-800/50 border border-blue-900/40">
            <div className="flex items-center gap-2 text-cyan-300 font-semibold text-sm mb-2">
              <Compass className="w-4 h-4" />
              <span>{visiData?.visi?.title || 'Visi'}</span>
            </div>
            <p className="text-gray-300 text-sm leading-relaxed">
              {visiText}
            </p>
          </div>

          {misiItems.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-gray-200 mb-2.5">
                {visiData?.misi?.title || 'Misi'}
              </h3>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {misiItems.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-800/40 border border-slate-700/40 text-xs sm:text-sm text-gray-300"
                  >
                    <span className="text-cyan-400 font-bold mt-0.5">✓</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex justify-end">
            <Link
              to="/visi"
              className="text-cyan-400 hover:text-cyan-300 text-xs font-medium inline-flex items-center gap-1 transition-colors"
            >
              Halaman Visi &amp; Misi <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}
    </SectionWrapper>
  );
};

export default ProfessionalSummary;