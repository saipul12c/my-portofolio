export const SOCIAL_MEDIA_CONFIG_KEY = 'site_social_links';
export const SOCIAL_MEDIA_CACHE_KEY = 'saipul_social_links_cache_v1';
export const SOCIAL_MEDIA_UPDATED_EVENT = 'saipul:social-links-updated';

export const SOCIAL_PLACEMENTS = [
  { id: 'footer', label: 'Footer', description: 'Tampil di bagian bawah semua halaman publik' },
  { id: 'navbar', label: 'Navbar Mobile', description: 'Tampil di menu navigasi samping / mobile' },
  { id: 'contact', label: 'Halaman Kontak', description: 'Tampil di bagian Kanal Lainnya (/contact)' },
  { id: 'owner', label: 'Profil Owner', description: 'Tampil di kartu profil (/owner)' },
  { id: 'portal', label: 'Portal Hub', description: 'Tampil di daftar tautan (/portal)' },
  { id: 'launching', label: 'Halaman Launching', description: 'Tampil di halaman launching (/launching)' },
];

export const VALID_PLACEMENT_IDS = new Set(SOCIAL_PLACEMENTS.map((p) => p.id));

export const SOCIAL_PLATFORM_META = {
  github: {
    label: 'GitHub',
    hoverClass: 'hover:text-cyan-400',
    portalColor: { bg: 'bg-slate-800', border: 'border-slate-600' },
    urlPlaceholder: 'https://github.com/username',
    usernamePlaceholder: '@username',
  },
  linkedin: {
    label: 'LinkedIn',
    hoverClass: 'hover:text-blue-400',
    portalColor: { bg: 'bg-blue-700', border: 'border-blue-600' },
    urlPlaceholder: 'https://linkedin.com/in/username',
    usernamePlaceholder: '@username',
  },
  instagram: {
    label: 'Instagram',
    hoverClass: 'hover:text-pink-400',
    portalColor: { bg: 'bg-gradient-to-r from-purple-600 to-pink-600', border: 'border-purple-500' },
    urlPlaceholder: 'https://instagram.com/username',
    usernamePlaceholder: '@username',
  },
  tiktok: {
    label: 'TikTok',
    hoverClass: 'hover:text-cyan-400',
    portalColor: { bg: 'bg-gray-900', border: 'border-gray-700' },
    urlPlaceholder: 'https://www.tiktok.com/@username',
    usernamePlaceholder: '@username',
  },
  threads: {
    label: 'Threads',
    hoverClass: 'hover:text-purple-400',
    portalColor: { bg: 'bg-neutral-900', border: 'border-neutral-700' },
    urlPlaceholder: 'https://www.threads.net/@username',
    usernamePlaceholder: '@username',
  },
  twitter: {
    label: 'X / Twitter',
    hoverClass: 'hover:text-sky-400',
    portalColor: { bg: 'bg-sky-600', border: 'border-sky-500' },
    urlPlaceholder: 'https://x.com/username',
    usernamePlaceholder: '@username',
  },
  youtube: {
    label: 'YouTube',
    hoverClass: 'hover:text-red-400',
    portalColor: { bg: 'bg-red-600', border: 'border-red-500' },
    urlPlaceholder: 'https://youtube.com/@username',
    usernamePlaceholder: '@username',
  },
  facebook: {
    label: 'Facebook',
    hoverClass: 'hover:text-blue-500',
    portalColor: { bg: 'bg-blue-600', border: 'border-blue-500' },
    urlPlaceholder: 'https://facebook.com/username',
    usernamePlaceholder: '@username',
  },
  whatsapp: {
    label: 'WhatsApp',
    hoverClass: 'hover:text-emerald-400',
    portalColor: { bg: 'bg-green-600', border: 'border-green-500' },
    urlPlaceholder: 'https://wa.me/6281234567890',
    usernamePlaceholder: '+62 812-3456-7890',
  },
  telegram: {
    label: 'Telegram',
    hoverClass: 'hover:text-sky-400',
    portalColor: { bg: 'bg-blue-500', border: 'border-blue-400' },
    urlPlaceholder: 'https://t.me/username',
    usernamePlaceholder: '@username',
  },
  discord: {
    label: 'Discord',
    hoverClass: 'hover:text-indigo-400',
    portalColor: { bg: 'bg-indigo-600', border: 'border-indigo-500' },
    urlPlaceholder: 'https://discord.gg/invite',
    usernamePlaceholder: 'username',
  },
  email: {
    label: 'Email',
    hoverClass: 'hover:text-rose-400',
    portalColor: { bg: 'bg-rose-600', border: 'border-rose-500' },
    urlPlaceholder: 'mailto:nama@domain.com',
    usernamePlaceholder: 'nama@domain.com',
  },
  website: {
    label: 'Website',
    hoverClass: 'hover:text-teal-400',
    portalColor: { bg: 'bg-gradient-to-r from-cyan-600 to-blue-600', border: 'border-cyan-500' },
    urlPlaceholder: 'https://domainanda.com',
    usernamePlaceholder: 'domainanda.com',
  },
};

export const SOCIAL_PLATFORM_OPTIONS = Object.entries(SOCIAL_PLATFORM_META).map(([key, meta]) => ({
  id: key,
  ...meta,
}));

export const DEFAULT_SOCIAL_LINKS = [
  {
    id: 'soc-github',
    platform: 'github',
    label: 'GitHub',
    username: '@saipul12c',
    url: 'https://github.com/saipul12c',
    description: 'Open source',
    enabled: true,
    order: 0,
    placements: ['footer', 'navbar', 'contact', 'owner', 'portal', 'launching'],
  },
  {
    id: 'soc-linkedin',
    platform: 'linkedin',
    label: 'LinkedIn',
    username: '@syaifulmukmin',
    url: 'https://linkedin.com/in/syaifulmukmin',
    description: 'Profil profesional',
    enabled: true,
    order: 1,
    placements: ['footer', 'navbar', 'contact', 'portal', 'launching'],
  },
  {
    id: 'soc-instagram',
    platform: 'instagram',
    label: 'Instagram',
    username: '@saipul12c',
    url: 'https://instagram.com/saipul12c',
    description: 'Pembaruan harian',
    enabled: true,
    order: 2,
    placements: ['footer', 'navbar', 'contact', 'owner', 'portal', 'launching'],
  },
  {
    id: 'soc-tiktok',
    platform: 'tiktok',
    label: 'TikTok',
    username: '@saipul12c',
    url: 'https://www.tiktok.com/@saipul12c',
    description: 'Konten singkat',
    enabled: true,
    order: 3,
    placements: ['footer', 'owner', 'portal'],
  },
  {
    id: 'soc-threads',
    platform: 'threads',
    label: 'Threads',
    username: '@saipul12c',
    url: 'https://www.threads.net/@saipul12c',
    description: 'Catatan singkat',
    enabled: true,
    order: 4,
    placements: ['footer', 'owner'],
  },
  {
    id: 'soc-whatsapp',
    platform: 'whatsapp',
    label: 'WhatsApp',
    username: '+62 812-3456-7890',
    url: 'https://wa.me/6281234567890',
    description: 'Chat langsung',
    enabled: true,
    order: 5,
    placements: ['contact', 'owner'],
  },
  {
    id: 'soc-email',
    platform: 'email',
    label: 'Email',
    username: 'uju355@gmail.com',
    url: 'mailto:uju355@gmail.com',
    description: 'Email langsung',
    enabled: true,
    order: 6,
    placements: ['contact'],
  },
  {
    id: 'soc-discord',
    platform: 'discord',
    label: 'Discord',
    username: 'Komunitas',
    url: 'https://discord.com',
    description: 'Diskusi komunitas',
    enabled: true,
    order: 7,
    placements: ['footer'],
  },
  {
    id: 'soc-youtube',
    platform: 'youtube',
    label: 'YouTube',
    username: '@saipul16_',
    url: 'https://youtube.com/@saipul16_',
    description: 'Video dan tutorial',
    enabled: true,
    order: 8,
    placements: ['portal', 'launching'],
  },
  {
    id: 'soc-twitter',
    platform: 'twitter',
    label: 'X / Twitter',
    username: '@saipul16_',
    url: 'https://twitter.com',
    description: 'Info singkat',
    enabled: true,
    order: 9,
    placements: ['navbar', 'portal'],
  },
  {
    id: 'soc-telegram',
    platform: 'telegram',
    label: 'Telegram',
    username: '@saipul16_',
    url: 'https://t.me/saipul16_',
    description: 'Pesan cepat',
    enabled: true,
    order: 10,
    placements: ['portal'],
  },
  {
    id: 'soc-website',
    platform: 'website',
    label: 'Website',
    username: 'syaiful-mukmin.netlify.app',
    url: '/',
    description: 'Halaman utama',
    enabled: true,
    order: 11,
    placements: ['portal'],
  },
];

export const DEFAULT_SOCIAL_MEDIA_CONFIG = {
  updatedAt: '',
  updatedBy: '',
  links: DEFAULT_SOCIAL_LINKS,
};

export function isValidSocialUrl(url) {
  const value = String(url || '').trim();
  if (!value) return false;
  if (value.startsWith('/')) return true;
  if (/^(https?:\/\/|mailto:|tel:)/i.test(value)) return true;
  return false;
}

export function normalizeSocialLink(item, index = 0) {
  const rawPlatform = String(item?.platform || 'website').toLowerCase().trim();
  const platform = SOCIAL_PLATFORM_META[rawPlatform] ? rawPlatform : 'website';
  const meta = SOCIAL_PLATFORM_META[platform];
  const rawPlacements = Array.isArray(item?.placements) ? item.placements : [];
  const placements = rawPlacements.filter((p) => VALID_PLACEMENT_IDS.has(p));

  return {
    id: String(item?.id || `soc-${platform}-${index}-${Date.now()}`).trim(),
    platform,
    label: String(item?.label || meta.label).trim() || meta.label,
    username: String(item?.username || '').trim(),
    url: String(item?.url || '').trim(),
    description: String(item?.description || '').trim(),
    enabled: item?.enabled !== false,
    order: Number.isFinite(Number(item?.order)) ? Number(item.order) : index,
    placements: placements.length > 0 ? placements : [],
  };
}

export function normalizeSocialMediaConfig(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const rawLinks = Array.isArray(source.links) ? source.links : DEFAULT_SOCIAL_LINKS;
  const links = rawLinks
    .map((item, idx) => normalizeSocialLink(item, idx))
    .sort((a, b) => a.order - b.order)
    .map((item, idx) => ({ ...item, order: idx }));

  return {
    updatedAt: typeof source.updatedAt === 'string' ? source.updatedAt : '',
    updatedBy: typeof source.updatedBy === 'string' ? source.updatedBy : '',
    links,
  };
}

export function createEmptySocialLink(platform = 'instagram', order = 0) {
  const key = SOCIAL_PLATFORM_META[platform] ? platform : 'instagram';
  const meta = SOCIAL_PLATFORM_META[key];
  return {
    id: `soc-${key}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    platform: key,
    label: meta.label,
    username: '',
    url: '',
    description: '',
    enabled: true,
    order,
    placements: ['footer', 'contact'],
  };
}

export function getActiveSocialLinks(config, placement = null) {
  const normalized = normalizeSocialMediaConfig(config);
  return normalized.links.filter((link) => {
    if (!link.enabled) return false;
    if (!isValidSocialUrl(link.url)) return false;
    if (!placement) return true;
    return Array.isArray(link.placements) && link.placements.includes(placement);
  });
}

export function getSocialLinkByPlatform(config, platform, placement = null) {
  const active = getActiveSocialLinks(config, placement);
  return active.find((link) => link.platform === platform) || null;
}

export function readCachedSocialMediaConfigSync() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return DEFAULT_SOCIAL_MEDIA_CONFIG;
  }
  try {
    const raw = window.localStorage.getItem(SOCIAL_MEDIA_CACHE_KEY);
    if (!raw) return DEFAULT_SOCIAL_MEDIA_CONFIG;
    return normalizeSocialMediaConfig(JSON.parse(raw));
  } catch {
    return DEFAULT_SOCIAL_MEDIA_CONFIG;
  }
}

export function getCachedSocialLinkByPlatform(platform, placement = null) {
  return getSocialLinkByPlatform(readCachedSocialMediaConfigSync(), platform, placement);
}

