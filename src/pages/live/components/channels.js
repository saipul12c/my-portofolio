import { Hash, Code, Sparkles, Coffee, MessageCircle, Gamepad2, Music, BookOpen, Briefcase, Heart, Star, Zap, Tv, Camera } from 'lucide-react';

// Ikon yang tersedia untuk channel kustom (disimpan sebagai nama di system_config).
export const CHANNEL_ICONS = {
  Hash,
  Code,
  Sparkles,
  Coffee,
  MessageCircle,
  Gamepad2,
  Music,
  BookOpen,
  Briefcase,
  Heart,
  Star,
  Zap,
  Tv,
  Camera,
};

export const LIVE_CHANNELS = [
  { id: 'umum', name: 'Umum', icon: Hash, desc: 'Diskusi dan obrolan umum' },
  { id: 'tanya-coding', name: 'Tanya Coding', icon: Code, desc: 'Bantuan bug, error, dan arsitektur kode' },
  { id: 'projek-showcase', name: 'Showcase', icon: Sparkles, desc: 'Bagikan karya dan portofolio Anda' },
  { id: 'santai', name: 'Santai', icon: Coffee, desc: 'Ruang obrolan santai komunitas' }
];

const DEFAULT_IDS = new Set(LIVE_CHANNELS.map((c) => c.id));

export function slugifyChannelId(name) {
  return String(name || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

/**
 * Gabungkan channel bawaan dengan channel kustom dari system_config
 * (key 'live_channels': [{ id, name, desc, icon }], icon = nama di CHANNEL_ICONS).
 * Channel bawaan selalu ada dan tidak bisa diduplikasi channel kustom.
 */
const normalizeVisibility = (v) => (['premium', 'staff'].includes(v) ? v : 'public');

export function normalizeLiveChannels(rawList) {
  const merged = LIVE_CHANNELS.map((c) => ({ ...c, visibility: 'public', locked: false, slowmodeSeconds: 0 }));
  if (!Array.isArray(rawList)) return merged;
  const seen = new Set(DEFAULT_IDS);
  rawList.forEach((raw) => {
    if (!raw || typeof raw !== 'object') return;
    const id = slugifyChannelId(raw.id || raw.name);
    if (!id) return;
    const entry = {
      id,
      name: String(raw.name || id).slice(0, 40),
      desc: String(raw.desc || '').slice(0, 120),
      icon: CHANNEL_ICONS[raw.icon] || Hash,
      visibility: normalizeVisibility(raw.visibility),
      locked: Boolean(raw.locked),
      slowmodeSeconds: Math.max(0, parseInt(raw.slowmodeSeconds, 10) || 0),
      aiEnabled: raw.aiEnabled !== false,
    };
    if (seen.has(id)) {
      // Entri channel bawaan menyimpan override (lock/slowmode/visibility).
      const idx = merged.findIndex((c) => c.id === id);
      if (idx >= 0 && (entry.locked || entry.slowmodeSeconds > 0 || entry.visibility !== 'public' || entry.aiEnabled === false)) {
        merged[idx] = { ...merged[idx], ...entry, icon: merged[idx].icon };
      }
      return;
    }
    seen.add(id);
    merged.push(entry);
  });
  return merged;
}

export function serializeCustomChannels(channels) {
  return (channels || [])
    .filter((c) => {
      if (!c) return false;
      if (!DEFAULT_IDS.has(c.id)) return true;
      return Boolean(c.locked) || (c.slowmodeSeconds || 0) > 0 || normalizeVisibility(c.visibility) !== 'public' || c.aiEnabled === false;
    })
    .map((c) => ({
      id: c.id,
      name: c.name,
      desc: c.desc || '',
      icon: typeof c.icon === 'string' ? c.icon : (Object.keys(CHANNEL_ICONS).find((k) => CHANNEL_ICONS[k] === c.icon) || 'Hash'),
      visibility: normalizeVisibility(c.visibility),
      locked: Boolean(c.locked),
      slowmodeSeconds: Math.max(0, parseInt(c.slowmodeSeconds, 10) || 0),
      aiEnabled: c.aiEnabled !== false,
    }));
}
