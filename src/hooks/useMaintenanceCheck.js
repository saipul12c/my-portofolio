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
const ANNOUNCEMENT_DISMISS_KEY = 'saipul_maintenance_announcement_dismissed_sig';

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
  const [dismissedAnnouncementSig, setDismissedAnnouncementSig] = useState(() => {
    try {
      return sessionStorage.getItem(ANNOUNCEMENT_DISMISS_KEY) || '';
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
  const announcement = config?.announcement?.enabled ? config.announcement : null;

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

  const announcementSignature = useMemo(() => {
    if (!announcement && !upcomingWindow) return '';
    return JSON.stringify({
      v: config?.configVersion || 1,
      ann: announcement
        ? `${announcement.type}|${announcement.title}|${announcement.message}|${announcement.targetTime}`
        : null,
      up: upcomingWindow ? `${upcomingWindow.id}|${upcomingWindow.startAt}` : null,
    });
  }, [announcement, upcomingWindow, config?.configVersion]);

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

  const dismissAnnouncement = useCallback(() => {
    if (!announcementSignature) return;
    try {
      sessionStorage.setItem(ANNOUNCEMENT_DISMISS_KEY, announcementSignature);
    } catch {
      // Abaikan error storage
    }
    setDismissedAnnouncementSig(announcementSignature);
  }, [announcementSignature]);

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

  const shouldShowAnnouncement = Boolean(
    (announcement || upcomingWindow) &&
      !isBypassPath &&
      !isCurrentScreenBlocked &&
      announcementSignature !== dismissedAnnouncementSig
  );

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
    hasAnyMaintenance,
    shouldShowNotification,
    shouldShowAnnouncement,
    recoveredInfo,
    currentResolution,
    dismissNotice,
    dismissAnnouncement,
    dismissRecovered,
    checkMaintenanceNow,
  };
}
