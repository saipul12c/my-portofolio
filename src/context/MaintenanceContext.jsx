import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import { MaintenanceContext } from './maintenanceContextObject';
import {
  BYPASS_SESSION_KEY,
  CACHE_STORAGE_KEY,
  DEFAULT_MAINTENANCE_CONFIG,
  EMERGENCY_BROADCAST_CHANNEL,
  LIVE_MAINTENANCE_KEY,
  SITE_MAINTENANCE_KEY,
  fetchMaintenanceState,
  normalizeMaintenanceConfig,
  readCachedMaintenanceState,
  recordBypassTokenUsage,
  verifyBypassTokenAgainstConfig,
  writeCachedMaintenanceState,
} from '../services/maintenanceService';
import {
  MAINTENANCE_PAGE_CATALOG,
  computeEffectiveScheduleState,
} from '../config/maintenanceRoutes';
import { setMaintenanceStatusData } from '../utils/ai/kbRuntimeState';
import { tryConsumeBypassTokenServer, recordAnalyticsEvent } from '../services/maintenanceEnterpriseService';

export function MaintenanceProvider({ children }) {
  const initialCache = useRef(readCachedMaintenanceState());
  const [config, setConfig] = useState(initialCache.current.config);
  const [liveChatMaintenance, setLiveChatMaintenance] = useState(initialCache.current.liveChatMaintenance);
  const [loading, setLoading] = useState(true);
  const [syncSource, setSyncSource] = useState('cache');
  const [realtimeStatus, setRealtimeStatus] = useState('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [bypassTokenInfo, setBypassTokenInfo] = useState(null);
  const [emergencyBroadcast, setEmergencyBroadcast] = useState(null);
  const [liveVisitors, setLiveVisitors] = useState({
    totalCount: 0,
    publicCount: 0,
    adminCount: 0,
    routeCounts: [],
    updatedAt: null,
  });

  const location = useLocation();
  const configRef = useRef(config);
  const liveRef = useRef(liveChatMaintenance);
  const presenceChannelRef = useRef(null);
  const visitorIdRef = useRef('');

  if (typeof window !== 'undefined' && !visitorIdRef.current) {
    try {
      const existing = sessionStorage.getItem('saipul_visitor_presence_id_v1');
      if (existing) {
        visitorIdRef.current = existing;
      } else {
        const gen =
          window.crypto?.randomUUID?.() ||
          `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        sessionStorage.setItem('saipul_visitor_presence_id_v1', gen);
        visitorIdRef.current = gen;
      }
    } catch {
      visitorIdRef.current = `v-${Date.now().toString(36)}`;
    }
  }

  const scheduleState = useMemo(
    () => computeEffectiveScheduleState(config, nowMs),
    [config, nowMs]
  );

  // Perbarui jam internal tiap 10 detik saat ada jadwal/window aktif atau mendatang
  useEffect(() => {
    const hasPendingSchedule = Boolean(
      config?.autoSchedule?.autoActivate ||
        config?.autoSchedule?.autoExpire ||
        (Array.isArray(config?.scheduledWindows) && config.scheduledWindows.length > 0)
    );
    if (!hasPendingSchedule) return undefined;

    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 10000);
    return () => clearInterval(timer);
  }, [config?.autoSchedule?.autoActivate, config?.autoSchedule?.autoExpire, config?.scheduledWindows]);

  // Verifikasi secret bypass token dari URL (?bypass=... / ?preview_token=...) atau sessionStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let active = true;

    const checkToken = async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const urlToken = params.get('bypass') || params.get('preview_token') || '';
        const storedToken = sessionStorage.getItem(BYPASS_SESSION_KEY) || '';
        const candidate = urlToken || storedToken;

        if (!candidate) {
          if (active) setBypassTokenInfo(null);
          return;
        }

        const res = await verifyBypassTokenAgainstConfig(candidate, config, location.pathname);
        if (!active) return;

        if (res.valid) {
          // Token berkuota: konsumsi satu penggunaan di server SEBELUM akses
          // diberikan (sekali per presentasi URL). Konsumsi server sudah
          // mencatatkan pemakaian, jadi recordBypassTokenUsage dilewati
          // pada jalur ini agar tidak terhitung ganda.
          if (urlToken && res.tokenEntry?.maxUses) {
            const consume = await tryConsumeBypassTokenServer(res.tokenEntry.id, res.tokenEntry.maxUses);
            if (!active) return;
            if (!consume.allowed) {
              sessionStorage.removeItem(BYPASS_SESSION_KEY);
              setBypassTokenInfo(null);
              return;
            }
          } else if (urlToken && res.tokenEntry?.id) {
            recordBypassTokenUsage(res.tokenEntry.id);
          }
          sessionStorage.setItem(BYPASS_SESSION_KEY, candidate);
          setBypassTokenInfo(res.tokenEntry);
          if (urlToken) {
            params.delete('bypass');
            params.delete('preview_token');
            const qs = params.toString();
            const cleanUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
            window.history.replaceState({}, '', cleanUrl);
          }
        } else {
          if (urlToken) {
            sessionStorage.removeItem(BYPASS_SESSION_KEY);
          }
          setBypassTokenInfo(null);
        }
      } catch {
        if (active) setBypassTokenInfo(null);
      }
    };

    checkToken();
    return () => {
      active = false;
    };
  }, [config, location.pathname]);

  // Catat kunjungan halaman ke analitik server (sekali per pathname per sesi).
  const lastAnalyticsViewRef = useRef('');
  useEffect(() => {
    const path = location.pathname || '/';
    if (lastAnalyticsViewRef.current === path) return;
    lastAnalyticsViewRef.current = path;
    recordAnalyticsEvent(path, 'view');
  }, [location.pathname]);

  const clearBypassToken = useCallback(() => {
    try {
      sessionStorage.removeItem(BYPASS_SESSION_KEY);
    } catch {
      // Abaikan error storage
    }
    setBypassTokenInfo(null);
  }, []);

  useEffect(() => {
    configRef.current = config;
    const overrides = scheduleState.effectivePageOverrides || {};
    const activePages = [
      ...MAINTENANCE_PAGE_CATALOG.filter((p) => overrides[p.key] === true).map((p) => ({
        key: p.key,
        label: p.label,
        badge: config?.pageConfigs?.[p.key]?.badge || p.defaultMaintenance?.badge || 'Dalam Perawatan',
      })),
      ...(Array.isArray(config?.customPaths) ? config.customPaths : [])
        .filter((p) => overrides[p] === true)
        .map((p) => ({
          key: p,
          label: p,
          badge: config?.pageConfigs?.[p]?.badge || 'Dalam Perawatan',
        })),
    ];
    const isUnderMaintenance = Boolean(
      scheduleState.effectiveGlobalEnabled ||
        activePages.length > 0 ||
        liveChatMaintenance ||
        config?.helpButtonMaintenance
    );
    setMaintenanceStatusData({
      isUnderMaintenance,
      globalEnabled: Boolean(scheduleState.effectiveGlobalEnabled),
      activePages,
      liveChatMaintenance: Boolean(liveChatMaintenance),
      helpButtonMaintenance: Boolean(config?.helpButtonMaintenance),
      chatbotEnabled: config?.chatbotEnabled !== false,
      readOnlyControls: config?.readOnlyControls || {},
      title: config?.title || '',
      description: config?.description || '',
      targetTime: scheduleState.activeWindow?.endAt || config?.targetTime || '',
    });
  }, [config, liveChatMaintenance, scheduleState]);

  useEffect(() => {
    liveRef.current = liveChatMaintenance;
  }, [liveChatMaintenance]);

  const refreshMaintenance = useCallback(async () => {
    const result = await fetchMaintenanceState();
    setConfig(result.config);
    setLiveChatMaintenance(result.liveChatMaintenance);
    setSyncSource(result.source);
    setLastSyncedAt(new Date().toISOString());
    setNowMs(Date.now());
    setLoading(false);
    return result;
  }, []);

  useEffect(() => {
    refreshMaintenance();

    const handleLocalUpdate = (event) => {
      const detail = event?.detail;
      if (detail?.config) {
        const nextCfg = normalizeMaintenanceConfig(detail.config);
        setConfig(nextCfg);
        writeCachedMaintenanceState(nextCfg, liveRef.current);
      }
      if (typeof detail?.liveChatMaintenance === 'boolean') {
        setLiveChatMaintenance(detail.liveChatMaintenance);
        writeCachedMaintenanceState(configRef.current, detail.liveChatMaintenance);
      }
      setNowMs(Date.now());
      setLastSyncedAt(new Date().toISOString());
    };

    const handleStorage = (event) => {
      if (event.key === CACHE_STORAGE_KEY && event.newValue) {
        const next = readCachedMaintenanceState();
        setConfig(next.config);
        setLiveChatMaintenance(next.liveChatMaintenance);
        setNowMs(Date.now());
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        setNowMs(Date.now());
        refreshMaintenance();
      }
    };

    window.addEventListener('saipul_maintenance_updated', handleLocalUpdate);
    window.addEventListener('storage', handleStorage);
    document.addEventListener('visibilitychange', handleVisibility);

    const pollTimer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        refreshMaintenance();
      }
    }, 60000);

    let channel = null;
    if (isSupabaseConfigured && supabase) {
      channel = supabase
        .channel('public:system_config:maintenance')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'system_config' },
          (payload) => {
            const row = payload?.new || payload?.old;
            if (!row?.key) return;

            if (row.key === SITE_MAINTENANCE_KEY) {
              const nextCfg =
                payload.eventType === 'DELETE'
                  ? DEFAULT_MAINTENANCE_CONFIG
                  : normalizeMaintenanceConfig(row.value);
              setConfig(nextCfg);
              setSyncSource('supabase');
              setNowMs(Date.now());
              setLastSyncedAt(new Date().toISOString());
              writeCachedMaintenanceState(nextCfg, liveRef.current);
            }

            if (row.key === LIVE_MAINTENANCE_KEY) {
              const nextLive = payload.eventType === 'DELETE' ? false : Boolean(row.value);
              setLiveChatMaintenance(nextLive);
              setSyncSource('supabase');
              setNowMs(Date.now());
              setLastSyncedAt(new Date().toISOString());
              writeCachedMaintenanceState(configRef.current, nextLive);
            }
          }
        )
        .subscribe((status) => {
          setRealtimeStatus(status);
        });
    }

    return () => {
      window.removeEventListener('saipul_maintenance_updated', handleLocalUpdate);
      window.removeEventListener('storage', handleStorage);
      document.removeEventListener('visibilitychange', handleVisibility);
      clearInterval(pollTimer);
      if (channel && supabase) {
        supabase.removeChannel(channel);
      }
    };
  }, [refreshMaintenance]);

  // Pelacakan pengunjung aktif real-time via Supabase Presence (untuk pantauan admin)
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || typeof window === 'undefined') return undefined;

    const visitorId = visitorIdRef.current || `v-${Date.now().toString(36)}`;
    const presenceChannel = supabase.channel('site:visitors:presence', {
      config: {
        presence: { key: visitorId },
      },
    });
    presenceChannelRef.current = presenceChannel;

    const buildPayload = (pathname) => ({
      path: pathname || '/',
      isAdminArea: String(pathname || '').toLowerCase().startsWith('/internal/ctrl-m9x'),
      device: window.innerWidth < 768 ? 'mobile' : 'desktop',
      updatedAt: new Date().toISOString(),
    });

    const syncPresence = () => {
      try {
        const state = presenceChannel.presenceState() || {};
        const routeMap = new Map();
        let totalCount = 0;
        let publicCount = 0;
        let adminCount = 0;

        Object.values(state).forEach((entries) => {
          if (!Array.isArray(entries) || entries.length === 0) return;
          const latest = entries[entries.length - 1] || {};
          totalCount += 1;
          if (latest.isAdminArea) {
            adminCount += 1;
          } else {
            publicCount += 1;
            const p = latest.path || '/';
            routeMap.set(p, (routeMap.get(p) || 0) + 1);
          }
        });

        const routeCounts = Array.from(routeMap.entries())
          .map(([path, count]) => ({ path, count }))
          .sort((a, b) => b.count - a.count);

        setLiveVisitors({
          totalCount,
          publicCount,
          adminCount,
          routeCounts,
          updatedAt: new Date().toISOString(),
        });
      } catch {
        // Abaikan error sync presence
      }
    };

    presenceChannel
      .on('presence', { event: 'sync' }, syncPresence)
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          try {
            await presenceChannel.track(buildPayload(window.location.pathname));
          } catch {
            // Abaikan error track awal
          }
        }
      });

    return () => {
      presenceChannelRef.current = null;
      presenceChannel.untrack().catch(() => {});
      supabase.removeChannel(presenceChannel);
    };
  }, []);

  useEffect(() => {
    const ch = presenceChannelRef.current;
    if (!ch || ch.state !== 'joined' || typeof window === 'undefined') return;
    ch.track({
      path: location.pathname || '/',
      isAdminArea: String(location.pathname || '').toLowerCase().startsWith('/internal/ctrl-m9x'),
      device: window.innerWidth < 768 ? 'mobile' : 'desktop',
      updatedAt: new Date().toISOString(),
    }).catch(() => {});
  }, [location.pathname]);

  // Dengarkan siaran toast darurat real-time (Supabase Broadcast + fallback window event)
  useEffect(() => {
    let autoHideTimer = null;
    const handlePayload = (payload) => {
      if (!payload || !payload.message) return;
      setEmergencyBroadcast(payload);
      if (autoHideTimer) clearTimeout(autoHideTimer);
      const ms = Math.max(5, Number(payload.durationSec) || 12) * 1000;
      autoHideTimer = setTimeout(() => {
        setEmergencyBroadcast(null);
      }, ms);
    };

    const onLocalBroadcast = (e) => handlePayload(e?.detail);
    if (typeof window !== 'undefined') {
      window.addEventListener('saipul_emergency_broadcast', onLocalBroadcast);
    }

    let bcChannel = null;
    if (isSupabaseConfigured && supabase) {
      bcChannel = supabase
        .channel(EMERGENCY_BROADCAST_CHANNEL)
        .on('broadcast', { event: 'emergency_toast' }, ({ payload }) => {
          handlePayload(payload);
        })
        .subscribe();
    }

    return () => {
      if (autoHideTimer) clearTimeout(autoHideTimer);
      if (typeof window !== 'undefined') {
        window.removeEventListener('saipul_emergency_broadcast', onLocalBroadcast);
      }
      if (bcChannel && supabase) {
        supabase.removeChannel(bcChannel).catch(() => {});
      }
    };
  }, []);

  const dismissEmergencyBroadcast = useCallback(() => {
    setEmergencyBroadcast(null);
  }, []);

  // Value di-memoize: sebelumnya objek inline baru setiap render provider
  // (termasuk dari presence-sync yang sering), memicu re-render semua
  // consumer global (MaintenanceGuard, LaunchGuard, HelpButton, dll.)
  // di tengah perpindahan halaman.
  const contextValue = useMemo(
    () => ({
      config,
      scheduleState,
      nowMs,
      liveChatMaintenance,
      loading,
      syncSource,
      realtimeStatus,
      lastSyncedAt,
      refreshMaintenance,
      isPreviewMode,
      setPreviewMode: setIsPreviewMode,
      bypassTokenInfo,
      clearBypassToken,
      liveVisitors,
      emergencyBroadcast,
      dismissEmergencyBroadcast,
    }),
    [
      config,
      scheduleState,
      nowMs,
      liveChatMaintenance,
      loading,
      syncSource,
      realtimeStatus,
      lastSyncedAt,
      refreshMaintenance,
      isPreviewMode,
      bypassTokenInfo,
      clearBypassToken,
      liveVisitors,
      emergencyBroadcast,
      dismissEmergencyBroadcast,
    ]
  );

  return (
    <MaintenanceContext.Provider value={contextValue}>
      {children}
    </MaintenanceContext.Provider>
  );
}
