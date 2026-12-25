import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import { verifyMaintenanceAdminAccess } from './maintenanceService';
import {
  DEFAULT_SOCIAL_MEDIA_CONFIG,
  SOCIAL_MEDIA_CACHE_KEY,
  SOCIAL_MEDIA_CONFIG_KEY,
  SOCIAL_MEDIA_UPDATED_EVENT,
  normalizeSocialMediaConfig,
} from './socialMediaCore';

export {
  DEFAULT_SOCIAL_LINKS,
  DEFAULT_SOCIAL_MEDIA_CONFIG,
  SOCIAL_MEDIA_CACHE_KEY,
  SOCIAL_MEDIA_CONFIG_KEY,
  SOCIAL_MEDIA_UPDATED_EVENT,
  SOCIAL_PLACEMENTS,
  SOCIAL_PLATFORM_META,
  SOCIAL_PLATFORM_OPTIONS,
  createEmptySocialLink,
  getActiveSocialLinks,
  getSocialLinkByPlatform,
  isValidSocialUrl,
  normalizeSocialLink,
  normalizeSocialMediaConfig,
} from './socialMediaCore';

export function readCachedSocialMediaConfig() {
  if (typeof window === 'undefined') return DEFAULT_SOCIAL_MEDIA_CONFIG;
  try {
    const raw = localStorage.getItem(SOCIAL_MEDIA_CACHE_KEY);
    if (!raw) return DEFAULT_SOCIAL_MEDIA_CONFIG;
    return normalizeSocialMediaConfig(JSON.parse(raw));
  } catch {
    return DEFAULT_SOCIAL_MEDIA_CONFIG;
  }
}

export function writeCachedSocialMediaConfig(config) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      SOCIAL_MEDIA_CACHE_KEY,
      JSON.stringify(normalizeSocialMediaConfig(config))
    );
  } catch {
    // Abaikan error kuota localStorage
  }
}

export async function fetchSocialMediaConfig() {
  const cached = readCachedSocialMediaConfig();

  if (!isSupabaseConfigured || !supabase) {
    return {
      config: cached,
      source: 'default',
      hasDbSeed: false,
      error: 'Supabase belum dikonfigurasi.',
    };
  }

  try {
    const { data, error } = await supabase
      .from('system_config')
      .select('key, value, updated_at')
      .eq('key', SOCIAL_MEDIA_CONFIG_KEY)
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return {
        config: cached,
        source: 'default',
        hasDbSeed: false,
        error: null,
      };
    }

    const config = normalizeSocialMediaConfig({
      ...(data.value || {}),
      updatedAt: data.value?.updatedAt || data.updated_at || '',
    });
    writeCachedSocialMediaConfig(config);
    return {
      config,
      source: 'supabase',
      hasDbSeed: true,
      error: null,
    };
  } catch (err) {
    console.warn(
      '[SocialMediaService] Gagal membaca konfigurasi media sosial, memakai cache lokal:',
      err?.message || err
    );
    return {
      config: cached,
      source: 'cache',
      hasDbSeed: false,
      error: err?.message || 'Gagal mengambil konfigurasi media sosial.',
    };
  }
}

export async function saveSocialMediaConfig(nextConfig, meta = {}) {
  const access = await verifyMaintenanceAdminAccess();
  if (!access.authorized) {
    throw new Error(access.reason || 'Akses ditolak. Hanya ADMIN/SUPER_ADMIN yang diizinkan.');
  }

  const now = new Date().toISOString();
  const normalized = normalizeSocialMediaConfig({
    ...nextConfig,
    updatedAt: now,
    updatedBy: access.user.nama || access.user.email || 'Admin',
  });

  if (!isSupabaseConfigured || !supabase) {
    writeCachedSocialMediaConfig(normalized);
    return { config: normalized, source: 'local' };
  }

  const { error } = await supabase.from('system_config').upsert(
    {
      key: SOCIAL_MEDIA_CONFIG_KEY,
      value: normalized,
      updated_at: now,
    },
    { onConflict: 'key' }
  );

  if (error) {
    throw new Error(error.message || 'Gagal menyimpan konfigurasi media sosial ke database.');
  }

  writeCachedSocialMediaConfig(normalized);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(SOCIAL_MEDIA_UPDATED_EVENT, {
        detail: { config: normalized, action: meta.action || 'UPDATE_SOCIAL_LINKS' },
      })
    );
  }

  return { config: normalized, source: 'supabase' };
}
