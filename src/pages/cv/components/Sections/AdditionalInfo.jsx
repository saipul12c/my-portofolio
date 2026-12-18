import React from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, FileText, ArrowRight, LayoutGrid } from 'lucide-react';
import SectionWrapper from '../UI/SectionWrapper';
import visiData from '../../../../data/visi/data.json';

const AdditionalInfo = () => {
  const minatBakat = (visiData?.minatBakat || []).slice(0, 4);

  return (
    <SectionWrapper>
      <h2 className="text-xl sm:text-2xl font-bold text-white mb-5 flex items-center gap-3">
        <div className="w-2 h-8 bg-gradient-to-b from-cyan-400 to-blue-500 rounded-full"></div>
        Minat &amp; Tautan Cepat
      </h2>

      {minatBakat.length > 0 && (
        <div className="space-y-2.5 mb-5">
          {minatBakat.map((item, index) => (
            <div
              key={index}
              className="flex items-start gap-2.5 text-gray-300 p-3 bg-slate-800/50 rounded-xl border border-blue-900/40"
            >
              <span className="text-base leading-none mt-0.5">{item.emoji || '✨'}</span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-white">{item.title || item.name}</p>
                {item.desc && (
                  <p className="text-xs text-gray-400 line-clamp-2 mt-0.5">{item.desc}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-2.5">
        <Link
          to="/contact"
          className="flex items-center justify-between text-gray-200 p-3 bg-slate-800/60 rounded-xl border border-blue-900/40 hover:border-cyan-400/40 transition-colors hover:text-cyan-300"
        >
          <span className="flex items-center gap-2.5 text-sm">
            <FileText className="w-4 h-4 text-cyan-400" />
            Tersedia untuk proyek EduTech &amp; Web
          </span>
          <ArrowRight className="w-4 h-4 text-gray-500" />
        </Link>

        <Link
          to="/owner"
          className="flex items-center justify-between text-gray-200 p-3 bg-slate-800/60 rounded-xl border border-blue-900/40 hover:border-cyan-400/40 transition-colors hover:text-cyan-300"
        >
          <span className="flex items-center gap-2.5 text-sm">
            <Sparkles className="w-4 h-4 text-cyan-400" />
            Ringkasan Ekosistem Owner
          </span>
          <ArrowRight className="w-4 h-4 text-gray-500" />
        </Link>

        <Link
          to="/portal"
          className="flex items-center justify-between text-gray-200 p-3 bg-slate-800/60 rounded-xl border border-blue-900/40 hover:border-cyan-400/40 transition-colors hover:text-cyan-300"
        >
          <span className="flex items-center gap-2.5 text-sm">
            <LayoutGrid className="w-4 h-4 text-cyan-400" />
            Jelajahi Semua Halaman di Portal
          </span>
          <ArrowRight className="w-4 h-4 text-gray-500" />
        </Link>
      </div>
    </SectionWrapper>
  );
};

export default AdditionalInfo;