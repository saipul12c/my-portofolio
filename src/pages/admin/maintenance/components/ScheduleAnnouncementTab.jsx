import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarClock,
  Megaphone,
  Plus,
  Trash2,
  Save,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Sparkles,
  Activity,
  ExternalLink,
  Clock,
  Pencil,
  AlertTriangle,
  Eraser,
  X,
  ArrowRight,
  Globe,
  EyeOff,
  Eye,
} from 'lucide-react';
import {
  MAINTENANCE_PAGE_CATALOG,
  SYSTEM_STATUS_PATH,
  detectScheduleWindowConflicts,
  resolveWindowOccurrence,
} from '../../../../config/maintenanceRoutes';
import { DEFAULT_MAINTENANCE_CONFIG, createDefaultAnnouncement } from '../../../../services/maintenanceService';
import WebhookSettingsCard from './WebhookSettingsCard';

const ANNOUNCEMENT_TEMPLATES = [
  {
    id: 'pre-maint',
    label: 'Pra-Maintenance',
    patch: {
      type: 'warning',
      title: 'Pemeliharaan Terjadwal Malam Ini',
      titleEn: 'Scheduled Maintenance Tonight',
      message: 'Beberapa fitur akan tidak tersedia sementara selama proses pembaruan sistem.',
      messageEn: 'Some features will be temporarily unavailable during our system update.',
      ctaLabel: 'Lihat Status',
      ctaLabelEn: 'View Status',
      ctaUrl: SYSTEM_STATUS_PATH,
      dismissible: true,
    },
  },
  {
    id: 'feature',
    label: 'Info Fitur',
    patch: {
      type: 'info',
      title: 'Pembaruan Fitur Baru',
      titleEn: 'New Feature Update',
      message: 'Kami baru saja memperbarui tampilan dan meningkatkan performa halaman utama.',
      messageEn: 'We just refreshed the interface and improved performance across the site.',
      ctaLabel: '',
      ctaLabelEn: '',
      ctaUrl: '',
      dismissible: true,
    },
  },
  {
    id: 'incident',
    label: 'Gangguan Kritis',
    patch: {
      type: 'danger',
      title: 'Gangguan Layanan Sementara',
      titleEn: 'Temporary Service Disruption',
      message: 'Tim sedang menangani gangguan pada layanan interaktif. Mohon tunggu pembaruan berikutnya.',
      messageEn: 'We are resolving an issue affecting interactive services. Please check back shortly.',
      ctaLabel: 'Cek /status',
      ctaLabelEn: 'Check /status',
      ctaUrl: SYSTEM_STATUS_PATH,
      dismissible: false,
    },
  },
  {
    id: 'recovered',
    label: 'Pemulihan Selesai',
    patch: {
      type: 'success',
      title: 'Pemeliharaan Selesai',
      titleEn: 'Maintenance Completed',
      message: 'Seluruh layanan telah kembali normal dan dapat digunakan seperti biasa.',
      messageEn: 'All services are back online and operating normally.',
      ctaLabel: '',
      ctaLabelEn: '',
      ctaUrl: '',
      dismissible: true,
    },
  },
];

const ANNOUNCEMENT_TYPE_META = {
  info: {
    label: 'Info',
    cls: 'bg-cyan-500/15 text-cyan-200 border-cyan-400/30',
    previewCls: 'bg-cyan-950/90 border-cyan-500/40 text-cyan-100',
  },
  warning: {
    label: 'Peringatan',
    cls: 'bg-amber-500/15 text-amber-200 border-amber-400/30',
    previewCls: 'bg-amber-950/90 border-amber-500/40 text-amber-100',
  },
  success: {
    label: 'Sukses',
    cls: 'bg-emerald-500/15 text-emerald-200 border-emerald-400/30',
    previewCls: 'bg-emerald-950/90 border-emerald-500/40 text-emerald-100',
  },
  danger: {
    label: 'Kritis',
    cls: 'bg-rose-500/20 text-rose-200 border-rose-400/35',
    previewCls: 'bg-rose-950/90 border-rose-500/50 text-rose-100',
  },
};

function getAnnouncementRuntimeStatus(ann, nowMs = Date.now()) {
  if (!ann.enabled) {
    return { label: 'Nonaktif', cls: 'bg-gray-500/20 text-gray-300 border-gray-400/30', finished: true };
  }
  if (ann.startAt) {
    const startMs = new Date(ann.startAt).getTime();
    if (!Number.isNaN(startMs) && nowMs < startMs) {
      return { label: 'Terjadwal', cls: 'bg-indigo-500/20 text-indigo-200 border-indigo-400/30', finished: false };
    }
  }
  if (ann.autoExpire !== false && ann.endAt) {
    const endMs = new Date(ann.endAt).getTime();
    if (!Number.isNaN(endMs) && nowMs >= endMs) {
      return { label: 'Kedaluwarsa', cls: 'bg-rose-500/15 text-rose-200 border-rose-400/30', finished: true };
    }
  }
  return { label: 'Aktif Tayang', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30', finished: false };
}

function emptyAnnouncementForm() {
  return {
    enabled: true,
    type: 'info',
    title: '',
    titleEn: '',
    message: '',
    messageEn: '',
    targetTime: '',
    startAt: '',
    endAt: '',
    autoExpire: true,
    targetRoutes: [],
    ctaLabel: '',
    ctaLabelEn: '',
    ctaUrl: '',
    dismissible: true,
    dismissScope: 'session',
  };
}

const RECURRENCE_LABELS = {
  daily: 'Harian',
  weekly: 'Mingguan',
  monthly: 'Bulanan',
};

const clampNotifyMinutes = (value) => Math.min(1440, Math.max(5, Number(value) || 30));

const isWindowFinished = (win, nowMs = Date.now()) => {
  if (win.status === 'cancelled' || win.status === 'completed') return true;
  // Window berulang tidak pernah "selesai" otomatis: selalu ada occurrence berikutnya.
  const occ = resolveWindowOccurrence(win, nowMs);
  return Boolean(occ && occ.endMs <= nowMs);
};

function toLocalDateTimeInput(isoValue) {
  if (!isoValue) return '';
  const d = new Date(isoValue);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalDateTimeInput(localVal) {
  if (!localVal) return '';
  const d = new Date(localVal);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
}

export default function ScheduleAnnouncementTab({
  draftConfig,
  setDraftConfig,
  scheduleState,
  isDirty,
  saving,
  adminUser,
  webhookConfig,
  webhookSource,
  webhookTableMissing,
  onSaveSettings,
  onDiscardDraft,
  onOpenAppearance,
  onSaveWebhook,
  onTestWebhook,
}) {
  const [editingWindowId, setEditingWindowId] = useState(null);
  const [newWin, setNewWin] = useState({
    title: '',
    scope: 'pages',
    pageKeys: [],
    startAt: '',
    endAt: '',
    badge: '',
    description: '',
    recurrence: 'none',
    notifyBeforeMinutes: 30,
  });

  const allRoutes = useMemo(() => {
    const custom = (draftConfig.customPaths || []).map((p) => ({
      key: p,
      label: `Rute Kustom (${p})`,
      matchPaths: [p],
    }));
    return [...MAINTENANCE_PAGE_CATALOG, ...custom];
  }, [draftConfig.customPaths]);

  const autoSchedule = draftConfig.autoSchedule || {
    autoActivate: false,
    autoExpire: false,
    preWarningMinutes: 30,
  };
  const [editingAnnouncementId, setEditingAnnouncementId] = useState(null);
  const [showAnnEnFields, setShowAnnEnFields] = useState(false);
  const [annPreviewLang, setAnnPreviewLang] = useState('id');
  const [annForm, setAnnForm] = useState(() => emptyAnnouncementForm());

  const announcements = useMemo(() => {
    if (Array.isArray(draftConfig.announcements) && draftConfig.announcements.length > 0) {
      return draftConfig.announcements;
    }
    const legacy = draftConfig.announcement;
    if (legacy && (legacy.enabled || legacy.title?.trim() || legacy.message?.trim())) {
      return [createDefaultAnnouncement({ id: 'ann-legacy', ...legacy })];
    }
    return [];
  }, [draftConfig.announcements, draftConfig.announcement]);

  const syncAnnouncements = (updater) => {
    setDraftConfig((prev) => {
      const current =
        Array.isArray(prev.announcements) && prev.announcements.length > 0
          ? prev.announcements
          : prev.announcement &&
              (prev.announcement.enabled || prev.announcement.title?.trim() || prev.announcement.message?.trim())
            ? [createDefaultAnnouncement({ id: 'ann-legacy', ...prev.announcement })]
            : [];
      const nextList = updater(current);
      const primary = nextList.find((item) => item.enabled) || nextList[0] || {
        ...emptyAnnouncementForm(),
        enabled: false,
      };
      return {
        ...prev,
        announcements: nextList,
        announcement: {
          enabled: Boolean(primary.enabled),
          type: primary.type || 'info',
          title: primary.title || '',
          titleEn: primary.titleEn || '',
          message: primary.message || '',
          messageEn: primary.messageEn || '',
          targetTime: primary.targetTime || '',
          startAt: primary.startAt || '',
          endAt: primary.endAt || '',
          autoExpire: primary.autoExpire !== false,
          targetRoutes: Array.isArray(primary.targetRoutes) ? primary.targetRoutes : [],
          ctaLabel: primary.ctaLabel || '',
          ctaLabelEn: primary.ctaLabelEn || '',
          ctaUrl: primary.ctaUrl || '',
          dismissible: primary.dismissible !== false,
          dismissScope: primary.dismissScope === 'local' ? 'local' : 'session',
        },
      };
    });
  };

  const resetAnnForm = () => {
    setEditingAnnouncementId(null);
    setAnnForm(emptyAnnouncementForm());
  };

  const handleStartEditAnnouncement = (ann) => {
    setEditingAnnouncementId(ann.id);
    setAnnForm({
      enabled: Boolean(ann.enabled),
      type: ann.type || 'info',
      title: ann.title || '',
      titleEn: ann.titleEn || '',
      message: ann.message || '',
      messageEn: ann.messageEn || '',
      targetTime: ann.targetTime || '',
      startAt: ann.startAt || '',
      endAt: ann.endAt || '',
      autoExpire: ann.autoExpire !== false,
      targetRoutes: Array.isArray(ann.targetRoutes) ? [...ann.targetRoutes] : [],
      ctaLabel: ann.ctaLabel || '',
      ctaLabelEn: ann.ctaLabelEn || '',
      ctaUrl: ann.ctaUrl || '',
      dismissible: ann.dismissible !== false,
      dismissScope: ann.dismissScope === 'local' ? 'local' : 'session',
    });
    if (ann.titleEn || ann.messageEn || ann.ctaLabelEn) {
      setShowAnnEnFields(true);
    }
  };

  const handleToggleAnnRoute = (routeKey) => {
    setAnnForm((prev) => {
      const exists = prev.targetRoutes.includes(routeKey);
      return {
        ...prev,
        targetRoutes: exists
          ? prev.targetRoutes.filter((r) => r !== routeKey)
          : [...prev.targetRoutes, routeKey],
      };
    });
  };

  const annRangeInvalid =
    Boolean(annForm.startAt && annForm.endAt) &&
    new Date(annForm.endAt).getTime() <= new Date(annForm.startAt).getTime();

  const annTargetInPast =
    Boolean(annForm.targetTime) && new Date(annForm.targetTime).getTime() <= Date.now();
  const annEndInPast =
    Boolean(annForm.endAt) && new Date(annForm.endAt).getTime() <= Date.now();

  const annCtaInvalid =
    Boolean(annForm.ctaUrl.trim()) &&
    !annForm.ctaUrl.trim().startsWith('/') &&
    !/^https?:\/\//i.test(annForm.ctaUrl.trim());

  const annFormCanSubmit =
    Boolean(annForm.title.trim()) &&
    Boolean(annForm.message.trim()) &&
    !annRangeInvalid &&
    !annCtaInvalid;

  const handleSubmitAnnouncement = (e) => {
    e.preventDefault();
    if (!annFormCanSubmit) return;

    const nowIso = new Date().toISOString();
    const cleaned = {
      enabled: Boolean(annForm.enabled),
      type: annForm.type || 'info',
      title: annForm.title.trim(),
      titleEn: annForm.titleEn.trim(),
      message: annForm.message.trim(),
      messageEn: annForm.messageEn.trim(),
      targetTime: annForm.targetTime || '',
      startAt: annForm.startAt || '',
      endAt: annForm.endAt || '',
      autoExpire: annForm.autoExpire !== false,
      targetRoutes: [...annForm.targetRoutes],
      ctaLabel: annForm.ctaLabel.trim(),
      ctaLabelEn: annForm.ctaLabelEn.trim(),
      ctaUrl: annForm.ctaUrl.trim(),
      dismissible: annForm.dismissible !== false,
      dismissScope: annForm.dismissScope === 'local' ? 'local' : 'session',
      updatedAt: nowIso,
    };

    if (editingAnnouncementId) {
      syncAnnouncements((list) =>
        list.map((item) => (item.id === editingAnnouncementId ? { ...item, ...cleaned } : item))
      );
      resetAnnForm();
      return;
    }

    const newItem = createDefaultAnnouncement({ ...cleaned, createdAt: nowIso });
    syncAnnouncements((list) => [newItem, ...list]);
    resetAnnForm();
  };

  const handleToggleAnnouncementEnabled = (id) => {
    syncAnnouncements((list) =>
      list.map((item) =>
        item.id === id
          ? { ...item, enabled: !item.enabled, updatedAt: new Date().toISOString() }
          : item
      )
    );
  };

  const handleDeleteAnnouncement = (id) => {
    syncAnnouncements((list) => list.filter((item) => item.id !== id));
    if (editingAnnouncementId === id) {
      resetAnnForm();
    }
  };

  const finishedAnnouncementsCount = useMemo(() => {
    const now = Date.now();
    return announcements.filter((a) => getAnnouncementRuntimeStatus(a, now).finished).length;
  }, [announcements]);

  const handleCleanupAnnouncements = () => {
    const now = Date.now();
    syncAnnouncements((list) =>
      list.filter((a) => !getAnnouncementRuntimeStatus(a, now).finished)
    );
  };
  const windows = useMemo(
    () => (Array.isArray(draftConfig.scheduledWindows) ? draftConfig.scheduledWindows : []),
    [draftConfig.scheduledWindows]
  );
  const windowConflicts = useMemo(() => detectScheduleWindowConflicts(windows), [windows]);
  const isWindowRangeInvalid =
    Boolean(newWin.startAt && newWin.endAt) &&
    new Date(newWin.endAt).getTime() <= new Date(newWin.startAt).getTime();

  const updateAutoSchedule = (field, value) => {
    setDraftConfig((prev) => ({
      ...prev,
      autoSchedule: {
        ...(prev.autoSchedule || {}),
        [field]: value,
      },
    }));
  };

  const applyQuickWindowPreset = (delayMins, durationMins) => {
    const start = new Date(Date.now() + delayMins * 60 * 1000);
    const end = new Date(start.getTime() + durationMins * 60 * 1000);
    setNewWin((prev) => ({
      ...prev,
      startAt: start.toISOString(),
      endAt: end.toISOString(),
    }));
  };

  const handleToggleWindowPage = (key) => {
    setNewWin((prev) => {
      const exists = prev.pageKeys.includes(key);
      return {
        ...prev,
        pageKeys: exists ? prev.pageKeys.filter((k) => k !== key) : [...prev.pageKeys, key],
      };
    });
  };

  const resetWindowForm = () => {
    setEditingWindowId(null);
    setNewWin({
      title: '',
      scope: 'pages',
      pageKeys: [],
      startAt: '',
      endAt: '',
      badge: '',
      description: '',
      recurrence: 'none',
      notifyBeforeMinutes: 30,
    });
  };

  const handleStartEditWindow = (win) => {
    setEditingWindowId(win.id);
    setNewWin({
      title: win.title || '',
      scope: win.scope === 'global' ? 'global' : 'pages',
      pageKeys: Array.isArray(win.pageKeys) ? [...win.pageKeys] : [],
      startAt: win.startAt || '',
      endAt: win.endAt || '',
      badge: win.badge || '',
      description: win.description || '',
      recurrence: win.recurrence || 'none',
      notifyBeforeMinutes: win.notifyBeforeMinutes || 30,
    });
  };

  const handleAddWindow = (e) => {
    e.preventDefault();
    if (!newWin.title.trim() || !newWin.startAt || !newWin.endAt) return;
    if (new Date(newWin.endAt).getTime() <= new Date(newWin.startAt).getTime()) return;
    if (newWin.scope === 'pages' && newWin.pageKeys.length === 0) return;

    if (editingWindowId) {
      setDraftConfig((prev) => ({
        ...prev,
        scheduledWindows: (prev.scheduledWindows || []).map((w) =>
          w.id === editingWindowId
            ? {
              ...w,
              title: newWin.title.trim(),
              scope: newWin.scope,
              pageKeys: newWin.scope === 'pages' ? [...newWin.pageKeys] : [],
              startAt: newWin.startAt,
              endAt: newWin.endAt,
              badge: newWin.badge.trim(),
              description: newWin.description.trim(),
              recurrence: newWin.recurrence || 'none',
              notifyBeforeMinutes: clampNotifyMinutes(newWin.notifyBeforeMinutes),
            }
            : w
        ),
      }));
      resetWindowForm();
      return;
    }

    const item = {
      id: `win-${Date.now()}`,
      title: newWin.title.trim(),
      scope: newWin.scope,
      pageKeys: newWin.scope === 'pages' ? [...newWin.pageKeys] : [],
      startAt: newWin.startAt,
      endAt: newWin.endAt,
      badge: newWin.badge.trim(),
      description: newWin.description.trim(),
      recurrence: newWin.recurrence || 'none',
      status: 'scheduled',
      notifyBeforeMinutes: clampNotifyMinutes(newWin.notifyBeforeMinutes),
      createdAt: new Date().toISOString(),
      createdBy: adminUser?.nama || adminUser?.email || 'Admin',
    };

    setDraftConfig((prev) => ({
      ...prev,
      scheduledWindows: [item, ...(prev.scheduledWindows || [])],
    }));
    resetWindowForm();
  };

  const handleCleanupFinishedWindows = () => {
    const now = Date.now();
    setDraftConfig((prev) => ({
      ...prev,
      scheduledWindows: (prev.scheduledWindows || []).filter((w) => !isWindowFinished(w, now)),
    }));
  };

  const finishedWindowsCount = useMemo(() => {
    const now = Date.now();
    return windows.filter((w) => isWindowFinished(w, now)).length;
  }, [windows]);

  const handleToggleCancelWindow = (id) => {
    setDraftConfig((prev) => ({
      ...prev,
      scheduledWindows: (prev.scheduledWindows || []).map((w) =>
        w.id === id
          ? { ...w, status: w.status === 'cancelled' ? 'scheduled' : 'cancelled' }
          : w
      ),
    }));
  };

  const handleDeleteWindow = (id) => {
    setDraftConfig((prev) => ({
      ...prev,
      scheduledWindows: (prev.scheduledWindows || []).filter((w) => w.id !== id),
    }));
  };

  const getWindowRuntimeStatus = (win) => {
    if (win.status === 'cancelled') return { label: 'Dibatalkan', cls: 'bg-gray-500/20 text-gray-300 border-gray-400/30' };
    if (win.status === 'completed') return { label: 'Selesai', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30' };
    const now = Date.now();
    const occ = resolveWindowOccurrence(win, now);
    if (occ && now >= occ.startMs && now < occ.endMs) {
      return { label: 'Sedang Berlangsung', cls: 'bg-amber-500/20 text-amber-300 border-amber-400/35' };
    }
    if (occ && now >= occ.endMs) {
      return { label: 'Selesai', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30' };
    }
    return { label: 'Terjadwal', cls: 'bg-indigo-500/20 text-indigo-200 border-indigo-400/30' };
  };

  return (
    <div className="space-y-6">
      {isDirty && (
        <div className="p-4 rounded-2xl bg-amber-500/15 border border-amber-400/40 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-100">
          <span>
            Anda memiliki perubahan jadwal/pengumuman yang belum disimpan ke database.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                resetWindowForm();
                resetAnnForm();
                onDiscardDraft();
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Buang Draft
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={onSaveSettings}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Simpan Sekarang
            </button>
          </div>
        </div>
      )}

      {/* Indikator Zona Waktu Aktif */}
      <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-gray-300 flex items-center gap-2">
          <Clock className="w-4 h-4 text-teal-300" />
          <span>
            Zona Waktu Input Lokal:{' '}
            <strong className="text-white font-mono">
              {Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local'}
            </strong>{' '}
            (disimpan ke database dalam format UTC ISO-8601)
          </span>
        </span>
        <span className="text-[11px] font-mono text-teal-300">
          Sekarang: {new Date().toLocaleString('id-ID')}
        </span>
      </div>

      {/* Penjadwalan Otomatis Global */}
      <div className="bg-slate-900/80 border border-white/10 rounded-3xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-500/15 text-indigo-300">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Otomatisasi Jadwal Global</h3>
              <p className="text-xs text-gray-400">
                Hubungkan <code className="text-teal-300">startedAt</code> &{' '}
                <code className="text-teal-300">targetTime</code> agar Maintenance aktif dan selesai otomatis.
              </p>
            </div>
          </div>

          {scheduleState?.isAutoExpired && (
            <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
              Auto-Expired (Target Waktu Terlewati)
            </span>
          )}
          {scheduleState?.isAutoActivated && (
            <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-400/30">
              Aktif Otomatis dari Jadwal
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-slate-950/70 border border-white/10 cursor-pointer">
            <div>
              <p className="text-xs font-bold text-white">Auto-Activate</p>
              <p className="text-[11px] text-gray-400 mt-0.5">
                Otomatis masuk maintenance saat Waktu Mulai tiba.
              </p>
            </div>
            <input
              type="checkbox"
              checked={Boolean(autoSchedule.autoActivate)}
              onChange={(e) => updateAutoSchedule('autoActivate', e.target.checked)}
              className="w-4 h-4 accent-teal-400 shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-slate-950/70 border border-white/10 cursor-pointer">
            <div>
              <p className="text-xs font-bold text-white">Auto-Expire</p>
              <p className="text-[11px] text-gray-400 mt-0.5">
                Otomatis kembali online saat Target Selesai lewat.
              </p>
            </div>
            <input
              type="checkbox"
              checked={Boolean(autoSchedule.autoExpire)}
              onChange={(e) => updateAutoSchedule('autoExpire', e.target.checked)}
              className="w-4 h-4 accent-teal-400 shrink-0"
            />
          </label>

          <div className="p-4 rounded-2xl bg-slate-950/70 border border-white/10">
            <label className="block text-xs font-bold text-white mb-1">
              Notifikasi Pra-Maintenance (Menit)
            </label>
            <input
              type="number"
              min={5}
              max={1440}
              value={autoSchedule.preWarningMinutes ?? 30}
              onChange={(e) =>
                updateAutoSchedule(
                  'preWarningMinutes',
                  e.target.value === '' ? '' : Number(e.target.value)
                )
              }
              onBlur={(e) =>
                updateAutoSchedule('preWarningMinutes', clampNotifyMinutes(e.target.value))
              }
              className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
            />
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-gray-400">
            <span>
              Waktu Mulai:{' '}
              <strong className="font-mono text-teal-300">
                {draftConfig.startedAt
                  ? new Date(draftConfig.startedAt).toLocaleString('id-ID')
                  : 'belum diatur'}
              </strong>
            </span>
            <span>
              Target Selesai:{' '}
              <strong className="font-mono text-teal-300">
                {draftConfig.targetTime
                  ? new Date(draftConfig.targetTime).toLocaleString('id-ID')
                  : 'belum diatur'}
              </strong>
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenAppearance}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-cyan-200 cursor-pointer"
          >
            Atur di Tab Tampilan & Pesan →
          </button>
        </div>

        {(autoSchedule.autoActivate && !draftConfig.startedAt) ||
        (autoSchedule.autoExpire && !draftConfig.targetTime) ? (
          <p className="text-[11px] text-amber-200 bg-amber-500/10 border border-amber-400/30 rounded-xl px-3 py-2">
            Auto-Activate / Auto-Expire aktif tetapi Waktu Mulai / Target Selesai belum diisi, sehingga
            otomatisasi tidak akan berjalan. Isi waktu acuan di tab Tampilan & Pesan.
          </p>
        ) : null}
      </div>

      {/* Agenda Maintenance Windows */}
      <div className="bg-slate-900/80 border border-white/10 rounded-3xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-cyan-500/15 text-cyan-300">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                Kalender Agenda Maintenance ({windows.length})
              </h3>
              <p className="text-xs text-gray-400">
                Jadwalkan jendela pemeliharaan untuk halaman tertentu atau seluruh situs sekaligus.
              </p>
            </div>
          </div>

          {finishedWindowsCount > 0 && (
            <button
              type="button"
              onClick={handleCleanupFinishedWindows}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-200 cursor-pointer"
            >
              <Eraser className="w-3.5 h-3.5 text-amber-300" />
              <span>Bersihkan Selesai/Batal ({finishedWindowsCount})</span>
            </button>
          )}
        </div>

        {windowConflicts.totalConflicts > 0 && (
          <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-400/35 text-xs text-rose-200 flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>
              Terdeteksi <strong>{windowConflicts.totalConflicts} irisan/konflik jadwal</strong> pada rute atau rentang waktu yang sama. Periksa badge <em>Bentrok</em> di daftar agenda di bawah.
            </span>
          </div>
        )}

        <form onSubmit={handleAddWindow} className="p-4 rounded-2xl bg-slate-950/70 border border-white/10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-teal-300">
              {editingWindowId ? 'Edit Agenda Maintenance' : 'Tambah Agenda Baru'}
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => applyQuickWindowPreset(10, 30)}
                className="px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/25 text-cyan-200 text-[11px] cursor-pointer"
              >
                <Sparkles className="w-3 h-3 inline mr-1" />
                +10m Mulai (Durasi 30m)
              </button>
              <button
                type="button"
                onClick={() => applyQuickWindowPreset(60, 120)}
                className="px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/25 text-cyan-200 text-[11px] cursor-pointer"
              >
                <Sparkles className="w-3 h-3 inline mr-1" />
                +1 Jam (Durasi 2 Jam)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-gray-400 mb-1">Judul Agenda *</label>
              <input
                type="text"
                required
                value={newWin.title}
                onChange={(e) => setNewWin((p) => ({ ...p, title: e.target.value }))}
                placeholder="Contoh: Upgrade Database Blog & Auth"
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-gray-400 mb-1">Cakupan Target</label>
              <select
                value={newWin.scope}
                onChange={(e) => setNewWin((p) => ({ ...p, scope: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
              >
                <option value="pages">Halaman Terpilih</option>
                <option value="global">Global (Seluruh Website)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-gray-400 mb-1">Waktu Mulai *</label>
              <input
                type="datetime-local"
                required
                value={toLocalDateTimeInput(newWin.startAt)}
                onChange={(e) => setNewWin((p) => ({ ...p, startAt: fromLocalDateTimeInput(e.target.value) }))}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-gray-400 mb-1">Waktu Selesai *</label>
              <input
                type="datetime-local"
                required
                value={toLocalDateTimeInput(newWin.endAt)}
                onChange={(e) => setNewWin((p) => ({ ...p, endAt: fromLocalDateTimeInput(e.target.value) }))}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-gray-400 mb-1">Badge Khusus (Opsional)</label>
              <input
                type="text"
                value={newWin.badge}
                onChange={(e) => setNewWin((p) => ({ ...p, badge: e.target.value }))}
                placeholder="Pemeliharaan Terjadwal"
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-gray-400 mb-1">Peringatan Sebelumnya (Menit)</label>
              <input
                type="number"
                min={5}
                max={1440}
                value={newWin.notifyBeforeMinutes}
                onChange={(e) =>
                  setNewWin((p) => ({
                    ...p,
                    notifyBeforeMinutes: e.target.value === '' ? '' : Number(e.target.value),
                  }))
                }
                onBlur={(e) =>
                  setNewWin((p) => ({
                    ...p,
                    notifyBeforeMinutes: clampNotifyMinutes(e.target.value),
                  }))
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-gray-400 mb-1">Pengulangan Jadwal (Recurring)</label>
              <select
                value={newWin.recurrence || 'none'}
                onChange={(e) => setNewWin((p) => ({ ...p, recurrence: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
              >
                <option value="none">Sekali Saja</option>
                <option value="daily">Harian (Setiap Hari)</option>
                <option value="weekly">Mingguan (Setiap Pekan)</option>
                <option value="monthly">Bulanan (Setiap Bulan)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-gray-400 mb-1">Deskripsi (Opsional)</label>
            <input
              type="text"
              value={newWin.description}
              onChange={(e) => setNewWin((p) => ({ ...p, description: e.target.value }))}
              placeholder="Catatan singkat yang tampil ke pengunjung..."
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
            />
          </div>

          {newWin.scope === 'pages' && (
            <div className="space-y-2">
              <label className="block text-[11px] text-gray-400">
                Pilih Halaman Terdampak ({newWin.pageKeys.length} dipilih):
              </label>
              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-2 rounded-xl bg-slate-900 border border-white/10">
                {allRoutes.map((r) => {
                  const selected = newWin.pageKeys.includes(r.key);
                  return (
                    <button
                      key={r.key}
                      type="button"
                      onClick={() => handleToggleWindowPage(r.key)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] cursor-pointer transition-colors ${selected
                        ? 'bg-teal-500 text-slate-950 font-bold'
                        : 'bg-white/5 text-gray-300 hover:bg-white/10'
                        }`}
                    >
                      {r.key}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {isWindowRangeInvalid && (
            <p className="text-[11px] text-rose-200 bg-rose-500/10 border border-rose-400/30 rounded-xl px-3 py-2">
              Waktu Selesai harus setelah Waktu Mulai.
            </p>
          )}

          <div className="flex justify-end gap-2">
            {editingWindowId && (
              <button
                type="button"
                onClick={resetWindowForm}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-300 cursor-pointer"
              >
                Batal Edit
              </button>
            )}
            <button
              type="submit"
              disabled={
                !newWin.title.trim() ||
                !newWin.startAt ||
                !newWin.endAt ||
                isWindowRangeInvalid ||
                (newWin.scope === 'pages' && newWin.pageKeys.length === 0)
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/30 text-cyan-200 text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              {editingWindowId ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {editingWindowId ? 'Simpan Perubahan Agenda' : 'Tambahkan ke Daftar Agenda'}
            </button>
          </div>
        </form>

        {windows.length === 0 ? (
          <p className="text-xs text-gray-500 text-center py-4">
            Belum ada agenda maintenance terjadwal.
          </p>
        ) : (
          <div className="space-y-2.5">
            {windows.map((win) => {
              const status = getWindowRuntimeStatus(win);
              const conflicts = windowConflicts.conflictsByWindowId[win.id] || [];
              const recurrence = win.recurrence || 'none';
              const nextOcc =
                recurrence !== 'none' && win.status !== 'cancelled' && win.status !== 'completed'
                  ? resolveWindowOccurrence(win, Date.now())
                  : null;
              return (
                <div
                  key={win.id}
                  className={`p-4 rounded-2xl bg-slate-950/70 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${conflicts.length > 0 ? 'border-rose-400/40' : 'border-white/10'
                    }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-white">{win.title}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${status.cls}`}>
                        {status.label}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] bg-white/5 text-gray-300 border border-white/10">
                        {win.scope === 'global' ? 'Global' : `${win.pageKeys?.length || 0} Halaman`}
                      </span>
                      {recurrence !== 'none' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] bg-purple-500/20 text-purple-200 border border-purple-400/30">
                          Berulang: {RECURRENCE_LABELS[recurrence] || recurrence}
                        </span>
                      )}
                      {conflicts.length > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-200 border border-rose-400/35">
                          <AlertTriangle className="w-3 h-3" />
                          Bentrok ({conflicts.map((c) => c.withTitle).join(', ')})
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-mono text-teal-300">
                      {new Date(win.startAt).toLocaleString('id-ID')} →{' '}
                      {new Date(win.endAt).toLocaleString('id-ID')}
                    </p>
                    {nextOcc && (
                      <p className="text-[11px] font-mono text-purple-300">
                        Occurrence aktif/berikutnya: {new Date(nextOcc.startMs).toLocaleString('id-ID')} →{' '}
                        {new Date(nextOcc.endMs).toLocaleString('id-ID')}
                      </p>
                    )}
                    {win.scope === 'pages' && win.pageKeys?.length > 0 && (
                      <p className="text-[11px] text-gray-400 font-mono">
                        Target: {win.pageKeys.join(', ')}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleStartEditWindow(win)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-400/25 text-xs text-cyan-200 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleCancelWindow(win.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-200 cursor-pointer"
                    >
                      {win.status === 'cancelled' ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Aktifkan</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3.5 h-3.5 text-amber-400" />
                          <span>Batalkan</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteWindow(win.id)}
                      className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 cursor-pointer"
                      aria-label="Hapus agenda"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Pengumuman Global / Per-Rute (CRUD Multi-Pengumuman), Pesan Pemulihan & Status Page */}
      <div className="bg-slate-900/80 border border-white/10 rounded-3xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-300">
              <Megaphone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                Pengumuman Banner ({announcements.length}), Pesan Pemulihan & Halaman Status
              </h3>
              <p className="text-xs text-gray-400">
                Tambah, edit, jadwalkan, atau hapus banyak pengumuman sekaligus dengan target rute & tautan aksi.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {finishedAnnouncementsCount > 0 && (
              <button
                type="button"
                onClick={handleCleanupAnnouncements}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-200 cursor-pointer"
              >
                <Eraser className="w-3.5 h-3.5 text-amber-300" />
                <span>Bersihkan Nonaktif/Kedaluwarsa ({finishedAnnouncementsCount})</span>
              </button>
            )}
            {isDirty && (
              <button
                type="button"
                disabled={saving}
                onClick={onSaveSettings}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Menyimpan...' : 'Simpan'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Toggle Halaman Status Publik */}
        <div className="p-4 rounded-2xl bg-slate-950/70 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center justify-between sm:justify-start gap-4">
            <div>
              <p className="text-xs font-bold text-white flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-teal-300" />
                Halaman Status Layanan Publik (/status)
              </p>
              <Link
                to={SYSTEM_STATUS_PATH}
                className="inline-flex items-center gap-1 text-[11px] text-cyan-300 hover:underline mt-0.5"
              >
                Buka /status <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
            <input
              type="checkbox"
              checked={draftConfig.statusPageEnabled !== false}
              onChange={(e) =>
                setDraftConfig((prev) => ({ ...prev, statusPageEnabled: e.target.checked }))
              }
              className="w-4 h-4 accent-teal-400 shrink-0 cursor-pointer"
              aria-label="Aktifkan halaman status publik"
            />
          </div>

          <label className="flex items-center justify-between gap-2 text-[11px] text-gray-300 cursor-pointer sm:border-l sm:border-white/10 sm:pl-4">
            <span>Tampilkan Rute Kustom di /status</span>
            <input
              type="checkbox"
              checked={draftConfig.showCustomPathsOnStatus !== false}
              onChange={(e) =>
                setDraftConfig((prev) => ({ ...prev, showCustomPathsOnStatus: e.target.checked }))
              }
              className="w-3.5 h-3.5 accent-teal-400 shrink-0"
            />
          </label>
        </div>

        {/* Form Tambah / Edit Pengumuman */}
        <form
          onSubmit={handleSubmitAnnouncement}
          className="p-4 rounded-2xl bg-slate-950/70 border border-white/10 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-amber-300">
              {editingAnnouncementId ? 'Edit Pengumuman' : 'Tambah Pengumuman Baru'}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {ANNOUNCEMENT_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setAnnForm((prev) => ({ ...prev, ...tpl.patch }))}
                  className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200 text-[11px] cursor-pointer"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-gray-400 mb-1">Tipe Pengumuman</label>
              <select
                value={annForm.type}
                onChange={(e) => setAnnForm((p) => ({ ...p, type: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
              >
                <option value="info">Informasi (Cyan)</option>
                <option value="warning">Peringatan (Amber)</option>
                <option value="success">Pembaruan Selesai (Emerald)</option>
                <option value="danger">Kritis / Gangguan (Rose)</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-[11px] text-gray-400 mb-1">Judul Pengumuman *</label>
              <input
                type="text"
                required
                value={annForm.title}
                onChange={(e) => setAnnForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Contoh: Pemeliharaan Terjadwal Malam Ini Pukul 23:00 WIB"
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-gray-400 mb-1">Isi Pesan Pengumuman *</label>
            <textarea
              rows={2}
              required
              value={annForm.message}
              onChange={(e) => setAnnForm((p) => ({ ...p, message: e.target.value }))}
              placeholder="Jelaskan dampak, fitur terdampak, atau durasi pemeliharaan..."
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
            />
          </div>

          {/* Waktu Tayang, Berakhir Otomatis & Target */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] text-gray-400">Mulai Tayang (Opsional)</label>
                {annForm.startAt && (
                  <button
                    type="button"
                    onClick={() => setAnnForm((p) => ({ ...p, startAt: '' }))}
                    className="inline-flex items-center gap-0.5 text-[10px] text-rose-300 hover:text-rose-200 cursor-pointer"
                  >
                    <X className="w-3 h-3" /> Clear
                  </button>
                )}
              </div>
              <input
                type="datetime-local"
                value={toLocalDateTimeInput(annForm.startAt)}
                onChange={(e) => setAnnForm((p) => ({ ...p, startAt: fromLocalDateTimeInput(e.target.value) }))}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] text-gray-400">Berakhir Otomatis (Opsional)</label>
                {annForm.endAt && (
                  <button
                    type="button"
                    onClick={() => setAnnForm((p) => ({ ...p, endAt: '' }))}
                    className="inline-flex items-center gap-0.5 text-[10px] text-rose-300 hover:text-rose-200 cursor-pointer"
                  >
                    <X className="w-3 h-3" /> Clear
                  </button>
                )}
              </div>
              <input
                type="datetime-local"
                value={toLocalDateTimeInput(annForm.endAt)}
                onChange={(e) => setAnnForm((p) => ({ ...p, endAt: fromLocalDateTimeInput(e.target.value) }))}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] text-gray-400">Waktu Target Tampil (Opsional)</label>
                {annForm.targetTime && (
                  <button
                    type="button"
                    onClick={() => setAnnForm((p) => ({ ...p, targetTime: '' }))}
                    className="inline-flex items-center gap-0.5 text-[10px] text-rose-300 hover:text-rose-200 cursor-pointer"
                  >
                    <X className="w-3 h-3" /> Clear
                  </button>
                )}
              </div>
              <input
                type="datetime-local"
                value={toLocalDateTimeInput(annForm.targetTime)}
                onChange={(e) =>
                  setAnnForm((p) => ({ ...p, targetTime: fromLocalDateTimeInput(e.target.value) }))
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
              />
            </div>
          </div>

          {/* CTA Opsional */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-gray-400 mb-1">Label Tombol CTA (Opsional)</label>
              <input
                type="text"
                value={annForm.ctaLabel}
                onChange={(e) => setAnnForm((p) => ({ ...p, ctaLabel: e.target.value }))}
                placeholder="Contoh: Lihat Halaman Status"
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-gray-400 mb-1">URL / Rute CTA (Opsional)</label>
              <input
                type="text"
                value={annForm.ctaUrl}
                onChange={(e) => setAnnForm((p) => ({ ...p, ctaUrl: e.target.value }))}
                placeholder="/status atau https://..."
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
              />
            </div>
          </div>

          {/* Toggle Opsi */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-[11px]">
            <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-900 border border-white/10 cursor-pointer">
              <span className="text-gray-200">Langsung Aktif</span>
              <input
                type="checkbox"
                checked={Boolean(annForm.enabled)}
                onChange={(e) => setAnnForm((p) => ({ ...p, enabled: e.target.checked }))}
                className="w-3.5 h-3.5 accent-teal-400"
              />
            </label>
            <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-900 border border-white/10 cursor-pointer">
              <span className="text-gray-200">Auto-Expire endAt</span>
              <input
                type="checkbox"
                checked={annForm.autoExpire !== false}
                onChange={(e) => setAnnForm((p) => ({ ...p, autoExpire: e.target.checked }))}
                className="w-3.5 h-3.5 accent-teal-400"
              />
            </label>
            <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-900 border border-white/10 cursor-pointer">
              <span className="text-gray-200">Boleh Ditutup</span>
              <input
                type="checkbox"
                checked={annForm.dismissible !== false}
                onChange={(e) => setAnnForm((p) => ({ ...p, dismissible: e.target.checked }))}
                className="w-3.5 h-3.5 accent-teal-400"
              />
            </label>
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-900 border border-white/10">
              <span className="text-gray-400">Simpan Dismiss</span>
              <select
                value={annForm.dismissScope}
                disabled={annForm.dismissible === false}
                onChange={(e) => setAnnForm((p) => ({ ...p, dismissScope: e.target.value }))}
                className="bg-transparent text-gray-200 outline-none disabled:opacity-40"
              >
                <option value="session" className="bg-slate-900">Sesi</option>
                <option value="local" className="bg-slate-900">Permanen</option>
              </select>
            </div>
          </div>

          {/* Target Rute Spesifik */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] text-gray-400">
                Target Rute ({annForm.targetRoutes.length === 0 ? 'Semua Halaman Online' : `${annForm.targetRoutes.length} Rute Terpilih`})
              </label>
              {annForm.targetRoutes.length > 0 && (
                <button
                  type="button"
                  onClick={() => setAnnForm((p) => ({ ...p, targetRoutes: [] }))}
                  className="text-[10px] text-cyan-300 hover:underline cursor-pointer"
                >
                  Jadikan Global
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 rounded-xl bg-slate-900 border border-white/10">
              {allRoutes.map((r) => {
                const selected = annForm.targetRoutes.includes(r.key);
                return (
                  <button
                    key={`ann-route-${r.key}`}
                    type="button"
                    onClick={() => handleToggleAnnRoute(r.key)}
                    className={`px-2 py-1 rounded-lg text-[11px] cursor-pointer transition-colors ${
                      selected
                        ? 'bg-amber-400 text-slate-950 font-bold'
                        : 'bg-white/5 text-gray-300 hover:bg-white/10'
                    }`}
                  >
                    {r.key}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Multi-bahasa (EN) */}
          <div className="border-t border-white/5 pt-3 space-y-3">
            <button
              type="button"
              onClick={() => setShowAnnEnFields((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-[11px] text-cyan-300 hover:text-cyan-200 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>
                {showAnnEnFields ? 'Sembunyikan' : 'Tambah'} Versi Bahasa Inggris (Opsional)
              </span>
            </button>
            {showAnnEnFields && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={annForm.titleEn}
                  onChange={(e) => setAnnForm((p) => ({ ...p, titleEn: e.target.value }))}
                  placeholder="Title (English)"
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
                />
                <input
                  type="text"
                  value={annForm.ctaLabelEn}
                  onChange={(e) => setAnnForm((p) => ({ ...p, ctaLabelEn: e.target.value }))}
                  placeholder="CTA Label (English)"
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
                />
                <textarea
                  rows={2}
                  value={annForm.messageEn}
                  onChange={(e) => setAnnForm((p) => ({ ...p, messageEn: e.target.value }))}
                  placeholder="Message (English)"
                  className="md:col-span-2 w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
                />
              </div>
            )}
          </div>

          {/* Validasi Inline */}
          {(annRangeInvalid || annCtaInvalid || annTargetInPast || annEndInPast) && (
            <div className="space-y-1.5">
              {annRangeInvalid && (
                <p className="text-[11px] text-rose-200 bg-rose-500/10 border border-rose-400/30 rounded-xl px-3 py-2">
                  Waktu Berakhir harus lebih besar dari Waktu Mulai Tayang.
                </p>
              )}
              {annCtaInvalid && (
                <p className="text-[11px] text-rose-200 bg-rose-500/10 border border-rose-400/30 rounded-xl px-3 py-2">
                  URL CTA harus diawali dengan <code className="font-mono">/</code> (rute internal) atau{' '}
                  <code className="font-mono">https://</code>.
                </p>
              )}
              {(annTargetInPast || annEndInPast) && (
                <p className="text-[11px] text-amber-200 bg-amber-500/10 border border-amber-400/30 rounded-xl px-3 py-2">
                  Perhatian: {annEndInPast ? 'Waktu Berakhir' : 'Waktu Target'} yang dipilih sudah lewat.
                  {annEndInPast && annForm.autoExpire !== false
                    ? ' Banner tidak akan tampil karena Auto-Expire aktif.'
                    : ''}
                </p>
              )}
            </div>
          )}

          {/* Pratinjau Langsung Form */}
          <div className="pt-2 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold text-gray-400">
                Pratinjau Langsung Banner ({annForm.enabled ? 'Aktif' : 'Nonaktif'})
              </p>
              <div className="flex items-center gap-1 text-[10px]">
                <button
                  type="button"
                  onClick={() => setAnnPreviewLang('id')}
                  className={`px-2 py-0.5 rounded cursor-pointer ${
                    annPreviewLang === 'id' ? 'bg-teal-500 text-slate-950 font-bold' : 'bg-white/5 text-gray-300'
                  }`}
                >
                  ID
                </button>
                <button
                  type="button"
                  onClick={() => setAnnPreviewLang('en')}
                  className={`px-2 py-0.5 rounded cursor-pointer ${
                    annPreviewLang === 'en' ? 'bg-teal-500 text-slate-950 font-bold' : 'bg-white/5 text-gray-300'
                  }`}
                >
                  EN
                </button>
              </div>
            </div>
            <div
              className={`relative rounded-2xl border p-3.5 text-xs ${
                ANNOUNCEMENT_TYPE_META[annForm.type]?.previewCls || ANNOUNCEMENT_TYPE_META.info.previewCls
              } ${!annForm.enabled ? 'opacity-60' : ''}`}
            >
              <div className={`flex items-start gap-2.5 ${annForm.dismissible !== false ? 'pr-6' : ''}`}>
                <Megaphone className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="font-bold">
                    {(annPreviewLang === 'en' && annForm.titleEn.trim()) ||
                      annForm.title ||
                      'Judul Pengumuman'}
                  </p>
                  <p className="opacity-90">
                    {(annPreviewLang === 'en' && annForm.messageEn.trim()) ||
                      annForm.message ||
                      'Isi pesan pengumuman akan tampil di sini secara real-time...'}
                  </p>
                  {(annForm.targetTime || annForm.endAt) && (
                    <p className="text-[11px] font-mono opacity-80 pt-0.5">
                      {annForm.targetTime
                        ? `Target: ${new Date(annForm.targetTime).toLocaleString('id-ID')}`
                        : `Berakhir: ${new Date(annForm.endAt).toLocaleString('id-ID')}`}
                    </p>
                  )}
                  {annForm.ctaLabel.trim() && annForm.ctaUrl.trim() && (
                    <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-lg bg-white/15 text-[11px] font-semibold">
                      {(annPreviewLang === 'en' && annForm.ctaLabelEn.trim()) || annForm.ctaLabel}
                      <ArrowRight className="w-3 h-3" />
                    </span>
                  )}
                </div>
              </div>
              {annForm.dismissible !== false && (
                <X className="w-3.5 h-3.5 absolute top-3 right-3 opacity-60" />
              )}
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            {(annForm.title || annForm.message || annForm.targetTime || annForm.startAt || annForm.endAt || editingAnnouncementId) && (
              <button
                type="button"
                onClick={resetAnnForm}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-300 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{editingAnnouncementId ? 'Batal Edit' : 'Kosongkan Form'}</span>
              </button>
            )}
            <button
              type="submit"
              disabled={!annFormCanSubmit}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/35 text-amber-200 text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              {editingAnnouncementId ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {editingAnnouncementId ? 'Simpan Perubahan Pengumuman' : 'Tambahkan Pengumuman'}
            </button>
          </div>
        </form>

        {/* Daftar Pengumuman */}
        {announcements.length === 0 ? (
          <p className="text-xs text-gray-500 text-center py-4">
            Belum ada pengumuman banner. Tambahkan pengumuman baru melalui form di atas.
          </p>
        ) : (
          <div className="space-y-2.5">
            {announcements.map((ann) => {
              const runtime = getAnnouncementRuntimeStatus(ann);
              const typeMeta = ANNOUNCEMENT_TYPE_META[ann.type] || ANNOUNCEMENT_TYPE_META.info;
              return (
                <div
                  key={ann.id}
                  className={`p-4 rounded-2xl bg-slate-950/70 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    editingAnnouncementId === ann.id ? 'border-amber-400/50' : 'border-white/10'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-white truncate">
                        {ann.title || '(Tanpa Judul)'}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${runtime.cls}`}>
                        {runtime.label}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] border ${typeMeta.cls}`}>
                        {typeMeta.label}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] bg-white/5 text-gray-300 border border-white/10">
                        {Array.isArray(ann.targetRoutes) && ann.targetRoutes.length > 0
                          ? `${ann.targetRoutes.length} Rute`
                          : 'Global'}
                      </span>
                      {ann.dismissible === false && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] bg-rose-500/15 text-rose-200 border border-rose-400/30">
                          Wajib Tampil
                        </span>
                      )}
                      {(ann.titleEn || ann.messageEn) && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] bg-cyan-500/15 text-cyan-200 border border-cyan-400/30">
                          EN
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-300 line-clamp-2">{ann.message || '(Tanpa isi pesan)'}</p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-mono text-gray-400">
                      {ann.startAt && (
                        <span>Mulai: {new Date(ann.startAt).toLocaleString('id-ID')}</span>
                      )}
                      {ann.endAt && (
                        <span>Berakhir: {new Date(ann.endAt).toLocaleString('id-ID')}</span>
                      )}
                      {ann.targetTime && (
                        <span className="text-teal-300">
                          Target: {new Date(ann.targetTime).toLocaleString('id-ID')}
                        </span>
                      )}
                      {ann.ctaLabel && ann.ctaUrl && (
                        <span className="text-cyan-300">CTA: {ann.ctaLabel} ({ann.ctaUrl})</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleStartEditAnnouncement(ann)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-400/25 text-xs text-cyan-200 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleAnnouncementEnabled(ann.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-200 cursor-pointer"
                    >
                      {ann.enabled ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5 text-amber-400" />
                          <span>Nonaktifkan</span>
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Aktifkan</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteAnnouncement(ann.id)}
                      className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 cursor-pointer"
                      aria-label="Hapus pengumuman"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pesan Pemulihan dengan Tombol Reset Default */}
        <div className="pt-3 border-t border-white/10 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-medium text-gray-300">
              Pesan Notifikasi Saat Layanan Kembali Online (Post-Maintenance Recovery Toast)
            </label>
            {draftConfig.recoveryMessage !== DEFAULT_MAINTENANCE_CONFIG.recoveryMessage && (
              <button
                type="button"
                onClick={() =>
                  setDraftConfig((prev) => ({
                    ...prev,
                    recoveryMessage: DEFAULT_MAINTENANCE_CONFIG.recoveryMessage,
                  }))
                }
                className="inline-flex items-center gap-1 text-[11px] text-cyan-300 hover:text-cyan-200 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset Default</span>
              </button>
            )}
          </div>
          <input
            type="text"
            value={draftConfig.recoveryMessage || ''}
            onChange={(e) =>
              setDraftConfig((prev) => ({ ...prev, recoveryMessage: e.target.value }))
            }
            placeholder={DEFAULT_MAINTENANCE_CONFIG.recoveryMessage}
            className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          disabled={saving}
          onClick={onSaveSettings}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-teal-500 to-cyan-600 hover:from-teal-400 hover:to-cyan-500 text-slate-950 font-bold text-sm shadow-lg shadow-teal-500/20 disabled:opacity-50 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Menyimpan...' : 'Simpan Jadwal & Pengumuman ke Database'}</span>
        </button>
      </div>

      <WebhookSettingsCard
        webhookConfig={webhookConfig}
        webhookSource={webhookSource}
        webhookTableMissing={webhookTableMissing}
        saving={saving}
        onSaveWebhook={onSaveWebhook}
        onTestWebhook={onTestWebhook}
      />
    </div>
  );
}
