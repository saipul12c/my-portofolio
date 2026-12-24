import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useMaintenance } from '../context/useMaintenance';
import { useAuth } from '../context/useAuth';
import {
  MAINTENANCE_PAGE_CATALOG,
  isBypassMaintenancePath,
  resolveRouteMaintenance,
} from '../config/maintenanceRoutes';

const DISMISS_STORAGE_KEY = 'saipul_maintenance_notice_dismissed_sig';
const ANNOUNCEMENT_DISMISS_SESSION_MAP_KEY = 'saipul_maintenance_ann_dismissed_session_v1';
const ANNOUNCEMENT_DISMISS_LOCAL_MAP_KEY = 'saipul_maintenance_ann_dismissed_local_v1';
const UPCOMING_WINDOW_DISMISS_KEY = 'saipul_maintenance_upcoming_dismissed_sig';

function readDismissMap(storage, key) {
  try {
    const raw = storage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function writeDismissMap(storage, key, map) {
  try {
    storage.setItem(key, JSON.stringify(map));
  } catch {
    // Abaikan error storage
  }
}

function resolvePreferredLang(languageMode) {
  if (languageMode === 'en') return 'en';
  if (languageMode === 'id') return 'id';
  if (typeof navigator !== 'undefined' && String(navigator.language || '').toLowerCase().startsWith('en')) {
    return 'en';
  }
  return 'id';
}

function matchesTargetRoutes(pathname, targetRoutes) {
  if (!Array.isArray(targetRoutes) || targetRoutes.length === 0) return true;
  return targetRoutes.some((route) => {
    const normalized = String(route || '').trim();
    if (!normalized) return false;
    if (normalized === '/') return pathname === '/';
    return pathname === normalized || pathname.startsWith(`${normalized}/`);
  });
}

function isAnnouncementActiveNow(ann, pathname, nowMs) {
  if (!ann || !ann.enabled) return false;
  if (!String(ann.title || '').trim() && !String(ann.message || '').trim()) return false;
  if (ann.startAt) {
    const startMs = new Date(ann.startAt).getTime();
    if (!Number.isNaN(startMs) && nowMs < startMs) return false;
  }
  if (ann.autoExpire !== false && ann.endAt) {
    const endMs = new Date(ann.endAt).getTime();
    if (!Number.isNaN(endMs) && nowMs >= endMs) return false;
  }
  return matchesTargetRoutes(pathname, ann.targetRoutes);
}

function buildAnnouncementSignature(ann) {
  return [
    ann.id,
    ann.type,
    ann.title,
    ann.titleEn,
    ann.message,
    ann.messageEn,
    ann.targetTime,
    ann.startAt,
    ann.endAt,
    ann.ctaLabel,
    ann.ctaUrl,
    ann.dismissible === false ? '0' : '1',
  ].join('|');
}

/**
 * Hook untuk mendeteksi status Maintenance, jadwal mendatang, dan pengumuman global
 * di seluruh halaman website secara otomatis.
 */
export function useMaintenanceCheck() {
  const location = useLocation();
  const {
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
  } = useMaintenance();
  const { user } = useAuth();

  const [dismissedSignature, setDismissedSignature] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [dismissedSessionMap, setDismissedSessionMap] = useState(() =>
    readDismissMap(sessionStorage, ANNOUNCEMENT_DISMISS_SESSION_MAP_KEY)
  );
  const [dismissedLocalMap, setDismissedLocalMap] = useState(() =>
    readDismissMap(localStorage, ANNOUNCEMENT_DISMISS_LOCAL_MAP_KEY)
  );
  const [dismissedUpcomingSig, setDismissedUpcomingSig] = useState(() => {
    try {
      return sessionStorage.getItem(UPCOMING_WINDOW_DISMISS_KEY) || '';
    } catch {
      return '';
    }
  });
  const [recoveredInfo, setRecoveredInfo] = useState(null);
  const [isChecking, setIsChecking] = useState(false);

  const allowedBypassRoles = useMemo(() => {
    const list = Array.isArray(config?.bypassRoles) ? config.bypassRoles : ['ADMIN', 'SUPER_ADMIN'];
    return new Set(list.map((r) => String(r || '').toUpperCase()));
  }, [config?.bypassRoles]);

  const isBypassUser = Boolean(
    user && allowedBypassRoles.has(String(user.role || '').toUpperCase())
  );

  // Kumpulkan seluruh halaman yang sedang berstatus Maintenance saat ini (termasuk jadwal aktif)
  const activeMaintenancePages = useMemo(() => {
    const pageOverrides = scheduleState?.effectivePageOverrides || config?.pageOverrides || {};
    const pageConfigs = config?.pageConfigs || {};
    const pageNotes = config?.pageNotes || {};
    const customPaths = Array.isArray(config?.customPaths) ? config.customPaths : [];

    const catalogItems = MAINTENANCE_PAGE_CATALOG.filter(
      (entry) => pageOverrides[entry.key] === true
    ).map((entry) => {
      const custom = pageConfigs[entry.key] || {};
      const def = entry.defaultMaintenance || {};
      return {
        key: entry.key,
        label: entry.label,
        category: entry.category,
        badge: custom.badge || def.badge || 'Dalam Perawatan',
        title: custom.title || def.title || `${entry.label} Sedang Dalam Perawatan`,
        description:
          custom.description || pageNotes[entry.key] || def.description || config.description,
        targetTime:
          custom.targetTime || scheduleState?.activeWindow?.endAt || config.targetTime || '',
      };
    });

    const customItems = customPaths
      .filter((p) => pageOverrides[p] === true)
      .map((p) => {
        const custom = pageConfigs[p] || {};
        return {
          key: p,
          label: p,
          category: 'Kustom',
          badge: custom.badge || 'Dalam Perawatan',
          title: custom.title || `Halaman ${p} Sedang Dalam Perawatan`,
          description: custom.description || pageNotes[p] || config.description,
          targetTime:
            custom.targetTime || scheduleState?.activeWindow?.endAt || config.targetTime || '',
        };
      });

    return [...catalogItems, ...customItems];
  }, [config, scheduleState]);

  const currentResolution = useMemo(
    () => resolveRouteMaintenance(location.pathname, config, nowMs),
    [location.pathname, config, nowMs]
  );

  const isBypassPath = isBypassMaintenancePath(location.pathname);

  const hasValidBypass = Boolean(
    !isPreviewMode &&
      ((config?.allowAdminBypass !== false && isBypassUser) || bypassTokenInfo)
  );

  // Apakah layar saat ini sudah digantikan penuh oleh Maintenance.jsx
  const isCurrentScreenBlocked = Boolean(
    currentResolution.isUnderMaintenance && !hasValidBypass
  );

  const isGlobalMaintenance = Boolean(scheduleState?.effectiveGlobalEnabled);

  const hasAnyMaintenance = Boolean(
    isGlobalMaintenance ||
      activeMaintenancePages.length > 0 ||
      liveChatMaintenance ||
      config?.helpButtonMaintenance ||
      config?.chatbotEnabled === false
  );

  const upcomingWindow = scheduleState?.upcomingWindow || null;
  const preferredLang = useMemo(
    () => resolvePreferredLang(config?.languageMode),
    [config?.languageMode]
  );

  // Kumpulkan semua pengumuman aktif dari daftar `announcements` (dengan fallback ke `announcement` lama)
  const activeAnnouncements = useMemo(() => {
    const rawList = Array.isArray(config?.announcements) && config.announcements.length > 0
      ? config.announcements
      : config?.announcement?.enabled
        ? [{ id: 'ann-legacy', ...config.announcement }]
        : [];
    const currentNow = nowMs || Date.now();
    return rawList
      .filter((ann) => isAnnouncementActiveNow(ann, location.pathname, currentNow))
      .map((ann) => {
        const useEn = preferredLang === 'en';
        const signature = buildAnnouncementSignature(ann);
        const scope = ann.dismissScope === 'local' ? 'local' : 'session';
        const isDismissed =
          ann.dismissible !== false &&
          (scope === 'local'
            ? dismissedLocalMap[ann.id] === signature
            : dismissedSessionMap[ann.id] === signature);
        return {
          ...ann,
          signature,
          isDismissed,
          displayTitle: (useEn && ann.titleEn?.trim()) || ann.title,
          displayMessage: (useEn && ann.messageEn?.trim()) || ann.message,
          displayCtaLabel: (useEn && ann.ctaLabelEn?.trim()) || ann.ctaLabel,
        };
      });
  }, [
    config?.announcements,
    config?.announcement,
    location.pathname,
    nowMs,
    preferredLang,
    dismissedLocalMap,
    dismissedSessionMap,
  ]);

  const announcement = activeAnnouncements[0] || null;

  // Tanda tangan unik status maintenance saat ini; bila berubah, notifikasi muncul ulang
  const statusSignature = useMemo(() => {
    if (!hasAnyMaintenance) return '';
    return JSON.stringify({
      v: config?.configVersion || 1,
      g: isGlobalMaintenance,
      p: activeMaintenancePages.map((p) => p.key).sort(),
      l: Boolean(liveChatMaintenance),
      h: Boolean(config?.helpButtonMaintenance),
      cb: config?.chatbotEnabled !== false,
      t: scheduleState?.activeWindow?.endAt || config?.targetTime || '',
    });
  }, [
    hasAnyMaintenance,
    config?.configVersion,
    config?.helpButtonMaintenance,
    config?.chatbotEnabled,
    config?.targetTime,
    scheduleState?.activeWindow?.endAt,
    isGlobalMaintenance,
    activeMaintenancePages,
    liveChatMaintenance,
  ]);

  // Tidak lagi menyertakan configVersion agar perubahan konfigurasi lain
  // tidak memunculkan kembali jadwal yang sudah ditutup pengunjung.
  const upcomingWindowSignature = useMemo(() => {
    if (!upcomingWindow) return '';
    return `${upcomingWindow.id}|${upcomingWindow.startAt}|${upcomingWindow.endAt || ''}`;
  }, [upcomingWindow]);

  // Deteksi pemulihan otomatis (ketika sebelumnya ada maintenance lalu kembali online)
  const prevHasMaintenanceRef = useRef(false);
  const prevPageCountRef = useRef(0);

  useEffect(() => {
    if (loading) return;

    if (prevHasMaintenanceRef.current && !hasAnyMaintenance) {
      setRecoveredInfo({
        message:
          config?.recoveryMessage ||
          'Semua halaman dan layanan telah selesai perawatan dan kembali normal.',
        recoveredAt: new Date().toISOString(),
      });
    } else if (
      prevPageCountRef.current > 0 &&
      activeMaintenancePages.length < prevPageCountRef.current &&
      hasAnyMaintenance
    ) {
      setRecoveredInfo({
        message: 'Sebagian halaman telah selesai perawatan dan kembali online.',
        recoveredAt: new Date().toISOString(),
      });
    }

    prevHasMaintenanceRef.current = hasAnyMaintenance;
    prevPageCountRef.current = activeMaintenancePages.length;
  }, [loading, hasAnyMaintenance, activeMaintenancePages.length, config?.recoveryMessage]);

  useEffect(() => {
    if (!recoveredInfo) return undefined;
    const timer = setTimeout(() => setRecoveredInfo(null), 7000);
    return () => clearTimeout(timer);
  }, [recoveredInfo]);

  const dismissNotice = useCallback(() => {
    if (!statusSignature) return;
    try {
      sessionStorage.setItem(DISMISS_STORAGE_KEY, statusSignature);
    } catch {
      // Abaikan error storage
    }
    setDismissedSignature(statusSignature);
  }, [statusSignature]);

  const dismissAnnouncement = useCallback(
    (announcementId) => {
      const targets = announcementId
        ? activeAnnouncements.filter((a) => a.id === announcementId && a.dismissible !== false)
        : activeAnnouncements.filter((a) => a.dismissible !== false);
      if (targets.length === 0) return;

      const nextSession = { ...dismissedSessionMap };
      const nextLocal = { ...dismissedLocalMap };
      let touchedSession = false;
      let touchedLocal = false;

      for (const item of targets) {
        if (item.dismissScope === 'local') {
          nextLocal[item.id] = item.signature;
          touchedLocal = true;
        } else {
          nextSession[item.id] = item.signature;
          touchedSession = true;
        }
      }

      if (touchedSession) {
        writeDismissMap(sessionStorage, ANNOUNCEMENT_DISMISS_SESSION_MAP_KEY, nextSession);
        setDismissedSessionMap(nextSession);
      }
      if (touchedLocal) {
        writeDismissMap(localStorage, ANNOUNCEMENT_DISMISS_LOCAL_MAP_KEY, nextLocal);
        setDismissedLocalMap(nextLocal);
      }
    },
    [activeAnnouncements, dismissedLocalMap, dismissedSessionMap]
  );

  const dismissUpcomingWindow = useCallback(() => {
    if (!upcomingWindowSignature) return;
    try {
      sessionStorage.setItem(UPCOMING_WINDOW_DISMISS_KEY, upcomingWindowSignature);
    } catch {
      // Abaikan error storage
    }
    setDismissedUpcomingSig(upcomingWindowSignature);
  }, [upcomingWindowSignature]);

  const dismissRecovered = useCallback(() => {
    setRecoveredInfo(null);
  }, []);

  const checkMaintenanceNow = useCallback(async () => {
    setIsChecking(true);
    try {
      await refreshMaintenance();
    } finally {
      setIsChecking(false);
    }
  }, [refreshMaintenance]);

  const shouldShowNotification = Boolean(
    hasAnyMaintenance &&
      !isBypassPath &&
      !isCurrentScreenBlocked &&
      statusSignature !== dismissedSignature
  );

  const visibleAnnouncements = useMemo(
    () =>
      !isBypassPath && !isCurrentScreenBlocked
        ? activeAnnouncements.filter((a) => !a.isDismissed)
        : [],
    [activeAnnouncements, isBypassPath, isCurrentScreenBlocked]
  );

  const shouldShowUpcomingWindow = Boolean(
    upcomingWindow &&
      !isBypassPath &&
      !isCurrentScreenBlocked &&
      upcomingWindowSignature !== dismissedUpcomingSig
  );

  const shouldShowAnnouncement = visibleAnnouncements.length > 0;

  return {
    loading,
    isChecking,
    config,
    scheduleState,
    syncSource,
    realtimeStatus,
    lastSyncedAt,
    isGlobalMaintenance,
    activeMaintenancePages,
    liveChatMaintenance: Boolean(liveChatMaintenance),
    helpButtonMaintenance: Boolean(config?.helpButtonMaintenance),
    chatbotDisabled: config?.chatbotEnabled === false,
    upcomingWindow,
    announcement,
    activeAnnouncements,
    visibleAnnouncements,
    hasAnyMaintenance,
    shouldShowNotification,
    shouldShowAnnouncement,
    shouldShowUpcomingWindow,
    recoveredInfo,
    currentResolution,
    dismissNotice,
    dismissAnnouncement,
    dismissUpcomingWindow,
    dismissRecovered,
    checkMaintenanceNow,
  };
}
