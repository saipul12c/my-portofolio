import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import ReactDOM from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import SEO from '../../../components/SEO';
import {
  X,
  Volume2,
  VolumeX,
  RotateCcw,
  Share2,
  Check,
  ArrowRight,
  Send,
  Copy,
  Pause,
  Play,
  Sparkles,
  Calendar,
  Pencil,
  Trash2,
  History
} from 'lucide-react';

// =========================================================================
// 1. LOGIKA MUSIM & TRANSISI OTOMATIS
// =========================================================================

const calculateSeasonStatus = (customDate = null) => {
  const now = customDate ? new Date(customDate) : new Date();
  const currentYear = now.getFullYear();
  const month = now.getMonth(); // 0 = Jan, 11 = Des
  const date = now.getDate();

  const isEndOfYear = month === 11 && date >= 25;
  const isStartOfYear = month === 0 && date <= 3;
  const isSeason = isEndOfYear || isStartOfYear;

  let targetYear = currentYear;
  let phase = 'CELEBRATION';

  if (isEndOfYear) {
    targetYear = currentYear + 1;
    phase = 'COUNTDOWN';
  } else if (isStartOfYear) {
    targetYear = currentYear;
    phase = 'CELEBRATION';
  } else {
    targetYear = month >= 6 ? currentYear + 1 : currentYear;
    phase = month >= 6 ? 'COUNTDOWN' : 'CELEBRATION';
  }

  return {
    now,
    currentYear,
    targetYear,
    isEndOfYear,
    isStartOfYear,
    isSeason,
    phase,
    dayOfNewYear: isStartOfYear ? date : (month === 0 ? date : null)
  };
};

// =========================================================================
// 2. DATA DINAMIS PER TAHUN (BERBEDA SETIAP TAHUN)
// =========================================================================

const YEAR_THEMES = [
  {
    name: 'Langkah Baru',
    opening: 'Setiap awal selalu membuka ruang bagi langkah yang lebih tenang dan terarah.',
    quote: 'Mulailah dari kebiasaan kecil yang konsisten, lalu biarkan waktu memperlihatkan hasilnya.'
  },
  {
    name: 'Kejernihan',
    opening: 'Tahun berganti menjadi kesempatan untuk menyederhanakan fokus dan menjaga energi.',
    quote: 'Tidak semua hal harus selesai sekaligus. Pilih yang paling berarti, lalu kerjakan dengan utuh.'
  },
  {
    name: 'Ketekunan',
    opening: 'Kemajuan jarang datang dari satu lompatan besar, melainkan dari usaha yang dijaga setiap hari.',
    quote: 'Hargai progres kecil yang kamu bangun dengan sabar.'
  },
  {
    name: 'Karya Bermakna',
    opening: 'Waktu terbaik untuk berkarya adalah ketika niat baik bertemu dengan konsistensi.',
    quote: 'Biarlah karya dan ketulusan menjadi jejak yang paling tahan lama.'
  },
  {
    name: 'Tumbuh Bersama',
    opening: 'Perjalanan menjadi lebih ringan saat dilalui bersama orang-orang yang saling mendukung.',
    quote: 'Rawat hubungan yang baik, karena dukungan tulus sering menjadi penentu di saat sulit.'
  },
  {
    name: 'Keseimbangan',
    opening: 'Mengejar tujuan tetap penting, tetapi menjaga kesehatan dan ketenangan batin sama berharganya.',
    quote: 'Beristirahat bukan berhenti, melainkan cara menjaga napas untuk perjalanan panjang.'
  }
];

const WISH_POOL = [
  {
    id: 'career',
    category: 'Karya & Karier',
    title: 'Langkah yang Bertumbuh',
    template: (year) =>
      `Semoga di ${year}, setiap ide, usaha, dan kerja kerasmu menghasilkan karya yang bermakna serta membuka pintu kesempatan yang selama ini dinantikan.`
  },
  {
    id: 'wealth',
    category: 'Rezeki',
    title: 'Kecukupan & Keberkahan',
    template: (year) =>
      `Semoga pintu rezeki yang halal dan penuh berkah terbuka lapang sepanjang ${year}, membawa ketenangan dalam setiap rencana bersama keluarga.`
  },
  {
    id: 'health',
    category: 'Kesehatan',
    title: 'Raga Bugar & Hati Tenang',
    template: (year) =>
      `Semoga selama ${year} kamu senantiasa diberi tubuh yang sehat, pikiran yang jernih, dan waktu istirahat yang cukup di tengah kesibukan.`
  },
  {
    id: 'growth',
    category: 'Pertumbuhan',
    title: 'Keberanian Mencoba',
    template: (year) =>
      `Semoga setiap tantangan di ${year} menjadi ruang belajar yang membuatmu lebih tangguh, bijak, dan siap menghadapi bab berikutnya.`
  },
  {
    id: 'harmony',
    category: 'Relasi',
    title: 'Lingkungan yang Hangat',
    template: (year) =>
      `Semoga di ${year} kamu selalu dikelilingi keluarga, sahabat, dan rekan yang tulus mendukung serta saling menguatkan dalam suka maupun duka.`
  },
  {
    id: 'blessing',
    category: 'Harapan',
    title: 'Doa yang Terkabul',
    template: (year) =>
      `Semoga segala niat baik dan doa yang kamu simpan dengan sabar menemukan waktu terbaiknya untuk terwujud di tahun ${year}.`
  },
  {
    id: 'focus',
    category: 'Fokus',
    title: 'Arah yang Jernih',
    template: (year) =>
      `Semoga ${year} memberi kejernihan untuk membedakan mana yang perlu diperjuangkan dan mana yang cukup dilepaskan dengan ikhlas.`
  },
  {
    id: 'gratitude',
    category: 'Syukur',
    title: 'Hari-Hari yang Cukup',
    template: (year) =>
      `Semoga di tengah ambisi dan target ${year}, kamu selalu punya ruang untuk mensyukuri hal-hal sederhana yang membuat hidup terasa utuh.`
  }
];

const RESOLUTION_POOL = [
  'Rutin berolahraga dan tidur cukup',
  'Menyelesaikan proyek yang tertunda',
  'Belajar keterampilan baru secara konsisten',
  'Lebih banyak meluangkan waktu untuk keluarga',
  'Merapikan catatan keuangan dan menabung rutin',
  'Membaca buku setiap minggu tanpa terburu-buru',
  'Mengurangi kebiasaan menunda pekerjaan penting',
  'Menjaga kesehatan mental dan waktu istirahat'
];

const QUICK_REACTIONS = [
  'Aamiin',
  'Selamat Tahun Baru',
  'Terima Kasih',
  'Semoga Sukses'
];

// Pengacak deterministik berbasis angka tahun agar konten stabil di tahun yang sama
// namun berbeda setiap kali berganti tahun
const rotateArrayBySeed = (items, seed) => {
  const len = items.length;
  if (len === 0) return [];
  const offset = Math.abs(seed) % len;
  return items.slice(offset).concat(items.slice(0, offset));
};

const getYearData = (targetYear) => {
  const prevYear = targetYear - 1;
  const theme = YEAR_THEMES[Math.abs(targetYear) % YEAR_THEMES.length];

  const wishes = rotateArrayBySeed(WISH_POOL, targetYear * 3 + 1).slice(0, 6).map((w) => ({
    id: w.id,
    category: w.category,
    title: w.title,
    quote: w.template(targetYear)
  }));

  const suggestions = rotateArrayBySeed(RESOLUTION_POOL, targetYear * 5 + 2).slice(0, 4);

  const reflectionPillars = [
    {
      title: `Syukuri ${prevYear}`,
      body: `Setiap pelajaran dan proses yang kamu lewati sepanjang ${prevYear} sudah membentuk ketangguhanmu hari ini.`
    },
    {
      title: `Fokus ${targetYear}`,
      body: `Bawa semangat "${theme.name}": ${theme.quote}`
    },
    {
      title: 'Jaga Kebaikan',
      body: 'Terus berbagi manfaat dari hal kecil yang kamu kuasai kepada orang-orang di sekitarmu.'
    }
  ];

  return {
    prevYear,
    targetYear,
    theme,
    wishes,
    suggestions,
    reflectionPillars
  };
};

// =========================================================================
// 3. PENYIMPANAN RIWAYAT TAHUNAN (LOCALSTORAGE)
// =========================================================================

const HISTORY_KEY = 'ny_history_v1';
const PAUSED_KEY = 'ny_effects_paused';

const loadAllHistory = () => {
  const map = {};
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        Object.keys(parsed).forEach((yr) => {
          const entry = parsed[yr];
          if (entry && typeof entry === 'object') {
            map[yr] = entry;
          }
        });
      }
    }

    // Impor otomatis kunci lama (ny_res_YYYY / ny_reaction_YYYY) bila ada
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key) continue;
      const resMatch = key.match(/^ny_res_(\d{4})$/);
      const rxMatch = key.match(/^ny_reaction_(\d{4})$/);
      if (resMatch) {
        const yr = resMatch[1];
        const val = localStorage.getItem(key);
        if (val) {
          map[yr] = {
            year: Number(yr),
            theme: getYearData(Number(yr)).theme.name,
            ...(map[yr] || {}),
            resolution: val
          };
        }
      } else if (rxMatch) {
        const yr = rxMatch[1];
        const val = localStorage.getItem(key);
        if (val) {
          map[yr] = {
            year: Number(yr),
            theme: getYearData(Number(yr)).theme.name,
            ...(map[yr] || {}),
            reaction: val
          };
        }
      }
    }
  } catch {
    // Abaikan jika storage diblokir
  }
  return map;
};

const saveYearHistoryEntry = (year, partial) => {
  try {
    const all = loadAllHistory();
    const yrKey = String(year);
    const current = all[yrKey] || {
      year: Number(year),
      theme: getYearData(Number(year)).theme.name,
      resolution: '',
      reaction: ''
    };
    const updated = {
      ...current,
      ...partial,
      year: Number(year),
      theme: getYearData(Number(year)).theme.name,
      updatedAt: new Date().toISOString()
    };

    if (!updated.resolution && !updated.reaction) {
      delete all[yrKey];
    } else {
      all[yrKey] = updated;
    }

    localStorage.setItem(HISTORY_KEY, JSON.stringify(all));

    // Sinkronkan kunci per-tahun agar kompatibel dengan versi sebelumnya
    if (updated.resolution) {
      localStorage.setItem(`ny_res_${yrKey}`, updated.resolution);
    } else {
      localStorage.removeItem(`ny_res_${yrKey}`);
    }

    if (updated.reaction) {
      localStorage.setItem(`ny_reaction_${yrKey}`, updated.reaction);
    } else {
      localStorage.removeItem(`ny_reaction_${yrKey}`);
    }

    return all;
  } catch {
    return null;
  }
};

// =========================================================================
// 4. AUDIO SINTETIS OPSIONAL (WEB AUDIO API)
// =========================================================================

let sharedAudioCtx = null;

const getAudioContext = () => {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
};

const playChimeNote = (freq, duration = 0.45, type = 'sine', volume = 0.08) => {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(volume, ctx.currentTime + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {
    // Abaikan jika browser membatasi Web Audio
  }
};

const playWarmChord = () => {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, idx) => {
    setTimeout(() => playChimeNote(freq, 0.55, 'triangle', 0.06), idx * 75);
  });
};

// =========================================================================
// 5. ENGINE KEMBANG API RINGAN (TANPA SHADOWBLUR)
// =========================================================================

const SPARK_COLORS = ['#E2B857', '#F4DF9E', '#F4F1EA', '#D4A24C'];

const LightweightFireworks = ({ burstSignal, soundEnabled, paused }) => {
  const canvasRef = useRef(null);
  const spawnBurstRef = useRef(null);
  const hasAutoBurstRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = null;
    let width = 0;
    let height = 0;
    const particles = [];
    const MAX_PARTICLES = 90;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
    };

    const render = () => {
      if (document.hidden || paused) {
        rafId = null;
        return;
      }

      ctx.clearRect(0, 0, width, height);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vx *= 0.97;
        p.vy = p.vy * 0.97 + 0.045;
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.decay;

        if (p.alpha <= 0.02) {
          particles.splice(i, 1);
          continue;
        }

        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (particles.length > 0) {
        rafId = requestAnimationFrame(render);
      } else {
        rafId = null;
      }
    };

    const spawnBurst = (cx, cy, count = 24) => {
      if (prefersReduced || paused) return;
      const room = Math.max(0, MAX_PARTICLES - particles.length);
      const actualCount = Math.min(count, room);
      if (actualCount <= 0) return;

      const x = cx ?? width * (0.2 + Math.random() * 0.6);
      const y = cy ?? height * (0.16 + Math.random() * 0.34);

      for (let i = 0; i < actualCount; i++) {
        const angle = (Math.PI * 2 * i) / actualCount + (Math.random() - 0.5) * 0.25;
        const speed = 1.6 + Math.random() * 2.8;
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.6,
          alpha: 0.95,
          decay: 0.016 + Math.random() * 0.014,
          size: 1.5 + Math.random() * 1.4,
          color: SPARK_COLORS[Math.floor(Math.random() * SPARK_COLORS.length)]
        });
      }

      if (soundEnabled) {
        playChimeNote(520 + Math.random() * 280, 0.28, 'sine', 0.045);
      }

      if (!rafId) {
        rafId = requestAnimationFrame(render);
      }
    };

    spawnBurstRef.current = spawnBurst;
    resize();
    window.addEventListener('resize', resize);

    let initTimer = null;
    let intervalId = null;

    if (!prefersReduced && !paused) {
      // Cegah double burst ketika pengguna menyalakan ulang dari kondisi paused via tombol
      if (!hasAutoBurstRef.current) {
        hasAutoBurstRef.current = true;
        initTimer = setTimeout(() => spawnBurst(), 350);
      }
      intervalId = setInterval(() => {
        if (!document.hidden && particles.length < 40) {
          spawnBurst();
        }
      }, 4500);
    }

    const handleVisibility = () => {
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (initTimer) clearTimeout(initTimer);
      if (intervalId) clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
      spawnBurstRef.current = null;
    };
  }, [paused, soundEnabled]);

  useEffect(() => {
    if (burstSignal > 0 && spawnBurstRef.current && !paused) {
      spawnBurstRef.current(undefined, undefined, 28);
    }
  }, [burstSignal, paused]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-0"
    />
  );
};

// =========================================================================
// 6. KONTEN UTAMA UCAPAN TAHUN BARU
// =========================================================================

const TABS = [
  { id: 'letter', label: 'Pesan' },
  { id: 'wishes', label: 'Kartu Harapan' },
  { id: 'resolution', label: 'Resolusi' },
  { id: 'reflection', label: 'Refleksi' }
];

export const HappyNewYearsContent = ({
  onClose,
  isStandalonePage = false,
  closeButtonRef = null
}) => {
  const [season, setSeason] = useState(() => calculateSeasonStatus());
  const targetYear = season.targetYear;
  const isCountdown = season.phase === 'COUNTDOWN';

  const yearData = useMemo(() => getYearData(targetYear), [targetYear]);

  const [activeTab, setActiveTab] = useState('letter');
  const [selectedWishIndex, setSelectedWishIndex] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [effectsPaused, setEffectsPaused] = useState(() => {
    try {
      return localStorage.getItem(PAUSED_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [burstSignal, setBurstSignal] = useState(0);

  const [historyMap, setHistoryMap] = useState({});
  const [resolutionInput, setResolutionInput] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [copiedKey, setCopiedKey] = useState('');

  const tabRefs = useRef([]);
  const resolutionInputRef = useRef(null);
  const statusTimerRef = useRef(null);

  const currentYearEntry = historyMap[String(targetYear)] || {};
  const savedResolution = currentYearEntry.resolution || '';
  const visitorReaction = currentYearEntry.reaction || '';

  const historyList = useMemo(() => {
    return Object.values(historyMap)
      .filter((item) => item && (item.resolution || item.reaction))
      .sort((a, b) => Number(b.year) - Number(a.year));
  }, [historyMap]);

  const selectedWish = yearData.wishes[selectedWishIndex % yearData.wishes.length];

  const showStatus = useCallback((msg) => {
    setStatusMessage(msg);
    if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    statusTimerRef.current = setTimeout(() => setStatusMessage(''), 2800);
  }, []);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setHistoryMap(loadAllHistory());
  }, []);

  const [timeLeft, setTimeLeft] = useState(() => {
    const epoch = new Date(targetYear, 0, 1, 0, 0, 0).getTime();
    const diff = Math.max(0, epoch - Date.now());
    return {
      days: Math.floor(diff / 86400000),
      hours: Math.floor((diff / 3600000) % 24),
      minutes: Math.floor((diff / 60000) % 60),
      seconds: Math.floor((diff / 1000) % 60),
      isPassed: diff <= 0
    };
  });

  // Hitung mundur + transisi otomatis tepat saat melewati tengah malam
  useEffect(() => {
    if (!isCountdown) return undefined;
    const timer = setInterval(() => {
      const epoch = new Date(targetYear, 0, 1, 0, 0, 0).getTime();
      const diff = Math.max(0, epoch - Date.now());
      const passed = diff <= 0;
      setTimeLeft({
        days: Math.floor(diff / 86400000),
        hours: Math.floor((diff / 3600000) % 24),
        minutes: Math.floor((diff / 60000) % 60),
        seconds: Math.floor((diff / 1000) % 60),
        isPassed: passed
      });
      if (passed) {
        setSeason(calculateSeasonStatus());
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [isCountdown, targetYear]);

  const togglePaused = () => {
    setEffectsPaused((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(PAUSED_KEY, String(next));
      } catch {
        // Abaikan error storage
      }
      return next;
    });
  };

  const triggerBurst = useCallback(() => {
    if (effectsPaused) {
      setEffectsPaused(false);
      try {
        localStorage.setItem(PAUSED_KEY, 'false');
      } catch {
        // Abaikan error storage
      }
    }
    setBurstSignal((prev) => prev + 1);
  }, [effectsPaused]);

  const toggleSound = () => {
    if (!soundEnabled) {
      getAudioContext();
      playWarmChord();
      setSoundEnabled(true);
    } else {
      setSoundEnabled(false);
    }
  };

  const handleTabKeyDown = (e, idx) => {
    let nextIdx = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = TABS.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      setActiveTab(TABS[nextIdx].id);
      tabRefs.current[nextIdx]?.focus();
      if (soundEnabled) playChimeNote(523.25, 0.16, 'sine', 0.045);
    }
  };

  const handleShuffleWish = () => {
    setSelectedWishIndex((prev) => (prev + 1) % yearData.wishes.length);
    if (soundEnabled) playChimeNote(659.25, 0.28, 'sine', 0.055);
  };

  const handleToggleReaction = (label) => {
    const nextLabel = visitorReaction === label ? '' : label;
    const updated = saveYearHistoryEntry(targetYear, { reaction: nextLabel });
    if (updated) {
      setHistoryMap(updated);
    } else {
      setHistoryMap((prev) => ({
        ...prev,
        [String(targetYear)]: {
          ...(prev[String(targetYear)] || {}),
          year: targetYear,
          theme: yearData.theme.name,
          reaction: nextLabel
        }
      }));
    }

    if (nextLabel) {
      if (soundEnabled) playWarmChord();
      triggerBurst();
      showStatus(`Reaksi "${nextLabel}" disimpan untuk ${targetYear}.`);
    } else {
      showStatus(`Reaksi ${targetYear} dibatalkan.`);
    }
  };

  const handleSaveResolution = (e) => {
    e.preventDefault();
    const cleaned = resolutionInput.trim();
    if (!cleaned) return;
    const updated = saveYearHistoryEntry(targetYear, { resolution: cleaned });
    if (updated) {
      setHistoryMap(updated);
    } else {
      setHistoryMap((prev) => ({
        ...prev,
        [String(targetYear)]: {
          ...(prev[String(targetYear)] || {}),
          year: targetYear,
          theme: yearData.theme.name,
          resolution: cleaned
        }
      }));
    }
    setResolutionInput('');
    if (soundEnabled) playWarmChord();
    triggerBurst();
    showStatus(`Resolusi ${targetYear} berhasil disimpan.`);
  };

  const handleEditResolution = (text) => {
    setResolutionInput(text);
    setActiveTab('resolution');
    setTimeout(() => {
      resolutionInputRef.current?.focus();
    }, 50);
  };

  const handleDeleteResolution = (year) => {
    const updated = saveYearHistoryEntry(year, { resolution: '' });
    if (updated) {
      setHistoryMap(updated);
    } else {
      setHistoryMap((prev) => {
        const copy = { ...prev };
        const yrKey = String(year);
        if (copy[yrKey]) {
          copy[yrKey] = { ...copy[yrKey], resolution: '' };
          if (!copy[yrKey].reaction) delete copy[yrKey];
        }
        return copy;
      });
    }
    showStatus(`Resolusi ${year} telah dihapus.`);
  };

  const copyTextSafe = (text, key, successMsg) => {
    if (!navigator.clipboard?.writeText) {
      showStatus('Browser tidak mendukung salin otomatis.');
      return;
    }
    navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopiedKey(key);
        showStatus(successMsg);
        setTimeout(() => setCopiedKey(''), 2200);
      })
      .catch(() => {
        showStatus('Gagal menyalin. Pastikan izin clipboard aktif.');
      });
  };

  const handleShare = () => {
    const shareUrl = `${window.location.origin}/year-end`;
    const shareText = `Selamat menyambut Tahun Baru ${targetYear} (Tema: ${yearData.theme.name}). Pesan hangat dari Muhammad Syaiful Mukmin:`;

    if (navigator.share) {
      navigator
        .share({
          title: `Selamat Tahun Baru ${targetYear}`,
          text: shareText,
          url: shareUrl
        })
        .catch((err) => {
          if (err && err.name !== 'AbortError') {
            copyTextSafe(`${shareText} ${shareUrl}`, 'share', 'Tautan ucapan tersalin.');
          }
        });
    } else {
      copyTextSafe(`${shareText} ${shareUrl}`, 'share', 'Tautan ucapan tersalin.');
    }
  };

  const handleCardCanvasTap = (e) => {
    if (e.target === e.currentTarget) {
      triggerBurst();
    }
  };

  return (
    <div
      className="relative w-full min-h-screen flex items-center justify-center px-4 py-8 sm:px-6 sm:py-12 font-['Plus_Jakarta_Sans',sans-serif] text-[#f4f1ea]"
      onClick={handleCardCanvasTap}
    >
      <LightweightFireworks
        burstSignal={burstSignal}
        soundEnabled={soundEnabled}
        paused={effectsPaused}
      />

      <article
        className="relative z-10 w-full max-w-2xl rounded-2xl bg-[#0f1626] border border-[#e2b857]/25 shadow-[0_24px_64px_rgba(0,0,0,0.55)] overflow-hidden"
        aria-labelledby="ny-heading"
      >
        <div className="h-[2px] w-full bg-[#e2b857]/70" aria-hidden="true" />

        {/* Bar kontrol atas */}
        <div className="flex items-center justify-between gap-3 px-5 sm:px-8 pt-5 pb-3 border-b border-white/[0.08]">
          <p className="text-xs text-[#9aa3b2] flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#e2b857]" aria-hidden="true" />
            <span>
              {isCountdown
                ? `Menyambut ${targetYear}`
                : `Hari ${season.dayOfNewYear ? `ke-${season.dayOfNewYear}` : 'awal'} di ${targetYear}`}
              {' · '}
              <span className="text-[#d7d3c8]">{yearData.theme.name}</span>
            </span>
          </p>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={togglePaused}
              aria-label={effectsPaused ? 'Putar efek kembang api' : 'Jeda efek kembang api'}
              title={effectsPaused ? 'Putar efek kembang api' : 'Jeda efek kembang api'}
              className="cursor-pointer min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-[#9aa3b2] hover:text-[#f4f1ea] hover:bg-white/[0.06] transition-colors focus-visible:outline-2 focus-visible:outline-[#e2b857] focus-visible:outline-offset-2"
            >
              {effectsPaused ? (
                <Play className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Pause className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundEnabled ? 'Matikan suara' : 'Nyalakan suara'}
              title={soundEnabled ? 'Matikan suara' : 'Nyalakan suara'}
              className={`cursor-pointer min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-[#e2b857] focus-visible:outline-offset-2 ${
                soundEnabled
                  ? 'text-[#e2b857] bg-[#e2b857]/10'
                  : 'text-[#9aa3b2] hover:text-[#f4f1ea] hover:bg-white/[0.06]'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4" aria-hidden="true" />
              ) : (
                <VolumeX className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            {onClose && (
              <button
                ref={closeButtonRef}
                type="button"
                onClick={onClose}
                aria-label="Tutup ucapan tahun baru"
                title="Tutup (Esc)"
                className="cursor-pointer min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-[#9aa3b2] hover:text-[#f4f1ea] hover:bg-white/[0.06] transition-colors focus-visible:outline-2 focus-visible:outline-[#e2b857] focus-visible:outline-offset-2"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Bagian judul & tahun dinamis */}
        <header className="px-6 sm:px-10 pt-8 pb-6 text-center">
          <h1
            id="ny-heading"
            className="font-['Cinzel',serif] text-5xl sm:text-6xl font-bold tracking-[0.06em] text-[#e2b857] leading-none"
          >
            {targetYear}
          </h1>
          <p className="mt-3 font-['Cinzel',serif] text-lg sm:text-xl font-semibold tracking-[0.08em] text-[#f4f1ea]">
            {isCountdown ? 'Menyambut Tahun Baru' : 'Selamat Tahun Baru'}
          </p>
          <p className="mt-3 text-sm text-[#9aa3b2] max-w-md mx-auto leading-relaxed">
            {isCountdown
              ? `Terima kasih telah melewati ${yearData.prevYear}. Mari songsong ${targetYear} dengan tema "${yearData.theme.name}".`
              : `Bab ${targetYear} telah dimulai. ${yearData.theme.opening}`}
          </p>

          {isCountdown && !timeLeft.isPassed && (
            <div
              className="mt-6 pt-5 border-t border-white/[0.08] grid grid-cols-4 divide-x divide-white/[0.08] max-w-sm mx-auto"
              aria-label={`Hitung mundur menuju ${targetYear}`}
            >
              {[
                { label: 'Hari', val: timeLeft.days },
                { label: 'Jam', val: String(timeLeft.hours).padStart(2, '0') },
                { label: 'Menit', val: String(timeLeft.minutes).padStart(2, '0') },
                { label: 'Detik', val: String(timeLeft.seconds).padStart(2, '0') }
              ].map((item) => (
                <div key={item.label} className="px-2">
                  <div className="tabular-nums text-2xl sm:text-[26px] font-semibold text-[#f4f1ea] leading-tight">
                    {item.val}
                  </div>
                  <div className="mt-1 text-[11px] text-[#9aa3b2]">{item.label}</div>
                </div>
              ))}
            </div>
          )}
        </header>

        {/* Navigasi tab dengan dukungan tombol panah */}
        <div
          role="tablist"
          aria-label="Bagian ucapan tahun baru"
          className="flex border-b border-white/[0.08] px-6 sm:px-10 gap-5 sm:gap-6 overflow-x-auto scrollbar-none"
        >
          {TABS.map((tab, idx) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                role="tab"
                type="button"
                tabIndex={isActive ? 0 : -1}
                aria-selected={isActive}
                aria-controls={`ny-panel-${tab.id}`}
                id={`ny-tab-${tab.id}`}
                onClick={() => {
                  setActiveTab(tab.id);
                  if (soundEnabled) playChimeNote(523.25, 0.16, 'sine', 0.045);
                }}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`cursor-pointer relative min-h-[44px] pb-3 pt-2 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-[#e2b857] focus-visible:outline-offset-[-2px] ${
                  isActive
                    ? 'text-[#e2b857]'
                    : 'text-[#9aa3b2] hover:text-[#f4f1ea]'
                }`}
              >
                {tab.label}
                {isActive && (
                  <span
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[#e2b857]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Notifikasi status inline */}
        {statusMessage && (
          <div
            role="status"
            aria-live="polite"
            className="mx-6 sm:mx-10 mt-4 px-3.5 py-2 rounded-lg bg-[#e2b857]/10 border border-[#e2b857]/30 text-xs text-[#e2b857]"
          >
            {statusMessage}
          </div>
        )}

        {/* Isi tab */}
        <div className="px-6 sm:px-10 py-6 sm:py-7">
          {activeTab === 'letter' && (
            <div
              role="tabpanel"
              id="ny-panel-letter"
              aria-labelledby="ny-tab-letter"
              className="space-y-4 text-sm sm:text-[15px] leading-relaxed text-[#e6e2d8]"
            >
              <p>
                Terima kasih telah meluangkan waktu untuk berkunjung ke portofolio saya sepanjang{' '}
                {yearData.prevYear}, baik untuk melihat karya, berkolaborasi, maupun sekadar menyapa.
              </p>
              <p>
                {yearData.theme.opening} Memasuki{' '}
                <strong className="font-semibold text-[#f4f1ea]">{targetYear}</strong>, saya berharap Anda diberi kesehatan yang terjaga, hati yang lapang, serta langkah yang dimudahkan dalam setiap rencana baik.
              </p>

              <div className="pt-4 mt-2 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <p className="text-xs text-[#9aa3b2]">Salam hangat,</p>
                  <p className="mt-0.5 font-['Cinzel',serif] text-base font-semibold text-[#f4f1ea]">
                    Muhammad Syaiful Mukmin
                  </p>
                  <p className="text-xs text-[#9aa3b2]">Web Developer</p>
                </div>

                <div className="flex flex-wrap gap-1.5" aria-label="Reaksi cepat">
                  {QUICK_REACTIONS.map((label) => {
                    const active = visitorReaction === label;
                    return (
                      <button
                        key={label}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleToggleReaction(label)}
                        className={`cursor-pointer min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors focus-visible:outline-2 focus-visible:outline-[#e2b857] focus-visible:outline-offset-2 ${
                          active
                            ? 'bg-[#e2b857] text-[#090d16] border-[#e2b857]'
                            : 'bg-transparent text-[#c8cdd6] border-white/[0.14] hover:border-[#e2b857]/60 hover:text-[#f4f1ea]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'wishes' && (
            <div
              role="tabpanel"
              id="ny-panel-wishes"
              aria-labelledby="ny-tab-wishes"
              className="space-y-5"
            >
              <div className="rounded-xl border border-white/[0.1] bg-[#0b111e] p-6">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <p className="text-xs text-[#e2b857] font-medium">
                    {selectedWish.category}
                  </p>
                  <p className="text-[11px] text-[#9aa3b2] tabular-nums">
                    {(selectedWishIndex % yearData.wishes.length) + 1}/{yearData.wishes.length}
                  </p>
                </div>
                <h2 className="font-['Cinzel',serif] text-xl font-semibold text-[#f4f1ea]">
                  {selectedWish.title}
                </h2>
                <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-[#d7d3c8]">
                  &ldquo;{selectedWish.quote}&rdquo;
                </p>
              </div>

              <button
                type="button"
                onClick={handleShuffleWish}
                className="cursor-pointer min-h-[44px] px-4 py-2 rounded-lg bg-[#e2b857] hover:bg-[#ebca74] text-[#090d16] text-sm font-semibold inline-flex items-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-[#e2b857] focus-visible:outline-offset-2"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Kartu Berikutnya</span>
              </button>
            </div>
          )}

          {activeTab === 'resolution' && (
            <div
              role="tabpanel"
              id="ny-panel-resolution"
              aria-labelledby="ny-tab-resolution"
              className="space-y-5"
            >
              <form onSubmit={handleSaveResolution} className="space-y-2.5">
                <label
                  htmlFor="ny-resolution-input"
                  className="block text-sm font-medium text-[#f4f1ea]"
                >
                  Resolusi untuk {targetYear}
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    ref={resolutionInputRef}
                    id="ny-resolution-input"
                    type="text"
                    value={resolutionInput}
                    onChange={(e) => setResolutionInput(e.target.value)}
                    placeholder={`Tulis target utama Anda di ${targetYear}...`}
                    maxLength={140}
                    className="flex-1 min-h-[44px] px-3.5 py-2.5 rounded-lg bg-[#0b111e] border border-white/[0.15] text-sm text-[#f4f1ea] placeholder-[#7c8596] focus:outline-none focus:border-[#e2b857] focus-visible:outline-2 focus-visible:outline-[#e2b857] focus-visible:outline-offset-1"
                  />
                  <button
                    type="submit"
                    disabled={!resolutionInput.trim()}
                    className="cursor-pointer disabled:cursor-not-allowed min-h-[44px] px-5 py-2.5 rounded-lg bg-[#e2b857] hover:bg-[#ebca74] disabled:opacity-40 text-[#090d16] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-[#e2b857] focus-visible:outline-offset-2"
                  >
                    <Send className="w-4 h-4" aria-hidden="true" />
                    <span>Simpan</span>
                  </button>
                </div>
                <p className="text-[11px] text-[#9aa3b2] text-right tabular-nums">
                  {resolutionInput.length}/140 karakter · Disimpan lokal per tahun
                </p>
              </form>

              {savedResolution ? (
                <div className="rounded-xl border border-[#e2b857]/30 bg-[#0b111e] p-4 space-y-3">
                  <div>
                    <p className="text-xs text-[#e2b857] font-medium">
                      Tersimpan untuk {targetYear}
                    </p>
                    <p className="mt-1 text-sm sm:text-[15px] text-[#f4f1ea]">
                      &ldquo;{savedResolution}&rdquo;
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        copyTextSafe(
                          `Resolusi ${targetYear}: "${savedResolution}"`,
                          `res-${targetYear}`,
                          `Resolusi ${targetYear} tersalin.`
                        )
                      }
                      className="cursor-pointer min-h-[38px] px-3 py-1.5 rounded-lg border border-white/[0.14] hover:border-[#e2b857]/60 text-xs font-medium text-[#e6e2d8] inline-flex items-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-[#e2b857] focus-visible:outline-offset-2"
                    >
                      {copiedKey === `res-${targetYear}` ? (
                        <Check className="w-3.5 h-3.5 text-[#e2b857]" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{copiedKey === `res-${targetYear}` ? 'Tersalin' : 'Salin'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEditResolution(savedResolution)}
                      className="cursor-pointer min-h-[38px] px-3 py-1.5 rounded-lg border border-white/[0.14] hover:border-white/[0.3] text-xs font-medium text-[#d7d3c8] inline-flex items-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-[#e2b857] focus-visible:outline-offset-2"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteResolution(targetYear)}
                      className="cursor-pointer min-h-[38px] px-3 py-1.5 rounded-lg border border-white/[0.14] hover:border-red-400/50 text-xs font-medium text-[#c8cdd6] hover:text-red-300 inline-flex items-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-[#e2b857] focus-visible:outline-offset-2"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#9aa3b2]">
                  Belum ada resolusi untuk {targetYear}. Tulis di atas atau pilih saran berikut.
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                {yearData.suggestions.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setResolutionInput(sample)}
                    className="cursor-pointer min-h-[36px] px-3 py-1.5 rounded-lg border border-white/[0.1] hover:border-white/[0.25] text-xs text-[#b5bcc9] hover:text-[#f4f1ea] transition-colors focus-visible:outline-2 focus-visible:outline-[#e2b857] focus-visible:outline-offset-2"
                  >
                    + {sample}
                  </button>
                ))}
              </div>

              {/* Riwayat Tahunan */}
              <div className="pt-4 border-t border-white/[0.08] space-y-2.5">
                <h2 className="text-xs font-semibold text-[#9aa3b2] flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-[#e2b857]" aria-hidden="true" />
                  <span>Riwayat Tahunan di Perangkat Ini</span>
                </h2>
                {historyList.length === 0 ? (
                  <p className="text-xs text-[#7c8596]">
                    Belum ada riwayat tersimpan. Resolusi dan reaksi Anda akan terekam per tahun di sini.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {historyList.map((entry) => (
                      <li
                        key={entry.year}
                        className="rounded-lg border border-white/[0.08] bg-[#0b111e] px-3.5 py-2.5 flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#e2b857] tabular-nums">
                            {entry.year}
                            {entry.theme ? (
                              <span className="font-normal text-[#9aa3b2]"> · {entry.theme}</span>
                            ) : null}
                          </p>
                          {entry.resolution && (
                            <p className="mt-0.5 text-xs sm:text-sm text-[#e6e2d8] break-words">
                              &ldquo;{entry.resolution}&rdquo;
                            </p>
                          )}
                          {entry.reaction && (
                            <p className="mt-0.5 text-[11px] text-[#9aa3b2]">
                              Reaksi: {entry.reaction}
                            </p>
                          )}
                        </div>
                        {entry.resolution && (
                          <button
                            type="button"
                            onClick={() => handleDeleteResolution(entry.year)}
                            aria-label={`Hapus resolusi tahun ${entry.year}`}
                            className="cursor-pointer min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-md text-[#7c8596] hover:text-red-300 hover:bg-white/[0.05] transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[#e2b857] focus-visible:outline-offset-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {activeTab === 'reflection' && (
            <div
              role="tabpanel"
              id="ny-panel-reflection"
              aria-labelledby="ny-tab-reflection"
              className="space-y-4"
            >
              <div>
                <p className="text-xs text-[#e2b857] font-medium">
                  Transisi {yearData.prevYear} ke {targetYear}
                </p>
                <h2 className="mt-1 font-['Cinzel',serif] text-xl font-semibold text-[#f4f1ea]">
                  {yearData.theme.name}
                </h2>
                <p className="mt-1.5 text-sm text-[#9aa3b2] leading-relaxed">
                  {yearData.theme.quote}
                </p>
              </div>

              <div className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
                {yearData.reflectionPillars.map((pillar) => (
                  <div key={pillar.title} className="py-3.5">
                    <h3 className="text-sm font-semibold text-[#f4f1ea]">
                      {pillar.title}
                    </h3>
                    <p className="mt-1 text-xs sm:text-sm text-[#b5bcc9] leading-relaxed">
                      {pillar.body}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Bar aksi bawah */}
        <footer className="px-6 sm:px-10 py-4 bg-[#0b111e] border-t border-white/[0.08] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleShare}
              className="cursor-pointer flex-1 sm:flex-none min-h-[44px] px-3.5 py-2 rounded-lg border border-white/[0.14] hover:border-white/[0.3] text-xs sm:text-sm font-medium text-[#d7d3c8] hover:text-[#f4f1ea] inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-[#e2b857] focus-visible:outline-offset-2"
            >
              {copiedKey === 'share' ? (
                <>
                  <Check className="w-4 h-4 text-[#e2b857]" aria-hidden="true" />
                  <span>Tautan Tersalin</span>
                </>
              ) : (
                <>
                  <Share2 className="w-4 h-4" aria-hidden="true" />
                  <span>Bagikan</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={triggerBurst}
              className="cursor-pointer flex-1 sm:flex-none min-h-[44px] px-3.5 py-2 rounded-lg border border-[#e2b857]/35 hover:border-[#e2b857] text-xs sm:text-sm font-medium text-[#e2b857] inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-[#e2b857] focus-visible:outline-offset-2"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>Kembang Api</span>
            </button>
          </div>

          {!isStandalonePage && onClose ? (
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer min-h-[44px] px-5 py-2 rounded-lg bg-[#e2b857] hover:bg-[#ebca74] text-[#090d16] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-[#e2b857] focus-visible:outline-offset-2"
            >
              <span>Jelajahi Portofolio</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : (
            <Link
              to="/"
              className="cursor-pointer min-h-[44px] px-5 py-2 rounded-lg bg-[#e2b857] hover:bg-[#ebca74] text-[#090d16] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-[#e2b857] focus-visible:outline-offset-2"
            >
              <span>Halaman Utama</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          )}
        </footer>

        <div className="px-6 py-2.5 bg-[#090d16] border-t border-white/[0.05] text-center text-[11px] text-[#7c8596]">
          Aktif otomatis 25-31 Desember &amp; 1-3 Januari · Konten menyesuaikan tahun {targetYear}
        </div>
      </article>
    </div>
  );
};

// =========================================================================
// 7. FLOATING REOPEN BUTTON & KOMPONEN UTAMA
// =========================================================================

const FloatingNewYearBadge = React.forwardRef(({ onClick, targetYear }, ref) => {
  const [isVisible, setIsVisible] = useState(true);
  const [isPinned, setIsPinned] = useState(false);
  const hideTimerRef = useRef(null);

  useEffect(() => {
    const clearHideTimer = () => {
      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
    };

    const scheduleHide = () => {
      clearHideTimer();
      if (isPinned) return;
      hideTimerRef.current = setTimeout(() => {
        setIsVisible(false);
      }, 2500);
    };

    const handleActivity = () => {
      setIsVisible(true);
      scheduleHide();
    };

    scheduleHide();

    window.addEventListener('scroll', handleActivity, { capture: true, passive: true });
    window.addEventListener('wheel', handleActivity, { passive: true });
    window.addEventListener('mousemove', handleActivity, { passive: true });
    window.addEventListener('pointermove', handleActivity, { passive: true });
    window.addEventListener('touchstart', handleActivity, { passive: true });
    window.addEventListener('keydown', handleActivity);

    return () => {
      clearHideTimer();
      window.removeEventListener('scroll', handleActivity, { capture: true });
      window.removeEventListener('wheel', handleActivity);
      window.removeEventListener('mousemove', handleActivity);
      window.removeEventListener('pointermove', handleActivity);
      window.removeEventListener('touchstart', handleActivity);
      window.removeEventListener('keydown', handleActivity);
    };
  }, [isPinned]);

  const show = isVisible || isPinned;

  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      onMouseEnter={() => {
        setIsPinned(true);
        setIsVisible(true);
      }}
      onMouseLeave={() => setIsPinned(false)}
      onFocus={() => {
        setIsPinned(true);
        setIsVisible(true);
      }}
      onBlur={() => setIsPinned(false)}
      aria-label={`Buka ucapan tahun baru ${targetYear}`}
      className={`cursor-pointer fixed bottom-5 left-5 z-[9990] min-h-[44px] px-4 py-2 rounded-lg bg-[#0f1626] border border-[#e2b857]/40 hover:border-[#e2b857] shadow-[0_8px_24px_rgba(0,0,0,0.45)] text-[#f4f1ea] text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-[opacity,transform,border-color] duration-300 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[#e2b857] focus-visible:outline-offset-2 ${
        show
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 translate-y-2 pointer-events-none'
      }`}
    >
      <Calendar className="w-4 h-4 text-[#e2b857]" aria-hidden="true" />
      <span>Tahun Baru {targetYear}</span>
    </button>
  );
});
FloatingNewYearBadge.displayName = 'FloatingNewYearBadge';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export const HappyNewYears = ({ isGlobal = false }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [isClient, setIsClient] = useState(false);

  const dialogRef = useRef(null);
  const closeButtonRef = useRef(null);
  const badgeRef = useRef(null);
  const lastFocusedRef = useRef(null);

  useEffect(() => {
    setIsClient(true);
  }, []);

  const queryParams = useMemo(() => {
    if (!isClient) return new URLSearchParams();
    return new URLSearchParams(location.search);
  }, [location.search, isClient]);

  const forcePreviewFromUrl = queryParams.has('newyear') || queryParams.has('ny');
  const isDirectYearEndRoute = location.pathname.toLowerCase() === '/year-end';

  const season = useMemo(() => calculateSeasonStatus(), []);
  const targetYear = season.targetYear;

  const handleDismiss = useCallback(() => {
    setIsOpen(false);
    try {
      localStorage.setItem(`ny_greeting_dismissed_${targetYear}`, 'true');
    } catch {
      // Abaikan error storage
    }
    if (isDirectYearEndRoute) {
      navigate('/');
      return;
    }
    // Kembalikan fokus ke tombol floating atau elemen sebelumnya
    setTimeout(() => {
      if (badgeRef.current) {
        badgeRef.current.focus();
      } else if (lastFocusedRef.current && typeof lastFocusedRef.current.focus === 'function') {
        lastFocusedRef.current.focus();
      }
    }, 0);
  }, [targetYear, isDirectYearEndRoute, navigate]);

  useEffect(() => {
    if (!isClient) return undefined;

    const storageKey = `ny_greeting_dismissed_${targetYear}`;
    let dismissed = null;
    try {
      dismissed = localStorage.getItem(storageKey);
    } catch {
      dismissed = null;
    }

    if (isDirectYearEndRoute || forcePreviewFromUrl) {
      setIsOpen(true);
      return undefined;
    }

    // Sinkron dengan MIN_LOADING_MS (1000ms) di App.jsx agar tidak bertabrakan dengan loader
    if (season.isSeason && dismissed !== 'true') {
      const timer = setTimeout(() => setIsOpen(true), 1250);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [isClient, isDirectYearEndRoute, forcePreviewFromUrl, season.isSeason, targetYear]);

  // Kunci scroll, pindahkan fokus awal, dan aktifkan focus trap saat overlay terbuka
  useEffect(() => {
    if (!isClient || !isOpen || isDirectYearEndRoute) return undefined;
    lastFocusedRef.current = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 0);

    const handleTrap = (e) => {
      if (e.key === 'Escape') {
        handleDismiss();
        return;
      }
      if (e.key !== 'Tab' || !dialogRef.current) return;
      const focusables = dialogRef.current.querySelectorAll(FOCUSABLE_SELECTOR);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (e.shiftKey) {
        if (document.activeElement === first || !dialogRef.current.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !dialogRef.current.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleTrap);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleTrap);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, isDirectYearEndRoute, isClient, handleDismiss]);

  const handleReopen = useCallback(() => {
    setIsOpen(true);
  }, []);

  if (!isClient) return null;
  if (isGlobal && isDirectYearEndRoute) return null;

  if (isDirectYearEndRoute) {
    return (
      <main className="min-h-screen bg-[#090d16] text-[#f4f1ea] relative overflow-x-clip">
        <SEO
          title="Perayaan Tahun Baru"
          description={`Ucapan akhir tahun dan sambutan tahun baru ${targetYear} dari Muhammad Syaiful Mukmin.`}
          keywords="Tahun Baru, Year End, Syaiful Mukmin"
          canonicalPath="/year-end"
          noindex={true}
        />
        <HappyNewYearsContent isStandalonePage={true} />
      </main>
    );
  }

  if (!season.isSeason && !forcePreviewFromUrl) {
    return null;
  }

  return ReactDOM.createPortal(
    <>
      {isOpen && (
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="ny-heading"
          className="fixed inset-0 z-[9999] overflow-y-auto bg-[#05080f]/88"
        >
          <HappyNewYearsContent
            onClose={handleDismiss}
            isStandalonePage={false}
            closeButtonRef={closeButtonRef}
          />
        </div>
      )}

      {!isOpen && (
        <FloatingNewYearBadge
          ref={badgeRef}
          onClick={handleReopen}
          targetYear={targetYear}
        />
      )}
    </>,
    document.body
  );
};

export default HappyNewYears;
