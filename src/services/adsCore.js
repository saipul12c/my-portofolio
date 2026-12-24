/**
 * Inti murni modul iklan (house ads): normalisasi, kelayakan, dan pemilihan
 * iklan per placement — termasuk scoring kontekstual SaipulAI.
 *
 * File ini sengaja TIDAK mengimpor Supabase / window / import.meta.env agar
 * aman dipakai di browser maupun di handler serverless Node (api/saipul.js).
 * Tugas I/O (fetch/save ke Supabase) tetap di adsService.js.
 */
import {
  AD_ACCENT_IDS,
  MAX_ADS,
  isPlacementEnabled,
  normalizeAdPlacementIds,
  normalizePlacementToggles,
} from '../config/adsConfig.js';

export const ADS_CONFIG_KEY = 'site_ads_config';
export const ADS_CACHE_STORAGE_KEY = 'saipul_site_ads_cache_v1';
export const ADS_UPDATED_EVENT = 'saipul_ads_updated';
export const DISMISSED_ADS_SESSION_KEY = 'saipul_dismissed_ads_v1';
export const AD_IMPRESSIONS_SESSION_KEY = 'saipul_ad_impressions_v1';

/** Intent yang TIDAK boleh ditampilkan iklan apa pun (user sedang bermasalah). */
export const AD_SUPPRESSED_INTENTS = ['complaint', 'concern'];

/** Emosi negatif yang menekan iklan di konteks chatbot. */
const NEGATIVE_EMOTIONS = new Set(['angry', 'frustrated', 'upset', 'sad', 'negative']);

export const DEFAULT_ADS_CONFIG = {
  enabled: true,
  dismissible: true,
  label: 'Iklan',
  placements: {},
  ads: [],
  updatedAt: '',
  updatedBy: '',
};

function sanitizeUrl(raw) {
  const value = String(raw || '').trim();
  if (!value) return '';
  if (/^https?:\/\/.+/i.test(value)) return value;
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  return '';
}

/**
 * Normalisasi daftar kata pendek (tags/intents): terima array atau string
 * "a, b, c", ubah ke slug huruf kecil, buang duplikat dan entri kosong,
 * batasi jumlah & panjang agar payload config tetap ramping.
 */
export function normalizeAdWordList(raw, maxItems = 12) {
  const parts = Array.isArray(raw)
    ? raw
    : String(raw || '').split(/[,\n]/);
  const seen = new Set();
  const out = [];
  for (const part of parts) {
    const slug = String(part || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9_-]/g, '')
      .slice(0, 32);
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    out.push(slug);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function createEmptyAd(overrides = {}) {
  const now = new Date().toISOString();
  return {
    id: `ad-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    title: '',
    description: '',
    imageUrl: '',
    targetUrl: '',
    ctaLabel: 'Selengkapnya',
    accent: 'cyan',
    placements: [],
    tags: [],
    intents: [],
    excludeIntents: [],
    enabled: true,
    priority: 0,
    startAt: '',
    endAt: '',
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function normalizeAd(raw, index = 0) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const title = typeof src.title === 'string' ? src.title.trim() : '';
  const imageUrl = sanitizeUrl(src.imageUrl);
  if (!title && !imageUrl) return null;
  return {
    id: String(src.id || `ad-${index + 1}`),
    title,
    description: typeof src.description === 'string' ? src.description.trim() : '',
    imageUrl,
    targetUrl: sanitizeUrl(src.targetUrl),
    ctaLabel: typeof src.ctaLabel === 'string' && src.ctaLabel.trim() ? src.ctaLabel.trim() : 'Selengkapnya',
    accent: AD_ACCENT_IDS.includes(src.accent) ? src.accent : 'cyan',
    placements: normalizeAdPlacementIds(src.placements),
    tags: normalizeAdWordList(src.tags, 12),
    intents: normalizeAdWordList(src.intents, 8),
    excludeIntents: normalizeAdWordList(src.excludeIntents, 8),
    enabled: src.enabled !== false,
    priority: Number.isFinite(Number(src.priority)) ? Number(src.priority) : 0,
    startAt: typeof src.startAt === 'string' ? src.startAt : '',
    endAt: typeof src.endAt === 'string' ? src.endAt : '',
    createdAt: typeof src.createdAt === 'string' ? src.createdAt : '',
    updatedAt: typeof src.updatedAt === 'string' ? src.updatedAt : '',
  };
}

export function normalizeAdsConfig(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const ads = Array.isArray(source.ads)
    ? source.ads
        .map((ad, idx) => normalizeAd(ad, idx))
        .filter(Boolean)
        .slice(0, MAX_ADS)
    : [];
  return {
    enabled: source.enabled !== false,
    dismissible: source.dismissible !== false,
    label:
      typeof source.label === 'string' && source.label.trim()
        ? source.label.trim().slice(0, 24)
        : DEFAULT_ADS_CONFIG.label,
    placements: normalizePlacementToggles(source.placements),
    ads,
    updatedAt: typeof source.updatedAt === 'string' ? source.updatedAt : '',
    updatedBy: typeof source.updatedBy === 'string' ? source.updatedBy : '',
  };
}

/**
 * Iklan dianggap live bila aktif, berada dalam rentang jadwal (jika diisi),
 * dan memiliki konten yang bisa ditampilkan.
 */
export function isAdLive(ad, nowMs = Date.now()) {
  if (!ad || !ad.enabled) return false;
  if (!String(ad.title || '').trim() && !String(ad.imageUrl || '').trim()) return false;
  const startMs = ad.startAt ? new Date(ad.startAt).getTime() : NaN;
  if (!Number.isNaN(startMs) && nowMs < startMs) return false;
  const endMs = ad.endAt ? new Date(ad.endAt).getTime() : NaN;
  if (!Number.isNaN(endMs) && nowMs > endMs) return false;
  return true;
}

/**
 * Konteks AI boleh menekan SEMUA iklan. ctx = { intent, tags, sentiment,
 * emotion, hasPII, suppressAds } — semuanya opsional dari SaipulAI.
 */
export function shouldSuppressAdContext(ctx) {
  if (!ctx || typeof ctx !== 'object') return false;
  if (ctx.suppressAds === true || ctx.hasPII === true) return true;
  const intent = String(ctx.intent || '').trim().toLowerCase();
  if (intent && AD_SUPPRESSED_INTENTS.includes(intent)) return true;
  if (String(ctx.sentiment || '').trim().toLowerCase() === 'negative') return true;
  const emotion = String(ctx.emotion || '').trim().toLowerCase();
  if (emotion && NEGATIVE_EMOTIONS.has(emotion)) return true;
  return false;
}

function isAdEligibleForContext(ad, ctx) {
  if (!ctx || typeof ctx !== 'object') return true;
  const intent = String(ctx.intent || '').trim().toLowerCase();
  if (intent && Array.isArray(ad.excludeIntents) && ad.excludeIntents.includes(intent)) return false;
  return true;
}

/**
 * Skor kontekstual: prioritas admin tetap basis, intent cocok +50,
 * tiap tag yang tumpang-tindih dengan konteks +10/ad. Tanpa konteks,
 * skor = prioritas sehingga perilaku lama tidak berubah.
 */
export function scoreAdForContext(ad, ctx) {
  const base = Number(ad?.priority) || 0;
  if (!ctx || typeof ctx !== 'object') return base;
  let score = base;
  const intent = String(ctx.intent || '').trim().toLowerCase();
  if (intent && Array.isArray(ad.intents) && ad.intents.includes(intent)) score += 50;
  const ctxTags = normalizeAdWordList(ctx.tags, 12);
  if (ctxTags.length > 0 && Array.isArray(ad.tags) && ad.tags.length > 0) {
    const tagSet = new Set(ad.tags);
    score += ctxTags.filter((tag) => tagSet.has(tag)).length * 10;
  }
  return score;
}

/**
 * Pilih iklan dengan skor tertinggi untuk sebuah placement.
 * ctx opsional: konteks intent/topik dari SaipulAI (lihat shouldSuppressAdContext).
 * Urutan seri stabil: urutan daftar iklan di config menentukan.
 */
export function pickAdForPlacement(config, placementId, nowMs = Date.now(), excludeIds = [], ctx = null) {
  if (!config?.enabled || !placementId) return null;
  // Placement yang dinonaktifkan admin dari dashboard tidak boleh tampil.
  if (!isPlacementEnabled(config, placementId)) return null;
  if (shouldSuppressAdContext(ctx)) return null;
  const excluded = new Set((excludeIds || []).map(String));
  const candidates = [];
  (Array.isArray(config.ads) ? config.ads : []).forEach((ad, index) => {
    if (
      !excluded.has(String(ad.id))
      && Array.isArray(ad.placements) && ad.placements.includes(placementId)
      && isAdLive(ad, nowMs)
      && isAdEligibleForContext(ad, ctx)
    ) {
      candidates.push({ ad, index, score: scoreAdForContext(ad, ctx) });
    }
  });
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => (b.score - a.score) || (a.index - b.index));
  return candidates[0].ad;
}

export function readDismissedAdIds() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = sessionStorage.getItem(DISMISSED_ADS_SESSION_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function dismissAd(adId) {
  if (typeof window === 'undefined' || !adId) return [];
  try {
    const next = Array.from(new Set([...readDismissedAdIds(), String(adId)]));
    sessionStorage.setItem(DISMISSED_ADS_SESSION_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}

/**
 * Frequency cap per placement dalam satu sesi (sessionStorage).
 * Dipakai slot kontekstual seperti chatbot: klaim satu "tayangan" —
 * return false bila kuota sesi placement itu sudah habis.
 */
export function claimAdImpression(placementId, maxPerSession) {
  if (typeof window === 'undefined' || !placementId) return true;
  const cap = Number(maxPerSession);
  if (!Number.isFinite(cap) || cap <= 0) return true;
  try {
    const raw = sessionStorage.getItem(AD_IMPRESSIONS_SESSION_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const counts = parsed && typeof parsed === 'object' ? parsed : {};
    const current = Number(counts[placementId]) || 0;
    if (current >= cap) return false;
    counts[placementId] = current + 1;
    sessionStorage.setItem(AD_IMPRESSIONS_SESSION_KEY, JSON.stringify(counts));
    return true;
  } catch {
    return true;
  }
}
