/**
 * Katalog penempatan (placement) iklan house-ads yang tersedia di halaman publik.
 * Setiap placement dipetakan ke satu komponen <AdSlot placement="..." /> di UI.
 * Admin dapat mengaktifkan / menonaktifkan tiap placement dari dashboard
 * /internal/ctrl-m9x/dashboard (tab "Iklan & Sponsor").
 */

export const AD_PLACEMENTS = [
  {
    id: 'global-top',
    label: 'Bilah Atas Semua Halaman',
    group: 'Global',
    variant: 'banner',
    description: 'Strip tipis tepat di bawah navbar pada semua halaman publik.',
    defaultEnabled: false,
  },
  {
    id: 'global-bottom',
    label: 'Kartu di Atas Footer',
    group: 'Global',
    variant: 'card',
    description: 'Kartu sponsor di atas footer pada semua halaman publik.',
    defaultEnabled: true,
  },
  {
    id: 'home-inline',
    label: 'Beranda',
    group: 'Halaman',
    variant: 'card',
    description: 'Di antara bagian proyek unggulan dan keahlian di beranda.',
    defaultEnabled: true,
  },
  {
    id: 'blog-inline',
    label: 'Daftar Blog',
    group: 'Halaman',
    variant: 'card',
    description: 'Di bawah daftar artikel pada halaman blog.',
    defaultEnabled: true,
  },
  {
    id: 'blog-article',
    label: 'Dalam Artikel Blog',
    group: 'Halaman',
    variant: 'inline',
    description: 'Di dalam isi artikel blog, setelah konten utama selesai dibaca.',
    defaultEnabled: true,
  },
  {
    id: 'projects-inline',
    label: 'Daftar Proyek',
    group: 'Halaman',
    variant: 'card',
    description: 'Di bawah daftar proyek pada halaman proyek.',
    defaultEnabled: true,
  },
  {
    id: 'gallery-inline',
    label: 'Galeri Kenangan',
    group: 'Halaman',
    variant: 'card',
    description: 'Di bawah deretan galeri foto, video, dan album.',
    defaultEnabled: true,
  },
  {
    id: 'chatbot-inline',
    label: 'Chatbot SaipulAI',
    group: 'AI & Komunitas',
    variant: 'compact',
    description: 'Kartu sponsor ringkas di bawah pesan bot SaipulAI (maks. 1 per sesi, hanya setelah beberapa pesan).',
    defaultEnabled: false,
  },
  {
    id: 'live-sidebar',
    label: 'Sidebar Live Discussion',
    group: 'AI & Komunitas',
    variant: 'card',
    description: 'Kartu sponsor di sidebar desktop ruang diskusi. Tidak pernah tampil sebagai pesan bot.',
    defaultEnabled: false,
  },
];

export const AD_PLACEMENT_GROUPS = ['Global', 'Halaman', 'AI & Komunitas'];

export const AD_PLACEMENT_IDS = AD_PLACEMENTS.map((p) => p.id);

export const AD_VARIANTS = [
  { id: 'card', label: 'Kartu (gambar + teks)' },
  { id: 'banner', label: 'Banner (strip tipis)' },
  { id: 'inline', label: 'Inline (teks ringkas)' },
  { id: 'compact', label: 'Compact (chatbot)' },
];

/**
 * Intent yang dikenal SaipulAI (gabungan INTENT_TYPES dan intent balasan
 * generateResponse) — dipakai admin sebagai saran target intent iklan.
 */
export const AD_INTENT_SUGGESTIONS = [
  'projects', 'skills', 'contact', 'education', 'web_tech',
  'how_to', 'definition', 'comparison', 'about_ai',
  'calculation', 'analysis', 'prediction',
  'simple_factual', 'complex_reasoning', 'greeting', 'thanks',
];

export const AD_ACCENTS = [
  { id: 'cyan', label: 'Cyan' },
  { id: 'teal', label: 'Teal' },
  { id: 'violet', label: 'Violet' },
  { id: 'amber', label: 'Amber' },
  { id: 'rose', label: 'Rose' },
  { id: 'emerald', label: 'Emerald' },
];

export const AD_ACCENT_IDS = AD_ACCENTS.map((a) => a.id);

export const MAX_ADS = 30;

export function getAdPlacement(id) {
  return AD_PLACEMENTS.find((p) => p.id === id) || null;
}

export function normalizeAdPlacementIds(rawList) {
  if (!Array.isArray(rawList)) return [];
  const known = new Set(AD_PLACEMENT_IDS);
  return Array.from(new Set(rawList.map((p) => String(p || '').trim()).filter((p) => known.has(p))));
}

/**
 * Placement dianggap aktif bila admin mengubahnya secara eksplisit,
 * atau memakai nilai default dari katalog.
 */
export function isPlacementEnabled(config, placementId) {
  const explicit = config?.placements?.[placementId];
  if (typeof explicit === 'boolean') return explicit;
  return getAdPlacement(placementId)?.defaultEnabled !== false;
}

export function normalizePlacementToggles(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  AD_PLACEMENTS.forEach((p) => {
    if (typeof raw[p.id] === 'boolean') out[p.id] = raw[p.id];
  });
  return out;
}
