import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Database,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Radio,
  History,
  Activity,
  Download,
  Upload,
  RotateCcw,
  Search,
  Trash2,
  Zap,
  BarChart3,
  FileJson,
  XCircle,
  GitCompare,
  Calendar,
  X,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  clearCachedMaintenanceState,
  clearClientRuntimeErrors,
  computeConfigDiff,
  fetchMaintenanceLogs,
  readClientRuntimeErrors,
  readMaintenanceMetrics,
  resetMaintenanceMetrics,
  runMaintenanceDiagnostics,
  validateImportedMaintenanceJson,
} from '../../../../services/maintenanceService';

export default function LogsDatabaseTab({
  draftConfig,
  syncSource,
  realtimeStatus,
  lastSyncedAt,
  logs,
  logsTableMissing,
  loadingLogs,
  hasMoreLogs,
  saving,
  onRefreshAll,
  onLoadMoreLogs,
  onForceSyncClients,
  onRollbackSnapshot,
  onImportConfig,
  onPruneLogs,
  onShowToast,
}) {
  const fileInputRef = useRef(null);
  const [diagLoading, setDiagLoading] = useState(false);
  const [diagResult, setDiagResult] = useState(null);
  const [logSearch, setLogSearch] = useState('');
  const [logActionFilter, setLogActionFilter] = useState('ALL');
  const [logAdminFilter, setLogAdminFilter] = useState('ALL');
  const [logDateFrom, setLogDateFrom] = useState('');
  const [logDateTo, setLogDateTo] = useState('');
  const [pruneDays, setPruneDays] = useState(30);
  const [diffLog, setDiffLog] = useState(null);
  const [clientErrors, setClientErrors] = useState(() => readClientRuntimeErrors());
  const [metrics, setMetrics] = useState(() => readMaintenanceMetrics());
  const [serverLogs, setServerLogs] = useState(null);
  const [serverLogsHasMore, setServerLogsHasMore] = useState(false);
  const [serverSearching, setServerSearching] = useState(false);

  useEffect(() => {
    const onErrorLogged = () => setClientErrors(readClientRuntimeErrors());
    window.addEventListener('saipul_client_error_logged', onErrorLogged);
    return () => window.removeEventListener('saipul_client_error_logged', onErrorLogged);
  }, []);

  const handleServerQueryLogs = async (append = false) => {
    setServerSearching(true);
    try {
      const offset = append && Array.isArray(serverLogs) ? serverLogs.length : 0;
      const res = await fetchMaintenanceLogs(100, offset, {
        action: logActionFilter,
        adminName: logAdminFilter,
        dateFrom: logDateFrom,
        dateTo: logDateTo,
        search: logSearch,
      });
      const rows = res.logs || [];
      setServerLogs((prev) => (append && Array.isArray(prev) ? [...prev, ...rows] : rows));
      setServerLogsHasMore(Boolean(res.hasMore));
      if (!append) {
        onShowToast?.('success', `Ditemukan ${rows.length} log langsung dari Supabase.`);
      }
    } finally {
      setServerSearching(false);
    }
  };

  const handleRunDiagnostics = async () => {
    setDiagLoading(true);
    try {
      const res = await runMaintenanceDiagnostics({
        customPaths: draftConfig?.customPaths || [],
        realtimeStatus,
      });
      setDiagResult(res);
    } finally {
      setDiagLoading(false);
    }
  };

  const handleClearLocalCache = () => {
    clearCachedMaintenanceState();
    onRefreshAll();
    onShowToast?.('success', 'Cache browser lokal dibersihkan & disinkronkan ulang.');
  };

  const handleExportConfig = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      source: 'my-porto-maintenance-dashboard',
      config: draftConfig,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `maintenance-config-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onShowToast?.('success', 'Konfigurasi maintenance berhasil diekspor ke JSON.');
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const importedConfig = validateImportedMaintenanceJson(text);
      onImportConfig?.(importedConfig, file.name);
    } catch (err) {
      onShowToast?.('error', err?.message || 'Gagal mengimpor file JSON.');
    }
  };

  const handleExportLogs = (format) => {
    if (filteredLogs.length === 0) return;
    let content = '';
    let mime = 'application/json';
    let ext = 'json';

    if (format === 'csv') {
      const headers = ['id', 'created_at', 'admin_name', 'action', 'scope', 'details'];
      const rows = filteredLogs.map((l) =>
        headers
          .map((h) => {
            const val = h === 'details' ? JSON.stringify(l[h] || {}) : String(l[h] ?? '');
            return `"${val.replace(/"/g, '""')}"`;
          })
          .join(',')
      );
      content = [headers.join(','), ...rows].join('\n');
      mime = 'text/csv;charset=utf-8;';
      ext = 'csv';
    } else {
      content = JSON.stringify(filteredLogs, null, 2);
    }

    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `maintenance-logs-${new Date().toISOString().slice(0, 10)}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const uniqueActions = useMemo(
    () => ['ALL', ...Array.from(new Set(logs.map((l) => l.action).filter(Boolean)))],
    [logs]
  );
  const uniqueAdmins = useMemo(
    () => ['ALL', ...Array.from(new Set(logs.map((l) => l.admin_name).filter(Boolean)))],
    [logs]
  );

  const activeLogSource = serverLogs !== null ? serverLogs : logs;

  const filteredLogs = useMemo(() => {
    if (serverLogs !== null) return serverLogs;
    const q = logSearch.trim().toLowerCase();
    const fromMs = logDateFrom ? new Date(`${logDateFrom}T00:00:00`).getTime() : null;
    const toMs = logDateTo ? new Date(`${logDateTo}T23:59:59.999`).getTime() : null;

    return activeLogSource.filter((log) => {
      if (logActionFilter !== 'ALL' && log.action !== logActionFilter) return false;
      if (logAdminFilter !== 'ALL' && log.admin_name !== logAdminFilter) return false;
      if (fromMs !== null || toMs !== null) {
        const createdMs = log.created_at ? new Date(log.created_at).getTime() : NaN;
        if (Number.isNaN(createdMs)) return false;
        if (fromMs !== null && createdMs < fromMs) return false;
        if (toMs !== null && createdMs > toMs) return false;
      }
      if (!q) return true;
      return (
        String(log.action || '').toLowerCase().includes(q) ||
        String(log.admin_name || '').toLowerCase().includes(q) ||
        String(log.scope || '').toLowerCase().includes(q) ||
        JSON.stringify(log.details || {}).toLowerCase().includes(q)
      );
    });
  }, [activeLogSource, serverLogs, logSearch, logActionFilter, logAdminFilter, logDateFrom, logDateTo]);

  const diffEntries = useMemo(() => {
    if (!diffLog?.details?.snapshot) return [];
    return computeConfigDiff(draftConfig, diffLog.details.snapshot);
  }, [diffLog, draftConfig]);

  // Statistik aktivitas harian & aksi terbanyak untuk Recharts
  const chartStats = useMemo(() => {
    const byDate = new Map();
    const byAction = new Map();
    logs.forEach((log) => {
      const dateStr = log.created_at
        ? new Date(log.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })
        : '-';
      byDate.set(dateStr, (byDate.get(dateStr) || 0) + 1);
      byAction.set(log.action, (byAction.get(log.action) || 0) + 1);
    });

    const dailyData = Array.from(byDate.entries())
      .map(([tanggal, jumlah]) => ({ tanggal, jumlah }))
      .reverse()
      .slice(-10);

    const topActions = Array.from(byAction.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    return { dailyData, topActions };
  }, [logs]);

  return (
    <div className="space-y-6">
      {/* Status Koneksi Database & Realtime */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-white/10 space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-gray-400">
            <Database className="w-4 h-4 text-teal-400" />
            <span>Sumber Data Aktif</span>
          </div>
          <p className="text-sm font-bold text-white flex items-center gap-2">
            {syncSource === 'supabase' ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Supabase (system_config)</span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <span>Fallback ({syncSource})</span>
              </>
            )}
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900/80 border border-white/10 space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-gray-400">
            <Radio className="w-4 h-4 text-cyan-400" />
            <span>Status Realtime</span>
          </div>
          <p className="text-sm font-bold text-white">
            {realtimeStatus === 'SUBSCRIBED' ? (
              <span className="text-emerald-300">Terhubung (Live)</span>
            ) : (
              <span className="text-amber-300">{realtimeStatus || 'Menunggu...'}</span>
            )}
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900/80 border border-white/10 space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-gray-400">
            <Clock className="w-4 h-4 text-purple-400" />
            <span>Sinkronisasi Terakhir</span>
          </div>
          <p className="text-xs font-mono text-gray-200">
            {lastSyncedAt ? new Date(lastSyncedAt).toLocaleString('id-ID') : '-'}
          </p>
          <p className="text-[11px] font-mono text-teal-300">
            Versi Config: v{draftConfig?.configVersion || 1}
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900/80 border border-white/10 flex flex-col justify-between gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={onForceSyncClients}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/30 text-cyan-200 text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Paksa Sync Semua Klien</span>
          </button>
          <button
            type="button"
            onClick={handleClearLocalCache}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 text-xs cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Bersihkan Cache Lokal</span>
          </button>
        </div>
      </div>

      {/* Info SQL Migration bila maintenance_logs belum dijalankan */}
      {logsTableMissing && (
        <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-400/30 text-amber-100 text-xs space-y-2">
          <div className="flex items-center gap-2 font-bold text-amber-300">
            <AlertTriangle className="w-4 h-4" />
            <span>Tabel public.maintenance_logs Belum Dibuat di Supabase</span>
          </div>
          <p className="leading-relaxed text-amber-100/90">
            Konfigurasi maintenance sudah tersimpan ke <code className="text-teal-300">public.system_config</code>, namun untuk mengaktifkan pencatatan riwayat audit (<code className="text-teal-300">maintenance_logs</code>) dan siaran instan Realtime pada <code className="text-teal-300">system_config</code>, jalankan file <code className="text-cyan-300">database_supa/supabase-maintenance.sql</code> di Supabase SQL Editor.
          </p>
        </div>
      )}

      {/* Panel Diagnostik Kesehatan Sistem & Backup/Restore JSON */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-slate-900/80 border border-white/10 rounded-3xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-300">
                <Activity className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Diagnostik Kesehatan Infrastruktur</h3>
                <p className="text-xs text-gray-400">
                  Uji koneksi Supabase, Realtime, cache browser, API SaipulAI, dan audit rute App.jsx.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={diagLoading}
              onClick={handleRunDiagnostics}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 text-emerald-200 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${diagLoading ? 'animate-spin' : ''}`} />
              <span>{diagLoading ? 'Menguji...' : 'Jalankan Diagnostik'}</span>
            </button>
          </div>

          {!diagResult ? (
            <p className="text-xs text-gray-500 py-4 text-center">
              Klik &ldquo;Jalankan Diagnostik&rdquo; untuk memeriksa latensi & kesehatan seluruh modul terkait.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {diagResult.checks.map((chk) => (
                <div
                  key={chk.id}
                  className="p-3 rounded-2xl bg-slate-950/70 border border-white/10 flex items-start gap-2.5"
                >
                  {chk.status === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  ) : chk.status === 'warn' ? (
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{chk.name}</p>
                    <p className="text-[11px] text-gray-400 break-words">{chk.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Backup & Restore Konfigurasi */}
        <div className="bg-slate-900/80 border border-white/10 rounded-3xl p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-300">
                <FileJson className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Backup & Restore JSON</h3>
                <p className="text-xs text-gray-400">
                  Ekspor atau pulihkan konfigurasi <code className="text-teal-300">site_maintenance</code>.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleExportConfig}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-gray-200 cursor-pointer"
            >
              <Download className="w-4 h-4 text-teal-300" />
              <span>Export Konfigurasi (.json)</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              disabled={saving}
              onClick={() => fileInputRef.current?.click()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 text-xs font-semibold text-amber-200 cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-4 h-4" />
              <span>Import & Terapkan JSON</span>
            </button>
          </div>
        </div>
      </div>

      {/* Grafik Aktivitas Maintenance */}
      {chartStats.dailyData.length > 0 && (
        <div className="bg-slate-900/80 border border-white/10 rounded-3xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-300">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  Analitik Aktivitas Perubahan Maintenance
                </h3>
                <p className="text-xs text-gray-400">
                  Frekuensi perubahan status per hari dari {logs.length} log termuat.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {chartStats.topActions.map(([action, count]) => (
                <span
                  key={action}
                  className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-[10px] font-mono text-gray-300"
                >
                  {action}: <strong className="text-teal-300">{count}</strong>
                </span>
              ))}
            </div>
          </div>

          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartStats.dailyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis dataKey="tanggal" stroke="#94a3b8" fontSize={11} />
                <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="jumlah" name="Perubahan" fill="#14b8a6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Tabel Riwayat Perubahan */}
      <div className="bg-slate-900/80 border border-white/10 rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-300">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                Riwayat Perubahan & Rollback ({filteredLogs.length}/{logs.length})
              </h3>
              <p className="text-xs text-gray-400">
                Audit trail dari <code className="text-teal-300">public.maintenance_logs</code> dengan dukungan 1-klik rollback snapshot.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleExportLogs('csv')}
              disabled={filteredLogs.length === 0}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-200 cursor-pointer disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => handleExportLogs('json')}
              disabled={filteredLogs.length === 0}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-200 cursor-pointer disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" />
              JSON
            </button>
            <button
              type="button"
              onClick={onRefreshAll}
              disabled={loadingLogs}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-200 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingLogs ? 'animate-spin' : ''}`} />
              <span>Muat Ulang</span>
            </button>
          </div>
        </div>

        {/* Filter Log & Retensi */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-3.5 h-3.5 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={logSearch}
              onChange={(e) => setLogSearch(e.target.value)}
              placeholder="Cari aksi, scope, admin, atau detail..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
            />
          </div>
          <select
            value={logActionFilter}
            onChange={(e) => setLogActionFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-gray-200"
          >
            {uniqueActions.map((act) => (
              <option key={act} value={act}>
                {act === 'ALL' ? 'Semua Aksi' : act}
              </option>
            ))}
          </select>
          <select
            value={logAdminFilter}
            onChange={(e) => setLogAdminFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-gray-200"
          >
            {uniqueAdmins.map((adm) => (
              <option key={adm} value={adm}>
                {adm === 'ALL' ? 'Semua Admin' : adm}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-1.5">
            <select
              value={pruneDays}
              onChange={(e) => setPruneDays(Number(e.target.value))}
              className="flex-1 px-2.5 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-gray-200"
            >
              <option value={7}>Hapus &gt; 7 Hari</option>
              <option value={30}>Hapus &gt; 30 Hari</option>
              <option value={90}>Hapus &gt; 90 Hari</option>
            </select>
            <button
              type="button"
              disabled={saving || logsTableMissing}
              onClick={() => onPruneLogs?.(pruneDays)}
              title="Bersihkan log audit lama dari database"
              className="px-2.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-rose-200 text-xs cursor-pointer disabled:opacity-40"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 text-gray-400">
            <Calendar className="w-3.5 h-3.5 text-teal-400" />
            Rentang Tanggal:
          </span>
          <input
            type="date"
            value={logDateFrom}
            onChange={(e) => setLogDateFrom(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
          />
          <span className="text-gray-500">s/d</span>
          <input
            type="date"
            value={logDateTo}
            onChange={(e) => setLogDateTo(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
          />
          {(logDateFrom || logDateTo) && (
            <button
              type="button"
              onClick={() => {
                setLogDateFrom('');
                setLogDateTo('');
              }}
              className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 cursor-pointer"
            >
              Reset Tanggal
            </button>
          )}
          <button
            type="button"
            disabled={serverSearching || logsTableMissing}
            onClick={() => handleServerQueryLogs(false)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/30 text-cyan-200 font-semibold cursor-pointer disabled:opacity-40"
          >
            <Search className="w-3 h-3" />
            <span>{serverSearching ? 'Mencari di Server...' : 'Query Langsung ke Supabase'}</span>
          </button>
          {serverLogs !== null && (
            <button
              type="button"
              onClick={() => {
                setServerLogs(null);
                setServerLogsHasMore(false);
              }}
              className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 cursor-pointer"
            >
              Kembali ke Cache Lokal
            </button>
          )}
        </div>

        {filteredLogs.length === 0 ? (
          <div className="py-10 text-center text-xs text-gray-500">
            Belum ada catatan perubahan maintenance yang cocok dengan filter.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredLogs.map((log) => {
              const hasSnapshot = Boolean(log.details?.snapshot && typeof log.details.snapshot === 'object');
              const displayDetails = log.details ? { ...log.details } : {};
              delete displayDetails.snapshot;

              return (
                <div
                  key={log.id}
                  className="p-4 rounded-2xl bg-slate-950/70 border border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-teal-500/15 text-teal-300 border border-teal-500/25 text-[10px] font-mono font-bold">
                        {log.action}
                      </span>
                      <span className="text-xs font-semibold text-white">{log.admin_name}</span>
                      <span className="text-[11px] text-gray-400">• scope: {log.scope}</span>
                    </div>
                    {Object.keys(displayDetails).length > 0 && (
                      <p className="text-[11px] font-mono text-gray-400 break-all">
                        {JSON.stringify(displayDetails)}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {hasSnapshot && (
                      <>
                        <button
                          type="button"
                          onClick={() => setDiffLog(log)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/30 text-[11px] text-cyan-200 font-semibold cursor-pointer"
                        >
                          <GitCompare className="w-3 h-3" />
                          <span>Diff</span>
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => onRollbackSnapshot?.(log.details.snapshot, log)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 text-[11px] text-amber-200 font-semibold cursor-pointer disabled:opacity-40"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Rollback</span>
                        </button>
                      </>
                    )}
                    <span className="text-[11px] font-mono text-gray-400">
                      {new Date(log.created_at).toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>
              );
            })}

            {((serverLogs === null && hasMoreLogs) || (serverLogs !== null && serverLogsHasMore)) && (
              <div className="pt-2 text-center">
                <button
                  type="button"
                  disabled={loadingLogs || serverSearching}
                  onClick={() =>
                    serverLogs !== null ? handleServerQueryLogs(true) : onLoadMoreLogs()
                  }
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-200 cursor-pointer disabled:opacity-50"
                >
                  {loadingLogs || serverSearching ? 'Memuat...' : 'Muat Lebih Banyak Log'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Statistik Hit Maintenance & Monitor Error Runtime Klien */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-6 rounded-3xl bg-slate-900/80 border border-white/10 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-white">Statistik Blokir & Bypass Lokal</h3>
                <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[10px] text-gray-400">
                  Browser Lokal
                </span>
              </div>
              <p className="text-xs text-gray-400">
                Menghitung layar maintenance vs bypass pada browser ini
                {metrics.lastHitAt ? ` • Terakhir: ${new Date(metrics.lastHitAt).toLocaleString('id-ID')}` : ''}.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                resetMaintenanceMetrics();
                setMetrics(readMaintenanceMetrics());
                onShowToast?.('success', 'Statistik hit lokal direset.');
              }}
              className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-300 cursor-pointer"
            >
              Reset
            </button>
          </div>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 rounded-2xl bg-slate-950/75 border border-white/10">
              <p className="text-[11px] text-gray-400">Diblokir (Publik)</p>
              <p className="text-xl font-black text-amber-300 mt-1">{metrics.blockedHits || 0}</p>
            </div>
            <div className="p-3 rounded-2xl bg-slate-950/75 border border-white/10">
              <p className="text-[11px] text-gray-400">Bypass Token QA</p>
              <p className="text-xl font-black text-cyan-300 mt-1">{metrics.bypassHits || 0}</p>
            </div>
            <div className="p-3 rounded-2xl bg-slate-950/75 border border-white/10">
              <p className="text-[11px] text-gray-400">Bypass Admin</p>
              <p className="text-xl font-black text-emerald-300 mt-1">{metrics.adminBypassHits || 0}</p>
            </div>
          </div>
          {metrics.byPath && Object.keys(metrics.byPath).length > 0 && (
            <div className="pt-2 border-t border-white/10 flex flex-wrap gap-1.5">
              {Object.entries(metrics.byPath)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 6)
                .map(([p, count]) => (
                  <span
                    key={p}
                    className="px-2 py-0.5 rounded-lg bg-slate-950/80 border border-white/10 text-[10px] font-mono text-gray-300"
                  >
                    {p}: <strong className="text-teal-300">{count}</strong>
                  </span>
                ))}
            </div>
          )}
        </div>

        <div className="p-6 rounded-3xl bg-slate-900/80 border border-white/10 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white">
                Monitor Error Runtime Klien ({clientErrors.length})
              </h3>
              <p className="text-xs text-gray-400">
                Log crash/error komponen yang tertangkap oleh GlobalErrorBoundary.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setClientErrors(readClientRuntimeErrors())}
                className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-300 cursor-pointer"
              >
                Refresh
              </button>
              <button
                type="button"
                onClick={() => {
                  clearClientRuntimeErrors();
                  setClientErrors([]);
                  onShowToast?.('success', 'Log error runtime dibersihkan.');
                }}
                className="px-2.5 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-xs text-rose-200 cursor-pointer"
              >
                Bersihkan
              </button>
            </div>
          </div>
          {clientErrors.length === 0 ? (
            <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-3.5 py-2.5">
              Tidak ada error runtime yang tercatat. Semua halaman berjalan normal.
            </p>
          ) : (
            <div className="max-h-40 overflow-y-auto space-y-2 pr-1">
              {clientErrors.slice(0, 10).map((errItem) => (
                <div
                  key={errItem.id}
                  className="p-2.5 rounded-xl bg-rose-950/40 border border-rose-500/25 text-xs space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-rose-300">{errItem.path}</span>
                    <span className="text-[10px] text-gray-400">
                      {new Date(errItem.timestamp).toLocaleString('id-ID')}
                    </span>
                  </div>
                  <p className="text-rose-100 truncate">{errItem.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Modal Diff Snapshot Viewer */}
      {diffLog && (
        <div className="fixed inset-0 z-[65] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-3xl bg-slate-900 border border-cyan-500/30 rounded-3xl shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-white/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-cyan-500/15 text-cyan-300">
                  <GitCompare className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-white">
                    Perbandingan Diff Snapshot vs Konfigurasi Saat Ini
                  </h4>
                  <p className="text-xs text-gray-400">
                    Log: <span className="font-mono text-teal-300">{diffLog.action}</span> •{' '}
                    {new Date(diffLog.created_at).toLocaleString('id-ID')} oleh {diffLog.admin_name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDiffLog(null)}
                className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 max-h-[65vh] overflow-y-auto space-y-3">
              {diffEntries.length === 0 ? (
                <p className="text-xs text-emerald-300 text-center py-6">
                  Snapshot ini identik dengan konfigurasi live saat ini (tidak ada perbedaan).
                </p>
              ) : (
                diffEntries.map((d) => (
                  <div
                    key={d.field}
                    className="p-3.5 rounded-2xl bg-slate-950/75 border border-white/10 space-y-2 text-xs"
                  >
                    <p className="font-bold text-white">
                      {d.label}{' '}
                      <span className="text-[10px] font-mono text-gray-500">({d.field})</span>
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20">
                        <p className="text-[10px] font-bold uppercase text-rose-300 mb-0.5">
                          Saat Ini (Akan Diganti)
                        </p>
                        <p className="text-[11px] font-mono text-gray-200 break-words">
                          {d.currentPreview}
                        </p>
                      </div>
                      <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                        <p className="text-[10px] font-bold uppercase text-emerald-300 mb-0.5">
                          Target Snapshot (Hasil Rollback)
                        </p>
                        <p className="text-[11px] font-mono text-gray-200 break-words">
                          {d.snapshotPreview}
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="p-4 border-t border-white/10 flex items-center justify-end gap-2 bg-slate-900/95">
              <button
                type="button"
                onClick={() => setDiffLog(null)}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-gray-300 cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                disabled={saving || diffEntries.length === 0}
                onClick={() => {
                  const targetLog = diffLog;
                  setDiffLog(null);
                  onRollbackSnapshot?.(targetLog.details.snapshot, targetLog);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-40"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Rollback ke Snapshot Ini</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
