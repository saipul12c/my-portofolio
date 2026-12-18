import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet';
import {
  Wrench,
  Globe,
  Layers,
  Palette,
  Eye,
  Database,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Shield,
  MessageSquare,
  HelpCircle,
  ExternalLink,
  RefreshCw,
  Monitor,
  Smartphone,
  Power,
  CalendarClock,
  KeyRound,
  Bot,
  Lock,
  Play,
  Activity,
  Sparkles,
  Users,
  Megaphone,
  Rocket,
  Plus,
  Trash2,
  BellRing,
  Radio,
  Command,
  Search,
  Send,
  LayoutGrid,
  ChevronDown,
  X,
  Mail,
  Pencil,
  Tablet,
} from 'lucide-react';
import { supabase } from '../../../lib/supabaseClient';
import { useMaintenance } from '../../../context/useMaintenance';
import {
  MAINTENANCE_ADMIN_LOGIN_PATH,
  MAINTENANCE_PAGE_CATALOG,
  SYSTEM_STATUS_PATH,
} from '../../../config/maintenanceRoutes';
import { MAINTENANCE_PLAYBOOKS } from '../../../config/maintenancePresets';
import {
  DEFAULT_WEBHOOK_CONFIG,
  broadcastEmergencyToast,
  fetchMaintenanceLogs,
  fetchMaintenanceWebhookConfig,
  normalizeMaintenanceConfig,
  pruneMaintenanceLogs,
  rollbackMaintenanceFromSnapshot,
  saveLiveChatMaintenance,
  saveMaintenanceConfig,
  saveMaintenanceWebhookConfig,
  sendMaintenanceWebhookNotification,
  verifyMaintenanceAdminAccess,
} from '../../../services/maintenanceService';
import PagesControlTab from './components/PagesControlTab';
import AppearanceTab from './components/AppearanceTab';
import LogsDatabaseTab from './components/LogsDatabaseTab';
import ScheduleAnnouncementTab from './components/ScheduleAnnouncementTab';
import AccessBypassTab from './components/AccessBypassTab';
import ConfirmActionModal from './components/ConfirmActionModal';
import NotificationPreviewPanel from './components/NotificationPreviewPanel';
import ContactMessagesTab from './components/ContactMessagesTab';

const Maintenance = lazy(() => import('../../errors/Maintenance'));

function stableStringify(obj) {
  if (obj === null || typeof obj !== 'object') return JSON.stringify(obj);
  if (Array.isArray(obj)) return `[${obj.map(stableStringify).join(',')}]`;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(',')}}`;
}

const TABS = [
  { id: 'overview', label: 'Kontrol Global', icon: Globe },
  { id: 'pages', label: 'Per Halaman', icon: Layers },
  { id: 'schedule', label: 'Jadwal & Pengumuman', icon: CalendarClock },
  { id: 'access', label: 'Akses & Bypass', icon: KeyRound },
  { id: 'appearance', label: 'Tampilan & Pesan', icon: Palette },
  { id: 'preview', label: 'Live Preview', icon: Eye },
  { id: 'contacts', label: 'Pesan Kontak', icon: Mail },
  { id: 'database', label: 'Database & Riwayat', icon: Database },
];

export default function MaintenanceDashboard({ adminUser }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    config,
    scheduleState,
    liveChatMaintenance,
    syncSource,
    realtimeStatus,
    lastSyncedAt,
    liveVisitors,
    refreshMaintenance,
    setPreviewMode,
  } = useMaintenance();

  const validTabIds = useMemo(() => new Set(TABS.map((t) => t.id)), []);
  const initialTab = searchParams.get('tab');
  const [activeTab, setActiveTabState] = useState(() =>
    initialTab && validTabIds.has(initialTab) ? initialTab : 'overview'
  );
  const setActiveTab = useCallback(
    (nextTab) => {
      setActiveTabState(nextTab);
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (nextTab === 'overview') next.delete('tab');
          else next.set('tab', nextTab);
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );
  const [unrepliedContactsCount, setUnrepliedContactsCount] = useState(0);
  const [draftConfig, setDraftConfig] = useState(() => normalizeMaintenanceConfig(config));
  const [remoteUpdatePending, setRemoteUpdatePending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  // Webhook privat
  const [webhookConfig, setWebhookConfig] = useState(DEFAULT_WEBHOOK_CONFIG);
  const [webhookSource, setWebhookSource] = useState('local');
  const [webhookTableMissing, setWebhookTableMissing] = useState(false);

  // Custom Playbook Builder
  const [showPlaybookForm, setShowPlaybookForm] = useState(false);
  const [editingPlaybookId, setEditingPlaybookId] = useState(null);
  const [newPlaybook, setNewPlaybook] = useState({
    label: '',
    badge: 'Kustom',
    description: '',
    severity: 'info',
  });

  // Logs & pagination
  const [logs, setLogs] = useState([]);
  const [logsLimit, setLogsLimit] = useState(50);
  const [hasMoreLogs, setHasMoreLogs] = useState(false);
  const [logsTableMissing, setLogsTableMissing] = useState(false);
  const [loadingLogs, setLoadingLogs] = useState(false);

  // Preview states
  const [previewModeType, setPreviewModeType] = useState('screen'); // 'screen' | 'notification'
  const [previewRouteKey, setPreviewRouteKey] = useState('__global__');
  const [previewPageOverride, setPreviewPageOverride] = useState(null);
  const [previewViewport, setPreviewViewport] = useState('desktop');
  const [previewSimulateExpired, setPreviewSimulateExpired] = useState(false);
  const [previewLang, setPreviewLang] = useState('id');

  // Command Palette, Quick Switcher, Auto-Lock & Emergency Broadcast
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [quickSwitcherOpen, setQuickSwitcherOpen] = useState(false);
  const [isScreenLocked, setIsScreenLockedState] = useState(() => {
    try {
      return sessionStorage.getItem('saipul_console_locked_v1') === '1';
    } catch {
      return false;
    }
  });
  const setIsScreenLocked = useCallback((val) => {
    setIsScreenLockedState(Boolean(val));
    try {
      if (val) sessionStorage.setItem('saipul_console_locked_v1', '1');
      else sessionStorage.removeItem('saipul_console_locked_v1');
    } catch {
      // Abaikan error storage
    }
  }, []);
  const [unlockPassword, setUnlockPassword] = useState('');
  const [unlockError, setUnlockError] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [broadcastForm, setBroadcastForm] = useState({
    title: 'Pemberitahuan Pemeliharaan',
    message: '',
    severity: 'warning',
    durationSec: 12,
    targetRoute: '',
    showPreview: false,
    sending: false,
  });

  // Confirmation modal state
  const [confirmModal, setConfirmModal] = useState({
    open: false,
    title: '',
    message: '',
    details: [],
    severity: 'warning',
    confirmLabel: 'Ya, Lanjutkan',
    cancelLabel: 'Batal',
    requireKeyword: '',
    reasonConfig: null,
    action: null,
  });

  const normalizedLiveConfig = useMemo(() => normalizeMaintenanceConfig(config), [config]);
  const prevLiveSerializedRef = useRef(stableStringify(normalizedLiveConfig));
  const draftSerialized = useMemo(() => stableStringify(draftConfig), [draftConfig]);
  const liveSerialized = useMemo(() => stableStringify(normalizedLiveConfig), [normalizedLiveConfig]);
  const isDirty = draftSerialized !== liveSerialized;

  // Lindungi draftConfig agar tidak tertimpa oleh polling 60s / realtime saat admin sedang mengetik
  useEffect(() => {
    const prevLive = prevLiveSerializedRef.current;
    if (liveSerialized === prevLive) return;

    if (draftSerialized === prevLive) {
      setDraftConfig(normalizedLiveConfig);
      setRemoteUpdatePending(false);
    } else {
      setRemoteUpdatePending(true);
    }
    prevLiveSerializedRef.current = liveSerialized;
  }, [liveSerialized, draftSerialized, normalizedLiveConfig]);

  const showToast = useCallback((type, message) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast(null);
    }, 4500);
  }, []);

  const loadLogs = useCallback(async (limitOverride = logsLimit) => {
    setLoadingLogs(true);
    const res = await fetchMaintenanceLogs(limitOverride, 0);
    setLogs(res.logs || []);
    setHasMoreLogs(Boolean(res.hasMore));
    setLogsTableMissing(Boolean(res.tableMissing));
    setLoadingLogs(false);
  }, [logsLimit]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  // Pre-fetch jumlah pesan kontak belum dibalas agar badge tab tampil sejak awal
  useEffect(() => {
    let active = true;
    fetch('/api/contact')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const arr = Array.isArray(data) ? data : Array.isArray(data?.value) ? data.value : [];
        const unreplied = arr.filter((c) => {
          const reply = String(
            c?.admin_reply ?? c?.reply ?? c?.balasan ?? c?.balasan_admin ?? c?.adminReply ?? c?.response ?? ''
          ).trim();
          return !reply;
        }).length;
        setUnrepliedContactsCount(unreplied);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetchMaintenanceWebhookConfig().then((res) => {
      if (!active) return;
      setWebhookConfig(res.config);
      setWebhookSource(res.source);
      setWebhookTableMissing(Boolean(res.tableMissing));
    });
    return () => {
      active = false;
    };
  }, []);

  const effectiveOverrides = useMemo(
    () => scheduleState?.effectivePageOverrides || draftConfig.pageOverrides || {},
    [scheduleState?.effectivePageOverrides, draftConfig.pageOverrides]
  );
  const activePageKeys = useMemo(
    () =>
      Object.entries(effectiveOverrides)
        .filter(([, enabled]) => enabled === true)
        .map(([key]) => key),
    [effectiveOverrides]
  );

  const triggerWebhook = useCallback(
    async (eventCategory, payload) => {
      if (!webhookConfig?.enabled || !webhookConfig?.url) return;
      if (eventCategory === 'global' && webhookConfig.notifyOnGlobal === false) return;
      if (eventCategory === 'panic' && webhookConfig.notifyOnPanic === false) return;
      if (eventCategory === 'recovery' && webhookConfig.notifyOnRecovery === false) return;
      if (eventCategory === 'schedule' && webhookConfig.notifyOnSchedule === false) return;

      const res = await sendMaintenanceWebhookNotification(webhookConfig, {
        ...payload,
        admin: adminUser?.nama || adminUser?.email || 'Admin',
      });
      if (!res.skipped) {
        const entry = {
          id: `wh-${Date.now()}`,
          action: payload?.action || eventCategory || 'EVENT',
          status: res.sent ? `OK (${res.status})` : `Gagal: ${res.error}`,
          ok: Boolean(res.sent),
          error: res.error || '',
          sentAt: new Date().toISOString(),
        };
        const nextWh = {
          ...webhookConfig,
          lastSentAt: entry.sentAt,
          lastStatus: entry.status,
          deliveryHistory: [entry, ...(webhookConfig.deliveryHistory || [])].slice(0, 15),
        };
        setWebhookConfig(nextWh);
        saveMaintenanceWebhookConfig(nextWh).catch(() => {});
      }
    },
    [webhookConfig, adminUser]
  );

  const commitConfig = useCallback(
    async (nextConfig, meta, successMessage) => {
      setSaving(true);
      try {
        const saved = await saveMaintenanceConfig(nextConfig, meta);
        prevLiveSerializedRef.current = stableStringify(saved);
        setDraftConfig(saved);
        setRemoteUpdatePending(false);
        await refreshMaintenance();
        await loadLogs();
        showToast('success', successMessage || 'Perubahan disimpan & disinkronkan ke database.');
        return true;
      } catch (err) {
        showToast('error', err?.message || 'Gagal menyimpan perubahan ke database.');
        return false;
      } finally {
        setSaving(false);
      }
    },
    [refreshMaintenance, loadLogs, showToast]
  );

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
        return;
      }
      if (e.key === 'Escape' && cmdOpen) {
        setCmdOpen(false);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        if (isDirty && (activeTab === 'appearance' || activeTab === 'schedule' || activeTab === 'access')) {
          e.preventDefault();
          commitConfig(
            draftConfig,
            { action: `SHORTCUT_SAVE_${activeTab.toUpperCase()}`, scope: activeTab },
            'Perubahan draft berhasil disimpan (Ctrl+S).'
          );
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isDirty, activeTab, draftConfig, commitConfig, cmdOpen]);

  // Proteksi beforeunload jika ada draft yang belum disimpan
  useEffect(() => {
    if (!isDirty) return undefined;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  // Auto-Lock sesuai konfigurasi (default 15 menit, 0 = nonaktif)
  useEffect(() => {
    const lockMins = Number(draftConfig.autoLockMinutes ?? 15);
    if (isScreenLocked || !lockMins || lockMins <= 0) return undefined;
    const IDLE_MS = lockMins * 60 * 1000;
    let timer = setTimeout(() => setIsScreenLocked(true), IDLE_MS);
    const resetTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setIsScreenLocked(true), IDLE_MS);
    };
    const events = ['mousemove', 'keydown', 'click', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    return () => {
      clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [isScreenLocked, draftConfig.autoLockMinutes]);

  const handleUnlockScreen = async (e) => {
    e.preventDefault();
    setUnlockError('');
    if (!unlockPassword.trim()) {
      setUnlockError('Masukkan password akun admin Anda.');
      return;
    }
    if (!supabase || !adminUser?.email) {
      setIsScreenLocked(false);
      setUnlockPassword('');
      return;
    }
    setUnlocking(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: adminUser.email,
        password: unlockPassword,
      });
      if (error) {
        setUnlockError('Password salah atau sesi tidak valid.');
      } else {
        setIsScreenLocked(false);
        setUnlockPassword('');
      }
    } catch {
      setUnlockError('Gagal memverifikasi password.');
    } finally {
      setUnlocking(false);
    }
  };

  const handleUnlockViaSession = async () => {
    setUnlockError('');
    setUnlocking(true);
    try {
      const res = await verifyMaintenanceAdminAccess();
      if (res.authorized) {
        setIsScreenLocked(false);
        setUnlockPassword('');
      } else {
        setUnlockError(res.reason || 'Sesi server tidak valid atau bukan ADMIN.');
      }
    } catch {
      setUnlockError('Gagal memverifikasi sesi server.');
    } finally {
      setUnlocking(false);
    }
  };

  const handleSendEmergencyBroadcast = async (e) => {
    e.preventDefault();
    if (!broadcastForm.message.trim()) return;
    setBroadcastForm((prev) => ({ ...prev, sending: true }));
    try {
      const res = await broadcastEmergencyToast({
        title: broadcastForm.title,
        message: broadcastForm.message,
        severity: broadcastForm.severity,
        durationSec: broadcastForm.durationSec,
        targetRoute: broadcastForm.targetRoute,
        sender: adminUser?.nama || adminUser?.email || 'Admin',
      });
      const historyItem = {
        id: res.payload.id,
        title: res.payload.title,
        message: res.payload.message,
        severity: res.payload.severity,
        durationSec: res.payload.durationSec,
        targetRoute: res.payload.targetRoute || '',
        sender: res.payload.sender,
        sentAt: res.payload.sentAt,
      };
      const nextHistory = [historyItem, ...(draftConfig.broadcastHistory || [])].slice(0, 15);
      await commitConfig(
        { ...draftConfig, broadcastHistory: nextHistory },
        { action: 'EMERGENCY_BROADCAST', scope: res.payload.targetRoute || 'all', skipSnapshot: true },
        `Siaran darurat terkirim (${res.mode === 'supabase' ? 'Realtime ke semua pengunjung' : 'Lokal'}).`
      );
      setBroadcastForm((prev) => ({ ...prev, message: '', showPreview: false, sending: false }));
    } catch (err) {
      setBroadcastForm((prev) => ({ ...prev, sending: false }));
      showToast('error', err?.message || 'Gagal mengirim siaran darurat.');
    }
  };

  const handleForceVersionCheck = () => {
    const nextConfig = {
      ...draftConfig,
      forceVersionCheckAt: new Date().toISOString(),
    };
    commitConfig(
      nextConfig,
      { action: 'FORCE_VERSION_CHECK', scope: 'update_notification' },
      'Sinyal pengecekan versi terbaru dikirim ke semua klien.'
    );
  };

  const openConfirm = (options) => {
    setConfirmModal({
      open: true,
      title: options.title || 'Konfirmasi Tindakan',
      message: options.message || '',
      details: options.details || [],
      severity: options.severity || 'warning',
      confirmLabel: options.confirmLabel || 'Ya, Lanjutkan',
      cancelLabel: options.cancelLabel || 'Batal',
      requireKeyword: options.requireKeyword || '',
      reasonConfig: options.reasonConfig || null,
      action: options.onConfirm,
    });
  };

  const closeConfirm = () => {
    if (saving) return;
    setConfirmModal((prev) => ({ ...prev, open: false, action: null, reasonConfig: null }));
  };

  const executeConfirm = async (reasonText = '') => {
    if (typeof confirmModal.action !== 'function') return;
    await confirmModal.action(reasonText);
    setConfirmModal((prev) => ({ ...prev, open: false, action: null, reasonConfig: null }));
  };

  const buildArchivedIncidentPatch = (baseCfg, noteText = '') => {
    const nowIso = new Date().toISOString();
    const hadIncident = Boolean(baseCfg.globalEnabled || baseCfg.currentIncidentReason);
    const nextHistory = hadIncident
      ? [
          {
            id: `inc-${Date.now()}`,
            title: baseCfg.title || 'Pemeliharaan Sistem',
            reason: noteText || baseCfg.currentIncidentReason || 'Pemeliharaan selesai & layanan pulih.',
            scope: baseCfg.globalEnabled ? 'global' : 'pages',
            startedAt: baseCfg.startedAt || baseCfg.updatedAt || nowIso,
            resolvedAt: nowIso,
            actor: adminUser?.nama || adminUser?.email || 'Admin',
          },
          ...(baseCfg.incidentHistory || []),
        ].slice(0, 30)
      : baseCfg.incidentHistory || [];

    return {
      currentIncidentReason: '',
      incidentHistory: nextHistory,
    };
  };

  const handleToggleGlobal = () => {
    const nextEnabled = !draftConfig.globalEnabled;
    const nowIso = new Date().toISOString();
    openConfirm({
      title: nextEnabled ? 'Aktifkan Maintenance Global?' : 'Matikan Maintenance Global?',
      message: nextEnabled
        ? 'Seluruh halaman publik website akan langsung dialihkan ke layar Maintenance secara real-time.'
        : 'Seluruh halaman publik akan kembali online (kecuali yang masih aktif di tab Per Halaman).',
      severity: nextEnabled ? 'warning' : 'success',
      confirmLabel: nextEnabled ? 'Aktifkan Maintenance Global' : 'Online-kan Situs Sekarang',
      details: nextEnabled
        ? [
            'Rute admin (/internal/ctrl-m9x) dan bypass tetap dapat diakses.',
            `Admin Bypass saat ini: ${draftConfig.allowAdminBypass ? 'Aktif' : 'Nonaktif'}.`,
          ]
        : ['Pengunjung aktif akan menerima notifikasi pemulihan otomatis.'],
      reasonConfig: nextEnabled
        ? {
            label: 'Alasan / Catatan Insiden (Opsional — tampil di log & /status)',
            placeholder: 'Contoh: Upgrade skema database Supabase & migrasi indeks...',
          }
        : {
            label: 'Ringkasan Penyelesaian (Opsional — dicatat ke Riwayat Insiden /status)',
            placeholder: 'Contoh: Migrasi selesai, semua API berjalan normal.',
          },
      onConfirm: async (reasonText = '') => {
        const recoveryPatch = !nextEnabled
          ? buildArchivedIncidentPatch(draftConfig, reasonText)
          : { currentIncidentReason: reasonText || '' };

        const nextConfig = {
          ...draftConfig,
          ...recoveryPatch,
          globalEnabled: nextEnabled,
          startedAt: nextEnabled ? draftConfig.startedAt || nowIso : draftConfig.startedAt,
        };
        const ok = await commitConfig(
          nextConfig,
          {
            action: nextEnabled ? 'ENABLE_GLOBAL' : 'DISABLE_GLOBAL',
            scope: 'global',
            details: reasonText ? { reason: reasonText } : {},
          },
          nextEnabled
            ? 'Mode Maintenance Global AKTIF di seluruh halaman.'
            : 'Mode Maintenance Global DIMATIKAN. Situs kembali normal.'
        );
        if (ok) {
          triggerWebhook(nextEnabled ? 'global' : 'recovery', {
            action: nextEnabled ? 'ENABLE_GLOBAL' : 'DISABLE_GLOBAL',
            scope: 'global',
            severity: nextEnabled ? 'warning' : 'success',
            title: nextEnabled
              ? '🛠️ Maintenance Global Diaktifkan'
              : '✅ Website Kembali Online',
            description: nextEnabled
              ? 'Seluruh rute publik dialihkan ke layar Maintenance.'
              : 'Mode Maintenance Global telah dimatikan.',
            reason: reasonText,
          });
        }
      },
    });
  };

  const handleToggleBooleanOption = (field, label, actionName) => {
    const nextVal = !draftConfig[field];
    const nextConfig = { ...draftConfig, [field]: nextVal };
    commitConfig(
      nextConfig,
      { action: actionName, scope: 'setting', details: { [field]: nextVal } },
      `${label} ${nextVal ? 'diaktifkan' : 'dinonaktifkan'}.`
    );
  };

  const handleToggleReadOnly = (key, label) => {
    const current = Boolean(draftConfig.readOnlyControls?.[key]);
    const nextVal = !current;
    const nextConfig = {
      ...draftConfig,
      readOnlyControls: {
        ...(draftConfig.readOnlyControls || {}),
        [key]: nextVal,
      },
    };
    commitConfig(
      nextConfig,
      { action: 'TOGGLE_READ_ONLY', scope: key, details: { [key]: nextVal } },
      `Mode Read-Only ${label} ${nextVal ? 'diaktifkan' : 'dinonaktifkan'}.`
    );
  };

  const handleToggleLiveChat = async () => {
    setSaving(true);
    try {
      const nextVal = !liveChatMaintenance;
      await saveLiveChatMaintenance(nextVal);
      await refreshMaintenance();
      await loadLogs();
      showToast(
        'success',
        nextVal
          ? 'Lockdown Chat Live Discussion diaktifkan.'
          : 'Chat Live Discussion kembali online.'
      );
    } catch (err) {
      showToast('error', err?.message || 'Gagal mengubah status Live Discussion.');
    } finally {
      setSaving(false);
    }
  };

  const handleApplyPlaybook = (playbook) => {
    const runPlaybook = async (reasonText = '') => {
      const patch = playbook.patch || {};
      const extraIncident =
        playbook.id === 'restore_all_online'
          ? buildArchivedIncidentPatch(draftConfig, reasonText)
          : reasonText
            ? { currentIncidentReason: reasonText }
            : {};

      const nextConfig = normalizeMaintenanceConfig({
        ...draftConfig,
        ...patch,
        ...extraIncident,
        readOnlyControls: {
          ...(draftConfig.readOnlyControls || {}),
          ...(patch.readOnlyControls || {}),
        },
      });
      const ok = await commitConfig(
        nextConfig,
        {
          action: 'APPLY_PLAYBOOK',
          scope: playbook.id,
          details: { label: playbook.label, ...(reasonText ? { reason: reasonText } : {}) },
        },
        `Playbook "${playbook.label}" berhasil diterapkan.`
      );
      if (typeof playbook.liveChatMaintenance === 'boolean' && playbook.liveChatMaintenance !== liveChatMaintenance) {
        await saveLiveChatMaintenance(playbook.liveChatMaintenance).catch(() => {});
        await refreshMaintenance();
      }
      if (ok) {
        const evKind =
          playbook.id === 'panic_lockdown'
            ? 'panic'
            : playbook.id === 'restore_all_online'
              ? 'recovery'
              : 'schedule';
        triggerWebhook(evKind, {
          action: `PLAYBOOK:${playbook.id}`,
          scope: playbook.id,
          severity: playbook.severity || 'info',
          title: `Playbook Diterapkan: ${playbook.label}`,
          description: playbook.description,
          reason: reasonText,
          activePages: Object.entries(nextConfig.pageOverrides || {})
            .filter(([, v]) => v)
            .map(([k]) => k),
        });
      }
    };

    if (playbook.requiresConfirm) {
      openConfirm({
        title: `Terapkan Playbook: ${playbook.label}?`,
        message: playbook.description,
        severity: playbook.severity === 'danger' ? 'danger' : playbook.severity === 'success' ? 'success' : 'warning',
        confirmLabel: 'Terapkan Playbook',
        requireKeyword: playbook.severity === 'danger' ? 'DARURAT' : '',
        reasonConfig:
          playbook.id === 'panic_lockdown' || playbook.id === 'restore_all_online'
            ? {
                label:
                  playbook.id === 'panic_lockdown'
                    ? 'Alasan Insiden Darurat (Opsional)'
                    : 'Catatan Penyelesaian Insiden (Opsional)',
                placeholder: 'Tulis catatan singkat insiden...',
              }
            : null,
        onConfirm: runPlaybook,
      });
    } else {
      runPlaybook('');
    }
  };

  const handleSaveCustomPlaybook = (e) => {
    e.preventDefault();
    if (!newPlaybook.label.trim()) return;
    const patchSnapshot = {
      globalEnabled: Boolean(draftConfig.globalEnabled),
      pageOverrides: { ...(draftConfig.pageOverrides || {}) },
      pageConfigs: { ...(draftConfig.pageConfigs || {}) },
      helpButtonMaintenance: Boolean(draftConfig.helpButtonMaintenance),
      chatbotEnabled: draftConfig.chatbotEnabled !== false,
      roomDiscussionEnabled: draftConfig.roomDiscussionEnabled !== false,
      readOnlyControls: { ...(draftConfig.readOnlyControls || {}) },
      announcement: { ...(draftConfig.announcement || {}) },
      theme: draftConfig.theme || 'teal',
      iconName: draftConfig.iconName || 'Wrench',
    };

    if (editingPlaybookId) {
      const nextList = (draftConfig.customPlaybooks || []).map((pb) =>
        pb.id === editingPlaybookId
          ? {
              ...pb,
              label: newPlaybook.label.trim(),
              badge: newPlaybook.badge.trim() || 'Kustom',
              description:
                newPlaybook.description.trim() ||
                `Snapshot kondisi: ${activePageKeys.length} halaman, Global=${draftConfig.globalEnabled ? 'ON' : 'OFF'}.`,
              severity: newPlaybook.severity || 'info',
              liveChatMaintenance: Boolean(liveChatMaintenance),
              patch: patchSnapshot,
            }
          : pb
      );
      commitConfig(
        { ...draftConfig, customPlaybooks: nextList },
        { action: 'UPDATE_CUSTOM_PLAYBOOK', scope: newPlaybook.label.trim() },
        `Playbook kustom "${newPlaybook.label.trim()}" diperbarui.`
      );
    } else {
      const customEntry = {
        id: `custom-pb-${Date.now()}`,
        label: newPlaybook.label.trim(),
        badge: newPlaybook.badge.trim() || 'Kustom',
        description:
          newPlaybook.description.trim() ||
          `Snapshot kondisi: ${activePageKeys.length} halaman, Global=${draftConfig.globalEnabled ? 'ON' : 'OFF'}.`,
        severity: newPlaybook.severity || 'info',
        requiresConfirm: true,
        liveChatMaintenance: Boolean(liveChatMaintenance),
        patch: patchSnapshot,
        createdAt: new Date().toISOString(),
        createdBy: adminUser?.nama || adminUser?.email || 'Admin',
      };

      commitConfig(
        {
          ...draftConfig,
          customPlaybooks: [customEntry, ...(draftConfig.customPlaybooks || [])],
        },
        { action: 'CREATE_CUSTOM_PLAYBOOK', scope: customEntry.label },
        `Playbook kustom "${customEntry.label}" disimpan.`
      );
    }
    setEditingPlaybookId(null);
    setNewPlaybook({ label: '', badge: 'Kustom', description: '', severity: 'info' });
    setShowPlaybookForm(false);
  };

  const handleDeleteCustomPlaybook = (pbId) => {
    const nextList = (draftConfig.customPlaybooks || []).filter((p) => p.id !== pbId);
    commitConfig(
      { ...draftConfig, customPlaybooks: nextList },
      { action: 'DELETE_CUSTOM_PLAYBOOK', scope: pbId },
      'Playbook kustom dihapus.'
    );
  };

  const handleTogglePage = (key, enabled) => {
    const nextOverrides = { ...(draftConfig.pageOverrides || {}), [key]: enabled };
    if (!enabled) delete nextOverrides[key];
    const nextConfig = { ...draftConfig, pageOverrides: nextOverrides };
    commitConfig(
      nextConfig,
      {
        action: enabled ? 'ENABLE_PAGE' : 'DISABLE_PAGE',
        scope: key,
        details: { page: key, enabled },
      },
      `Halaman ${key} ${enabled ? 'diubah ke Mode Maintenance' : 'kembali Online'}.`
    );
  };

  const handleBulkTogglePages = (keys, enabled) => {
    const runBulk = async () => {
      const nextOverrides = { ...(draftConfig.pageOverrides || {}) };
      keys.forEach((key) => {
        if (enabled) nextOverrides[key] = true;
        else delete nextOverrides[key];
      });
      const nextConfig = { ...draftConfig, pageOverrides: nextOverrides };
      await commitConfig(
        nextConfig,
        {
          action: enabled ? 'BULK_ENABLE_PAGES' : 'BULK_DISABLE_PAGES',
          scope: 'pages',
          details: { count: keys.length, enabled },
        },
        `${keys.length} halaman berhasil diubah ke ${enabled ? 'Maintenance' : 'Online'}.`
      );
    };

    if (keys.length >= 5) {
      openConfirm({
        title: enabled ? `Maintenance ${keys.length} Halaman?` : `Online-kan ${keys.length} Halaman?`,
        message: `Perubahan massal ini akan langsung memengaruhi ${keys.length} grup rute.`,
        severity: enabled ? 'warning' : 'success',
        confirmLabel: enabled ? 'Terapkan Maintenance Massal' : 'Online-kan Sekarang',
        onConfirm: runBulk,
      });
    } else {
      runBulk();
    }
  };

  const handleSavePageConfig = async (key, form, extraTargetKeys = []) => {
    const nextPageConfigs = { ...(draftConfig.pageConfigs || {}) };
    const nextPageNotes = { ...(draftConfig.pageNotes || {}) };
    const cleanedMessages = Array.isArray(form.messages)
      ? form.messages.map((m) => String(m || '').trim()).filter(Boolean)
      : [];
    const cleanedSteps = Array.isArray(form.progressSteps)
      ? form.progressSteps.filter((s) => s && String(s.label || '').trim())
      : [];
    const cleanedCtas = Array.isArray(form.ctaLinks)
      ? form.ctaLinks.filter((c) => c && String(c.label || '').trim() && String(c.url || '').trim())
      : [];

    const hasAnyValue = Boolean(
      form.badge?.trim() ||
        form.title?.trim() ||
        form.description?.trim() ||
        form.footerNote?.trim() ||
        form.contactEmail?.trim() ||
        form.theme ||
        form.iconName ||
        form.startedAt ||
        form.targetTime ||
        cleanedMessages.length > 0 ||
        cleanedSteps.length > 0 ||
        cleanedCtas.length > 0
    );

    const targetKeys = Array.from(new Set([key, ...(Array.isArray(extraTargetKeys) ? extraTargetKeys : [])]));
    targetKeys.forEach((targetKey) => {
      if (hasAnyValue) {
        nextPageConfigs[targetKey] = {
          badge: form.badge?.trim() || '',
          title: form.title?.trim() || '',
          description: form.description?.trim() || '',
          footerNote: form.footerNote?.trim() || '',
          contactEmail: form.contactEmail?.trim() || '',
          theme: form.theme || '',
          iconName: form.iconName || '',
          startedAt: form.startedAt || '',
          targetTime: form.targetTime || '',
          messages: cleanedMessages,
          progressSteps: cleanedSteps,
          ctaLinks: cleanedCtas,
        };
      } else {
        delete nextPageConfigs[targetKey];
      }
      delete nextPageNotes[targetKey];
    });

    return commitConfig(
      { ...draftConfig, pageConfigs: nextPageConfigs, pageNotes: nextPageNotes },
      { action: 'CUSTOMIZE_PAGE', scope: targetKeys.join(', ') },
      targetKeys.length > 1
        ? `Kustomisasi disimpan ke ${targetKeys.length} halaman sekaligus.`
        : `Kustomisasi info halaman ${key} disimpan ke database.`
    );
  };

  const handleAddCustomPath = (path) => {
    const nextCustom = Array.from(new Set([...(draftConfig.customPaths || []), path]));
    const nextOverrides = { ...(draftConfig.pageOverrides || {}), [path]: true };
    commitConfig(
      { ...draftConfig, customPaths: nextCustom, pageOverrides: nextOverrides },
      { action: 'ADD_CUSTOM_ROUTE', scope: path },
      `Rute kustom ${path} ditambahkan & diset ke Maintenance.`
    );
  };

  const handleRemoveCustomPath = (path) => {
    const nextCustom = (draftConfig.customPaths || []).filter((p) => p !== path);
    const nextOverrides = { ...(draftConfig.pageOverrides || {}) };
    const nextNotes = { ...(draftConfig.pageNotes || {}) };
    const nextConfigs = { ...(draftConfig.pageConfigs || {}) };
    delete nextOverrides[path];
    delete nextNotes[path];
    delete nextConfigs[path];
    commitConfig(
      {
        ...draftConfig,
        customPaths: nextCustom,
        pageOverrides: nextOverrides,
        pageNotes: nextNotes,
        pageConfigs: nextConfigs,
      },
      { action: 'REMOVE_CUSTOM_ROUTE', scope: path },
      `Rute kustom ${path} dihapus.`
    );
  };

  const handlePreviewPage = (key, customForm = null) => {
    setPreviewRouteKey(key);
    setPreviewPageOverride(customForm);
    setActiveTab('preview');
  };

  const handleForceSyncClients = () => {
    commitConfig(
      draftConfig,
      { action: 'FORCE_SYNC_CLIENTS', scope: 'sync', bumpVersion: true },
      'Versi konfigurasi dinaikkan — notifikasi & cache klien akan diperbarui.'
    );
  };

  const handleRollbackSnapshot = (snapshot, sourceLog) => {
    openConfirm({
      title: 'Rollback Konfigurasi Maintenance?',
      message: `Kembalikan konfigurasi ke snapshot dari log "${sourceLog.action}" (${new Date(sourceLog.created_at).toLocaleString('id-ID')})?`,
      severity: 'warning',
      confirmLabel: 'Rollback Sekarang',
      details: [
        `Global Maintenance: ${snapshot.globalEnabled ? 'AKTIF' : 'Nonaktif'}`,
        `Halaman Maintenance: ${Object.keys(snapshot.pageOverrides || {}).filter((k) => snapshot.pageOverrides[k]).length} halaman`,
      ],
      onConfirm: async () => {
        setSaving(true);
        try {
          const saved = await rollbackMaintenanceFromSnapshot(snapshot, draftConfig, sourceLog);
          prevLiveSerializedRef.current = stableStringify(saved);
          setDraftConfig(saved);
          setRemoteUpdatePending(false);
          await refreshMaintenance();
          await loadLogs();
          showToast('success', 'Konfigurasi berhasil di-rollback ke snapshot pilihan.');
        } catch (err) {
          showToast('error', err?.message || 'Gagal melakukan rollback.');
        } finally {
          setSaving(false);
        }
      },
    });
  };

  const handleImportConfig = (importedConfig, filename) => {
    openConfirm({
      title: `Terapkan Konfigurasi dari "${filename}"?`,
      message: 'Seluruh pengaturan maintenance di database akan digantikan dengan isi file JSON ini.',
      severity: 'warning',
      confirmLabel: 'Terapkan File JSON',
      details: [
        `Global Maintenance: ${importedConfig.globalEnabled ? 'AKTIF' : 'Nonaktif'}`,
        `Judul: ${importedConfig.title}`,
      ],
      onConfirm: async () => {
        await commitConfig(
          importedConfig,
          { action: 'IMPORT_CONFIG_JSON', scope: 'import', bumpVersion: true, details: { filename } },
          `Konfigurasi dari ${filename} berhasil diterapkan ke database.`
        );
      },
    });
  };

  const handleSwitchTab = (nextTabId) => {
    if (
      isDirty &&
      (activeTab === 'appearance' || activeTab === 'schedule' || activeTab === 'access') &&
      nextTabId !== activeTab
    ) {
      openConfirm({
        title: 'Ada Perubahan Belum Disimpan',
        message: 'Anda memiliki perubahan yang belum disimpan di tab ini. Pilih tindakan sebelum berpindah tab:',
        severity: 'warning',
        confirmLabel: 'Buang Draft & Pindah Tab',
        cancelLabel: 'Tetap di Tab Ini',
        onConfirm: () => {
          setDraftConfig(normalizedLiveConfig);
          setRemoteUpdatePending(false);
          setActiveTab(nextTabId);
        },
      });
      return;
    }
    setActiveTab(nextTabId);
  };

  const handlePruneLogs = (days) => {
    openConfirm({
      title: `Hapus Log Lebih Lama dari ${days} Hari?`,
      message: `Catatan audit di public.maintenance_logs yang berusia lebih dari ${days} hari akan dihapus permanen dari Supabase.`,
      severity: 'danger',
      confirmLabel: `Hapus Log > ${days} Hari`,
      onConfirm: async () => {
        setSaving(true);
        try {
          const res = await pruneMaintenanceLogs(days);
          await loadLogs();
          showToast('success', `${res.deletedCount} log lama berhasil dibersihkan.`);
        } catch (err) {
          showToast('error', err?.message || 'Gagal menghapus log lama.');
        } finally {
          setSaving(false);
        }
      },
    });
  };

  const handleSaveWebhook = async (nextWh) => {
    setSaving(true);
    try {
      const res = await saveMaintenanceWebhookConfig(nextWh);
      setWebhookConfig(res.config);
      setWebhookSource(res.source);
      setWebhookTableMissing(Boolean(res.tableMissing));
      showToast('success', 'Konfigurasi webhook privat disimpan.');
    } catch (err) {
      showToast('error', err?.message || 'Gagal menyimpan webhook.');
    } finally {
      setSaving(false);
    }
  };

  const handleTestWebhook = async (testWh) => {
    const res = await sendMaintenanceWebhookNotification(testWh, {
      action: 'TEST_WEBHOOK',
      scope: 'test',
      severity: 'info',
      title: '🔔 Tes Notifikasi Webhook Maintenance Console',
      description: 'Koneksi webhook dari Dashboard Kontrol Maintenance berhasil diuji.',
      admin: adminUser?.nama || adminUser?.email || 'Admin',
    });
    if (res.sent) {
      const entry = {
        id: `wh-test-${Date.now()}`,
        action: 'TEST_WEBHOOK',
        status: `Tes OK (${res.status})`,
        ok: true,
        error: '',
        sentAt: new Date().toISOString(),
      };
      const updated = {
        ...testWh,
        lastSentAt: entry.sentAt,
        lastStatus: entry.status,
        deliveryHistory: [entry, ...(testWh.deliveryHistory || [])].slice(0, 15),
      };
      setWebhookConfig(updated);
      saveMaintenanceWebhookConfig(updated).catch(() => {});
      showToast('success', 'Tes webhook berhasil dikirim!');
    } else {
      const entry = {
        id: `wh-test-${Date.now()}`,
        action: 'TEST_WEBHOOK',
        status: `Gagal: ${res.error || 'Error'}`,
        ok: false,
        error: res.error || '',
        sentAt: new Date().toISOString(),
      };
      const updated = {
        ...testWh,
        lastSentAt: entry.sentAt,
        lastStatus: entry.status,
        deliveryHistory: [entry, ...(testWh.deliveryHistory || [])].slice(0, 15),
      };
      setWebhookConfig(updated);
      showToast('error', res.error || 'Gagal mengirim tes webhook.');
    }
  };

  const handleLogout = async () => {
    if (supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
    navigate(MAINTENANCE_ADMIN_LOGIN_PATH, { replace: true });
  };

  const allPreviewEntries = useMemo(() => {
    const customEntries = (draftConfig.customPaths || []).map((p) => ({
      key: p,
      label: `Rute Kustom (${p})`,
      category: 'Kustom',
      defaultMaintenance: {
        badge: `Pemeliharaan ${p}`,
        title: `Halaman ${p} Sedang Dalam Perawatan`,
        description: `Halaman ${p} sedang menjalani pemeliharaan terjadwal.`,
        footerNote: 'Terima kasih atas pengertian Anda 🙏',
        messages: [`Memeriksa modul ${p}...`, 'Menjalankan pembaruan sistem...'],
      },
    }));
    return [...MAINTENANCE_PAGE_CATALOG, ...customEntries];
  }, [draftConfig.customPaths]);

  const selectedPreviewEntry = useMemo(
    () => allPreviewEntries.find((p) => p.key === previewRouteKey) || null,
    [allPreviewEntries, previewRouteKey]
  );

  const readOnly = draftConfig.readOnlyControls || {};

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <Helmet>
        <title>Internal Maintenance Console</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      {/* Toast Feedback */}
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 max-w-md px-4 py-3 rounded-2xl border backdrop-blur-xl shadow-2xl flex items-center gap-2.5 text-xs font-medium ${
            toast.type === 'success'
              ? 'bg-emerald-950/90 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/90 border-rose-500/40 text-rose-200'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-30 bg-slate-900/90 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-teal-500 to-cyan-600 flex items-center justify-center text-slate-950 shadow-lg shadow-teal-500/20">
              <Wrench className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold text-white">
                  Dashboard Kontrol Maintenance
                </h1>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    scheduleState?.effectiveGlobalEnabled
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                      : activePageKeys.length > 0
                        ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/30'
                        : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                  }`}
                >
                  {scheduleState?.effectiveGlobalEnabled
                    ? 'Global Maintenance'
                    : activePageKeys.length > 0
                      ? `${activePageKeys.length} Halaman Maintenance`
                      : 'Semua Online'}
                </span>
                {isDirty && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      commitConfig(
                        draftConfig,
                        { action: `QUICK_SAVE_${activeTab.toUpperCase()}`, scope: activeTab },
                        'Perubahan draft berhasil disimpan ke database.'
                      )
                    }
                    className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer disabled:opacity-50"
                    title="Klik untuk menyimpan draft yang belum disimpan (Ctrl+S)"
                  >
                    Simpan Draft
                  </button>
                )}
              </div>
              <p className="text-xs text-gray-400">
                Terhubung ke Supabase • Admin:{' '}
                <span className="text-teal-300 font-medium">
                  {adminUser?.nama || adminUser?.email || 'Admin'} ({adminUser?.role || 'ADMIN'})
                </span>
                {(liveVisitors?.adminCount ?? 0) > 1 && (
                  <span className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/30 text-[10px] font-semibold text-amber-200">
                    {liveVisitors.adminCount} Admin Aktif Bersamaan
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-200 cursor-pointer"
              title="Command Palette (Ctrl+K)"
            >
              <Command className="w-3.5 h-3.5 text-cyan-300" />
              <span className="hidden sm:inline">Cari Cepat</span>
              <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-mono text-gray-400">
                Ctrl+K
              </kbd>
            </button>

            {/* Quick Switcher Panel Admin Lain */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setQuickSwitcherOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-200 cursor-pointer"
              >
                <LayoutGrid className="w-3.5 h-3.5 text-indigo-300" />
                <span>Panel Lain</span>
                <ChevronDown className="w-3 h-3 text-gray-400" />
              </button>
              {quickSwitcherOpen && (
                <div
                  className="absolute right-0 mt-2 w-56 rounded-2xl bg-slate-900 border border-white/15 shadow-2xl p-1.5 z-50 text-xs"
                  onMouseLeave={() => setQuickSwitcherOpen(false)}
                >
                  <Link
                    to="/blog-admin"
                    onClick={() => setQuickSwitcherOpen(false)}
                    className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-white/10 text-gray-200"
                  >
                    <span>Blog Admin</span>
                    <ExternalLink className="w-3 h-3 text-gray-400" />
                  </Link>
                  <Link
                    to="/Live-Discussion/dashboard"
                    onClick={() => setQuickSwitcherOpen(false)}
                    className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-white/10 text-gray-200"
                  >
                    <span>Live Discussion Admin</span>
                    <ExternalLink className="w-3 h-3 text-gray-400" />
                  </Link>
                  <Link
                    to="/contact"
                    onClick={() => setQuickSwitcherOpen(false)}
                    className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-white/10 text-gray-200"
                  >
                    <span>Halaman Kontak</span>
                    <ExternalLink className="w-3 h-3 text-gray-400" />
                  </Link>
                </div>
              )}
            </div>

            {draftConfig.statusPageEnabled !== false && (
              <Link
                to={SYSTEM_STATUS_PATH}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-teal-200 transition-colors"
              >
                <Activity className="w-3.5 h-3.5" />
                <span>Status Publik</span>
              </Link>
            )}
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-200 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Lihat Website</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                refreshMaintenance();
                loadLogs();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-200 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sync DB</span>
            </button>
            <button
              type="button"
              onClick={() => setIsScreenLocked(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-xs text-amber-200 cursor-pointer"
              title="Kunci layar dashboard sementara"
            >
              <Lock className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Kunci</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-xs text-rose-200 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </div>

        {/* Tab Navigasi */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-3 flex gap-2 overflow-x-auto">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            const badgeCount =
              tab.id === 'pages'
                ? activePageKeys.length
                : tab.id === 'contacts'
                  ? unrepliedContactsCount
                  : 0;
            const hasDirtyDot =
              isDirty && (tab.id === 'appearance' || tab.id === 'schedule' || tab.id === 'access');
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSwitchTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-teal-500 to-cyan-500 text-slate-950 shadow-md shadow-teal-500/20'
                    : 'bg-white/5 text-gray-300 hover:bg-white/10 border border-white/10'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {badgeCount > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                      active
                        ? 'bg-slate-950/20 text-slate-950'
                        : tab.id === 'contacts'
                          ? 'bg-amber-500/20 text-amber-200 border border-amber-400/30'
                          : 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/30'
                    }`}
                  >
                    {badgeCount}
                  </span>
                )}
                {hasDirtyDot && (
                  <span
                    className="w-2 h-2 rounded-full bg-amber-400"
                    title="Ada perubahan draft belum disimpan"
                  />
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* Banner Konflik Remote Saat Sedang Mengedit Draft */}
      {remoteUpdatePending && isDirty && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4">
          <div className="p-3.5 rounded-2xl bg-cyan-500/15 border border-cyan-400/35 text-xs text-cyan-100 flex flex-wrap items-center justify-between gap-3">
            <span>
              Konfigurasi di database diperbarui saat Anda memiliki draft lokal yang belum disimpan.
            </span>
            <button
              type="button"
              onClick={() => {
                setDraftConfig(normalizedLiveConfig);
                setRemoteUpdatePending(false);
              }}
              className="px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 font-bold cursor-pointer"
            >
              Terapkan Versi Database (Buang Draft)
            </button>
          </div>
        </div>
      )}

      {/* Konten Utama */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Master Switch Card */}
            <div
              className={`p-6 sm:p-8 rounded-3xl border transition-all ${
                scheduleState?.effectiveGlobalEnabled
                  ? 'bg-gradient-to-br from-amber-500/15 via-slate-900 to-slate-900 border-amber-400/40'
                  : 'bg-slate-900/80 border-white/10'
              }`}
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="space-y-2 max-w-2xl">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/5 border border-white/10 text-teal-300">
                    <Power className="w-3.5 h-3.5" />
                    Saklar Utama Website
                  </span>
                  <h2 className="text-2xl font-extrabold text-white">
                    {scheduleState?.effectiveGlobalEnabled
                      ? 'Website Sedang dalam Mode Maintenance Global'
                      : 'Website Berjalan Normal (Online)'}
                  </h2>
                  <p className="text-sm text-gray-300 leading-relaxed">
                    Jika diaktifkan, seluruh rute publik website akan otomatis menampilkan halaman Maintenance dan tersinkron langsung ke database Supabase. Rute internal admin tetap aman dan tersembunyi.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={saving}
                  onClick={handleToggleGlobal}
                  className={`px-6 py-4 rounded-2xl font-bold text-sm shadow-xl transition-all shrink-0 cursor-pointer disabled:opacity-50 ${
                    draftConfig.globalEnabled
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/20'
                      : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-500/20'
                  }`}
                >
                  {draftConfig.globalEnabled
                    ? 'Matikan Maintenance Global'
                    : 'Aktifkan Maintenance Global'}
                </button>
              </div>
            </div>

            {/* Ringkasan Statistik */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-5 rounded-2xl bg-slate-900/80 border border-white/10">
                <p className="text-xs text-gray-400">Total Rute Terdaftar</p>
                <p className="text-2xl font-black text-white mt-1">
                  {MAINTENANCE_PAGE_CATALOG.length + (draftConfig.customPaths?.length || 0)}
                </p>
              </div>
              <div className="p-5 rounded-2xl bg-slate-900/80 border border-white/10">
                <p className="text-xs text-gray-400">Halaman Maintenance Selektif</p>
                <p className="text-2xl font-black text-amber-300 mt-1">{activePageKeys.length}</p>
              </div>
              <div className="p-5 rounded-2xl bg-slate-900/80 border border-white/10">
                <p className="text-xs text-gray-400 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Pengunjung Live Sekarang</span>
                </p>
                <p className="text-2xl font-black text-cyan-300 mt-1">
                  {liveVisitors?.publicCount ?? 0}
                  <span className="text-xs font-medium text-gray-400 ml-2">
                    ({liveVisitors?.adminCount ?? 0} admin)
                  </span>
                </p>
              </div>
              <div className="p-5 rounded-2xl bg-slate-900/80 border border-white/10">
                <p className="text-xs text-gray-400">Sinkronisasi & Update</p>
                <p className="text-sm font-bold text-emerald-300 mt-1.5 truncate">
                  {syncSource === 'supabase' ? 'Supabase Live' : `Mode ${syncSource}`} •{' '}
                  {draftConfig.updatedBy || '-'}
                </p>
              </div>
            </div>

            {/* Pemantauan Live Visitors & Ringkasan Ekosistem */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 p-5 rounded-3xl bg-slate-900/80 border border-white/10 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-white">
                    <Radio className="w-4 h-4 text-emerald-400 animate-pulse" />
                    <span>Pemantauan Pengunjung Aktif (Realtime Presence)</span>
                  </div>
                  <span className="text-[11px] font-mono text-gray-400">
                    Total sesi terpantau: {liveVisitors?.totalCount ?? 0}
                  </span>
                </div>
                {Array.isArray(liveVisitors?.routeCounts) && liveVisitors.routeCounts.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {liveVisitors.routeCounts.slice(0, 8).map((item) => (
                      <span
                        key={item.path}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950/80 border border-white/10 text-xs font-mono text-gray-200"
                      >
                        <span className="text-teal-300">{item.path}</span>
                        <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-200 text-[10px] font-bold">
                          {item.count}
                        </span>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400">
                    Belum ada pengunjung publik lain yang terdeteksi di saluran presence saat ini.
                  </p>
                )}
              </div>

              <div className="p-5 rounded-3xl bg-slate-900/80 border border-white/10 space-y-2.5 text-xs">
                <p className="font-bold text-white">Status Modul Terjadwal & Fitur</p>
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => handleSwitchTab('schedule')}
                    className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl bg-slate-950/70 border border-white/10 hover:border-white/20 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5 text-gray-300">
                      <CalendarClock className="w-3.5 h-3.5 text-indigo-300" />
                      Jadwal Window
                    </span>
                    <span className="font-semibold text-indigo-200">
                      {scheduleState?.activeWindow
                        ? 'Sedang Aktif'
                        : scheduleState?.upcomingWindow
                          ? 'Segera Mulai'
                          : `${(draftConfig.scheduledWindows || []).length} Agenda`}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchTab('schedule')}
                    className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl bg-slate-950/70 border border-white/10 hover:border-white/20 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5 text-gray-300">
                      <Megaphone className="w-3.5 h-3.5 text-cyan-300" />
                      Banner Pengumuman
                    </span>
                    <span className={draftConfig.announcement?.enabled ? 'text-cyan-300 font-bold' : 'text-gray-500'}>
                      {draftConfig.announcement?.enabled ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchTab('access')}
                    className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl bg-slate-950/70 border border-white/10 hover:border-white/20 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5 text-gray-300">
                      <Rocket className="w-3.5 h-3.5 text-purple-300" />
                      LaunchGuard
                    </span>
                    <span className={draftConfig.launchGuardConfig?.enabled ? 'text-amber-300 font-bold' : 'text-gray-500'}>
                      {draftConfig.launchGuardConfig?.enabled ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchTab('schedule')}
                    className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl bg-slate-950/70 border border-white/10 hover:border-white/20 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5 text-gray-300">
                      <BellRing className="w-3.5 h-3.5 text-teal-300" />
                      Webhook Alert
                    </span>
                    <span className={webhookConfig?.enabled && webhookConfig?.url ? 'text-emerald-300 font-bold' : 'text-gray-500'}>
                      {webhookConfig?.enabled && webhookConfig?.url ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {draftConfig.currentIncidentReason && (
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-400/30 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-100">
                <div>
                  <strong className="text-amber-300">Catatan Insiden Aktif: </strong>
                  <span>{draftConfig.currentIncidentReason}</span>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    commitConfig(
                      { ...draftConfig, currentIncidentReason: '' },
                      { action: 'CLEAR_INCIDENT_REASON', scope: 'incident' },
                      'Catatan insiden aktif dibersihkan.'
                    )
                  }
                  className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-amber-200 cursor-pointer"
                >
                  Hapus Catatan
                </button>
              </div>
            )}

            {/* Playbook Skenario Sekali Klik & Playbook Kustom */}
            <div className="bg-slate-900/80 border border-white/10 rounded-3xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 text-teal-300" />
                  <h3 className="text-sm font-bold text-white">
                    Playbook Skenario Sekali Klik ({MAINTENANCE_PLAYBOOKS.length + (draftConfig.customPlaybooks || []).length})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (showPlaybookForm) {
                      setEditingPlaybookId(null);
                      setNewPlaybook({ label: '', badge: 'Kustom', description: '', severity: 'info' });
                    }
                    setShowPlaybookForm((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-500/15 hover:bg-teal-500/25 border border-teal-400/30 text-xs font-semibold text-teal-200 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{showPlaybookForm ? 'Tutup Form Playbook' : 'Simpan Status Saat Ini jadi Playbook'}</span>
                </button>
              </div>

              {showPlaybookForm && (
                <form
                  onSubmit={handleSaveCustomPlaybook}
                  className="p-4 rounded-2xl bg-slate-950/75 border border-teal-500/25 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
                >
                  <input
                    type="text"
                    required
                    value={newPlaybook.label}
                    onChange={(e) => setNewPlaybook((p) => ({ ...p, label: e.target.value }))}
                    placeholder="Nama Playbook (mis: Update Galeri & Blog)"
                    className="px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={newPlaybook.badge}
                    onChange={(e) => setNewPlaybook((p) => ({ ...p, badge: e.target.value }))}
                    placeholder="Badge (mis: Kustom)"
                    className="px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
                  />
                  <select
                    value={newPlaybook.severity}
                    onChange={(e) => setNewPlaybook((p) => ({ ...p, severity: e.target.value }))}
                    className="px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
                  >
                    <option value="info">Info (Biru/Teal)</option>
                    <option value="warning">Peringatan (Amber)</option>
                    <option value="danger">Darurat (Rose)</option>
                    <option value="success">Pemulihan (Emerald)</option>
                  </select>
                  <button
                    type="submit"
                    disabled={saving || !newPlaybook.label.trim()}
                    className="px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    {editingPlaybookId ? 'Perbarui Playbook' : 'Simpan Playbook Kustom'}
                  </button>
                  <input
                    type="text"
                    value={newPlaybook.description}
                    onChange={(e) => setNewPlaybook((p) => ({ ...p, description: e.target.value }))}
                    placeholder="Deskripsi singkat skenario playbook ini (opsional)..."
                    className="sm:col-span-2 lg:col-span-4 px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
                  />
                </form>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {[...MAINTENANCE_PLAYBOOKS, ...(draftConfig.customPlaybooks || []).map((pb) => ({ ...pb, isCustom: true }))].map((pb) => {
                  const sevClass =
                    pb.severity === 'danger'
                      ? 'border-rose-500/30 hover:border-rose-400/60 bg-rose-500/[0.06]'
                      : pb.severity === 'success'
                        ? 'border-emerald-500/30 hover:border-emerald-400/60 bg-emerald-500/[0.06]'
                        : pb.severity === 'warning'
                          ? 'border-amber-500/30 hover:border-amber-400/60 bg-amber-500/[0.06]'
                          : 'border-white/10 hover:border-cyan-400/40 bg-slate-950/70';
                  return (
                    <div
                      key={pb.id}
                      className={`p-4 rounded-2xl border flex flex-col justify-between gap-2 transition-all ${sevClass}`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/10 text-gray-200">
                            {pb.badge}
                          </span>
                          {pb.isCustom && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => {
                                  setEditingPlaybookId(pb.id);
                                  setNewPlaybook({
                                    label: pb.label || '',
                                    badge: pb.badge || 'Kustom',
                                    description: pb.description || '',
                                    severity: pb.severity || 'info',
                                  });
                                  setShowPlaybookForm(true);
                                }}
                                className="p-1 rounded text-cyan-300 hover:bg-cyan-500/20 cursor-pointer"
                                aria-label="Edit playbook kustom"
                                title="Edit playbook"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => {
                                  const copyEntry = {
                                    ...pb,
                                    id: `custom-pb-${Date.now()}`,
                                    label: `${pb.label} (Salinan)`,
                                    createdAt: new Date().toISOString(),
                                  };
                                  commitConfig(
                                    {
                                      ...draftConfig,
                                      customPlaybooks: [copyEntry, ...(draftConfig.customPlaybooks || [])],
                                    },
                                    { action: 'DUPLICATE_CUSTOM_PLAYBOOK', scope: copyEntry.label },
                                    `Playbook "${copyEntry.label}" diduplikasi.`
                                  );
                                }}
                                className="px-1.5 py-0.5 rounded text-[10px] text-teal-300 hover:bg-teal-500/20 cursor-pointer"
                                title="Duplikat playbook"
                              >
                                Duplikat
                              </button>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => handleDeleteCustomPlaybook(pb.id)}
                                className="p-1 rounded text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                                aria-label="Hapus playbook kustom"
                                title="Hapus playbook"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                        <p className="text-xs font-bold text-white">{pb.label}</p>
                        <p className="text-[11px] text-gray-400 leading-snug">{pb.description}</p>
                      </div>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleApplyPlaybook(pb)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-300 hover:text-teal-200 pt-1 cursor-pointer disabled:opacity-50"
                      >
                        <Play className="w-3 h-3" />
                        Terapkan
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Kontrol Tambahan & Integrasi */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
              {/* Admin Bypass */}
              <div className="p-5 rounded-2xl bg-slate-900/80 border border-white/10 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-cyan-300 text-sm font-bold">
                    <Shield className="w-4 h-4" />
                    <span>Bypass Role Otomatis</span>
                  </div>
                  <p className="text-xs text-gray-400 leading-relaxed">
                    Role terpilih tetap dapat mengakses situs saat maintenance aktif.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    handleToggleBooleanOption(
                      'allowAdminBypass',
                      'Admin Bypass',
                      'TOGGLE_ADMIN_BYPASS'
                    )
                  }
                  className={`w-full py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    draftConfig.allowAdminBypass
                      ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/30'
                      : 'bg-white/5 text-gray-300 border border-white/10'
                  }`}
                >
                  {draftConfig.allowAdminBypass ? 'Aktif (Bypass Diizinkan)' : 'Nonaktif'}
                </button>
              </div>

              {/* HelpButton Maintenance */}
              <div className="p-5 rounded-2xl bg-slate-900/80 border border-white/10 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-teal-300 text-sm font-bold">
                    <HelpCircle className="w-4 h-4" />
                    <span>Tombol Bantuan (HelpButton)</span>
                  </div>
                  <p className="text-xs text-gray-400 leading-relaxed">
                    Mengontrol status maintenance tombol bantuan melayang di semua halaman.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    handleToggleBooleanOption(
                      'helpButtonMaintenance',
                      'Maintenance HelpButton',
                      'TOGGLE_HELP_BUTTON'
                    )
                  }
                  className={`w-full py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    draftConfig.helpButtonMaintenance
                      ? 'bg-amber-500/20 text-amber-200 border border-amber-400/30'
                      : 'bg-emerald-500/15 text-emerald-200 border border-emerald-400/30'
                  }`}
                >
                  {draftConfig.helpButtonMaintenance ? 'Sedang Maintenance' : 'Beroperasi Normal'}
                </button>
              </div>

              {/* Chatbot SaipulAI */}
              <div className="p-5 rounded-2xl bg-slate-900/80 border border-white/10 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-indigo-300 text-sm font-bold">
                    <Bot className="w-4 h-4" />
                    <span>Chatbot SaipulAI</span>
                  </div>
                  <p className="text-xs text-gray-400 leading-relaxed">
                    Matikan sementara tombol Chatbot SaipulAI di dalam menu HelpButton.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    handleToggleBooleanOption(
                      'chatbotEnabled',
                      'Chatbot SaipulAI',
                      'TOGGLE_CHATBOT_ENABLED'
                    )
                  }
                  className={`w-full py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    draftConfig.chatbotEnabled !== false
                      ? 'bg-emerald-500/15 text-emerald-200 border border-emerald-400/30'
                      : 'bg-amber-500/20 text-amber-200 border border-amber-400/30'
                  }`}
                >
                  {draftConfig.chatbotEnabled !== false ? 'Chatbot Aktif' : 'Chatbot Dinonaktifkan'}
                </button>
              </div>

              {/* Integrasi Live Discussion */}
              <div className="p-5 rounded-2xl bg-slate-900/80 border border-white/10 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-purple-300 text-sm font-bold">
                    <MessageSquare className="w-4 h-4" />
                    <span>Live Discussion Chat Lockdown</span>
                  </div>
                  <p className="text-xs text-gray-400 leading-relaxed">
                    Mengontrol kunci chat <code className="text-purple-300">maintenance_mode</code> pada Live Discussion.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleToggleLiveChat}
                  className={`w-full py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    liveChatMaintenance
                      ? 'bg-rose-500/20 text-rose-200 border border-rose-400/30'
                      : 'bg-emerald-500/15 text-emerald-200 border border-emerald-400/30'
                  }`}
                >
                  {liveChatMaintenance ? 'Chat Terkunci (Lockdown)' : 'Chat Terbuka (Online)'}
                </button>
              </div>

              {/* Visibilitas Menu Room Diskusi di HelpMenu */}
              <div className="p-5 rounded-2xl bg-slate-900/80 border border-white/10 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-emerald-300 text-sm font-bold">
                    <MessageSquare className="w-4 h-4" />
                    <span>Menu Room Diskusi (HelpMenu)</span>
                  </div>
                  <p className="text-xs text-gray-400 leading-relaxed">
                    Mengaktifkan/menonaktifkan tombol Room Diskusi (<code className="text-emerald-300">roomDiscussionEnabled</code>) di menu bantuan.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    handleToggleBooleanOption(
                      'roomDiscussionEnabled',
                      'Menu Room Diskusi',
                      'TOGGLE_ROOM_DISCUSSION'
                    )
                  }
                  className={`w-full py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    draftConfig.roomDiscussionEnabled !== false
                      ? 'bg-emerald-500/15 text-emerald-200 border border-emerald-400/30'
                      : 'bg-amber-500/20 text-amber-200 border border-amber-400/30'
                  }`}
                >
                  {draftConfig.roomDiscussionEnabled !== false ? 'Menu Aktif' : 'Menu Dinonaktifkan'}
                </button>
              </div>
            </div>

            {/* Kontrol Mode Read-Only Interaksi */}
            <div className="bg-slate-900/80 border border-white/10 rounded-3xl p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <Lock className="w-4 h-4 text-amber-300" />
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Mode Read-Only Interaksi (Tanpa Menutup Halaman)
                  </h3>
                  <p className="text-xs text-gray-400">
                    Nonaktifkan sementara aksi kirim data pada modul tertentu sambil tetap mengizinkan pengunjung membaca konten.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  { key: 'contactFormDisabled', label: 'Formulir Kontak (/contact)' },
                  { key: 'blogCommentsDisabled', label: 'Komentar Artikel (/blog/*)' },
                  { key: 'authRegistrationDisabled', label: 'Pendaftaran Akun (/register)' },
                  { key: 'authLoginDisabled', label: 'Login Pengguna (/login)' },
                  { key: 'testimonialsDisabled', label: 'Kirim Testimoni (/testimoni)' },
                  { key: 'communityDisabled', label: 'Interaksi Komunitas (/discord)' },
                  { key: 'streamingDisabled', label: 'Interaksi Streaming (/streming)' },
                ].map((item) => {
                  const locked = Boolean(readOnly[item.key]);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      disabled={saving}
                      onClick={() => handleToggleReadOnly(item.key, item.label)}
                      className={`p-4 rounded-2xl border text-left transition-all cursor-pointer disabled:opacity-50 ${
                        locked
                          ? 'bg-amber-500/15 border-amber-400/35 text-amber-100'
                          : 'bg-slate-950/70 border-white/10 text-gray-300 hover:border-white/25'
                      }`}
                    >
                      <p className="text-xs font-bold text-white">{item.label}</p>
                      <p className={`text-[11px] font-semibold mt-1 ${locked ? 'text-amber-300' : 'text-emerald-300'}`}>
                        {locked ? 'Terkunci (Read-Only)' : 'Normal (Terbuka)'}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Siaran Toast Darurat Real-Time & Kontrol Notifikasi Versi */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <form
                onSubmit={handleSendEmergencyBroadcast}
                className="lg:col-span-2 bg-slate-900/80 border border-white/10 rounded-3xl p-6 space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Radio className="w-4 h-4 text-rose-400" />
                    <div>
                      <h3 className="text-sm font-bold text-white">
                        Siaran Toast Darurat Real-Time (Pengunjung Aktif)
                      </h3>
                      <p className="text-xs text-gray-400">
                        Kirim notifikasi instan ke semua pengunjung yang sedang membuka situs via Supabase Broadcast.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <input
                    type="text"
                    value={broadcastForm.title}
                    onChange={(e) => setBroadcastForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="Judul siaran..."
                    className="px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
                  />
                  <select
                    value={broadcastForm.severity}
                    onChange={(e) => setBroadcastForm((p) => ({ ...p, severity: e.target.value }))}
                    className="px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
                  >
                    <option value="warning">Peringatan (Amber)</option>
                    <option value="danger">Darurat (Rose)</option>
                    <option value="info">Informasi (Cyan)</option>
                    <option value="success">Pemulihan (Emerald)</option>
                  </select>
                  <select
                    value={broadcastForm.targetRoute}
                    onChange={(e) => setBroadcastForm((p) => ({ ...p, targetRoute: e.target.value }))}
                    className="px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
                    title="Target rute penerima siaran"
                  >
                    <option value="">Semua Rute Publik</option>
                    {allPreviewEntries.map((p) => (
                      <option key={p.key} value={p.key}>
                        Hanya {p.key}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={5}
                    max={60}
                    value={broadcastForm.durationSec}
                    onChange={(e) => setBroadcastForm((p) => ({ ...p, durationSec: e.target.value }))}
                    placeholder="Durasi (detik)"
                    className="px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
                  />
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    required
                    value={broadcastForm.message}
                    onChange={(e) => setBroadcastForm((p) => ({ ...p, message: e.target.value }))}
                    placeholder="Contoh: Server akan restart dalam 2 menit, harap simpan perubahan Anda..."
                    className="flex-1 px-3 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setBroadcastForm((p) => ({ ...p, showPreview: !p.showPreview }))}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-200 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{broadcastForm.showPreview ? 'Tutup Pratinjau' : 'Pratinjau'}</span>
                  </button>
                  <button
                    type="submit"
                    disabled={broadcastForm.sending || !broadcastForm.message.trim()}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{broadcastForm.sending ? 'Mengirim...' : 'Kirim Siaran'}</span>
                  </button>
                </div>

                {broadcastForm.showPreview && (
                  <div
                    className={`rounded-2xl border p-3.5 text-xs ${
                      broadcastForm.severity === 'danger'
                        ? 'bg-rose-950/90 border-rose-500/50 text-rose-100'
                        : broadcastForm.severity === 'success'
                          ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-100'
                          : broadcastForm.severity === 'info'
                            ? 'bg-cyan-950/90 border-cyan-500/50 text-cyan-100'
                            : 'bg-amber-950/90 border-amber-500/50 text-amber-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <strong className="text-xs">{broadcastForm.title || 'Pemberitahuan Sistem'}</strong>
                      <span className="text-[10px] font-mono opacity-80">
                        {broadcastForm.targetRoute || 'Semua Rute'} • {broadcastForm.durationSec}d
                      </span>
                    </div>
                    <p className="opacity-90">
                      {broadcastForm.message || 'Ketik pesan siaran untuk melihat pratinjau...'}
                    </p>
                  </div>
                )}

                {Array.isArray(draftConfig.broadcastHistory) && draftConfig.broadcastHistory.length > 0 && (
                  <div className="pt-2 border-t border-white/10 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold text-gray-400">
                        Riwayat Siaran Terakhir ({draftConfig.broadcastHistory.length})
                      </p>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() =>
                          commitConfig(
                            { ...draftConfig, broadcastHistory: [] },
                            { action: 'CLEAR_BROADCAST_HISTORY', scope: 'broadcast', skipSnapshot: true },
                            'Riwayat siaran darurat dibersihkan.'
                          )
                        }
                        className="text-[11px] text-rose-300 hover:underline cursor-pointer disabled:opacity-40"
                      >
                        Hapus Riwayat
                      </button>
                    </div>
                    <div className="max-h-28 overflow-y-auto space-y-1 pr-1">
                      {draftConfig.broadcastHistory.slice(0, 5).map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-950/70 border border-white/5 text-[11px]"
                        >
                          <div className="min-w-0 truncate text-gray-300">
                            <span className="font-semibold text-white">{item.title}:</span>{' '}
                            <span>{item.message}</span>
                            {item.targetRoute && (
                              <span className="ml-1.5 font-mono text-cyan-300">({item.targetRoute})</span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setBroadcastForm((p) => ({
                                  ...p,
                                  title: item.title,
                                  message: item.message,
                                  severity: item.severity || 'warning',
                                  durationSec: item.durationSec || 12,
                                  targetRoute: item.targetRoute || '',
                                }))
                              }
                              className="text-teal-300 hover:underline cursor-pointer"
                            >
                              Muat
                            </button>
                            <button
                              type="button"
                              disabled={broadcastForm.sending}
                              onClick={async () => {
                                try {
                                  await broadcastEmergencyToast({
                                    title: item.title,
                                    message: item.message,
                                    severity: item.severity || 'warning',
                                    durationSec: item.durationSec || 12,
                                    targetRoute: item.targetRoute || '',
                                    sender: adminUser?.nama || adminUser?.email || 'Admin',
                                  });
                                  showToast('success', `Siaran "${item.title}" dikirim ulang.`);
                                } catch (err) {
                                  showToast('error', err?.message || 'Gagal mengirim ulang siaran.');
                                }
                              }}
                              className="text-rose-300 hover:underline cursor-pointer disabled:opacity-40"
                            >
                              Kirim Ulang
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </form>

              <div className="bg-slate-900/80 border border-white/10 rounded-3xl p-6 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-cyan-300 text-sm font-bold">
                    <Sparkles className="w-4 h-4" />
                    <span>Notifikasi Update Versi</span>
                  </div>
                  <p className="text-xs text-gray-400 leading-relaxed">
                    Mengontrol banner pembaruan versi aplikasi (<code className="text-cyan-300">UpdateNotification</code>) di sisi pengunjung.
                  </p>
                </div>
                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      handleToggleBooleanOption(
                        'updateNotificationEnabled',
                        'Notifikasi Update Versi',
                        'TOGGLE_UPDATE_NOTIFICATION'
                      )
                    }
                    className={`w-full py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      draftConfig.updateNotificationEnabled !== false
                        ? 'bg-emerald-500/15 text-emerald-200 border border-emerald-400/30'
                        : 'bg-amber-500/20 text-amber-200 border border-amber-400/30'
                    }`}
                  >
                    {draftConfig.updateNotificationEnabled !== false
                      ? 'Notifikasi Versi Aktif'
                      : 'Notifikasi Versi Dinonaktifkan'}
                  </button>
                  <button
                    type="button"
                    disabled={saving || draftConfig.updateNotificationEnabled === false}
                    onClick={handleForceVersionCheck}
                    className="w-full py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/30 text-xs font-semibold text-cyan-200 cursor-pointer disabled:opacity-40"
                  >
                    Paksa Cek Versi Semua Klien
                  </button>
                </div>
              </div>
            </div>

            {/* Daftar Halaman Maintenance Aktif saat ini */}
            {activePageKeys.length > 0 && (
              <div className="p-6 rounded-3xl bg-slate-900/80 border border-amber-400/25 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-amber-300">
                    Halaman dalam Mode Maintenance Selektif ({activePageKeys.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab('pages')}
                    className="text-xs text-cyan-300 hover:underline cursor-pointer"
                  >
                    Kelola di Tab Per Halaman →
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {activePageKeys.map((key) => (
                    <span
                      key={key}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/30 text-xs text-amber-200 font-mono"
                    >
                      {key}
                      <button
                        type="button"
                        onClick={() => handleTogglePage(key, false)}
                        className="text-amber-300 hover:text-white font-bold cursor-pointer"
                        title="Kembalikan Online"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'pages' && (
          <PagesControlTab
            draftConfig={draftConfig}
            scheduleState={scheduleState}
            saving={saving}
            onTogglePage={handleTogglePage}
            onBulkTogglePages={handleBulkTogglePages}
            onSavePageConfig={handleSavePageConfig}
            onPreviewPage={handlePreviewPage}
            onAddCustomPath={handleAddCustomPath}
            onRemoveCustomPath={handleRemoveCustomPath}
          />
        )}

        {activeTab === 'schedule' && (
          <ScheduleAnnouncementTab
            draftConfig={draftConfig}
            setDraftConfig={setDraftConfig}
            scheduleState={scheduleState}
            isDirty={isDirty}
            saving={saving}
            adminUser={adminUser}
            webhookConfig={webhookConfig}
            webhookSource={webhookSource}
            webhookTableMissing={webhookTableMissing}
            onDiscardDraft={() => setDraftConfig(normalizedLiveConfig)}
            onSaveSettings={() =>
              commitConfig(
                draftConfig,
                { action: 'UPDATE_SCHEDULE_ANNOUNCEMENT', scope: 'schedule' },
                'Jadwal otomatis, agenda window, dan pengumuman disimpan ke database!'
              )
            }
            onSaveWebhook={handleSaveWebhook}
            onTestWebhook={handleTestWebhook}
          />
        )}

        {activeTab === 'access' && (
          <AccessBypassTab
            draftConfig={draftConfig}
            setDraftConfig={setDraftConfig}
            isDirty={isDirty}
            saving={saving}
            adminUser={adminUser}
            onDiscardDraft={() => setDraftConfig(normalizedLiveConfig)}
            onCommitConfig={commitConfig}
          />
        )}

        {activeTab === 'appearance' && (
          <AppearanceTab
            draftConfig={draftConfig}
            setDraftConfig={setDraftConfig}
            isDirty={isDirty}
            saving={saving}
            onDiscardDraft={() => setDraftConfig(normalizedLiveConfig)}
            onSaveTextSettings={() =>
              commitConfig(
                draftConfig,
                { action: 'UPDATE_APPEARANCE', scope: 'appearance' },
                'Tampilan, tema, jadwal, dan pesan Maintenance global berhasil disimpan!'
              )
            }
          />
        )}

        {activeTab === 'preview' && (
          <div className="space-y-4">
            <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex rounded-xl bg-slate-950 border border-white/10 p-1">
                  <button
                    type="button"
                    onClick={() => setPreviewModeType('screen')}
                    className={`px-3 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                      previewModeType === 'screen'
                        ? 'bg-teal-500 text-slate-950 font-bold'
                        : 'text-gray-300 hover:text-white'
                    }`}
                  >
                    Layar Penuh Maintenance
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewModeType('notification')}
                    className={`px-3 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                      previewModeType === 'notification'
                        ? 'bg-teal-500 text-slate-950 font-bold'
                        : 'text-gray-300 hover:text-white'
                    }`}
                  >
                    Banner & Toast Notifikasi
                  </button>
                </div>

                {previewModeType === 'screen' && (
                  <>
                    <label className="text-xs text-gray-300 font-medium">Simulasikan Halaman:</label>
                    <select
                      value={previewRouteKey}
                      onChange={(e) => {
                        setPreviewRouteKey(e.target.value);
                        setPreviewPageOverride(null);
                      }}
                      className="px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white focus:outline-none focus:border-teal-400"
                    >
                      <option value="__global__">Mode Global (Seluruh Website)</option>
                      {allPreviewEntries.map((p) => {
                        const aliasCount = Array.isArray(p.matchPaths) && p.matchPaths.length > 1 ? p.matchPaths.length - 1 : 0;
                        return (
                          <option key={p.key} value={p.key}>
                            {p.label} ({p.key}{aliasCount > 0 ? ` • +${aliasCount} alias` : ''})
                          </option>
                        );
                      })}
                    </select>

                    <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-gray-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={previewSimulateExpired}
                        onChange={(e) => setPreviewSimulateExpired(e.target.checked)}
                        className="accent-teal-400"
                      />
                      <span>Simulasikan Waktu Selesai</span>
                    </label>

                    <button
                      type="button"
                      disabled={
                        !(
                          scheduleState?.effectiveGlobalEnabled ||
                          (previewRouteKey !== '__global__' && effectiveOverrides[previewRouteKey])
                        )
                      }
                      title={
                        scheduleState?.effectiveGlobalEnabled ||
                        (previewRouteKey !== '__global__' && effectiveOverrides[previewRouteKey])
                          ? 'Buka rute asli dalam Mode Preview Pengunjung'
                          : 'Aktifkan Maintenance pada rute ini dulu untuk menguji tampilan langsung di rute asli'
                      }
                      onClick={() => {
                        setPreviewMode(true);
                        navigate(previewRouteKey === '__global__' ? '/' : previewRouteKey);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 text-xs text-amber-200 font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Uji Tampilan Pengunjung di Rute Asli
                    </button>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2">
                {previewModeType === 'screen' && (
                  <div className="inline-flex rounded-xl bg-slate-950 border border-white/10 p-1 mr-1">
                    {['id', 'en'].map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => setPreviewLang(lang)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase cursor-pointer ${
                          previewLang === lang ? 'bg-cyan-500 text-slate-950' : 'text-gray-400 hover:text-white'
                        }`}
                      >
                        {lang}
                      </button>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewViewport('desktop')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs cursor-pointer ${
                    previewViewport === 'desktop'
                      ? 'bg-teal-500 text-slate-950 font-bold'
                      : 'bg-white/5 text-gray-300 border border-white/10'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  Desktop
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewport('tablet')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs cursor-pointer ${
                    previewViewport === 'tablet'
                      ? 'bg-teal-500 text-slate-950 font-bold'
                      : 'bg-white/5 text-gray-300 border border-white/10'
                  }`}
                >
                  <Tablet className="w-3.5 h-3.5" />
                  Tablet
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewport('mobile')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs cursor-pointer ${
                    previewViewport === 'mobile'
                      ? 'bg-teal-500 text-slate-950 font-bold'
                      : 'bg-white/5 text-gray-300 border border-white/10'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  Mobile
                </button>
              </div>
            </div>

            {previewModeType === 'notification' ? (
              <NotificationPreviewPanel
                draftConfig={draftConfig}
                liveChatMaintenance={liveChatMaintenance}
                viewport={previewViewport}
                broadcastForm={broadcastForm}
              />
            ) : (
              <div
                className={
                  previewViewport === 'mobile'
                    ? 'max-w-sm mx-auto'
                    : previewViewport === 'tablet'
                      ? 'max-w-2xl mx-auto'
                      : 'w-full'
                }
              >
                <Suspense
                  fallback={
                    <div className="min-h-[420px] flex items-center justify-center rounded-2xl bg-slate-900/70 border border-white/10">
                      <div className="w-8 h-8 border-4 border-teal-500/30 border-t-teal-400 rounded-full animate-spin" />
                    </div>
                  }
                >
                  <Maintenance
                    isPreview
                    simulateExpired={previewSimulateExpired}
                    previewConfig={{
                      ...draftConfig,
                      languageMode: previewLang,
                      globalEnabled: previewRouteKey === '__global__',
                    }}
                    scope={previewRouteKey === '__global__' ? 'global' : 'page'}
                    matchedPage={selectedPreviewEntry}
                    pageNote={
                      selectedPreviewEntry
                        ? draftConfig.pageNotes?.[selectedPreviewEntry.key] || ''
                        : ''
                    }
                    pageConfig={
                      previewPageOverride ||
                      (selectedPreviewEntry
                        ? draftConfig.pageConfigs?.[selectedPreviewEntry.key] || null
                        : null)
                    }
                  />
                </Suspense>
              </div>
            )}
          </div>
        )}

        {activeTab === 'database' && (
          <LogsDatabaseTab
            draftConfig={draftConfig}
            syncSource={syncSource}
            realtimeStatus={realtimeStatus}
            lastSyncedAt={lastSyncedAt}
            logs={logs}
            logsTableMissing={logsTableMissing}
            loadingLogs={loadingLogs}
            hasMoreLogs={hasMoreLogs}
            saving={saving}
            onRefreshAll={() => {
              refreshMaintenance();
              loadLogs();
            }}
            onLoadMoreLogs={() => {
              const nextLimit = Math.min(200, logsLimit + 50);
              setLogsLimit(nextLimit);
              loadLogs(nextLimit);
            }}
            onForceSyncClients={handleForceSyncClients}
            onRollbackSnapshot={handleRollbackSnapshot}
            onImportConfig={handleImportConfig}
            onPruneLogs={handlePruneLogs}
            onShowToast={showToast}
          />
        )}

        {activeTab === 'contacts' && (
          <ContactMessagesTab
            adminUser={adminUser}
            onNotify={showToast}
            onStatsChange={(stats) => setUnrepliedContactsCount(stats?.unreplied || 0)}
            cannedReplies={draftConfig.cannedReplies || []}
            onSaveCannedReplies={(nextReplies) =>
              commitConfig(
                { ...draftConfig, cannedReplies: nextReplies },
                { action: 'UPDATE_CANNED_REPLIES', scope: 'contacts', skipSnapshot: true },
                'Template balasan cepat disimpan ke database.'
              )
            }
          />
        )}
      </main>

      <ConfirmActionModal
        open={confirmModal.open}
        title={confirmModal.title}
        message={confirmModal.message}
        details={confirmModal.details}
        severity={confirmModal.severity}
        confirmLabel={confirmModal.confirmLabel}
        cancelLabel={confirmModal.cancelLabel}
        requireKeyword={confirmModal.requireKeyword}
        reasonConfig={confirmModal.reasonConfig}
        loading={saving}
        onConfirm={executeConfirm}
        onCancel={closeConfirm}
      />

      {/* Command Palette (Ctrl+K) */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start justify-center pt-20 px-4"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-3xl bg-slate-900 border border-white/15 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 py-3 border-b border-white/10">
              <Search className="w-4 h-4 text-cyan-400" />
              <input
                type="text"
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Cari tab, rute halaman, atau aksi cepat..."
                className="flex-1 bg-transparent text-sm text-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setCmdOpen(false)}
                className="p-1 rounded-lg hover:bg-white/10 text-gray-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2 space-y-1 text-xs">
              {[
                {
                  id: 'act-global',
                  label: draftConfig.globalEnabled ? 'Matikan Maintenance Global' : 'Aktifkan Maintenance Global',
                  tag: 'Aksi Cepat',
                  onRun: () => handleToggleGlobal(),
                },
                {
                  id: 'act-sync',
                  label: 'Sinkronkan Ulang Database & Log',
                  tag: 'Aksi Cepat',
                  onRun: () => {
                    refreshMaintenance();
                    loadLogs();
                  },
                },
                {
                  id: 'act-lock',
                  label: 'Kunci Layar Konsol Sekarang',
                  tag: 'Keamanan',
                  onRun: () => setIsScreenLocked(true),
                },
              ]
                .filter((a) => a.label.toLowerCase().includes(cmdQuery.toLowerCase()))
                .map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => {
                      setCmdOpen(false);
                      setCmdQuery('');
                      act.onRun();
                    }}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-white/10 text-left text-gray-200 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Power className="w-4 h-4 text-amber-300" />
                      <span>{act.label}</span>
                    </span>
                    <span className="text-[10px] text-amber-300">{act.tag}</span>
                  </button>
                ))}
              {[...MAINTENANCE_PLAYBOOKS, ...(draftConfig.customPlaybooks || [])]
                .filter((pb) => pb.label.toLowerCase().includes(cmdQuery.toLowerCase()))
                .slice(0, 4)
                .map((pb) => (
                  <button
                    key={pb.id}
                    type="button"
                    onClick={() => {
                      setCmdOpen(false);
                      setCmdQuery('');
                      handleApplyPlaybook(pb);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-white/10 text-left text-gray-200 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Play className="w-3.5 h-3.5 text-cyan-300" />
                      <span>Playbook: {pb.label}</span>
                    </span>
                    <span className="text-[10px] text-cyan-300">{pb.badge}</span>
                  </button>
                ))}
              {TABS.filter((t) =>
                t.label.toLowerCase().includes(cmdQuery.toLowerCase())
              ).map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      handleSwitchTab(tab.id);
                      setCmdOpen(false);
                      setCmdQuery('');
                    }}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-white/10 text-left text-gray-200 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 text-teal-300" />
                      <span>Tab: {tab.label}</span>
                    </span>
                    <span className="text-[10px] text-gray-500">Navigasi</span>
                  </button>
                );
              })}
              {allPreviewEntries.filter(
                (p) =>
                  p.label.toLowerCase().includes(cmdQuery.toLowerCase()) ||
                  p.key.toLowerCase().includes(cmdQuery.toLowerCase()) ||
                  (Array.isArray(p.matchPaths) &&
                    p.matchPaths.some((mp) => mp.toLowerCase().includes(cmdQuery.toLowerCase())))
              )
                .slice(0, 8)
                .map((p) => {
                  const isMaint = Boolean(effectiveOverrides[p.key]);
                  const aliases = Array.isArray(p.matchPaths)
                    ? p.matchPaths.filter((mp) => mp.toLowerCase() !== p.key.toLowerCase())
                    : [];
                  return (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => {
                        handlePreviewPage(p.key);
                        setCmdOpen(false);
                        setCmdQuery('');
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-white/10 text-left text-gray-200 cursor-pointer"
                    >
                      <span className="min-w-0 truncate pr-2">
                        Preview: <strong>{p.label}</strong>{' '}
                        <span className="font-mono text-gray-400">({p.key})</span>
                        {aliases.length > 0 && (
                          <span className="ml-1.5 text-[10px] font-mono text-purple-300">
                            [{aliases.join(', ')}]
                          </span>
                        )}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          isMaint ? 'bg-amber-500/20 text-amber-300' : 'bg-emerald-500/20 text-emerald-300'
                        }`}
                      >
                        {isMaint ? 'Maintenance' : 'Online'}
                      </span>
                    </button>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* Auto-Lock Screen Overlay */}
      {isScreenLocked && (
        <div className="fixed inset-0 z-[60] bg-slate-950/95 backdrop-blur-xl flex items-center justify-center px-4">
          <form
            onSubmit={handleUnlockScreen}
            className="w-full max-w-sm rounded-3xl bg-slate-900 border border-white/15 p-6 shadow-2xl space-y-4 text-center"
          >
            <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300">
              <Lock className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-bold text-white">Sesi Konsol Terkunci</h2>
              <p className="text-xs text-gray-400">
                Masukkan kembali password akun <span className="text-teal-300">{adminUser?.email}</span> untuk melanjutkan.
              </p>
            </div>
            {unlockError && (
              <p className="text-xs text-rose-300 bg-rose-500/15 border border-rose-500/30 rounded-xl px-3 py-2">
                {unlockError}
              </p>
            )}
            <input
              type="password"
              autoFocus
              value={unlockPassword}
              onChange={(e) => setUnlockPassword(e.target.value)}
              placeholder="Password admin..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs text-white focus:outline-none focus:border-teal-400"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleLogout}
                className="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-300 cursor-pointer"
              >
                Keluar
              </button>
              <button
                type="submit"
                disabled={unlocking}
                className="flex-1 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {unlocking ? 'Memverifikasi...' : 'Buka Kunci'}
              </button>
            </div>
            <button
              type="button"
              disabled={unlocking}
              onClick={handleUnlockViaSession}
              className="w-full py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-cyan-200 cursor-pointer disabled:opacity-50"
            >
              Verifikasi Sesi Server (OAuth / Tanpa Password)
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
