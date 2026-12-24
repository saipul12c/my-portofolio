import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdsContext } from './adsContextObject';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import {
  ADS_CACHE_STORAGE_KEY,
  ADS_CONFIG_KEY,
  ADS_UPDATED_EVENT,
  fetchAdsConfig,
  readCachedAdsConfig,
} from '../services/adsService';

const STALE_REVALIDATE_MS = 10 * 60 * 1000;

export function AdsProvider({ children }) {
  const [adsConfig, setAdsConfig] = useState(() => readCachedAdsConfig());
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

  const refreshAds = useCallback(async () => {
    const result = await fetchAdsConfig();
    if (!mountedRef.current) return result;
    setAdsConfig(result.config);
    setSource(result.source);
    setLastSyncedAt(new Date().toISOString());
    setLoading(false);
    lastFetchRef.current = Date.now();
    return result;
  }, []);

  useEffect(() => {
    refreshAds();
  }, [refreshAds]);

  useEffect(() => {
    const handleUpdated = () => {
      refreshAds();
    };
    const handleStorage = (event) => {
      if (event.key !== ADS_CACHE_STORAGE_KEY) return;
      setAdsConfig(readCachedAdsConfig());
    };
    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastFetchRef.current < STALE_REVALIDATE_MS) return;
      refreshAds();
    };

    window.addEventListener(ADS_UPDATED_EVENT, handleUpdated);
    window.addEventListener('storage', handleStorage);
    document.addEventListener('visibilitychange', handleVisibility);

    let channel = null;
    if (isSupabaseConfigured && supabase) {
      channel = supabase
        .channel('public:system_config:ads')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'system_config', filter: `key=eq.${ADS_CONFIG_KEY}` },
          (payload) => {
            if (payload?.eventType === 'DELETE') {
              try {
                localStorage.removeItem(ADS_CACHE_STORAGE_KEY);
              } catch {
                // Abaikan error storage
              }
            }
            refreshAds();
          }
        )
        .subscribe();
    }

    return () => {
      window.removeEventListener(ADS_UPDATED_EVENT, handleUpdated);
      window.removeEventListener('storage', handleStorage);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (channel && supabase) {
        supabase.removeChannel(channel);
      }
    };
  }, [refreshAds]);

  const value = useMemo(
    () => ({ adsConfig, loading, source, lastSyncedAt, refreshAds }),
    [adsConfig, loading, source, lastSyncedAt, refreshAds]
  );

  return <AdsContext.Provider value={value}>{children}</AdsContext.Provider>;
}
