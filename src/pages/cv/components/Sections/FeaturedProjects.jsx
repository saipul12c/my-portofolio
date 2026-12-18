import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Star, ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import SectionWrapper from '../UI/SectionWrapper';

const FeaturedProjects = ({ projects = [] }) => {
  const [filterMode, setFilterMode] = useState('featured'); // 'featured' | 'all'
  const [showAll, setShowAll] = useState(false);

  const featuredList = useMemo(
    () =>
      [...projects]
        .filter((p) => (p.rating || 0) >= 4.7)
        .sort((a, b) => (b.rating || 0) - (a.rating || 0)),
    [projects]
  );

  const allSortedList = useMemo(
    () => [...projects].sort((a, b) => (b.rating || 0) - (a.rating || 0)),
    [projects]
  );

  const activeList = filterMode === 'featured' ? featuredList : allSortedList;
  const displayedProjects = showAll ? activeList : activeList.slice(0, 3);

  return (
    <SectionWrapper>
      <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
        <h2 className="text-2xl font-bold text-white flex items-center gap-3">
          <div className="w-2 h-8 bg-gradient-to-b from-cyan-400 to-blue-500 rounded-full"></div>
          Projects Portfolio
        </h2>

        <div className="flex items-center gap-3">
          <div className="inline-flex bg-slate-800/80 p-1 rounded-lg border border-blue-900/40">
            <button
              type="button"
              onClick={() => {
                setFilterMode('featured');
                setShowAll(false);
              }}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                filterMode === 'featured'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              Unggulan ({featuredList.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setFilterMode('all');
                setShowAll(false);
              }}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                filterMode === 'all'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              Semua ({projects.length})
            </button>
          </div>

          <Link
            to="/projects"
            className="text-cyan-400 hover:text-cyan-300 text-sm font-medium inline-flex items-center gap-1 transition-colors"
          >
            Semua Proyek <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      <div className="grid gap-5">
        {displayedProjects.map((project, index) => (
          <motion.div
            key={project.id || index}
            whileHover={{ y: -2 }}
            className="bg-slate-800/50 p-5 sm:p-6 rounded-xl border border-blue-900/40 hover:border-cyan-400/40 transition-colors group"
          >
            <div className="flex flex-wrap justify-between items-start gap-2 mb-2">
              <div>
                <Link
                  to={`/project-detail/${project.id}`}
                  className="text-lg sm:text-xl font-semibold text-white group-hover:text-cyan-300 transition-colors inline-flex items-center gap-2"
                >
                  <span>{project.title || project.name}</span>
                  <ArrowRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" />
                </Link>
                {(project.category || project.role) && (
                  <p className="text-xs text-cyan-400/90 mt-0.5">
                    {[project.category, project.role].filter(Boolean).join(' • ')}
                  </p>
                )}
              </div>

              {project.rating && (
                <div className="flex items-center bg-yellow-500/15 text-yellow-300 text-xs font-semibold px-2.5 py-1 rounded-full border border-yellow-500/30">
                  <Star className="w-3 h-3 mr-1 fill-current" />
                  {project.rating}
                </div>
              )}
            </div>

            <p className="text-gray-300 text-sm leading-relaxed mb-4">
              {project.description}
            </p>

            {project.tech && project.tech.length > 0 && (
              <div className="mb-4">
                <div className="flex flex-wrap gap-1.5">
                  {project.tech.map((tech, idx) => (
                    <span
                      key={idx}
                      className="bg-cyan-500/15 text-cyan-300 text-xs px-2.5 py-0.5 rounded-md border border-cyan-500/25"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {project.features && project.features.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
                  Fitur Utama
                </h4>
                <ul className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                  {project.features.slice(0, 4).map((feature, idx) => (
                    <li key={idx} className="flex items-start text-gray-300 text-xs sm:text-sm">
                      <span className="text-cyan-400 mr-2 mt-0.5">•</span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </motion.div>
        ))}
      </div>

      {activeList.length > 3 && (
        <div className="mt-5 flex justify-center">
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800/80 hover:bg-slate-800 border border-blue-900/50 hover:border-cyan-400/40 text-xs font-medium text-cyan-300 transition-colors cursor-pointer"
          >
            {showAll ? (
              <>
                <ChevronUp className="w-4 h-4" />
                Tampilkan Lebih Sedikit
              </>
            ) : (
              <>
                <ChevronDown className="w-4 h-4" />
                Lihat Semua {activeList.length} Proyek
              </>
            )}
          </button>
        </div>
      )}
    </SectionWrapper>
  );
};

export default FeaturedProjects;