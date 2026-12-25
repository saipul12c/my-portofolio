import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SocialMediaContext } from './socialMediaContextObject';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import {
  SOCIAL_MEDIA_CACHE_KEY,
  SOCIAL_MEDIA_CONFIG_KEY,
  SOCIAL_MEDIA_UPDATED_EVENT,
  fetchSocialMediaConfig,
  getActiveSocialLinks,
  getSocialLinkByPlatform,
  readCachedSocialMediaConfig,
} from '../services/socialMediaService';

const STALE_REVALIDATE_MS = 10 * 60 * 1000;

export function SocialMediaProvider({ children }) {
  const [socialConfig, setSocialConfig] = useState(() => readCachedSocialMediaConfig());
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState('cache');
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const lastFetchRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const refreshSocialMedia = useCallback(async () => {
    const result = await fetchSocialMediaConfig();
    if (!mountedRef.current) return result;
    setSocialConfig(result.config);
    setSource(result.source);
    setLastSyncedAt(new Date().toISOString());
    setLoading(false);
    lastFetchRef.current = Date.now();
    return result;
  }, []);

  useEffect(() => {
    refreshSocialMedia();
  }, [refreshSocialMedia]);

  useEffect(() => {
    const handleUpdated = () => {
      refreshSocialMedia();
    };
    const handleStorage = (event) => {
      if (event.key !== SOCIAL_MEDIA_CACHE_KEY) return;
      setSocialConfig(readCachedSocialMediaConfig());
    };
    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastFetchRef.current < STALE_REVALIDATE_MS) return;
      refreshSocialMedia();
    };

    window.addEventListener(SOCIAL_MEDIA_UPDATED_EVENT, handleUpdated);
    window.addEventListener('storage', handleStorage);
    document.addEventListener('visibilitychange', handleVisibility);

    let channel = null;
    if (isSupabaseConfigured && supabase) {
      channel = supabase
        .channel('public:system_config:social_links')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'system_config',
            filter: `key=eq.${SOCIAL_MEDIA_CONFIG_KEY}`,
          },
          (payload) => {
            if (payload?.eventType === 'DELETE') {
              try {
                localStorage.removeItem(SOCIAL_MEDIA_CACHE_KEY);
              } catch {
                // Abaikan error storage
              }
            }
            refreshSocialMedia();
          }
        )
        .subscribe();
    }

    return () => {
      window.removeEventListener(SOCIAL_MEDIA_UPDATED_EVENT, handleUpdated);
      window.removeEventListener('storage', handleStorage);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (channel && supabase) {
        supabase.removeChannel(channel);
      }
    };
  }, [refreshSocialMedia]);

  const getLinksForPlacement = useCallback(
    (placement) => getActiveSocialLinks(socialConfig, placement),
    [socialConfig]
  );

  const getLinkByPlatform = useCallback(
    (platform, placement = null) => getSocialLinkByPlatform(socialConfig, platform, placement),
    [socialConfig]
  );

  const value = useMemo(
    () => ({
      socialConfig,
      links: socialConfig.links || [],
      loading,
      source,
      lastSyncedAt,
      refreshSocialMedia,
      getLinksForPlacement,
      getLinkByPlatform,
    }),
    [socialConfig, loading, source, lastSyncedAt, refreshSocialMedia, getLinksForPlacement, getLinkByPlatform]
  );

  return (
    <SocialMediaContext.Provider value={value}>
      {children}
    </SocialMediaContext.Provider>
  );
}
