import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import SEO from '../../../components/SEO';
import {
  Calendar,
  Clock,
  MapPin,
  Volume2,
  VolumeX,
  Copy,
  Check,
  Gift,
  Heart,
  Send,
  Settings,
  X,
  Share2,
  ArrowLeft,
  Trash2,
  BookOpen,
  Users,
  MailOpen,
  ExternalLink
} from 'lucide-react';
import {
  createDefaultConfig,
  loadWeddingConfig,
  saveWeddingConfig,
  loadRsvpEntries,
  saveRsvpEntries,
  loadReactionCounts,
  saveReactionCounts,
  LOVE_STORY,
  REACTION_ITEMS,
  formatIndonesianDate,
  formatShortDate,
  getCountdownParts,
  downloadCalendarIcs,
  GentleMusicPlayer
} from './undanganData';

// CSS ringan khusus animasi kelopak & transisi halus (GPU transform only)
const INVITATION_STYLES = `
  @keyframes undangan-petal-fall {
    0% {
      transform: translate3d(0, -10vh, 0) rotate(0deg);
      opacity: 0;
    }
    12% {
      opacity: 0.7;
    }
    88% {
      opacity: 0.55;
    }
    100% {
      transform: translate3d(24px, 108vh, 0) rotate(220deg);
      opacity: 0;
    }
  }
  .undangan-petal {
    animation-name: undangan-petal-fall;
    animation-timing-function: linear;
    animation-iteration-count: infinite;
    will-change: transform, opacity;
  }
  @media (prefers-reduced-motion: reduce) {
    .undangan-petal {
      display: none !important;
      animation: none !important;
    }
  }
`;

const PETAL_PRESETS = [
  { left: '6%', size: 9, duration: '15s', delay: '0s' },
  { left: '18%', size: 7, duration: '19s', delay: '3s' },
  { left: '34%', size: 10, duration: '16s', delay: '6s' },
  { left: '51%', size: 8, duration: '21s', delay: '1.5s' },
  { left: '68%', size: 9, duration: '17s', delay: '5s' },
  { left: '82%', size: 7, duration: '20s', delay: '2s' },
  { left: '92%', size: 10, duration: '18s', delay: '7.5s' }
];

// Ornamen botani SVG sangat ringan (<1KB inline, tanpa gambar eksternal)
const BotanicalDivider = ({ className = '' }) => (
  <svg
    viewBox="0 0 180 24"
    width="180"
    height="24"
    fill="none"
    aria-hidden="true"
    className={`mx-auto ${className}`}
  >
    <path d="M8 12H70" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1" />
    <path d="M110 12H172" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1" />
    <path
      d="M90 4C94 8 94 16 90 20C86 16 86 8 90 4Z"
      stroke="currentColor"
      strokeWidth="1.2"
      fill="currentColor"
      fillOpacity="0.16"
    />
    <path
      d="M78 12C82 9 86 9 90 12C86 15 82 15 78 12Z"
      stroke="currentColor"
      strokeWidth="1.1"
    />
    <path
      d="M102 12C98 9 94 9 90 12C94 15 98 15 102 12Z"
      stroke="currentColor"
      strokeWidth="1.1"
    />
  </svg>
);

const NAV_ITEMS = [
  { id: 'mempelai', label: 'Mempelai' },
  { id: 'acara', label: 'Acara' },
  { id: 'cerita', label: 'Cerita' },
  { id: 'rsvp', label: 'RSVP' },
  { id: 'hadiah', label: 'Hadiah' }
];

const getInitials = (name = '') => {
  const cleaned = name.replace(/[[\]]/g, '').trim();
  if (!cleaned) return 'A';
  return cleaned.charAt(0).toUpperCase();
};

const formatRelativeTime = (iso) => {
  try {
    const diffSec = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
    if (diffSec < 60) return 'Baru saja';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)} menit lalu`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} jam lalu`;
    return new Date(iso).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return '';
  }
};

export default function UndanganNikah() {
  const location = useLocation();
  const [config, setConfig] = useState(() => loadWeddingConfig());
  const [isOpened, setIsOpened] = useState(false);
  const [musicOn, setMusicOn] = useState(false);
  const [petalsOn, setPetalsOn] = useState(true);
  const [countdown, setCountdown] = useState(() => getCountdownParts(loadWeddingConfig().eventDate));

  // RSVP & buku ucapan
  const [rsvpList, setRsvpList] = useState(() => loadRsvpEntries());
  const [guestNameInput, setGuestNameInput] = useState('');
  const [attendance, setAttendance] = useState('Hadir');
  const [guestCount, setGuestCount] = useState(1);
  const [wishMessage, setWishMessage] = useState('');
  const [rsvpFilter, setRsvpFilter] = useState('Semua');
  const [rsvpError, setRsvpError] = useState('');

  // Reaksi cepat
  const [reactions, setReactions] = useState(() => loadReactionCounts());

  // Tab hadiah digital
  const [giftTab, setGiftTab] = useState('bank');

  // Panel kustomisasi & generator link tamu
  const [showEditor, setShowEditor] = useState(false);
  const [draftConfig, setDraftConfig] = useState(config);
  const [shareGuestName, setShareGuestName] = useState('');

  // Toast status ringan
  const [notice, setNotice] = useState('');
  const [copiedId, setCopiedId] = useState('');
  const noticeTimerRef = useRef(null);
  const musicRef = useRef(null);
  const editorModalRef = useRef(null);

  const guestNameFromUrl = useMemo(() => {
    const params = new URLSearchParams(location.search);
    return (params.get('to') || params.get('kepada') || '').trim();
  }, [location.search]);

  useEffect(() => {
    if (guestNameFromUrl) {
      setGuestNameInput((prev) => prev || guestNameFromUrl);
    }
  }, [guestNameFromUrl]);

  // Setup & cleanup music player
  useEffect(() => {
    musicRef.current = new GentleMusicPlayer();
    return () => {
      musicRef.current?.dispose();
      musicRef.current = null;
    };
  }, []);

  // Countdown tick
  useEffect(() => {
    setCountdown(getCountdownParts(config.eventDate));
    const id = setInterval(() => {
      setCountdown(getCountdownParts(config.eventDate));
    }, 1000);
    return () => clearInterval(id);
  }, [config.eventDate]);

  // Kunci scroll saat cover masih tertutup atau editor terbuka
  useEffect(() => {
    if (!isOpened || showEditor) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prev;
      };
    }
    return undefined;
  }, [isOpened, showEditor]);

  // Tutup editor dengan Escape
  useEffect(() => {
    if (!showEditor) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setShowEditor(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showEditor]);

  const showNotice = useCallback((text) => {
    setNotice(text);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setNotice(''), 2600);
  }, []);

  useEffect(() => () => {
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
  }, []);

  const copyText = (text, id, successText) => {
    if (!navigator.clipboard?.writeText) {
      showNotice('Browser tidak mendukung salin otomatis.');
      return;
    }
    navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopiedId(id);
        showNotice(successText);
        setTimeout(() => setCopiedId(''), 2200);
      })
      .catch(() => {
        showNotice('Gagal menyalin. Periksa izin clipboard browser.');
      });
  };

  const handleOpenInvitation = () => {
    setIsOpened(true);
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!prefersReduced && musicRef.current) {
      musicRef.current.start();
      setMusicOn(true);
    }
  };

  const toggleMusic = () => {
    if (!musicRef.current) return;
    if (musicOn) {
      musicRef.current.stop();
      setMusicOn(false);
    } else {
      musicRef.current.start();
      setMusicOn(true);
    }
  };

  const handleReaction = (id, label) => {
    setReactions((prev) => {
      const next = { ...prev, [id]: (prev[id] || 0) + 1 };
      saveReactionCounts(next);
      return next;
    });
    showNotice(`${label} tercatat. Terima kasih.`);
  };

  const handleSubmitRsvp = (e) => {
    e.preventDefault();
    const name = guestNameInput.trim();
    const message = wishMessage.trim();
    if (!name) {
      setRsvpError('Mohon isi nama Anda terlebih dahulu.');
      return;
    }
    if (!message) {
      setRsvpError('Mohon tuliskan doa atau ucapan singkat Anda.');
      return;
    }
    setRsvpError('');

    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name,
      attendance,
      count: attendance === 'Hadir' ? Number(guestCount) || 1 : 0,
      message,
      createdAt: new Date().toISOString()
    };
    const nextList = [entry, ...rsvpList];
    setRsvpList(nextList);
    saveRsvpEntries(nextList);
    setWishMessage('');
    showNotice('Konfirmasi dan ucapan Anda berhasil dikirim.');
  };

  const handleDeleteRsvp = (id) => {
    const nextList = rsvpList.filter((item) => item.id !== id);
    setRsvpList(nextList);
    saveRsvpEntries(nextList);
    showNotice('Ucapan telah dihapus.');
  };

  const rsvpStats = useMemo(() => {
    return rsvpList.reduce(
      (acc, item) => {
        if (item.attendance === 'Hadir') {
          acc.hadir += 1;
          acc.tamu += Number(item.count) || 1;
        } else if (item.attendance === 'Masih Ragu') {
          acc.ragu += 1;
        } else {
          acc.tidak += 1;
        }
        return acc;
      },
      { hadir: 0, ragu: 0, tidak: 0, tamu: 0 }
    );
  }, [rsvpList]);

  const filteredWishes = useMemo(() => {
    if (rsvpFilter === 'Semua') return rsvpList;
    return rsvpList.filter((item) => item.attendance === rsvpFilter);
  }, [rsvpList, rsvpFilter]);

  const handleSaveEditor = (e) => {
    e.preventDefault();
    setConfig(draftConfig);
    saveWeddingConfig(draftConfig);
    setShowEditor(false);
    showNotice('Data undangan diperbarui di perangkat ini.');
  };

  const handleResetEditor = () => {
    const fresh = createDefaultConfig();
    setDraftConfig(fresh);
    setConfig(fresh);
    saveWeddingConfig(fresh);
    showNotice('Data dikembalikan ke template awal.');
  };

  const personalLink = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const base = `${origin}/undangan`;
    const trimmed = shareGuestName.trim();
    return trimmed ? `${base}?to=${encodeURIComponent(trimmed)}` : base;
  }, [shareGuestName]);

  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${config.venueName} ${config.venueAddress}`
  )}`;

  const fullFormattedDate = formatIndonesianDate(config.eventDate);
  const shortFormattedDate = formatShortDate(config.eventDate);

  return (
    <div className="min-h-screen bg-[#fbf7f0] text-[#163a2f] font-['Plus_Jakarta_Sans',sans-serif] selection:bg-[#b8892b]/20 selection:text-[#163a2f]">
      <style>{INVITATION_STYLES}</style>
      <SEO
        title={`Undangan Pernikahan ${config.groomShort} & ${config.brideShort}`}
        description={`Template undangan pernikahan digital ringan dan interaktif untuk ${config.groomShort} & ${config.brideShort}.`}
        keywords="undangan pernikahan digital, wedding invitation, rsvp, buku ucapan"
        canonicalPath="/undangan"
      />

      {/* Kelopak bunga ringan GPU-only */}
      {isOpened && petalsOn && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none overflow-hidden z-10"
        >
          {PETAL_PRESETS.map((p, idx) => (
            <span
              key={idx}
              className="undangan-petal absolute -top-6 rounded-full bg-[#b8892b]/35"
              style={{
                left: p.left,
                width: `${p.size}px`,
                height: `${p.size * 1.35}px`,
                borderRadius: '60% 40% 60% 40%',
                animationDuration: p.duration,
                animationDelay: p.delay
              }}
            />
          ))}
        </div>
      )}

      {/* Notifikasi status inline */}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[120] px-4 py-2.5 rounded-lg bg-[#163a2f] text-[#fbf7f0] text-xs sm:text-sm font-medium shadow-[0_8px_24px_rgba(22,58,47,0.28)] max-w-[92vw] text-center"
        >
          {notice}
        </div>
      )}

      {/* ========================= COVER PEMBUKA ========================= */}
      {!isOpened && (
        <div className="fixed inset-0 z-[100] bg-[#163a2f] text-[#fbf7f0] flex flex-col items-center justify-center px-6 py-10 overflow-y-auto">
          <div className="w-full max-w-md border border-[#d4b062]/40 rounded-t-[180px] rounded-b-2xl px-7 py-12 text-center bg-[#123127]">
            <p className="text-xs tracking-[0.2em] uppercase text-[#e3c47e]">
              Walimatul Ursy
            </p>

            <h1 className="mt-6 font-['Cinzel',serif] text-4xl sm:text-5xl font-bold tracking-[0.06em] text-[#fbf7f0] leading-tight">
              {config.groomShort}
              <span className="block text-2xl font-normal text-[#e3c47e] my-1">&amp;</span>
              {config.brideShort}
            </h1>

            <p className="mt-5 text-sm text-[#e3c47e] tabular-nums tracking-[0.14em]">
              {shortFormattedDate}
            </p>

            <BotanicalDivider className="mt-6 text-[#e3c47e]" />

            <div className="mt-6">
              <p className="text-xs text-[#c7d6cf]">Kepada Yth. Bapak/Ibu/Saudara/i</p>
              <p className="mt-1.5 text-lg font-semibold text-[#fbf7f0] break-words">
                {guestNameFromUrl || 'Tamu Undangan'}
              </p>
            </div>

            <button
              type="button"
              onClick={handleOpenInvitation}
              className="cursor-pointer mt-8 w-full min-h-[48px] px-6 py-3 rounded-lg bg-[#d4b062] hover:bg-[#e1c27a] text-[#123127] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-[#fbf7f0] focus-visible:outline-offset-2"
            >
              <MailOpen className="w-4 h-4" aria-hidden="true" />
              <span>Buka Undangan</span>
            </button>

            <p className="mt-5 text-[11px] text-[#9cb2a8]">
              Template interaktif. Nama dan detail dapat diubah setelah dibuka.
            </p>
          </div>
        </div>
      )}

      {/* ========================= BAR ATAS ========================= */}
      <header className="relative z-20 border-b border-[#163a2f]/12 bg-[#fbf7f0]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-2">
          <Link
            to="/apps"
            className="cursor-pointer min-h-[40px] inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#4c6158] hover:text-[#163a2f] transition-colors focus-visible:outline-2 focus-visible:outline-[#b8892b] focus-visible:outline-offset-2 rounded"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Daftar App</span>
          </Link>

          <p className="text-xs font-medium text-[#4c6158] hidden sm:block">
            Template Undangan · Data dapat diedit
          </p>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPetalsOn((v) => !v)}
              aria-label={petalsOn ? 'Matikan kelopak bunga' : 'Nyalakan kelopak bunga'}
              className="cursor-pointer min-h-[40px] px-2.5 rounded-lg border border-[#163a2f]/15 hover:border-[#b8892b] text-xs font-medium text-[#163a2f] transition-colors focus-visible:outline-2 focus-visible:outline-[#b8892b]"
            >
              {petalsOn ? 'Kelopak: Aktif' : 'Kelopak: Mati'}
            </button>
            <button
              type="button"
              onClick={() => {
                setDraftConfig(config);
                setShowEditor(true);
              }}
              className="cursor-pointer min-h-[40px] px-3 rounded-lg bg-[#163a2f] hover:bg-[#1e4d3f] text-[#fbf7f0] text-xs font-medium inline-flex items-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-[#b8892b]"
            >
              <Settings className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Atur</span>
            </button>
          </div>
        </div>
      </header>

      {/* ========================= KONTEN UTAMA ========================= */}
      <main className="relative z-20 pb-28">
        {/* HERO & COUNTDOWN */}
        <section className="max-w-3xl mx-auto px-5 sm:px-8 pt-14 pb-12 text-center">
          <p className="text-xs tracking-[0.22em] uppercase text-[#b8892b] font-semibold">
            Undangan Pernikahan
          </p>

          <h2 className="mt-4 font-['Cinzel',serif] text-5xl sm:text-7xl font-bold text-[#163a2f] tracking-[0.04em] leading-tight">
            {config.groomShort}{' '}
            <span className="font-normal text-[#b8892b]">&amp;</span>{' '}
            {config.brideShort}
          </h2>

          <p className="mt-4 text-base sm:text-lg font-medium text-[#163a2f]">
            {fullFormattedDate}
          </p>

          <BotanicalDivider className="mt-6 text-[#b8892b]" />

          <p className="mt-6 text-sm sm:text-base text-[#4c6158] max-w-xl mx-auto leading-relaxed">
            Dengan memohon rahmat dan rida Allah Subhanahu wa Ta&apos;ala, kami bermaksud mengundang Bapak/Ibu/Saudara/i untuk hadir dan memberikan doa restu pada hari bahagia kami.
          </p>

          {/* Countdown */}
          <div
            className="mt-9 max-w-lg mx-auto rounded-2xl border border-[#163a2f]/15 bg-[#f3ece0] px-4 py-5"
            aria-label="Hitung mundur menuju hari pernikahan"
          >
            {countdown.passed ? (
              <p className="text-sm font-semibold text-[#163a2f]">
                Hari bahagia telah tiba. Terima kasih atas doa dan kehadiran Anda.
              </p>
            ) : (
              <div className="grid grid-cols-4 divide-x divide-[#163a2f]/12">
                {[
                  { label: 'Hari', value: countdown.days },
                  { label: 'Jam', value: String(countdown.hours).padStart(2, '0') },
                  { label: 'Menit', value: String(countdown.minutes).padStart(2, '0') },
                  { label: 'Detik', value: String(countdown.seconds).padStart(2, '0') }
                ].map((item) => (
                  <div key={item.label} className="px-2">
                    <div className="tabular-nums font-['Cinzel',serif] text-2xl sm:text-4xl font-bold text-[#163a2f]">
                      {item.value}
                    </div>
                    <div className="mt-1 text-[11px] sm:text-xs text-[#4c6158]">
                      {item.label}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                const ok = downloadCalendarIcs(config);
                showNotice(
                  ok ? 'File kalender (.ics) diunduh.' : 'Tanggal acara belum valid.'
                );
              }}
              className="cursor-pointer min-h-[44px] px-5 py-2.5 rounded-lg bg-[#163a2f] hover:bg-[#1e4d3f] text-[#fbf7f0] text-sm font-medium inline-flex items-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-[#b8892b] focus-visible:outline-offset-2"
            >
              <Calendar className="w-4 h-4" aria-hidden="true" />
              <span>Simpan ke Kalender</span>
            </button>
            <a
              href="#rsvp"
              className="cursor-pointer min-h-[44px] px-5 py-2.5 rounded-lg border border-[#163a2f]/25 hover:border-[#163a2f] text-[#163a2f] text-sm font-medium inline-flex items-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-[#b8892b] focus-visible:outline-offset-2"
            >
              <Users className="w-4 h-4" aria-hidden="true" />
              <span>Konfirmasi Kehadiran</span>
            </a>
          </div>
        </section>

        {/* PROFIL MEMPELAI */}
        <section id="mempelai" className="bg-[#f3ece0] border-y border-[#163a2f]/10 py-14 px-5 sm:px-8 scroll-mt-6">
          <div className="max-w-4xl mx-auto">
            <div className="text-center max-w-xl mx-auto">
              <p className="text-xs tracking-[0.2em] uppercase text-[#b8892b] font-semibold">
                Mempelai
              </p>
              <h2 className="mt-2 font-['Cinzel',serif] text-3xl sm:text-4xl font-bold text-[#163a2f]">
                Assalamu&apos;alaikum Warahmatullahi Wabarakatuh
              </h2>
              <p className="mt-3 text-sm text-[#4c6158] leading-relaxed">
                Mahasuci Allah yang telah menciptakan makhluk-Nya berpasang-pasangan. Perkenankan kami memperkenalkan kedua mempelai:
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch">
              {[
                {
                  role: 'Mempelai Pria',
                  short: config.groomShort,
                  full: config.groomFull,
                  parents: config.groomParents,
                  origin: config.groomOrigin
                },
                {
                  role: 'Mempelai Wanita',
                  short: config.brideShort,
                  full: config.brideFull,
                  parents: config.brideParents,
                  origin: config.brideOrigin
                }
              ].map((person) => (
                <div
                  key={person.role}
                  className="rounded-t-[140px] rounded-b-2xl border border-[#163a2f]/15 bg-[#fbf7f0] px-6 py-10 text-center flex flex-col items-center"
                >
                  <div
                    aria-hidden="true"
                    className="w-24 h-24 rounded-full bg-[#163a2f] text-[#e3c47e] flex items-center justify-center font-['Cinzel',serif] text-4xl font-bold border-4 border-[#f3ece0]"
                  >
                    {getInitials(person.short)}
                  </div>
                  <p className="mt-4 text-xs tracking-[0.16em] uppercase text-[#b8892b] font-semibold">
                    {person.role}
                  </p>
                  <h3 className="mt-2 font-['Cinzel',serif] text-2xl font-bold text-[#163a2f]">
                    {person.full}
                  </h3>
                  <p className="mt-2 text-sm text-[#4c6158] max-w-xs leading-relaxed">
                    {person.parents}
                  </p>
                  <p className="mt-1 text-xs text-[#64786f]">
                    {person.origin}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* RANGKAIAN ACARA */}
        <section id="acara" className="max-w-4xl mx-auto px-5 sm:px-8 py-14 scroll-mt-6">
          <div className="text-center">
            <p className="text-xs tracking-[0.2em] uppercase text-[#b8892b] font-semibold">
              Rangkaian Acara
            </p>
            <h2 className="mt-2 font-['Cinzel',serif] text-3xl sm:text-4xl font-bold text-[#163a2f]">
              Save The Date
            </h2>
          </div>

          <div className="mt-9 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-2xl bg-[#163a2f] text-[#fbf7f0] p-7">
              <p className="text-xs tracking-[0.18em] uppercase text-[#e3c47e] font-semibold">
                Akad Nikah
              </p>
              <h3 className="mt-2 font-['Cinzel',serif] text-2xl font-bold">
                Ijab &amp; Qabul
              </h3>
              <div className="mt-5 space-y-2.5 text-sm text-[#e1eae6]">
                <p className="flex items-start gap-2.5">
                  <Calendar className="w-4 h-4 text-[#e3c47e] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{fullFormattedDate}</span>
                </p>
                <p className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-[#e3c47e] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{config.akadTime}</span>
                </p>
                <p className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#e3c47e] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong className="font-semibold text-[#fbf7f0]">{config.venueName}</strong>
                    <br />
                    {config.venueAddress}
                  </span>
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-[#163a2f]/18 bg-[#f3ece0] p-7">
              <p className="text-xs tracking-[0.18em] uppercase text-[#b8892b] font-semibold">
                Resepsi
              </p>
              <h3 className="mt-2 font-['Cinzel',serif] text-2xl font-bold text-[#163a2f]">
                Walimatul Ursy
              </h3>
              <div className="mt-5 space-y-2.5 text-sm text-[#395046]">
                <p className="flex items-start gap-2.5">
                  <Calendar className="w-4 h-4 text-[#b8892b] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{fullFormattedDate}</span>
                </p>
                <p className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-[#b8892b] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{config.receptionTime}</span>
                </p>
                <p className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#b8892b] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong className="font-semibold text-[#163a2f]">{config.venueName}</strong>
                    <br />
                    {config.venueAddress}
                  </span>
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-[#163a2f]/12 bg-white/60 px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-sm text-[#395046]">
              Nuansa busana yang disarankan:{' '}
              <strong className="text-[#163a2f]">{config.dressCode}</strong>
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  copyText(
                    `${config.venueName}, ${config.venueAddress}`,
                    'venue',
                    'Alamat lokasi tersalin.'
                  )
                }
                className="cursor-pointer min-h-[40px] px-3.5 rounded-lg border border-[#163a2f]/20 hover:border-[#163a2f] text-xs font-medium text-[#163a2f] inline-flex items-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-[#b8892b]"
              >
                {copiedId === 'venue' ? (
                  <Check className="w-3.5 h-3.5 text-[#163a2f]" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{copiedId === 'venue' ? 'Tersalin' : 'Salin Alamat'}</span>
              </button>
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="cursor-pointer min-h-[40px] px-3.5 rounded-lg bg-[#163a2f] hover:bg-[#1e4d3f] text-[#fbf7f0] text-xs font-medium inline-flex items-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-[#b8892b]"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Buka Peta</span>
              </a>
            </div>
          </div>
        </section>

        {/* CERITA PERJALANAN */}
        <section id="cerita" className="bg-[#f3ece0] border-y border-[#163a2f]/10 py-14 px-5 sm:px-8 scroll-mt-6">
          <div className="max-w-3xl mx-auto">
            <div className="text-center">
              <p className="text-xs tracking-[0.2em] uppercase text-[#b8892b] font-semibold">
                Kisah Kami
              </p>
              <h2 className="mt-2 font-['Cinzel',serif] text-3xl sm:text-4xl font-bold text-[#163a2f]">
                Perjalanan Menuju Halal
              </h2>
            </div>

            <ol className="mt-9 border-l border-[#b8892b]/45 pl-6 space-y-7">
              {LOVE_STORY.map((item) => (
                <li key={item.step} className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[31px] top-1 w-3 h-3 rounded-full bg-[#b8892b] border-2 border-[#f3ece0]"
                  />
                  <p className="text-xs font-semibold text-[#b8892b] tabular-nums">
                    {item.step} · {item.period}
                  </p>
                  <h3 className="mt-1 font-['Cinzel',serif] text-xl font-bold text-[#163a2f]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-[#4c6158] leading-relaxed">
                    {item.text}
                  </p>
                </li>
              ))}
            </ol>

            {/* Reaksi cepat tamu */}
            <div className="mt-10 pt-8 border-t border-[#163a2f]/12 text-center">
              <p className="text-sm font-medium text-[#163a2f]">
                Tinggalkan sambutan singkat Anda
              </p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {REACTION_ITEMS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleReaction(item.id, item.label)}
                    className="cursor-pointer min-h-[42px] px-4 rounded-lg border border-[#163a2f]/20 bg-[#fbf7f0] hover:border-[#b8892b] text-xs sm:text-sm font-medium text-[#163a2f] inline-flex items-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-[#b8892b]"
                  >
                    <Heart className="w-3.5 h-3.5 text-[#b8892b]" aria-hidden="true" />
                    <span>{item.label}</span>
                    <span className="tabular-nums text-xs text-[#4c6158]">
                      ({reactions[item.id] || 0})
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* RSVP & BUKU UCAPAN */}
        <section id="rsvp" className="max-w-4xl mx-auto px-5 sm:px-8 py-14 scroll-mt-6">
          <div className="text-center">
            <p className="text-xs tracking-[0.2em] uppercase text-[#b8892b] font-semibold">
              Konfirmasi &amp; Doa
            </p>
            <h2 className="mt-2 font-['Cinzel',serif] text-3xl sm:text-4xl font-bold text-[#163a2f]">
              RSVP &amp; Buku Ucapan
            </h2>
          </div>

          <div className="mt-9 grid grid-cols-1 lg:grid-cols-5 gap-8 items-start">
            {/* Form RSVP */}
            <form
              onSubmit={handleSubmitRsvp}
              className="lg:col-span-2 rounded-2xl border border-[#163a2f]/15 bg-[#f3ece0] p-6 space-y-4"
            >
              <div>
                <label htmlFor="rsvp-name" className="block text-xs font-semibold text-[#163a2f] mb-1.5">
                  Nama Lengkap
                </label>
                <input
                  id="rsvp-name"
                  type="text"
                  value={guestNameInput}
                  onChange={(e) => setGuestNameInput(e.target.value)}
                  placeholder="Nama Anda"
                  maxLength={60}
                  className="w-full min-h-[44px] px-3.5 rounded-lg border border-[#163a2f]/20 bg-[#fbf7f0] text-sm text-[#163a2f] placeholder-[#6f827a] focus:outline-none focus:border-[#b8892b]"
                />
              </div>

              <div>
                <label htmlFor="rsvp-status" className="block text-xs font-semibold text-[#163a2f] mb-1.5">
                  Konfirmasi Kehadiran
                </label>
                <select
                  id="rsvp-status"
                  value={attendance}
                  onChange={(e) => setAttendance(e.target.value)}
                  className="cursor-pointer w-full min-h-[44px] px-3.5 rounded-lg border border-[#163a2f]/20 bg-[#fbf7f0] text-sm text-[#163a2f] focus:outline-none focus:border-[#b8892b]"
                >
                  <option value="Hadir">Insya Allah Hadir</option>
                  <option value="Masih Ragu">Masih Ragu</option>
                  <option value="Berhalangan">Berhalangan Hadir</option>
                </select>
              </div>

              {attendance === 'Hadir' && (
                <div>
                  <label htmlFor="rsvp-count" className="block text-xs font-semibold text-[#163a2f] mb-1.5">
                    Jumlah Tamu
                  </label>
                  <select
                    id="rsvp-count"
                    value={guestCount}
                    onChange={(e) => setGuestCount(Number(e.target.value))}
                    className="cursor-pointer w-full min-h-[44px] px-3.5 rounded-lg border border-[#163a2f]/20 bg-[#fbf7f0] text-sm text-[#163a2f] focus:outline-none focus:border-[#b8892b]"
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n} Orang
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label htmlFor="rsvp-wish" className="block text-xs font-semibold text-[#163a2f] mb-1.5">
                  Ucapan &amp; Doa
                </label>
                <textarea
                  id="rsvp-wish"
                  rows={3}
                  value={wishMessage}
                  onChange={(e) => setWishMessage(e.target.value)}
                  placeholder="Tulis doa dan ucapan terbaik untuk kedua mempelai..."
                  maxLength={280}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#163a2f]/20 bg-[#fbf7f0] text-sm text-[#163a2f] placeholder-[#6f827a] focus:outline-none focus:border-[#b8892b] resize-none"
                />
              </div>

              {rsvpError && (
                <p role="alert" className="text-xs font-medium text-red-700">
                  {rsvpError}
                </p>
              )}

              <button
                type="submit"
                className="cursor-pointer w-full min-h-[46px] px-5 rounded-lg bg-[#163a2f] hover:bg-[#1e4d3f] text-[#fbf7f0] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-[#b8892b] focus-visible:outline-offset-2"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>Kirim Konfirmasi</span>
              </button>

              <p className="text-[11px] text-[#596d64] text-center">
                Data disimpan secara lokal di browser Anda.
              </p>
            </form>

            {/* Daftar Ucapan */}
            <div className="lg:col-span-3 space-y-4">
              {/* Rekap real dari data yang tersimpan */}
              <div className="grid grid-cols-3 gap-2.5 text-center">
                {[
                  { label: 'Hadir', value: rsvpStats.hadir },
                  { label: 'Masih Ragu', value: rsvpStats.ragu },
                  { label: 'Berhalangan', value: rsvpStats.tidak }
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-[#163a2f]/12 bg-white/70 py-3 px-2"
                  >
                    <div className="tabular-nums text-xl font-bold text-[#163a2f]">
                      {stat.value}
                    </div>
                    <div className="text-[11px] text-[#4c6158]">{stat.label}</div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {['Semua', 'Hadir', 'Masih Ragu', 'Berhalangan'].map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setRsvpFilter(f)}
                    className={`cursor-pointer min-h-[36px] px-3 rounded-lg text-xs font-medium border transition-colors focus-visible:outline-2 focus-visible:outline-[#b8892b] ${
                      rsvpFilter === f
                        ? 'bg-[#163a2f] text-[#fbf7f0] border-[#163a2f]'
                        : 'bg-transparent text-[#395046] border-[#163a2f]/18 hover:border-[#163a2f]'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>

              {filteredWishes.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#163a2f]/20 px-6 py-10 text-center">
                  <BookOpen className="w-6 h-6 text-[#b8892b] mx-auto" aria-hidden="true" />
                  <p className="mt-2.5 text-sm font-medium text-[#163a2f]">
                    Belum ada ucapan pada kategori ini
                  </p>
                  <p className="mt-1 text-xs text-[#4c6158]">
                    Jadilah yang pertama mengisi konfirmasi dan doa di formulir samping.
                  </p>
                </div>
              ) : (
                <ul className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                  {filteredWishes.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-xl border border-[#163a2f]/12 bg-white/75 p-4 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#163a2f]">
                            {item.name}
                          </span>
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[#f3ece0] text-[#395046]">
                            {item.attendance}
                            {item.attendance === 'Hadir' && item.count > 0
                              ? ` (${item.count})`
                              : ''}
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm text-[#395046] leading-relaxed break-words">
                          {item.message}
                        </p>
                        <p className="mt-1.5 text-[11px] text-[#64786f]">
                          {formatRelativeTime(item.createdAt)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteRsvp(item.id)}
                        aria-label={`Hapus ucapan dari ${item.name}`}
                        className="cursor-pointer min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-md text-[#64786f] hover:text-red-700 hover:bg-red-50 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[#b8892b]"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>

        {/* TANDA KASIH / AMPLOP DIGITAL */}
        <section id="hadiah" className="bg-[#163a2f] text-[#fbf7f0] py-14 px-5 sm:px-8 scroll-mt-6">
          <div className="max-w-2xl mx-auto text-center">
            <Gift className="w-6 h-6 text-[#e3c47e] mx-auto" aria-hidden="true" />
            <h2 className="mt-3 font-['Cinzel',serif] text-3xl sm:text-4xl font-bold">
              Tanda Kasih
            </h2>
            <p className="mt-3 text-sm text-[#cddbd4] leading-relaxed">
              Doa restu Anda adalah karunia yang paling berarti. Bagi keluarga atau sahabat yang ingin mengirim tanda kasih, informasi dapat disesuaikan pada menu Atur.
            </p>

            <div className="mt-7 inline-flex rounded-lg border border-[#d4b062]/40 p-1 bg-[#123127]">
              {[
                { id: 'bank', label: 'Transfer Bank' },
                { id: 'wallet', label: 'E-Wallet' },
                { id: 'kado', label: 'Kirim Kado' }
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setGiftTab(tab.id)}
                  className={`cursor-pointer min-h-[38px] px-4 rounded-md text-xs sm:text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#e3c47e] ${
                    giftTab === tab.id
                      ? 'bg-[#d4b062] text-[#123127]'
                      : 'text-[#d8e5de] hover:text-[#fbf7f0]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="mt-6 rounded-2xl border border-[#d4b062]/35 bg-[#123127] p-6 text-left">
              {giftTab === 'bank' && (
                <div className="space-y-3">
                  <p className="text-xs uppercase tracking-[0.16em] text-[#e3c47e]">
                    {config.giftBank}
                  </p>
                  <p className="font-['Cinzel',serif] text-2xl font-bold tracking-wider tabular-nums break-all">
                    {config.giftAccount}
                  </p>
                  <p className="text-sm text-[#cddbd4]">{config.giftHolder}</p>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(config.giftAccount, 'bank', 'Nomor rekening tersalin.')
                    }
                    className="cursor-pointer mt-2 min-h-[42px] px-4 rounded-lg bg-[#d4b062] hover:bg-[#e1c27a] text-[#123127] text-sm font-semibold inline-flex items-center gap-2 transition-colors"
                  >
                    {copiedId === 'bank' ? (
                      <Check className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Copy className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>{copiedId === 'bank' ? 'Tersalin' : 'Salin Nomor'}</span>
                  </button>
                </div>
              )}

              {giftTab === 'wallet' && (
                <div className="space-y-3">
                  <p className="text-xs uppercase tracking-[0.16em] text-[#e3c47e]">
                    {config.giftWallet}
                  </p>
                  <p className="font-['Cinzel',serif] text-2xl font-bold tracking-wider tabular-nums break-all">
                    {config.giftWalletNumber}
                  </p>
                  <p className="text-sm text-[#cddbd4]">{config.giftHolder}</p>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(config.giftWalletNumber, 'wallet', 'Nomor e-wallet tersalin.')
                    }
                    className="cursor-pointer mt-2 min-h-[42px] px-4 rounded-lg bg-[#d4b062] hover:bg-[#e1c27a] text-[#123127] text-sm font-semibold inline-flex items-center gap-2 transition-colors"
                  >
                    {copiedId === 'wallet' ? (
                      <Check className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Copy className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>{copiedId === 'wallet' ? 'Tersalin' : 'Salin Nomor'}</span>
                  </button>
                </div>
              )}

              {giftTab === 'kado' && (
                <div className="space-y-3">
                  <p className="text-xs uppercase tracking-[0.16em] text-[#e3c47e]">
                    Alamat Pengiriman Kado
                  </p>
                  <p className="text-sm sm:text-base text-[#fbf7f0] leading-relaxed">
                    {config.giftShipping}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(config.giftShipping, 'shipping', 'Alamat pengiriman tersalin.')
                    }
                    className="cursor-pointer mt-2 min-h-[42px] px-4 rounded-lg bg-[#d4b062] hover:bg-[#e1c27a] text-[#123127] text-sm font-semibold inline-flex items-center gap-2 transition-colors"
                  >
                    {copiedId === 'shipping' ? (
                      <Check className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Copy className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>{copiedId === 'shipping' ? 'Tersalin' : 'Salin Alamat'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* PENUTUP */}
        <footer className="max-w-2xl mx-auto px-6 py-14 text-center">
          <p className="text-sm text-[#4c6158] leading-relaxed">
            Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir serta memberikan doa restu.
          </p>
          <BotanicalDivider className="mt-6 text-[#b8892b]" />
          <p className="mt-5 font-['Cinzel',serif] text-3xl font-bold text-[#163a2f]">
            {config.groomShort} &amp; {config.brideShort}
          </p>
          <p className="mt-2 text-xs text-[#64786f]">
            Wassalamu&apos;alaikum Warahmatullahi Wabarakatuh
          </p>
        </footer>
      </main>

      {/* ========================= NAVIGASI BAWAH & MUSIK ========================= */}
      {isOpened && (
        <>
          <nav
            aria-label="Navigasi bagian undangan"
            className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 max-w-[94vw] rounded-full bg-[#163a2f] text-[#fbf7f0] px-2 py-1.5 shadow-[0_10px_28px_rgba(22,58,47,0.3)] flex items-center gap-0.5 overflow-x-auto scrollbar-none"
          >
            {NAV_ITEMS.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className="cursor-pointer min-h-[38px] px-3 sm:px-3.5 rounded-full text-xs font-medium inline-flex items-center whitespace-nowrap text-[#e1eae6] hover:text-[#fbf7f0] hover:bg-white/10 transition-colors focus-visible:outline-2 focus-visible:outline-[#e3c47e]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <button
            type="button"
            onClick={toggleMusic}
            aria-label={musicOn ? 'Matikan musik latar' : 'Putar musik latar'}
            title={musicOn ? 'Matikan musik latar' : 'Putar musik latar'}
            className="cursor-pointer fixed bottom-20 right-4 sm:bottom-5 sm:right-5 z-40 w-11 h-11 rounded-full bg-[#fbf7f0] border border-[#163a2f]/25 hover:border-[#b8892b] text-[#163a2f] shadow-[0_6px_18px_rgba(22,58,47,0.2)] inline-flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-[#b8892b]"
          >
            {musicOn ? (
              <Volume2 className="w-4 h-4 text-[#b8892b]" aria-hidden="true" />
            ) : (
              <VolumeX className="w-4 h-4 text-[#4c6158]" aria-hidden="true" />
            )}
          </button>
        </>
      )}

      {/* ========================= MODAL ATUR & GENERATOR LINK ========================= */}
      {showEditor && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="editor-heading"
          className="fixed inset-0 z-[110] bg-black/55 flex items-center justify-center p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowEditor(false);
          }}
        >
          <div
            ref={editorModalRef}
            className="w-full max-w-xl max-h-[88vh] overflow-y-auto rounded-2xl bg-[#fbf7f0] text-[#163a2f] border border-[#163a2f]/15 shadow-2xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#163a2f]/12 pb-3">
              <h2 id="editor-heading" className="font-['Cinzel',serif] text-xl font-bold">
                Atur Undangan &amp; Link Tamu
              </h2>
              <button
                type="button"
                onClick={() => setShowEditor(false)}
                aria-label="Tutup pengaturan"
                className="cursor-pointer min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg hover:bg-[#f3ece0] transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Generator link personal */}
            <div className="rounded-xl bg-[#f3ece0] p-4 space-y-2.5">
              <label htmlFor="share-guest" className="block text-xs font-semibold text-[#163a2f]">
                Buat Tautan Khusus Nama Tamu
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="share-guest"
                  type="text"
                  value={shareGuestName}
                  onChange={(e) => setShareGuestName(e.target.value)}
                  placeholder="Contoh: Budi Santoso & Keluarga"
                  className="flex-1 min-h-[42px] px-3 rounded-lg border border-[#163a2f]/20 bg-[#fbf7f0] text-sm focus:outline-none focus:border-[#b8892b]"
                />
                <button
                  type="button"
                  onClick={() =>
                    copyText(personalLink, 'invite-link', 'Tautan undangan tamu tersalin.')
                  }
                  className="cursor-pointer min-h-[42px] px-4 rounded-lg bg-[#163a2f] hover:bg-[#1e4d3f] text-[#fbf7f0] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Salin Link</span>
                </button>
              </div>
              <p className="text-[11px] text-[#4c6158] break-all">{personalLink}</p>
            </div>

            {/* Form edit data utama */}
            <form onSubmit={handleSaveEditor} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { key: 'groomShort', label: 'Panggilan Pria' },
                  { key: 'brideShort', label: 'Panggilan Wanita' },
                  { key: 'groomFull', label: 'Nama Lengkap Pria' },
                  { key: 'brideFull', label: 'Nama Lengkap Wanita' },
                  { key: 'eventDate', label: 'Tanggal Acara', type: 'date' },
                  { key: 'dressCode', label: 'Nuansa Busana' },
                  { key: 'akadTime', label: 'Waktu Akad' },
                  { key: 'receptionTime', label: 'Waktu Resepsi' },
                  { key: 'venueName', label: 'Nama Lokasi' },
                  { key: 'giftBank', label: 'Nama Bank' },
                  { key: 'giftAccount', label: 'Nomor Rekening' },
                  { key: 'giftHolder', label: 'Atas Nama' }
                ].map((field) => (
                  <div key={field.key}>
                    <label
                      htmlFor={`cfg-${field.key}`}
                      className="block text-[11px] font-semibold text-[#395046] mb-1"
                    >
                      {field.label}
                    </label>
                    <input
                      id={`cfg-${field.key}`}
                      type={field.type || 'text'}
                      value={draftConfig[field.key] || ''}
                      onChange={(e) =>
                        setDraftConfig((prev) => ({
                          ...prev,
                          [field.key]: e.target.value
                        }))
                      }
                      className="w-full min-h-[40px] px-3 rounded-lg border border-[#163a2f]/20 bg-white text-sm text-[#163a2f] focus:outline-none focus:border-[#b8892b]"
                    />
                  </div>
                ))}
              </div>

              <div>
                <label htmlFor="cfg-venueAddress" className="block text-[11px] font-semibold text-[#395046] mb-1">
                  Alamat Lengkap Lokasi
                </label>
                <input
                  id="cfg-venueAddress"
                  type="text"
                  value={draftConfig.venueAddress || ''}
                  onChange={(e) =>
                    setDraftConfig((prev) => ({ ...prev, venueAddress: e.target.value }))
                  }
                  className="w-full min-h-[40px] px-3 rounded-lg border border-[#163a2f]/20 bg-white text-sm text-[#163a2f] focus:outline-none focus:border-[#b8892b]"
                />
              </div>

              <div className="pt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#163a2f]/12">
                <button
                  type="button"
                  onClick={handleResetEditor}
                  className="cursor-pointer min-h-[42px] px-4 rounded-lg border border-[#163a2f]/20 hover:border-red-500 text-xs font-medium text-[#395046] hover:text-red-700 transition-colors"
                >
                  Reset Template
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowEditor(false)}
                    className="cursor-pointer min-h-[42px] px-4 rounded-lg border border-[#163a2f]/20 text-xs font-medium text-[#163a2f]"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="cursor-pointer min-h-[42px] px-5 rounded-lg bg-[#163a2f] hover:bg-[#1e4d3f] text-[#fbf7f0] text-xs font-semibold"
                  >
                    Simpan Perubahan
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
