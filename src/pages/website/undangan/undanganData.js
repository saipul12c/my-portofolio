// Data default & utilitas untuk template Undangan Pernikahan Digital.
// Semua nama, alamat, dan nomor rekening memakai placeholder yang jelas
// agar pemilik dapat menyesuaikannya langsung lewat panel "Atur Undangan".

export const CONFIG_STORAGE_KEY = 'undangan_config_v1';
export const RSVP_STORAGE_KEY = 'undangan_rsvp_v1';
export const REACTION_STORAGE_KEY = 'undangan_reactions_v1';

// Tanggal default: 45 hari dari hari ini pada pukul 08:00 agar hitung mundur selalu aktif
export const getDefaultEventDateISO = () => {
  const d = new Date();
  d.setDate(d.getDate() + 45);
  d.setHours(8, 0, 0, 0);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const createDefaultConfig = () => ({
  groomShort: 'Raka',
  groomFull: '[Nama Lengkap Mempelai Pria]',
  groomParents: 'Putra dari Bapak [Nama Ayah Pria] & Ibu [Nama Ibu Pria]',
  groomOrigin: '[Kota Asal Pria]',
  brideShort: 'Nadia',
  brideFull: '[Nama Lengkap Mempelai Wanita]',
  brideParents: 'Putri dari Bapak [Nama Ayah Wanita] & Ibu [Nama Ibu Wanita]',
  brideOrigin: '[Kota Asal Wanita]',
  eventDate: getDefaultEventDateISO(),
  akadTime: '08:00 - 10:00 WIB',
  receptionTime: '11:00 - 14:00 WIB',
  venueName: '[Nama Gedung / Aula Pernikahan]',
  venueAddress: '[Alamat Lengkap Jalan, Kecamatan, Kota]',
  dressCode: 'Putih, Sage, atau Krem',
  giftBank: 'Bank [Nama Bank]',
  giftAccount: '[Nomor Rekening]',
  giftHolder: '[Atas Nama Pemilik Rekening]',
  giftWallet: '[Nama E-Wallet]',
  giftWalletNumber: '[Nomor E-Wallet]',
  giftShipping: '[Alamat Lengkap Pengiriman Kado]'
});

export const loadWeddingConfig = () => {
  const defaults = createDefaultConfig();
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaults;
    return { ...defaults, ...parsed };
  } catch {
    return defaults;
  }
};

export const saveWeddingConfig = (config) => {
  try {
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Abaikan jika penyimpanan lokal tidak tersedia
  }
};

export const loadRsvpEntries = () => {
  try {
    const raw = localStorage.getItem(RSVP_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveRsvpEntries = (entries) => {
  try {
    localStorage.setItem(RSVP_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Abaikan jika penyimpanan lokal tidak tersedia
  }
};

export const loadReactionCounts = () => {
  const fallback = { doa: 0, bahagia: 0, salam: 0 };
  try {
    const raw = localStorage.getItem(REACTION_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallback;
    return {
      doa: Number(parsed.doa) || 0,
      bahagia: Number(parsed.bahagia) || 0,
      salam: Number(parsed.salam) || 0
    };
  } catch {
    return fallback;
  }
};

export const saveReactionCounts = (counts) => {
  try {
    localStorage.setItem(REACTION_STORAGE_KEY, JSON.stringify(counts));
  } catch {
    // Abaikan jika penyimpanan lokal tidak tersedia
  }
};

export const LOVE_STORY = [
  {
    step: '01',
    period: '[Bulan & Tahun Pertemuan]',
    title: 'Pertemuan Pertama',
    text: 'Tuliskan cerita singkat bagaimana kedua mempelai pertama kali berkenalan atau bertemu.'
  },
  {
    step: '02',
    period: '[Bulan & Tahun Komitmen]',
    title: 'Saling Mengenal & Yakin',
    text: 'Bagikan momen penting ketika keduanya mulai serius merencanakan masa depan bersama.'
  },
  {
    step: '03',
    period: '[Bulan & Tahun Lamaran]',
    title: 'Khitanan / Lamaran Keluarga',
    text: 'Pertemuan hangat kedua keluarga untuk menyatukan niat baik menuju ikatan yang sah.'
  },
  {
    step: '04',
    period: 'Hari Bahagia',
    title: 'Akad & Walimatul Ursy',
    text: 'Memulai lembaran rumah tangga baru dengan doa restu keluarga, kerabat, dan sahabat.'
  }
];

export const REACTION_ITEMS = [
  { id: 'doa', label: 'Kirim Doa' },
  { id: 'bahagia', label: 'Turut Bahagia' },
  { id: 'salam', label: 'Salam Hangat' }
];

export const formatIndonesianDate = (isoDate) => {
  if (!isoDate) return '[Tanggal Acara]';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dateObj = new Date(y, m - 1, d);
  return dateObj.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
};

export const formatShortDate = (isoDate) => {
  if (!isoDate) return '--.--.----';
  const [y, m, d] = isoDate.split('-');
  if (!y || !m || !d) return isoDate;
  return `${d} . ${m} . ${y}`;
};

export const getCountdownParts = (isoDate) => {
  const [y, m, d] = (isoDate || '').split('-').map(Number);
  if (!y || !m || !d) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, passed: true };
  }
  const target = new Date(y, m - 1, d, 8, 0, 0).getTime();
  const diff = Math.max(0, target - Date.now());
  return {
    days: Math.floor(diff / 86400000),
    hours: Math.floor((diff / 3600000) % 24),
    minutes: Math.floor((diff / 60000) % 60),
    seconds: Math.floor((diff / 1000) % 60),
    passed: diff <= 0
  };
};

// Unduh file kalender .ics asli (tanpa library eksternal)
export const downloadCalendarIcs = (config) => {
  const [y, m, d] = (config.eventDate || '').split('-');
  if (!y || !m || !d) return false;

  const dtStart = `${y}${m}${d}T010000Z`; // 08:00 WIB
  const dtEnd = `${y}${m}${d}T070000Z`;   // 14:00 WIB
  const summary = `Pernikahan ${config.groomShort} & ${config.brideShort}`;
  const location = `${config.venueName}, ${config.venueAddress}`;
  const description = `Undangan Pernikahan ${config.groomShort} & ${config.brideShort}. Akad: ${config.akadTime}. Resepsi: ${config.receptionTime}.`;

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Undangan Digital//ID',
    'BEGIN:VEVENT',
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${summary}`,
    `LOCATION:${location}`,
    `DESCRIPTION:${description}`,
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `undangan-${config.groomShort.toLowerCase()}-${config.brideShort.toLowerCase()}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return true;
};

// Pemutar melodi lembut berbasis Web Audio API (tanpa mengunduh file MP3)
export class GentleMusicPlayer {
  constructor() {
    this.ctx = null;
    this.timer = null;
    this.step = 0;
    this.isPlaying = false;
    // Progresi nada hangat Cmaj7 - Am7 - Fmaj7 - G6
    this.notes = [
      261.63, 329.63, 392.0, 493.88,
      220.0, 261.63, 329.63, 392.0,
      174.61, 220.0, 261.63, 329.63,
      196.0, 246.94, 293.66, 329.63
    ];
  }

  ensureContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.exponentialRampToValueAtTime(0.032, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 1.45);
  }

  start() {
    if (this.isPlaying) return;
    if (!this.ensureContext()) return;
    this.isPlaying = true;
    this.playTone(this.notes[this.step % this.notes.length]);
    this.step += 1;
    this.timer = setInterval(() => {
      if (!this.isPlaying) return;
      this.playTone(this.notes[this.step % this.notes.length]);
      this.step += 1;
    }, 620);
  }

  stop() {
    this.isPlaying = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  dispose() {
    this.stop();
    if (this.ctx && this.ctx.state !== 'closed') {
      this.ctx.close().catch(() => {});
    }
    this.ctx = null;
  }
}
