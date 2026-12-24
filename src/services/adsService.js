import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import { verifyMaintenanceAdminAccess } from './maintenanceService';
import {
  ADS_CACHE_STORAGE_KEY,
  ADS_CONFIG_KEY,
  ADS_UPDATED_EVENT,
  DEFAULT_ADS_CONFIG,
  normalizeAdsConfig,
} from './adsCore';

export {
  AD_IMPRESSIONS_SESSION_KEY,
  AD_SUPPRESSED_INTENTS,
  ADS_CACHE_STORAGE_KEY,
  ADS_CONFIG_KEY,
  ADS_UPDATED_EVENT,
  DEFAULT_ADS_CONFIG,
  DISMISSED_ADS_SESSION_KEY,
  claimAdImpression,
  createEmptyAd,
  dismissAd,
  isAdLive,
  normalizeAdWordList,
  normalizeAdsConfig,
  pickAdForPlacement,
  readDismissedAdIds,
  scoreAdForContext,
  shouldSuppressAdContext,
} from './adsCore';

export function readCachedAdsConfig() {
  if (typeof window === 'undefined') return DEFAULT_ADS_CONFIG;
  try {
    const raw = localStorage.getItem(ADS_CACHE_STORAGE_KEY);
    if (!raw) return DEFAULT_ADS_CONFIG;
    return normalizeAdsConfig(JSON.parse(raw));
  } catch {
    return DEFAULT_ADS_CONFIG;
  }
}

export function writeCachedAdsConfig(config) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ADS_CACHE_STORAGE_KEY, JSON.stringify(normalizeAdsConfig(config)));
  } catch {
    // Abaikan error kuota localStorage
  }
}

export async function fetchAdsConfig() {
  const cached = readCachedAdsConfig();

  if (!isSupabaseConfigured || !supabase) {
    return { config: cached, source: 'default', hasDbSeed: false, error: 'Supabase belum dikonfigurasi.' };
  }

  try {
    const { data, error } = await supabase
      .from('system_config')
      .select('key, value, updated_at')
      .eq('key', ADS_CONFIG_KEY)
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return { config: cached, source: 'default', hasDbSeed: false, error: null };
    }

    const config = normalizeAdsConfig({
      ...(data.value || {}),
      updatedAt: data.value?.updatedAt || data.updated_at || '',
    });
    writeCachedAdsConfig(config);
    return { config, source: 'supabase', hasDbSeed: true, error: null };
  } catch (err) {
    console.warn('[AdsService] Gagal membaca konfigurasi iklan, memakai cache lokal:', err?.message || err);
    return {
      config: cached,
      source: 'cache',
      hasDbSeed: false,
      error: err?.message || 'Gagal mengambil konfigurasi iklan.',
    };
  }
}

export async function saveAdsConfig(nextConfig, meta = {}) {
  const access = await verifyMaintenanceAdminAccess();
  if (!access.authorized) {
    throw new Error(access.reason || 'Akses ditolak. Hanya ADMIN/SUPER_ADMIN yang diizinkan.');
  }

  const now = new Date().toISOString();
  const normalized = normalizeAdsConfig({
    ...nextConfig,
    updatedAt: now,
    updatedBy: access.user.nama || access.user.email || 'Admin',
  });

  if (!isSupabaseConfigured || !supabase) {
    writeCachedAdsConfig(normalized);
    return { config: normalized, source: 'local' };
  }

  const { error } = await supabase.from('system_config').upsert(
    {
      key: ADS_CONFIG_KEY,
      value: normalized,
      updated_at: now,
    },
    { onConflict: 'key' }
  );

  if (error) {
    throw new Error(error.message || 'Gagal menyimpan konfigurasi iklan ke database.');
  }

  writeCachedAdsConfig(normalized);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(ADS_UPDATED_EVENT, {
        detail: { config: normalized, action: meta.action || 'UPDATE_ADS' },
      })
    );
  }

  return { config: normalized, source: 'supabase' };
}
