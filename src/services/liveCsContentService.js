/**
 * Konten dinamis halaman /live-cs/privacy & /live-cs/security.
 *
 * Disimpan sebagai satu dokumen JSONB pada public.system_config dengan key
 * 'site_live_cs_content' (pola yang sama dengan site_ads_config &
 * site_social_links), dikelola dari dashboard admin maintenance
 * tab "Privasi & Keamanan". Bila key belum ada / Supabase tidak terjangkau,
 * halaman publik memakai DEFAULT_LIVE_CS_CONFIG (src/data/liveCsContentDefaults.js)
 * sehingga konten bawaan tidak pernah hilang.
 */
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import { verifyMaintenanceAdminAccess } from './maintenanceService';
import {
  DEFAULT_LIVE_CS_CONFIG,
  DEFAULT_PRIVACY_TEXTS,
  DEFAULT_SECURITY_TEXTS,
  LIVE_CS_ACCENT_OPTIONS,
  LIVE_CS_ICON_NAMES,
} from '../data/liveCsContentDefaults';

export const LIVE_CS_CONFIG_KEY = 'site_live_cs_content';
export const LIVE_CS_CACHE_STORAGE_KEY = 'saipul_live_cs_cache_v1';
export const LIVE_CS_UPDATED_EVENT = 'saipul_live_cs_updated';

export { LIVE_CS_ACCENT_OPTIONS, LIVE_CS_ICON_NAMES };

const str = (v, max = 2000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

function normalizeTexts(raw, defaults) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const out = { ...defaults };
  Object.keys(defaults).forEach((key) => {
    const longField = key === 'seoDescription' || key === 'heroSubtitle' || key === 'alertText' || key.endsWith('Confirm') || key.endsWith('Body') || key.endsWith('Subtitle');
    const value = str(src[key], longField ? 600 : 300);
    if (value) out[key] = value;
  });
  return out;
}

function normalizeCard(raw, index) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const title = str(src.title, 160);
  if (!title) return null;
  const icon = LIVE_CS_ICON_NAMES.includes(src.icon) ? src.icon : 'ShieldCheck';
  return {
    id: str(src.id, 80) || `card-${index + 1}`,
    category: str(src.category, 80),
    accent: LIVE_CS_ACCENT_OPTIONS.includes(src.accent) ? src.accent : 'cyan',
    icon,
    ...(str(src.iconClass, 80) ? { iconClass: str(src.iconClass, 80) } : {}),
    title,
    desc: str(src.desc, 2000),
    enabled: src.enabled !== false,
  };
}

function normalizeMatrixRow(raw, index) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const feature = str(src.feature, 160);
  if (!feature) return null;
  return {
    id: str(src.id, 80) || `matrix-${index + 1}`,
    feature,
    data: str(src.data, 600),
    storage: str(src.storage, 600),
    visibility: str(src.visibility, 600),
    control: str(src.control, 600),
    enabled: src.enabled !== false,
  };
}

function normalizeSection(rawList, defaults, normalizer) {
  if (!Array.isArray(rawList)) return defaults.map((item, i) => normalizer(item, i)).filter(Boolean);
  return rawList.map((item, i) => normalizer(item, i)).filter(Boolean);
}

export function normalizeLiveCsConfig(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const privacy = source.privacy && typeof source.privacy === 'object' ? source.privacy : {};
  const security = source.security && typeof source.security === 'object' ? source.security : {};
  return {
    privacy: {
      texts: normalizeTexts(privacy.texts, DEFAULT_PRIVACY_TEXTS),
      cards: normalizeSection(privacy.cards, DEFAULT_LIVE_CS_CONFIG.privacy.cards, normalizeCard),
      principles: normalizeSection(privacy.principles, DEFAULT_LIVE_CS_CONFIG.privacy.principles, normalizeCard),
      matrix: normalizeSection(privacy.matrix, DEFAULT_LIVE_CS_CONFIG.privacy.matrix, normalizeMatrixRow),
      rights: normalizeSection(privacy.rights, DEFAULT_LIVE_CS_CONFIG.privacy.rights, normalizeCard),
    },
    security: {
      texts: normalizeTexts(security.texts, DEFAULT_SECURITY_TEXTS),
      cards: normalizeSection(security.cards, DEFAULT_LIVE_CS_CONFIG.security.cards, normalizeCard),
      pillars: normalizeSection(security.pillars, DEFAULT_LIVE_CS_CONFIG.security.pillars, normalizeCard),
    },
    updatedAt: typeof source.updatedAt === 'string' ? source.updatedAt : '',
    updatedBy: typeof source.updatedBy === 'string' ? source.updatedBy : '',
  };
}

export function createEmptyLiveCsCard(prefix = 'card') {
  return {
    id: `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    category: '',
    accent: 'cyan',
    icon: 'ShieldCheck',
    title: '',
    desc: '',
    enabled: true,
  };
}

export function readCachedLiveCsConfig() {
  if (typeof window === 'undefined') return normalizeLiveCsConfig(null);
  try {
    const raw = localStorage.getItem(LIVE_CS_CACHE_STORAGE_KEY);
    if (!raw) return normalizeLiveCsConfig(null);
    return normalizeLiveCsConfig(JSON.parse(raw));
  } catch {
    return normalizeLiveCsConfig(null);
  }
}

export function writeCachedLiveCsConfig(config) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LIVE_CS_CACHE_STORAGE_KEY, JSON.stringify(normalizeLiveCsConfig(config)));
  } catch {
    // Abaikan error kuota localStorage
  }
}

export async function fetchLiveCsConfig() {
  const cached = readCachedLiveCsConfig();
  if (!isSupabaseConfigured || !supabase) {
    return { config: cached, source: 'default', hasDbSeed: false, error: 'Supabase belum dikonfigurasi.' };
  }
  try {
    const { data, error } = await supabase
      .from('system_config')
      .select('key, value, updated_at')
      .eq('key', LIVE_CS_CONFIG_KEY)
      .maybeSingle();
    if (error) throw error;
    if (!data) return { config: cached, source: 'default', hasDbSeed: false, error: null };
    const config = normalizeLiveCsConfig({
      ...(data.value || {}),
      updatedAt: data.value?.updatedAt || data.updated_at || '',
    });
    writeCachedLiveCsConfig(config);
    return { config, source: 'supabase', hasDbSeed: true, error: null };
  } catch (err) {
    console.warn('[LiveCsContentService] Gagal membaca konten, memakai cache lokal:', err?.message || err);
    return {
      config: cached,
      source: 'cache',
      hasDbSeed: false,
      error: err?.message || 'Gagal mengambil konten halaman privasi & keamanan.',
    };
  }
}

export async function saveLiveCsConfig(nextConfig, meta = {}) {
  const access = await verifyMaintenanceAdminAccess();
  if (!access.authorized) {
    throw new Error(access.reason || 'Akses ditolak. Hanya ADMIN/SUPER_ADMIN yang diizinkan.');
  }
  const now = new Date().toISOString();
  const normalized = normalizeLiveCsConfig({
    ...nextConfig,
    updatedAt: now,
    updatedBy: access.user.nama || access.user.email || 'Admin',
  });

  if (!isSupabaseConfigured || !supabase) {
    writeCachedLiveCsConfig(normalized);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(LIVE_CS_UPDATED_EVENT, { detail: { config: normalized } }));
    }
    return { config: normalized, source: 'local' };
  }

  const { error } = await supabase.from('system_config').upsert(
    { key: LIVE_CS_CONFIG_KEY, value: normalized, updated_at: now },
    { onConflict: 'key' }
  );
  if (error) throw new Error(error.message || 'Gagal menyimpan konten ke database.');

  writeCachedLiveCsConfig(normalized);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(LIVE_CS_UPDATED_EVENT, {
        detail: { config: normalized, action: meta.action || 'UPDATE_LIVE_CS_CONTENT' },
      })
    );
  }
  return { config: normalized, source: 'supabase' };
}

/**
 * Payload konteks maintenance terenkripsi (AES-GCM). Disimpan terpisah di
 * system_config key 'site_live_cs_maintenance_enc' berisi { iv, data }
 * base64 saja — dashboard admin adalah satu-satunya tempat plaintext-nya
 * ditampilkan/diedit, database hanya menerima ciphertext.
 */
export const LIVE_CS_MAINTENANCE_ENC_KEY = 'site_live_cs_maintenance_enc';
export const LIVE_CS_BLOG_ADMIN_ENC_KEY = 'site_live_cs_blogadmin_enc';

export async function fetchLiveCsMaintenancePayload(encKey = LIVE_CS_MAINTENANCE_ENC_KEY) {
  if (!isSupabaseConfigured || !supabase) {
    return { payload: null, source: 'local-fallback', error: 'Supabase belum dikonfigurasi.' };
  }
  try {
    const { data, error } = await supabase
      .from('system_config')
      .select('value, updated_at')
      .eq('key', encKey)
      .maybeSingle();
    if (error) throw error;
    if (!data?.value?.iv || !data?.value?.data) {
      return { payload: null, source: 'source-default', error: null };
    }
    return {
      payload: { iv: String(data.value.iv), data: String(data.value.data) },
      source: 'supabase',
      updatedAt: data.value.updatedAt || data.updated_at || '',
      error: null,
    };
  } catch (err) {
    return { payload: null, source: 'error', error: err?.message || 'Gagal membaca payload terenkripsi.' };
  }
}

export async function saveLiveCsMaintenancePayload(encryptedPayload, encKey = LIVE_CS_MAINTENANCE_ENC_KEY) {
  const access = await verifyMaintenanceAdminAccess();
  if (!access.authorized) {
    throw new Error(access.reason || 'Akses ditolak. Hanya ADMIN/SUPER_ADMIN yang diizinkan.');
  }
  if (!encryptedPayload?.iv || !encryptedPayload?.data) {
    throw new Error('Payload terenkripsi tidak valid.');
  }
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase belum dikonfigurasi — payload terenkripsi tidak bisa disimpan secara lokal.');
  }
  const now = new Date().toISOString();
  const value = {
    iv: String(encryptedPayload.iv),
    data: String(encryptedPayload.data),
    updatedAt: now,
    updatedBy: access.user.nama || access.user.email || 'Admin',
  };
  const { error } = await supabase.from('system_config').upsert(
    { key: encKey, value, updated_at: now },
    { onConflict: 'key' }
  );
  if (error) throw new Error(error.message || 'Gagal menyimpan payload terenkripsi ke database.');
  return { payload: { iv: value.iv, data: value.data }, source: 'supabase', updatedAt: now };
}
