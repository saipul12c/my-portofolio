import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import SEO from '../../components/SEO';
import {
  Activity,
  CheckCircle2,
  Wrench,
  Clock,
  RefreshCw,
  ArrowLeft,
  CalendarClock,
  MessageSquare,
  Bot,
  HelpCircle,
  Lock,
  Megaphone,
} from 'lucide-react';
import { useMaintenance } from '../../context/useMaintenance';
import {
  MAINTENANCE_PAGE_CATALOG,
  isDynamicBypassPath,
} from '../../config/maintenanceRoutes';

export default function SystemStatus() {
  const {
    config,
    scheduleState,
    liveChatMaintenance,
    syncSource,
    realtimeStatus,
    lastSyncedAt,
    refreshMaintenance,
  } = useMaintenance();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshMaintenance();
    } finally {
      setRefreshing(false);
    }
  };

  const effectiveGlobal = Boolean(scheduleState?.effectiveGlobalEnabled);
  const overrides = useMemo(
    () => scheduleState?.effectivePageOverrides || config?.pageOverrides || {},
    [scheduleState?.effectivePageOverrides, config?.pageOverrides]
  );

  const groupedCatalog = useMemo(() => {
    const groups = new Map();
    MAINTENANCE_PAGE_CATALOG.forEach((entry) => {
      if (!groups.has(entry.category)) groups.set(entry.category, []);
      const whitelisted = isDynamicBypassPath(entry.key, config);
      groups.get(entry.category).push({
        ...entry,
        isWhitelisted: whitelisted,
        isMaint: !whitelisted && (effectiveGlobal || overrides[entry.key] === true),
        customCfg: config?.pageConfigs?.[entry.key] || null,
      });
    });

    const customPaths = Array.isArray(config?.customPaths) ? config.customPaths : [];
    if (config?.showCustomPathsOnStatus !== false && customPaths.length > 0) {
      groups.set(
        'Rute Kustom',
        customPaths.map((p) => {
          const whitelisted = isDynamicBypassPath(p, config);
          return {
            key: p,
            label: `Rute Kustom (${p})`,
            category: 'Rute Kustom',
            isWhitelisted: whitelisted,
            isMaint: !whitelisted && (effectiveGlobal || overrides[p] === true),
            customCfg: config?.pageConfigs?.[p] || null,
          };
        })
      );
    }
    return Array.from(groups.entries());
  }, [effectiveGlobal, overrides, config]);

  const activeCount = useMemo(
    () =>
      MAINTENANCE_PAGE_CATALOG.filter(
        (e) => !isDynamicBypassPath(e.key, config) && (effectiveGlobal || overrides[e.key] === true)
      ).length,
    [effectiveGlobal, overrides, config]
  );

  const recentIncidents = useMemo(
    () => (Array.isArray(config?.incidentHistory) ? config.incidentHistory.slice(0, 5) : []),
    [config?.incidentHistory]
  );

  const upcomingWindows = useMemo(() => {
    const now = Date.now();
    return (Array.isArray(config?.scheduledWindows) ? config.scheduledWindows : []).filter((w) => {
      if (!w || w.status === 'cancelled' || w.status === 'completed') return false;
      const endMs = new Date(w.endAt).getTime();
      return Number.isNaN(endMs) || endMs > now;
    });
  }, [config?.scheduledWindows]);

  if (config?.statusPageEnabled === false) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center px-6 py-16 text-center text-white">
        <SEO title="Status Layanan Tidak Aktif" noindex={true} canonicalPath="/status" />
        <Activity className="w-12 h-12 text-gray-500 mb-4" />
        <h1 className="text-2xl font-bold mb-2">Halaman Status Publik Dinonaktifkan</h1>
        <p className="text-sm text-gray-400 max-w-md mb-6">
          Administrator saat ini menonaktifkan tampilan halaman status layanan publik.
        </p>
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-500 text-slate-950 font-semibold text-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Beranda
        </Link>
      </div>
    );
  }

  const readOnly = config?.readOnlyControls || {};

  return (
    <div className="min-h-screen bg-slate-950 text-white px-4 sm:px-6 py-10">
      <SEO
        title="Status Layanan Sistem"
        description="Pemantauan status layanan, ketersediaan API, dan jadwal pemeliharaan sistem portofolio Syaiful Mukmin."
        keywords="Status Sistem, Uptime, Maintenance, Syaiful Mukmin"
        canonicalPath="/status"
        noindex={true}
      />

      <div className="max-w-5xl mx-auto space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-300"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Beranda
          </Link>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-500/15 hover:bg-teal-500/25 border border-teal-400/30 text-xs font-semibold text-teal-200 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Perbarui Status</span>
          </button>
        </div>

        {/* Overall Banner */}
        <div
          className={`p-6 sm:p-8 rounded-3xl border ${effectiveGlobal
            ? 'bg-amber-500/10 border-amber-400/40'
            : activeCount > 0 || liveChatMaintenance
              ? 'bg-cyan-500/10 border-cyan-400/30'
              : 'bg-emerald-500/10 border-emerald-400/30'
            }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-slate-900/80 border border-white/10 flex items-center justify-center shrink-0">
                {effectiveGlobal || activeCount > 0 ? (
                  <Wrench className="w-6 h-6 text-amber-300" />
                ) : (
                  <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                )}
              </div>
              <div>
                <h1 className="text-2xl font-extrabold">
                  {effectiveGlobal
                    ? 'Seluruh Sistem Dalam Perawatan'
                    : activeCount > 0
                      ? `${activeCount} Grup Halaman Sedang Maintenance`
                      : 'Semua Layanan Beroperasi Normal'}
                </h1>
                <p className="text-xs text-gray-300 mt-1">
                  Sumber sinkronisasi: <span className="font-mono text-teal-300">{syncSource}</span> •
                  Realtime: <span className="font-mono text-cyan-300">{realtimeStatus}</span>
                  {lastSyncedAt
                    ? ` • Terakhir diperbarui ${new Date(lastSyncedAt).toLocaleString('id-ID')}`
                    : ''}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Pengumuman Aktif */}
        {config?.announcement?.enabled && (
          <div className="p-5 rounded-2xl bg-cyan-500/10 border border-cyan-400/30 flex items-start gap-3">
            <Megaphone className="w-5 h-5 text-cyan-300 shrink-0 mt-0.5" />
            <div className="text-sm space-y-1">
              <p className="font-bold text-white">{config.announcement.title || 'Pengumuman Layanan'}</p>
              <p className="text-xs text-gray-300">{config.announcement.message}</p>
            </div>
          </div>
        )}

        {/* Alasan Insiden Aktif */}
        {(effectiveGlobal || activeCount > 0) && config?.currentIncidentReason && (
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-100">
            <strong className="text-amber-300">Keterangan Insiden Aktif: </strong>
            <span>{config.currentIncidentReason}</span>
          </div>
        )}

        {/* Layanan Ekosistem & Interaksi */}
        <div className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-gray-400">
            Layanan Inti & Kontrol Interaksi
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              {
                label: 'Tombol Bantuan (HelpButton)',
                icon: HelpCircle,
                ok: !config?.helpButtonMaintenance,
                offText: 'Maintenance',
              },
              {
                label: 'Chatbot SaipulAI',
                icon: Bot,
                ok: config?.chatbotEnabled !== false,
                offText: 'Dinonaktifkan',
              },
              {
                label: 'Live Discussion Chat',
                icon: MessageSquare,
                ok: !liveChatMaintenance && config?.roomDiscussionEnabled !== false,
                offText: liveChatMaintenance ? 'Chat Terkunci' : 'Dinonaktifkan',
              },
              {
                label: 'Formulir Kontak (/contact)',
                icon: Lock,
                ok: !readOnly.contactFormDisabled,
                offText: 'Read-Only',
              },
              {
                label: 'Komentar Artikel Blog',
                icon: Lock,
                ok: !readOnly.blogCommentsDisabled,
                offText: 'Read-Only',
              },
              {
                label: 'Registrasi & Login Akun',
                icon: Lock,
                ok: !readOnly.authRegistrationDisabled && !readOnly.authLoginDisabled,
                offText: 'Sebagian/Penuh Ditutup',
              },
            ].map((svc) => {
              const Icon = svc.icon;
              return (
                <div
                  key={svc.label}
                  className="p-4 rounded-2xl bg-slate-900/80 border border-white/10 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 text-cyan-300 shrink-0" />
                    <span className="text-xs font-semibold truncate">{svc.label}</span>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 ${svc.ok
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                      : 'bg-amber-500/15 text-amber-300 border border-amber-400/30'
                      }`}
                  >
                    {svc.ok ? 'Online' : svc.offText}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Jadwal Maintenance Mendatang */}
        {upcomingWindows.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-gray-400">
              Agenda Pemeliharaan Terjadwal
            </h2>
            <div className="space-y-2.5">
              {upcomingWindows.map((win) => (
                <div
                  key={win.id}
                  className="p-4 rounded-2xl bg-slate-900/80 border border-indigo-400/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <CalendarClock className="w-4 h-4 text-indigo-300" />
                      <span className="text-sm font-bold">{win.title}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] bg-indigo-500/15 text-indigo-200 border border-indigo-400/30">
                        {win.scope === 'global' ? 'Global' : `${win.pageKeys?.length || 0} Halaman`}
                      </span>
                    </div>
                    {win.description && <p className="text-xs text-gray-400">{win.description}</p>}
                  </div>
                  <div className="text-[11px] font-mono text-gray-300 shrink-0">
                    {new Date(win.startAt).toLocaleString('id-ID')} →{' '}
                    {new Date(win.endAt).toLocaleString('id-ID')}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Daftar Status Semua Kategori Rute */}
        <div className="space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-gray-400">
            Status Rute & Halaman ({MAINTENANCE_PAGE_CATALOG.length} Grup)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {groupedCatalog.map(([category, items]) => (
              <div
                key={category}
                className="p-5 rounded-2xl bg-slate-900/75 border border-white/10 space-y-3"
              >
                <h3 className="text-sm font-bold text-teal-300">{category}</h3>
                <div className="space-y-2">
                  {items.map((item) => {
                    const eta = item.customCfg?.targetTime || config?.targetTime;
                    return (
                      <div
                        key={item.key}
                        className="flex items-center justify-between gap-2 py-1.5 border-b border-white/5 last:border-b-0 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-gray-100 truncate">{item.label}</p>
                          <p className="text-[10px] font-mono text-gray-500 truncate">{item.key}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {item.isMaint && eta && (
                            <span className="text-[10px] text-amber-300 inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {new Date(eta).toLocaleTimeString('id-ID', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${item.isMaint
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                              : 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                              }`}
                          >
                            {item.isMaint ? 'Maintenance' : item.isWhitelisted ? 'Whitelist' : 'Online'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Riwayat Catatan Insiden Terbaru */}
        {recentIncidents.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-gray-400">
              Riwayat Insiden & Pemeliharaan Terbaru
            </h2>
            <div className="space-y-2.5">
              {recentIncidents.map((inc) => (
                <div
                  key={inc.id}
                  className="p-4 rounded-2xl bg-slate-900/75 border border-white/10 space-y-1 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-white">{inc.title}</span>
                    <span className="text-[11px] font-mono text-gray-400">
                      {inc.startedAt ? new Date(inc.startedAt).toLocaleString('id-ID') : ''}
                      {inc.resolvedAt ? ` → Selesai ${new Date(inc.resolvedAt).toLocaleString('id-ID')}` : ' • Berlangsung'}
                    </span>
                  </div>
                  {inc.reason && <p className="text-gray-300">{inc.reason}</p>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
