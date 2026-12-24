import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  RefreshCw,
  Download,
  Printer,
  AlertTriangle,
  CheckCircle2,
  Trash2,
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
import { runMaintenanceDiagnostics } from '../../../../services/maintenanceService';
import {
  buildPostMortemMarkdown,
  clearServerClientErrors,
  computeUptimeSummary,
  fetchAnalyticsDaily,
  fetchIncidentNotes,
  fetchServerClientErrors,
  fetchUptimeHistory,
  openPrintablePostMortem,
  recordUptimeChecks,
  toggleServerClientErrorResolved,
} from '../../../../services/maintenanceEnterpriseService';

export default function AnalyticsUptimeTab({
  draftConfig,
  logs = [],
  realtimeStatus,
  onNotify,
}) {
  const [uptimeChecks, setUptimeChecks] = useState([]);
  const [uptimeSource, setUptimeSource] = useState('local');
  const [runningProbe, setRunningProbe] = useState(false);

  const [analyticsRows, setAnalyticsRows] = useState([]);
  const [analyticsSource, setAnalyticsSource] = useState('local');

  const [errors, setErrors] = useState([]);
  const [errorsSource, setErrorsSource] = useState('local');
  const [showResolved, setShowResolved] = useState(false);

  const [notes, setNotes] = useState([]);

  const loadData = useCallback(async () => {
    const [upRes, anRes, errRes, noteRes] = await Promise.all([
      fetchUptimeHistory(60),
      fetchAnalyticsDaily(14),
      fetchServerClientErrors(50),
      fetchIncidentNotes(30),
    ]);
    setUptimeChecks(upRes.checks || []);
    setUptimeSource(upRes.source);
    setAnalyticsRows(anRes.rows || []);
    setAnalyticsSource(anRes.source);
    setErrors(errRes.errors || []);
    setErrorsSource(errRes.source);
    setNotes(noteRes.notes || []);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRunProbe = async () => {
    setRunningProbe(true);
    try {
      const res = await runMaintenanceDiagnostics({
        customPaths: draftConfig?.customPaths || [],
        realtimeStatus,
      });
      await recordUptimeChecks(res.checks || []);
      await loadData();
      onNotify?.('success', 'Sampel uptime & latensi baru berhasil direkam.');
    } catch (err) {
      onNotify?.('error', err?.message || 'Gagal menjalankan pemeriksaan uptime.');
    } finally {
      setRunningProbe(false);
    }
  };

  const uptimeSummary = useMemo(() => computeUptimeSummary(uptimeChecks), [uptimeChecks]);

  const latencyChartData = useMemo(
    () =>
      uptimeChecks
        .filter((c) => typeof c.latency_ms === 'number')
        .slice(0, 16)
        .reverse()
        .map((c) => ({
          label: `${(c.target_name || c.target_id).slice(0, 14)} ${new Date(c.checked_at).toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
          })}`,
          latency: c.latency_ms,
        })),
    [uptimeChecks]
  );

  const analyticsChartData = useMemo(() => {
    const byDay = {};
    analyticsRows.forEach((row) => {
      const d = String(row.day || '');
      if (!byDay[d]) byDay[d] = { day: d, blocked: 0, bypass: 0, views: 0 };
      byDay[d].blocked += Number(row.blocked_hits || 0);
      byDay[d].bypass += Number(row.bypass_hits || 0) + Number(row.admin_bypass_hits || 0);
      byDay[d].views += Number(row.page_views || 0);
    });
    return Object.values(byDay);
  }, [analyticsRows]);

  const filteredErrors = useMemo(
    () => (showResolved ? errors : errors.filter((e) => !e.resolved)),
    [errors, showResolved]
  );

  const handleDownloadMarkdown = () => {
    const md = buildPostMortemMarkdown({
      incidentHistory: draftConfig?.incidentHistory || [],
      logs,
      uptimeSummary,
      notes,
    });
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `post-mortem-maintenance-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintPdf = () => {
    const ok = openPrintablePostMortem({
      incidentHistory: draftConfig?.incidentHistory || [],
      logs,
      uptimeSummary,
      notes,
    });
    if (!ok) {
      onNotify?.('error', 'Popup diblokir browser. Izinkan popup untuk mencetak PDF.');
    }
  };

  return (
    <div className="space-y-8">
      {/* Header actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white">Uptime, Latensi, Error Server & Post-Mortem</h2>
          <p className="text-xs text-gray-400 mt-0.5">
            Sumber uptime: {uptimeSource === 'supabase' ? 'Supabase' : 'Lokal'} · Analitik: {analyticsSource === 'supabase' ? 'Supabase' : 'Lokal'} · Error: {errorsSource === 'supabase' ? 'Supabase' : 'Lokal'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={runningProbe}
            onClick={handleRunProbe}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-50 min-h-[40px]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${runningProbe ? 'animate-spin' : ''}`} aria-hidden="true" />
            {runningProbe ? 'Memeriksa...' : 'Jalankan Cek Uptime'}
          </button>
          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-200 cursor-pointer min-h-[40px]"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export .MD
          </button>
          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-200 cursor-pointer min-h-[40px]"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            Cetak / PDF
          </button>
        </div>
      </div>

      {/* Real measured summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="p-5 rounded-2xl bg-slate-900 border border-white/10 space-y-1">
          <p className="text-xs text-gray-400">Uptime dari Sampel Tercatat</p>
          <p className="text-2xl font-bold text-white">
            {uptimeSummary.uptimePct !== null ? `${uptimeSummary.uptimePct}%` : '-'}
          </p>
          <p className="text-[11px] text-gray-500">{uptimeSummary.totalChecks} sampel tersimpan</p>
        </div>
        <div className="p-5 rounded-2xl bg-slate-900 border border-white/10 space-y-1">
          <p className="text-xs text-gray-400">Rata-rata Latensi Probe</p>
          <p className="text-2xl font-bold text-teal-300">
            {uptimeSummary.avgLatencyMs !== null ? `${uptimeSummary.avgLatencyMs} ms` : '-'}
          </p>
          <p className="text-[11px] text-gray-500">Hanya dari hasil cek yang diukur</p>
        </div>
        <div className="p-5 rounded-2xl bg-slate-900 border border-white/10 space-y-1">
          <p className="text-xs text-gray-400">Error Runtime Belum Selesai</p>
          <p className="text-2xl font-bold text-amber-300">
            {errors.filter((e) => !e.resolved).length}
          </p>
          <p className="text-[11px] text-gray-500">Total tersimpan: {errors.length}</p>
        </div>
      </div>

      {/* Latency Chart */}
      <section className="p-6 rounded-2xl bg-slate-900 border border-white/10 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <Activity className="w-4 h-4 text-teal-400" aria-hidden="true" />
          <h3>Latensi pemeriksaan terakhir (ms)</h3>
        </div>
        {latencyChartData.length === 0 ? (
          <p className="text-xs text-gray-400 py-8 text-center rounded-xl bg-slate-950 border border-white/5">
            Belum ada data latensi. Klik "Jalankan Cek Uptime" untuk mulai merekam metrik nyata.
          </p>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={latencyChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', fontSize: 12 }}
                />
                <Bar dataKey="latency" name="Latensi (ms)" fill="#14b8a6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Daily Analytics Chart */}
      <section className="p-6 rounded-2xl bg-slate-900 border border-white/10 space-y-4">
        <h3 className="text-sm font-bold text-white">Hit maintenance vs bypass per hari (14 hari terakhir)</h3>
        {analyticsChartData.length === 0 ? (
          <p className="text-xs text-gray-400 py-8 text-center rounded-xl bg-slate-950 border border-white/5">
            Belum ada histori di tabel <code>maintenance_analytics_daily</code>. Jalankan migrasi SQL untuk mengaktifkan pengumpulan metrik server.
          </p>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analyticsChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="day" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', fontSize: 12 }}
                />
                <Bar dataKey="blocked" name="Terkena Maintenance" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="bypass" name="Bypass" fill="#14b8a6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Centralized Server Client Errors */}
      <section className="p-6 rounded-2xl bg-slate-900 border border-white/10 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <AlertTriangle className="w-4 h-4 text-amber-400" aria-hidden="true" />
            <h3>Log Error Runtime Klien Terpusat</h3>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-2 text-gray-300 cursor-pointer">
              <input
                type="checkbox"
                checked={showResolved}
                onChange={(e) => setShowResolved(e.target.checked)}
                className="accent-teal-400"
              />
              <span>Tampilkan yang selesai</span>
            </label>
            {errors.length > 0 && (
              <button
                type="button"
                onClick={async () => {
                  const ok = await clearServerClientErrors();
                  await loadData();
                  if (ok) {
                    onNotify?.('success', 'Log error runtime dibersihkan.');
                  } else {
                    onNotify?.('error', 'Gagal membersihkan log error di server.');
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/15 text-rose-200 border border-rose-400/30 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Bersihkan
              </button>
            )}
          </div>
        </div>

        {filteredErrors.length === 0 ? (
          <p className="text-xs text-gray-400 py-5 rounded-xl bg-slate-950 border border-white/5 px-4">
            Tidak ada error runtime yang perlu ditangani saat ini.
          </p>
        ) : (
          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {filteredErrors.map((err) => (
              <div
                key={err.id}
                className="p-4 rounded-xl bg-slate-950 border border-white/10 text-xs flex flex-col sm:flex-row sm:items-start justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <p className="font-semibold text-white break-words">{err.message}</p>
                  <p className="text-gray-400 font-mono">
                    {err.path || '/'} · {err.source || 'Client'} ·{' '}
                    {err.timestamp ? new Date(err.timestamp).toLocaleString('id-ID') : '-'}
                  </p>
                </div>
                {errorsSource === 'supabase' && (
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await toggleServerClientErrorResolved(err.id, !err.resolved);
                        if (!ok) onNotify?.('error', 'Gagal memperbarui status error di server.');
                      loadData();
                    }}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg shrink-0 cursor-pointer border ${
                      err.resolved
                        ? 'bg-white/5 text-gray-300 border-white/10'
                        : 'bg-emerald-500/15 text-emerald-200 border-emerald-400/30'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {err.resolved ? 'Buka Lagi' : 'Selesai'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
