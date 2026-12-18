import { useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  Target,
  Lightbulb,
  Rocket,
  Palette,
  Heart,
  Star,
  Compass,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import visiData from "../../data/visi/data.json";
import SEO from "../../components/SEO";

const CORE_VALUE_STYLES = {
  Heart: {
    icon: Heart,
    accent: "text-pink-400",
    border: "border-pink-400/30 hover:border-pink-400/60",
    bg: "bg-pink-400/10",
    bar: "bg-pink-400",
  },
  Star: {
    icon: Star,
    accent: "text-yellow-300",
    border: "border-yellow-300/30 hover:border-yellow-300/60",
    bg: "bg-yellow-300/10",
    bar: "bg-yellow-300",
  },
  Compass: {
    icon: Compass,
    accent: "text-cyan-300",
    border: "border-cyan-300/30 hover:border-cyan-300/60",
    bg: "bg-cyan-300/10",
    bar: "bg-cyan-300",
  },
};

export default function VisiMisi() {
  const shouldReduceMotion = useReducedMotion();
  const [activeInterestIdx, setActiveInterestIdx] = useState(0);
  const [activeYearIdx, setActiveYearIdx] = useState(
    Math.max(0, (visiData.timeline?.length || 1) - 1)
  );

  const {
    header,
    visi,
    misi,
    minatBakatSection,
    minatBakat = [],
    filosofiKreatif,
    timelineTitle,
    timeline = [],
    langkahSelanjutnya,
    coreValues,
    quote,
  } = visiData;

  const activeInterest = minatBakat[activeInterestIdx] || minatBakat[0];
  const timelineStart = timeline[0]?.year || "2021";
  const timelineEnd = timeline[timeline.length - 1]?.year || "2025";

  const handlePrevInterest = () => {
    setActiveInterestIdx((prev) => (prev - 1 + minatBakat.length) % minatBakat.length);
  };

  const handleNextInterest = () => {
    setActiveInterestIdx((prev) => (prev + 1) % minatBakat.length);
  };

  return (
    <div className="relative min-h-screen bg-[#0f172a] text-gray-100 px-4 sm:px-6 py-12 sm:py-16 overflow-x-clip">
      <SEO
        title="Visi & Misi"
        description="Visi, misi, filosofi kreatif, dan arah pengembangan karya Muhammad Syaiful Mukmin."
        keywords="Visi, Misi, Filosofi, Syaiful Mukmin"
        canonicalPath="/visi"
      />

      {/* Ambient Atmospheric Wash (preserving cyan + fuchsia/purple + deep indigo) */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <div
          className="absolute -top-24 left-1/4 w-[460px] h-[340px] rounded-full opacity-20"
          style={{
            background: "radial-gradient(circle, rgba(34, 211, 238, 0.35) 0%, transparent 70%)",
          }}
        />
        <div
          className="absolute top-1/3 right-0 w-[440px] h-[440px] rounded-full opacity-20"
          style={{
            background: "radial-gradient(circle, rgba(217, 70, 239, 0.28) 0%, transparent 70%)",
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0f172a]/50 via-[#1e1b4b]/25 to-[#0f172a]" />
      </div>

      <div className="max-w-6xl mx-auto relative z-10 space-y-16 sm:space-y-24">
        {/* 1. Asymmetric Editorial Hero + Journey Snapshot */}
        <header className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <motion.div
            className="lg:col-span-7 space-y-5"
            initial={shouldReduceMotion ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
          >
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight leading-[1.1] bg-gradient-to-r from-yellow-300 via-pink-400 to-purple-500 bg-clip-text text-transparent">
              {header.title}
            </h1>

            <p className="text-gray-300 text-base sm:text-lg leading-relaxed max-w-2xl">
              {header.prefix}
              <span className="px-1.5 py-0.5 rounded-md bg-yellow-300/20 text-yellow-200 font-semibold">
                {header.highlight1}
              </span>{" "}
              {header.middle}
              <span className="px-1.5 py-0.5 rounded-md bg-pink-400/20 text-pink-200 font-semibold">
                {header.highlight2}
              </span>
              {header.suffix}
            </p>

            {/* Quick Section Navigation */}
            <nav className="flex flex-wrap gap-2.5 pt-2" aria-label="Navigasi bagian halaman Visi">
              <a
                href="#visi-misi"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 border border-yellow-300/30 hover:border-yellow-300/60 text-xs sm:text-sm font-medium text-yellow-200 transition-colors min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300"
              >
                <Target className="w-4 h-4 text-yellow-300" aria-hidden="true" />
                <span>Visi & Misi</span>
              </a>
              <a
                href="#minat-bakat"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 border border-cyan-400/30 hover:border-cyan-400/60 text-xs sm:text-sm font-medium text-cyan-200 transition-colors min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
              >
                <Palette className="w-4 h-4 text-cyan-300" aria-hidden="true" />
                <span>Minat & Bakat ({minatBakat.length})</span>
              </a>
              <a
                href="#timeline"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 border border-pink-400/30 hover:border-pink-400/60 text-xs sm:text-sm font-medium text-pink-200 transition-colors min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400"
              >
                <span>Perjalanan {timelineStart}–{timelineEnd}</span>
              </a>
            </nav>
          </motion.div>

          {/* Right Snapshot Panel */}
          <motion.aside
            className="lg:col-span-5 bg-gradient-to-br from-[#1e1b4b]/70 via-[#0f172a]/90 to-[#0f172a] border border-blue-900/50 rounded-3xl p-5 sm:p-6 shadow-xl"
            initial={shouldReduceMotion ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.1 }}
          >
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-white/10">
              <div>
                <p className="text-xs uppercase tracking-wider text-cyan-300 font-semibold">
                  Kompas Karya
                </p>
                <p className="text-sm text-gray-300 mt-0.5">
                  {coreValues.items.length} nilai inti &middot; {misi.items.length} misi utama
                </p>
              </div>
              <div className="px-3 py-1.5 rounded-xl bg-yellow-300/10 border border-yellow-300/30 text-yellow-300 text-xs font-bold">
                {timelineStart}–{timelineEnd}
              </div>
            </div>

            <div className="space-y-3">
              {coreValues.items.map((val) => {
                const style = CORE_VALUE_STYLES[val.icon] || CORE_VALUE_STYLES.Star;
                const IconComp = style.icon;
                return (
                  <div
                    key={val.title}
                    className="flex items-start gap-3 p-3 rounded-2xl bg-white/5 border border-white/10"
                  >
                    <div className={`p-2 rounded-xl ${style.bg} flex-shrink-0`}>
                      <IconComp className={`w-4 h-4 ${style.accent}`} aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-sm font-semibold text-white">{val.title}</h2>
                      <p className="text-xs text-gray-300 line-clamp-1 mt-0.5">{val.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.aside>
        </header>

        {/* 2. VISI & MISI — Asymmetric Split */}
        <section id="visi-misi" className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 scroll-mt-20">
          {/* Visi Statement */}
          <motion.div
            className="lg:col-span-6 relative bg-gradient-to-br from-white/[0.06] to-white/[0.02] border border-yellow-300/25 rounded-3xl p-6 sm:p-8 flex flex-col justify-between"
            initial={shouldReduceMotion ? false : { opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4 }}
          >
            <div>
              <div className="flex items-center gap-3 mb-5">
                <div className="p-2.5 rounded-2xl bg-yellow-300/15 border border-yellow-300/30">
                  <Target className="w-6 h-6 text-yellow-300" aria-hidden="true" />
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold text-yellow-300">{visi.title}</h2>
              </div>

              <p className="text-gray-200 leading-relaxed text-base sm:text-lg">
                {visi.segments.map((seg, idx) =>
                  seg.highlight ? (
                    <span key={idx} className="text-yellow-300 font-semibold">
                      {seg.text}
                    </span>
                  ) : (
                    <span key={idx}>{seg.text}</span>
                  )
                )}
              </p>
            </div>

            <div className="mt-6 pt-4 border-t border-white/10 text-xs text-yellow-200/80">
              Arah jangka panjang dalam edukasi & teknologi digital
            </div>
          </motion.div>

          {/* Misi Numbered Checklist */}
          <motion.div
            className="lg:col-span-6 relative bg-gradient-to-br from-white/[0.06] to-white/[0.02] border border-pink-400/25 rounded-3xl p-6 sm:p-8"
            initial={shouldReduceMotion ? false : { opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4, delay: 0.08 }}
          >
            <div className="flex items-center gap-3 mb-5">
              <div className="p-2.5 rounded-2xl bg-pink-400/15 border border-pink-400/30">
                <Lightbulb className="w-6 h-6 text-pink-400" aria-hidden="true" />
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-pink-400">{misi.title}</h2>
            </div>

            <ol className="space-y-3.5">
              {misi.items.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-[#0f172a]/70 border border-white/10"
                >
                  <span className="w-7 h-7 rounded-lg bg-pink-400/20 border border-pink-400/40 text-pink-300 text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">
                    0{idx + 1}
                  </span>
                  <span className="text-gray-200 text-sm sm:text-base leading-relaxed">
                    {item}
                  </span>
                </li>
              ))}
            </ol>
          </motion.div>
        </section>

        {/* 3. MINAT & BAKAT — Interactive Spotlight + Selector Grid */}
        <section
          id="minat-bakat"
          className="bg-gradient-to-br from-[#1e1b4b]/40 via-white/[0.04] to-[#0f172a]/80 border border-cyan-400/25 rounded-3xl p-6 sm:p-10 scroll-mt-20"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <Palette className="w-6 h-6 text-cyan-300" aria-hidden="true" />
                <h2 className="text-2xl sm:text-3xl font-bold text-cyan-300">
                  {minatBakatSection.title}
                </h2>
              </div>
              <p className="text-gray-300 text-sm sm:text-base max-w-2xl">
                {minatBakatSection.prefix}
                <span className="px-1.5 py-0.5 rounded-md bg-yellow-300/20 text-yellow-200 font-semibold">
                  {minatBakatSection.highlight}
                </span>{" "}
                {minatBakatSection.suffix}
              </p>
            </div>

            {minatBakat.length > 1 && (
              <div className="flex items-center gap-2 self-start md:self-auto">
                <button
                  type="button"
                  onClick={handlePrevInterest}
                  aria-label="Minat sebelumnya"
                  className="p-2.5 rounded-xl bg-white/5 border border-cyan-400/30 hover:border-cyan-300 text-cyan-200 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <span className="text-xs font-semibold text-gray-300 px-2">
                  0{activeInterestIdx + 1} / 0{minatBakat.length}
                </span>
                <button
                  type="button"
                  onClick={handleNextInterest}
                  aria-label="Minat berikutnya"
                  className="p-2.5 rounded-xl bg-white/5 border border-cyan-400/30 hover:border-cyan-300 text-cyan-200 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Active Spotlight Card */}
            {activeInterest && (
              <div className="lg:col-span-5 bg-gradient-to-br from-cyan-500/15 via-[#0f172a]/80 to-pink-500/10 border border-cyan-400/40 rounded-2xl p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <span className="text-4xl" aria-hidden="true">
                      {activeInterest.emoji}
                    </span>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-cyan-400/15 text-cyan-200 border border-cyan-400/30">
                      Fokus #{activeInterestIdx + 1}
                    </span>
                  </div>
                  <h3 className="text-2xl font-bold text-white mb-2">{activeInterest.title}</h3>
                  <p className="text-gray-200 text-sm sm:text-base leading-relaxed">
                    {activeInterest.desc}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-white/10 text-xs text-cyan-200">
                  Pilih kartu di samping untuk melihat fokus lainnya
                </div>
              </div>
            )}

            {/* Selector Grid */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {minatBakat.map((item, i) => {
                const isActive = i === activeInterestIdx;
                return (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => setActiveInterestIdx(i)}
                    aria-pressed={isActive}
                    className={`text-left p-4 rounded-2xl border transition-all duration-200 min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
                      isActive
                        ? "bg-gradient-to-br from-cyan-400/15 to-pink-400/10 border-cyan-300/70"
                        : "bg-white/5 border-white/10 hover:border-cyan-400/40 hover:bg-white/[0.08]"
                    }`}
                  >
                    <div className="flex items-center gap-3 mb-1.5">
                      <span className="text-2xl" aria-hidden="true">
                        {item.emoji}
                      </span>
                      <h3 className="text-base font-semibold text-cyan-300">{item.title}</h3>
                    </div>
                    <p className="text-gray-300 text-xs sm:text-sm leading-relaxed line-clamp-2">
                      {item.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 4. FILOSOFI KREATIF — Editorial Pull-Statement */}
        <section className="border-y border-cyan-400/20 py-10 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-4">
            <h2 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-cyan-300 via-yellow-300 to-pink-400 bg-clip-text text-transparent">
              {filosofiKreatif.title}
            </h2>
          </div>
          <p className="lg:col-span-8 text-gray-200 text-base sm:text-xl leading-relaxed">
            {filosofiKreatif.segments.map((seg, idx) => {
              if (seg.highlightType === "cyan") {
                return (
                  <span key={idx} className="text-cyan-300 font-semibold">
                    {seg.text}
                  </span>
                );
              }
              if (seg.highlightType === "yellow") {
                return (
                  <span key={idx} className="text-yellow-300 font-semibold">
                    {seg.text}
                  </span>
                );
              }
              return <span key={idx}>{seg.text}</span>;
            })}
          </p>
        </section>

        {/* 5. TIMELINE PERJALANAN — Interactive Chronology */}
        <section id="timeline" className="scroll-mt-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <h2 className="text-3xl sm:text-4xl font-extrabold bg-gradient-to-r from-yellow-200 via-yellow-400 to-yellow-600 bg-clip-text text-transparent">
              {timelineTitle}
            </h2>

            <div className="flex flex-wrap gap-2" role="group" aria-label="Pilih tahun perjalanan">
              {timeline.map((item, i) => {
                const active = i === activeYearIdx;
                return (
                  <button
                    key={item.year}
                    type="button"
                    onClick={() => setActiveYearIdx(i)}
                    aria-pressed={active}
                    className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-colors min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300 ${
                      active
                        ? "bg-yellow-400 text-black border-yellow-300"
                        : "bg-white/5 text-yellow-200 border-yellow-300/25 hover:border-yellow-300/60"
                    }`}
                  >
                    {item.year}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="relative border-l-2 border-yellow-400/35 pl-8 sm:pl-10 space-y-6">
            {timeline.map((item, i) => {
              const isHighlighted = i === activeYearIdx;
              return (
                <button
                  key={item.year}
                  type="button"
                  onClick={() => setActiveYearIdx(i)}
                  aria-pressed={isHighlighted}
                  className={`w-full text-left relative rounded-2xl p-5 border transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300 ${
                    isHighlighted
                      ? "bg-yellow-400/10 border-yellow-300/60 shadow-lg"
                      : "bg-zinc-900/50 border-yellow-300/15 hover:border-yellow-300/35"
                  }`}
                >
                  <div
                    className={`absolute -left-[45px] sm:-left-[53px] top-5 w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold border ${
                      isHighlighted
                        ? "bg-yellow-400 text-black border-yellow-200"
                        : "bg-[#0f172a] text-yellow-300 border-yellow-400/40"
                    }`}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <h3 className="text-xl sm:text-2xl font-bold text-yellow-300">{item.year}</h3>
                    {isHighlighted && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-yellow-300/20 text-yellow-200">
                        Aktif
                      </span>
                    )}
                  </div>
                  <p className="text-gray-200 leading-relaxed text-sm sm:text-base">{item.text}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* 6. CORE VALUES */}
        <section>
          <div className="flex items-center gap-3 mb-8">
            <Rocket className="w-7 h-7 text-yellow-300" aria-hidden="true" />
            <h2 className="text-2xl sm:text-3xl font-bold text-yellow-300">{coreValues.title}</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {coreValues.items.map((value) => {
              const style = CORE_VALUE_STYLES[value.icon] || CORE_VALUE_STYLES.Star;
              const IconComp = style.icon;
              return (
                <div
                  key={value.title}
                  className={`relative p-6 bg-white/[0.04] rounded-2xl border ${style.border} transition-colors overflow-hidden`}
                >
                  <div className={`h-1 w-12 rounded-full ${style.bar} mb-4`} aria-hidden="true" />
                  <IconComp className={`w-7 h-7 ${style.accent} mb-3`} aria-hidden="true" />
                  <h3 className="text-xl font-bold mb-2 text-white">{value.title}</h3>
                  <p className="text-gray-300 text-sm leading-relaxed">{value.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* 7. LANGKAH SELANJUTNYA + QUOTE */}
        <section className="relative rounded-3xl overflow-hidden border border-purple-500/30 bg-gradient-to-br from-purple-900/70 via-indigo-900/60 to-slate-900/90 p-6 sm:p-10 md:p-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-4">
              <h2 className="text-3xl sm:text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-purple-300 via-pink-400 to-yellow-300">
                {langkahSelanjutnya.title}
              </h2>
              <p className="text-gray-200 text-base sm:text-lg leading-relaxed">
                {langkahSelanjutnya.prefix}
                <span className="text-yellow-300 font-semibold">
                  {langkahSelanjutnya.highlight}
                </span>{" "}
                {langkahSelanjutnya.suffix}
              </p>
              <p className="text-cyan-300 font-medium text-sm sm:text-base">
                {langkahSelanjutnya.subDescription}
              </p>
            </div>

            <div className="lg:col-span-4 flex lg:justify-end">
              <Link
                to={langkahSelanjutnya.ctaLink}
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-gradient-to-r from-yellow-400 via-pink-400 to-purple-500 text-black font-bold hover:opacity-95 transition-opacity min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300"
              >
                <span>{langkahSelanjutnya.ctaText}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        {/* QUOTE */}
        <blockquote className="text-center text-gray-200 italic text-base sm:text-lg border-l-4 border-yellow-300/70 pl-6 max-w-3xl mx-auto bg-gradient-to-r from-yellow-300/10 to-pink-400/10 rounded-2xl p-6">
          “{quote.text}” -{" "}
          <span className="text-yellow-300 font-semibold not-italic">{quote.author}</span>
        </blockquote>
      </div>
    </div>
  );
}
