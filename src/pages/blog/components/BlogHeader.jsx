import { FiBookOpen, FiLayers, FiCompass } from "react-icons/fi";

export default function BlogHeader({ totalPosts = 0, totalCategories = 0 }) {
  return (
    <header className="relative mb-10 sm:mb-12 pb-8 sm:pb-10 border-b border-white/10">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        {/* Left: Editorial Title & Lead */}
        <div className="max-w-2xl space-y-3 sm:space-y-4">
          <div className="flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.2em] text-cyan-400">
            <span className="w-6 h-px bg-gradient-to-r from-cyan-400 to-purple-400" />
            <span>Publikasi &amp; Catatan</span>
          </div>
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.08]">
            Cerita, Kode &amp;{" "}
            <span className="bg-gradient-to-r from-cyan-400 via-blue-400 to-purple-400 bg-clip-text text-transparent">
              Inspirasi
            </span>
          </h1>
          <p className="text-slate-400 text-sm sm:text-base lg:text-lg leading-relaxed">
            Kumpulan tulisan seputar rekayasa web, kecerdasan buatan, desain antarmuka, dan catatan perjalanan kreatif.
          </p>
        </div>

        {/* Right: Real Publication Counters */}
        <div className="flex flex-wrap items-center gap-3 sm:gap-4 shrink-0">
          <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-slate-900/80 border border-white/10">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center">
              <FiBookOpen className="w-4 h-4" />
            </div>
            <div>
              <div className="text-lg sm:text-xl font-bold text-white leading-none">{totalPosts}</div>
              <div className="text-[11px] text-slate-400 mt-1">Artikel Terbit</div>
            </div>
          </div>

          <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-slate-900/80 border border-white/10">
            <div className="w-9 h-9 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center">
              <FiLayers className="w-4 h-4" />
            </div>
            <div>
              <div className="text-lg sm:text-xl font-bold text-white leading-none">{totalCategories}</div>
              <div className="text-[11px] text-slate-400 mt-1">Topik Pilihan</div>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-slate-900/50 border border-white/5 text-xs text-slate-400">
            <FiCompass className="w-4 h-4 text-cyan-400" />
            <span>Pencarian AI Aktif</span>
          </div>
        </div>
      </div>
    </header>
  );
}
