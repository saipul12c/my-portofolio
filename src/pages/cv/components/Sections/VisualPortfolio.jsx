import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Camera, ArrowRight, Image } from 'lucide-react';
import SectionWrapper from '../UI/SectionWrapper';
import photosData from '../../../../data/foto/photos.json';

const VisualPortfolio = () => {
  const { totalPhotos, topCategories, cameras } = useMemo(() => {
    const list = Array.isArray(photosData) ? photosData : [];
    const catCounts = {};
    const cameraSet = new Set();

    list.forEach((photo) => {
      if (photo.category) {
        catCounts[photo.category] = (catCounts[photo.category] || 0) + 1;
      }
      if (photo.camera) {
        cameraSet.add(photo.camera);
      }
    });

    const sortedCats = Object.entries(catCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    return {
      totalPhotos: list.length,
      topCategories: sortedCats,
      cameras: Array.from(cameraSet).slice(0, 3)
    };
  }, []);

  return (
    <SectionWrapper>
      <div className="flex flex-wrap justify-between items-center gap-2 mb-4">
        <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-3">
          <div className="w-2 h-8 bg-gradient-to-b from-cyan-400 to-blue-500 rounded-full"></div>
          Visual &amp; Photography
        </h2>
        <div className="flex items-center gap-3">
          <Link
            to="/photography"
            className="text-cyan-400 hover:text-cyan-300 text-xs sm:text-sm font-medium inline-flex items-center gap-1 transition-colors"
          >
            Fotografi <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            to="/gallery"
            className="text-cyan-400 hover:text-cyan-300 text-xs sm:text-sm font-medium inline-flex items-center gap-1 transition-colors"
          >
            Galeri <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-slate-800/50 border border-blue-900/40 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
              <Image className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">
                {totalPhotos}+ Dokumentasi Foto
              </p>
              <p className="text-xs text-gray-400">
                Liputan acara kampus, potret, dan kurasi galeri visual
              </p>
            </div>
          </div>
        </div>

        {topCategories.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {topCategories.map(([cat, count]) => (
              <span
                key={cat}
                className="text-[11px] px-2.5 py-1 rounded-md bg-slate-900/70 text-gray-300 border border-slate-700/60"
              >
                {cat}: <span className="text-cyan-300 font-semibold">{count}</span>
              </span>
            ))}
          </div>
        )}

        {cameras.length > 0 && (
          <div className="flex items-center gap-2 pt-2 border-t border-slate-700/50 text-[11px] text-gray-400">
            <Camera className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="truncate">Perangkat: {cameras.join(', ')}</span>
          </div>
        )}
      </div>
    </SectionWrapper>
  );
};

export default VisualPortfolio;
