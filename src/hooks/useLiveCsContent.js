import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import {
  LIVE_CS_CACHE_STORAGE_KEY,
  LIVE_CS_CONFIG_KEY,
  LIVE_CS_UPDATED_EVENT,
  fetchLiveCsConfig,
  normalizeLiveCsConfig,
  readCachedLiveCsConfig,
} from '../services/liveCsContentService';

/**
 * Memuat konten dinamis satu halaman /live-cs/*.
 * Render pertama selalu memakai cache/default (tanpa menunggu jaringan),
 * lalu diperbarui dari Supabase + Realtime system_config & event lokal.
 */
export function useLiveCsContent(pageKey) {
  const [config, setConfig] = useState(() => readCachedLiveCsConfig());
  const [source, setSource] = useState('cache');
  const [loading, setLoading] = useState(true);
  const mountedRef = useRef(true);

  const refresh = useCallback(async () => {
    const result = await fetchLiveCsConfig();
    if (!mountedRef.current) return result;
    setConfig(result.config);
    setSource(result.source);
    setLoading(false);
    return result;
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    refresh();
    return () => {
      mountedRef.current = false;
    };
  }, [refresh]);

  useEffect(() => {
    const handleUpdated = (event) => {
      if (event?.detail?.config) setConfig(normalizeLiveCsConfig(event.detail.config));
      else refresh();
    };
    const handleStorage = (event) => {
      if (event.key !== LIVE_CS_CACHE_STORAGE_KEY) return;
      setConfig(readCachedLiveCsConfig());
    };
    window.addEventListener(LIVE_CS_UPDATED_EVENT, handleUpdated);
    window.addEventListener('storage', handleStorage);

    let channel = null;
    if (isSupabaseConfigured && supabase) {
      channel = supabase
        .channel('public:system_config:live_cs_content')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'system_config', filter: `key=eq.${LIVE_CS_CONFIG_KEY}` },
          refresh
        )
        .subscribe();
    }
    return () => {
      window.removeEventListener(LIVE_CS_UPDATED_EVENT, handleUpdated);
      window.removeEventListener('storage', handleStorage);
      if (channel && supabase) supabase.removeChannel(channel);
    };
  }, [refresh]);

  return { config, pageConfig: config[pageKey] || {}, source, loading, refreshLiveCs: refresh };
}
