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
} from 'lucide-react';
import {
  MAINTENANCE_PAGE_CATALOG,
  SYSTEM_STATUS_PATH,
  detectScheduleWindowConflicts,
} from '../../../../config/maintenanceRoutes';
import WebhookSettingsCard from './WebhookSettingsCard';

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
  const announcement = draftConfig.announcement || {
    enabled: false,
    type: 'info',
    title: '',
    message: '',
    targetTime: '',
  };
  const windows = useMemo(
    () => (Array.isArray(draftConfig.scheduledWindows) ? draftConfig.scheduledWindows : []),
    [draftConfig.scheduledWindows]
  );
  const windowConflicts = useMemo(() => detectScheduleWindowConflicts(windows), [windows]);

  const updateAutoSchedule = (field, value) => {
    setDraftConfig((prev) => ({
      ...prev,
      autoSchedule: {
        ...(prev.autoSchedule || {}),
        [field]: value,
      },
    }));
  };

  const updateAnnouncement = (field, value) => {
    setDraftConfig((prev) => ({
      ...prev,
      announcement: {
        ...(prev.announcement || {}),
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
              notifyBeforeMinutes: Math.max(5, Number(newWin.notifyBeforeMinutes) || 30),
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
      notifyBeforeMinutes: Math.max(5, Number(newWin.notifyBeforeMinutes) || 30),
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
      scheduledWindows: (prev.scheduledWindows || []).filter((w) => {
        if (w.status === 'cancelled' || w.status === 'completed') return false;
        const endMs = new Date(w.endAt).getTime();
        return Number.isNaN(endMs) || endMs > now;
      }),
    }));
  };

  const finishedWindowsCount = useMemo(() => {
    const now = Date.now();
    return windows.filter((w) => {
      if (w.status === 'cancelled' || w.status === 'completed') return true;
      const endMs = new Date(w.endAt).getTime();
      return !Number.isNaN(endMs) && endMs <= now;
    }).length;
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
    const now = Date.now();
    const s = new Date(win.startAt).getTime();
    const e = new Date(win.endAt).getTime();
    if (now >= s && now < e) return { label: 'Sedang Berlangsung', cls: 'bg-amber-500/20 text-amber-300 border-amber-400/35' };
    if (now >= e) return { label: 'Selesai', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30' };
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
              onClick={onDiscardDraft}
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
              onChange={(e) => updateAutoSchedule('preWarningMinutes', Number(e.target.value) || 30)}
              className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
            />
          </div>
        </div>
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
                  setNewWin((p) => ({ ...p, notifyBeforeMinutes: Number(e.target.value) || 30 }))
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

      {/* Pengumuman Global, Pesan Pemulihan & Status Page */}
      <div className="bg-slate-900/80 border border-white/10 rounded-3xl p-6 space-y-5">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-300">
            <Megaphone className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">
              Pengumuman Banner, Pesan Pemulihan & Halaman Status
            </h3>
            <p className="text-xs text-gray-400">
              Kirim pemberitahuan pra-maintenance atau pengumuman penting ke seluruh pengunjung aktif.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-slate-950/70 border border-white/10 cursor-pointer">
            <div>
              <p className="text-xs font-bold text-white">Aktifkan Banner Pengumuman Global</p>
              <p className="text-[11px] text-gray-400 mt-0.5">
                Tampil di pojok kanan atas pengunjung meski belum ada halaman yang ditutup.
              </p>
            </div>
            <input
              type="checkbox"
              checked={Boolean(announcement.enabled)}
              onChange={(e) => updateAnnouncement('enabled', e.target.checked)}
              className="w-4 h-4 accent-teal-400 shrink-0"
            />
          </label>

          <div className="flex flex-col justify-center gap-2 p-4 rounded-2xl bg-slate-950/70 border border-white/10">
            <div className="flex items-center justify-between gap-3">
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
              />
            </div>
            <label className="flex items-center justify-between gap-2 pt-2 border-t border-white/5 text-[11px] text-gray-300 cursor-pointer">
              <span>Tampilkan juga Rute Kustom di halaman /status</span>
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
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-gray-300 mb-1">Tipe Pengumuman</label>
            <select
              value={announcement.type || 'info'}
              onChange={(e) => updateAnnouncement('type', e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
            >
              <option value="info">Informasi (Cyan)</option>
              <option value="warning">Peringatan (Amber)</option>
              <option value="success">Pembaruan Selesai (Emerald)</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs text-gray-300 mb-1">Judul Pengumuman</label>
            <input
              type="text"
              value={announcement.title || ''}
              onChange={(e) => updateAnnouncement('title', e.target.value)}
              placeholder="Contoh: Pemeliharaan Terjadwal Malam Ini Pukul 23:00 WIB"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs text-gray-300 mb-1">Isi Pesan Pengumuman</label>
            <textarea
              rows={2}
              value={announcement.message || ''}
              onChange={(e) => updateAnnouncement('message', e.target.value)}
              placeholder="Jelaskan dampak atau durasi pemeliharaan..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-300 mb-1">Waktu Target Pengumuman</label>
            <input
              type="datetime-local"
              value={toLocalDateTimeInput(announcement.targetTime || '')}
              onChange={(e) => updateAnnouncement('targetTime', fromLocalDateTimeInput(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-300 mb-1.5">
            Pesan Notifikasi Saat Layanan Kembali Online (Post-Maintenance Recovery Toast)
          </label>
          <input
            type="text"
            value={draftConfig.recoveryMessage || ''}
            onChange={(e) =>
              setDraftConfig((prev) => ({ ...prev, recoveryMessage: e.target.value }))
            }
            placeholder="Semua halaman dan layanan telah selesai perawatan dan kembali normal."
            className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
          />
        </div>

        {/* Inline Live Preview Banner Pengumuman */}
        <div className="pt-3 border-t border-white/10 space-y-2">
          <p className="text-[11px] font-semibold text-gray-400">
            Pratinjau Langsung Banner Pengumuman ({announcement.enabled ? 'Aktif' : 'Nonaktif'})
          </p>
          <div
            className={`rounded-2xl border p-3.5 text-xs ${
              announcement.type === 'warning'
                ? 'bg-amber-950/90 border-amber-500/40 text-amber-100'
                : announcement.type === 'success'
                  ? 'bg-emerald-950/90 border-emerald-500/40 text-emerald-100'
                  : 'bg-cyan-950/90 border-cyan-500/40 text-cyan-100'
            } ${!announcement.enabled ? 'opacity-60' : ''}`}
          >
            <div className="flex items-start gap-2.5">
              <Megaphone className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold">
                  {announcement.title || 'Judul Pengumuman Global'}
                </p>
                <p className="opacity-90">
                  {announcement.message || 'Isi pesan pengumuman akan tampil di sini secara real-time...'}
                </p>
                {announcement.targetTime && (
                  <p className="text-[11px] font-mono opacity-80 pt-0.5">
                    Target: {new Date(announcement.targetTime).toLocaleString('id-ID')}
                  </p>
                )}
              </div>
            </div>
          </div>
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
