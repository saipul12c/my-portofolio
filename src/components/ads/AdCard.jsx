import React, { useState } from 'react';
import { ArrowUpRight, Megaphone, X } from 'lucide-react';

/**
 * Gaya aksen per tema iklan. Ditulis sebagai kelas Tailwind lengkap
 * (bukan template dinamis) agar tetap terdeteksi oleh compiler.
 */
const ACCENT_STYLES = {
  cyan: {
    border: 'border-cyan-400/20',
    hoverBorder: 'hover:border-cyan-300/40',
    glow: 'from-cyan-500/[0.09]',
    chip: 'bg-cyan-500/10 text-cyan-200 border-cyan-400/25',
    cta: 'bg-cyan-500 hover:bg-cyan-400 text-slate-950',
    link: 'text-cyan-300 hover:text-cyan-200',
    bar: 'bg-cyan-400',
  },
  teal: {
    border: 'border-teal-400/20',
    hoverBorder: 'hover:border-teal-300/40',
    glow: 'from-teal-500/[0.09]',
    chip: 'bg-teal-500/10 text-teal-200 border-teal-400/25',
    cta: 'bg-teal-500 hover:bg-teal-400 text-slate-950',
    link: 'text-teal-300 hover:text-teal-200',
    bar: 'bg-teal-400',
  },
  violet: {
    border: 'border-violet-400/20',
    hoverBorder: 'hover:border-violet-300/40',
    glow: 'from-violet-500/[0.09]',
    chip: 'bg-violet-500/10 text-violet-200 border-violet-400/25',
    cta: 'bg-violet-500 hover:bg-violet-400 text-white',
    link: 'text-violet-300 hover:text-violet-200',
    bar: 'bg-violet-400',
  },
  amber: {
    border: 'border-amber-400/20',
    hoverBorder: 'hover:border-amber-300/40',
    glow: 'from-amber-500/[0.09]',
    chip: 'bg-amber-500/10 text-amber-200 border-amber-400/25',
    cta: 'bg-amber-500 hover:bg-amber-400 text-slate-950',
    link: 'text-amber-300 hover:text-amber-200',
    bar: 'bg-amber-400',
  },
  rose: {
    border: 'border-rose-400/20',
    hoverBorder: 'hover:border-rose-300/40',
    glow: 'from-rose-500/[0.09]',
    chip: 'bg-rose-500/10 text-rose-200 border-rose-400/25',
    cta: 'bg-rose-500 hover:bg-rose-400 text-white',
    link: 'text-rose-300 hover:text-rose-200',
    bar: 'bg-rose-400',
  },
  emerald: {
    border: 'border-emerald-400/20',
    hoverBorder: 'hover:border-emerald-300/40',
    glow: 'from-emerald-500/[0.09]',
    chip: 'bg-emerald-500/10 text-emerald-200 border-emerald-400/25',
    cta: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950',
    link: 'text-emerald-300 hover:text-emerald-200',
    bar: 'bg-emerald-400',
  },
};

function isExternalUrl(url) {
  return /^https?:\/\//i.test(String(url || ''));
}

function AdCta({ ad, accentStyle, compact = false }) {
  const label = ad.ctaLabel || 'Selengkapnya';
  if (!ad.targetUrl) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-xl font-bold opacity-60 ${
          compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3.5 py-2 text-xs'
        } ${accentStyle.cta}`}
      >
        {label}
      </span>
    );
  }
  const external = isExternalUrl(ad.targetUrl);
  return (
    <a
      href={ad.targetUrl}
      target={external ? '_blank' : undefined}
      rel={external ? 'noopener noreferrer sponsored nofollow' : undefined}
      className={`inline-flex items-center gap-1.5 rounded-xl font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
        compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3.5 py-2 text-xs'
      } ${accentStyle.cta}`}
    >
      <span>{label}</span>
      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
    </a>
  );
}

function DismissButton({ onDismiss }) {
  return (
    <button
      type="button"
      onClick={onDismiss}
      aria-label="Tutup iklan ini"
      title="Tutup iklan"
      className="p-1.5 rounded-lg text-gray-500 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
    >
      <X className="w-3.5 h-3.5" />
    </button>
  );
}

function AdLabel({ label, accentStyle }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[10px] font-semibold uppercase tracking-[0.14em] ${accentStyle.chip}`}
    >
      <Megaphone className="w-3 h-3" aria-hidden="true" />
      {label || 'Iklan'}
    </span>
  );
}

export default function AdCard({
  ad,
  variant = 'card',
  label = 'Iklan',
  dismissible = false,
  onDismiss,
  className = '',
}) {
  const [imageFailed, setImageFailed] = useState(false);
  if (!ad) return null;

  const accentStyle = ACCENT_STYLES[ad.accent] || ACCENT_STYLES.cyan;
  const showImage = Boolean(ad.imageUrl) && !imageFailed;
  const ariaLabel = `${label || 'Iklan'}: ${ad.title || ad.description || 'Sponsor'}`;
  const dismissNode = dismissible && typeof onDismiss === 'function' ? <DismissButton onDismiss={onDismiss} /> : null;

  if (variant === 'compact') {
    // Dipakai slot chatbot SaipulAI: ringkas, tanpa gambar besar, selalu
    // berlabel jelas dan bisa ditutup — tidak menyamar sebagai pesan bot.
    return (
      <aside
        aria-label={ariaLabel}
        className={`relative overflow-hidden rounded-xl border bg-slate-900/70 backdrop-blur-sm ${accentStyle.border} ${className}`}
      >
        <div className={`absolute left-0 top-0 bottom-0 w-1 ${accentStyle.bar}`} aria-hidden="true" />
        <div className="pl-4 pr-3 py-3 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <AdLabel label={label} accentStyle={accentStyle} />
            {dismissNode}
          </div>
          <p className="text-[13px] font-bold text-white leading-snug">{ad.title}</p>
          {ad.description && (
            <p className="text-[11px] text-gray-400 leading-relaxed line-clamp-2">{ad.description}</p>
          )}
          <div className="pt-0.5">
            <AdCta ad={ad} accentStyle={accentStyle} compact />
          </div>
        </div>
      </aside>
    );
  }

  if (variant === 'banner') {
    return (
      <aside
        aria-label={ariaLabel}
        className={`relative overflow-hidden rounded-2xl border bg-slate-950/70 backdrop-blur-sm ${accentStyle.border} ${className}`}
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 sm:px-5">
          <AdLabel label={label} accentStyle={accentStyle} />
          <p className="text-xs sm:text-sm font-semibold text-white truncate min-w-0 flex-1">
            {ad.title}
          </p>
          {ad.description && (
            <p className="hidden lg:block text-xs text-gray-400 truncate max-w-md">{ad.description}</p>
          )}
          <AdCta ad={ad} accentStyle={accentStyle} compact />
          {dismissNode}
        </div>
      </aside>
    );
  }

  if (variant === 'inline') {
    return (
      <aside
        aria-label={ariaLabel}
        className={`relative overflow-hidden rounded-2xl border bg-slate-900/60 backdrop-blur-sm ${accentStyle.border} ${className}`}
      >
        <div className={`absolute left-0 top-0 bottom-0 w-1 ${accentStyle.bar}`} aria-hidden="true" />
        <div className="pl-5 pr-4 py-4 space-y-2">
          <div className="flex items-center justify-between gap-3">
            <AdLabel label={label} accentStyle={accentStyle} />
            {dismissNode}
          </div>
          <p className="text-sm font-bold text-white leading-snug">{ad.title}</p>
          {ad.description && <p className="text-xs text-gray-400 leading-relaxed">{ad.description}</p>}
          <div className="pt-1">
            <AdCta ad={ad} accentStyle={accentStyle} compact />
          </div>
        </div>
      </aside>
    );
  }

  return (
    <aside
      aria-label={ariaLabel}
      className={`relative overflow-hidden rounded-2xl border bg-slate-900/70 backdrop-blur-sm transition-colors ${accentStyle.border} ${accentStyle.hoverBorder} ${className}`}
    >
      <div
        aria-hidden="true"
        className={`absolute inset-0 bg-gradient-to-br ${accentStyle.glow} via-transparent to-transparent pointer-events-none`}
      />
      <div className="relative flex flex-col sm:flex-row gap-4 sm:gap-5 p-4 sm:p-5">
        {showImage && (
          <div className="w-full sm:w-44 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-slate-950">
            <img
              src={ad.imageUrl}
              alt={ad.title || 'Iklan sponsor'}
              loading="lazy"
              decoding="async"
              className="w-full h-32 sm:h-full max-h-40 object-cover"
              onError={() => setImageFailed(true)}
            />
          </div>
        )}
        <div className="flex-1 min-w-0 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-3">
            <AdLabel label={label} accentStyle={accentStyle} />
            {dismissNode}
          </div>
          <p className="text-sm sm:text-base font-bold text-white leading-snug">{ad.title}</p>
          {ad.description && (
            <p className="text-xs text-gray-400 leading-relaxed line-clamp-2">{ad.description}</p>
          )}
          <div className="pt-1.5 mt-auto">
            <AdCta ad={ad} accentStyle={accentStyle} />
          </div>
        </div>
      </div>
    </aside>
  );
}
