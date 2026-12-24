import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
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
  Search,
  X,
  ChevronDown,
  ShieldCheck,
  AlertTriangle,
  Radio,
} from 'lucide-react';
import { useMaintenance } from '../../context/useMaintenance';
import {
  MAINTENANCE_PAGE_CATALOG,
  isDynamicBypassPath,
  resolveWindowOccurrence,
} from '../../config/maintenanceRoutes';

const STATUS_FILTERS = [
  { id: 'all', label: 'Semua' },
  { id: 'online', label: 'Online' },
  { id: 'maintenance', label: 'Maintenance' },
  { id: 'whitelist', label: 'Whitelist' },
];

export default function SystemStatus() {
  const {
    config,
    scheduleState,
    liveChatMaintenance,
    loading,
    syncSource,
    realtimeStatus,
    lastSyncedAt,
    liveVisitors,
    refreshMaintenance,
  } = useMaintenance();

  const shouldReduceMotion = useReducedMotion();
  const [refreshing, setRefreshing] = useState(false);
  const [syncError, setSyncError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [expandedRouteKey, setExpandedRouteKey] = useState(null);

  // Live ping SaipulAI: bukan sekadar config flag — benar-benar memanggil /api/saipul.
  const [saipulPing, setSaipulPing] = useState({
    state: 'idle', // idle | loading | online | offline
    latencyMs: null,
    version: null,
    lastChecked: null,
  });

  const pingSaipul = useCallback(async () => {
    setSaipulPing((prev) => ({ ...prev, state: 'loading' }));
    const startedAt = Date.now();
    try {
      const res = await fetch('/api/saipul', { signal: AbortSignal.timeout(5000) });
      const latencyMs = Date.now() - startedAt;
      let version = null;
      try {
        const data = await res.json();
        version = data?.version || data?.data?.version || null;
      } catch {
        // respons non-JSON: tetap anggap terjangkau bila HTTP ok
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setSaipulPing({ state: 'online', latencyMs, version, lastChecked: new Date().toISOString() });
    } catch {
      setSaipulPing((prev) => ({
        ...prev,
        state: 'offline',
        latencyMs: null,
        version: null,
        lastChecked: new Date().toISOString(),
      }));
    }
  }, []);

  useEffect(() => {
    pingSaipul();
  }, [pingSaipul]);

  // Ringkasan analytics lokal browser ini saja (dibaca defensif, hanya jumlah).
  const localAnalyticsSummary = useMemo(() => {
    try {
      const readCount = (key) => {
        try {
          const raw = window.localStorage?.getItem(key);
          if (!raw) return null;
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed.length;
          if (parsed && typeof parsed === 'object') return Object.keys(parsed).length;
          return null;
        } catch {
          return null;
        }
      };
      const metrics = readCount('saipul_response_metrics');
      const events = readCount('saipul_analytics_events');
      if (metrics === null && events === null) return null;
      return { metrics, events };
    } catch {
      return null;
    }
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    setSyncError(null);
    try {
      await refreshMaintenance();
    } catch (err) {
      setSyncError(err?.message || 'Gagal menyinkronkan status terbaru dari server.');
    } finally {
      setRefreshing(false);
    }
  };

  const effectiveGlobal = Boolean(scheduleState?.effectiveGlobalEnabled);
  const overrides = useMemo(
    () => scheduleState?.effectivePageOverrides || config?.pageOverrides || {},
    [scheduleState?.effectivePageOverrides, config?.pageOverrides]
  );

  // Build flat + grouped route catalog with real maintenance state
  const allCatalogEntries = useMemo(() => {
    const entries = MAINTENANCE_PAGE_CATALOG.map((entry) => {
      const whitelisted = isDynamicBypassPath(entry.key, config);
      const isMaint = !whitelisted && (effectiveGlobal || overrides[entry.key] === true);
      return {
        ...entry,
        isWhitelisted: whitelisted,
        isMaint,
        statusKey: isMaint ? 'maintenance' : whitelisted ? 'whitelist' : 'online',
        customCfg: config?.pageConfigs?.[entry.key] || null,
      };
    });

    const customPaths = Array.isArray(config?.customPaths) ? config.customPaths : [];
    if (config?.showCustomPathsOnStatus !== false && customPaths.length > 0) {
      customPaths.forEach((p) => {
        const whitelisted = isDynamicBypassPath(p, config);
        const isMaint = !whitelisted && (effectiveGlobal || overrides[p] === true);
        entries.push({
          key: p,
          label: `Rute Kustom (${p})`,
          category: 'Rute Kustom',
          description: 'Rute kustom yang dipantau dalam konfigurasi pemeliharaan.',
          matchPaths: [p],
          isWhitelisted: whitelisted,
          isMaint,
          statusKey: isMaint ? 'maintenance' : whitelisted ? 'whitelist' : 'online',
          customCfg: config?.pageConfigs?.[p] || null,
        });
      });
    }

    return entries;
  }, [effectiveGlobal, overrides, config]);

  const routeCounts = useMemo(() => {
    let online = 0;
    let maintenance = 0;
    let whitelist = 0;
    allCatalogEntries.forEach((item) => {
      if (item.statusKey === 'maintenance') maintenance += 1;
      else if (item.statusKey === 'whitelist') whitelist += 1;
      else online += 1;
    });
    return {
      total: allCatalogEntries.length,
      online,
      maintenance,
      whitelist,
    };
  }, [allCatalogEntries]);

  const categories = useMemo(() => {
    const seen = [];
    allCatalogEntries.forEach((entry) => {
      if (!seen.includes(entry.category)) seen.push(entry.category);
    });
    return seen;
  }, [allCatalogEntries]);

  const filteredGroupedCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const groups = new Map();

    allCatalogEntries.forEach((item) => {
      if (statusFilter !== 'all' && item.statusKey !== statusFilter) return;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return;
      if (q) {
        const haystack = `${item.label} ${item.key} ${item.category} ${item.description || ''}`.toLowerCase();
        if (!haystack.includes(q)) return;
      }
      if (!groups.has(item.category)) groups.set(item.category, []);
      groups.get(item.category).push(item);
    });

    return Array.from(groups.entries());
  }, [allCatalogEntries, statusFilter, categoryFilter, searchQuery]);

  const coreServices = useMemo(() => {
    const readOnly = config?.readOnlyControls || {};
    return [
      {
        label: 'Tombol Bantuan (HelpButton)',
        detail: 'Panel dokumentasi, FAQ, dan komitmen',
        icon: HelpCircle,
        ok: !config?.helpButtonMaintenance,
        offText: 'Maintenance',
      },
      {
        label: 'Chatbot SaipulAI',
        detail: 'Asisten tanya jawab portofolio',
        icon: Bot,
        ok: config?.chatbotEnabled !== false,
        offText: 'Dinonaktifkan',
      },
      {
        label: 'Live Discussion Chat',
        detail: 'Ruang obrolan komunitas realtime',
        icon: MessageSquare,
        ok: !liveChatMaintenance && config?.roomDiscussionEnabled !== false,
        offText: liveChatMaintenance ? 'Chat Terkunci' : 'Dinonaktifkan',
      },
      {
        label: 'Formulir Kontak (/contact)',
        detail: 'Pengiriman pesan langsung ke pemilik',
        icon: Lock,
        ok: !readOnly.contactFormDisabled,
        offText: 'Read-Only',
      },
      {
        label: 'Komentar Artikel Blog',
        detail: 'Interaksi diskusi pada tulisan blog',
        icon: Lock,
        ok: !readOnly.blogCommentsDisabled,
        offText: 'Read-Only',
      },
      {
        label: 'Registrasi & Login Akun',
        detail: 'Autentikasi pengunjung dan profil',
        icon: Lock,
        ok: !readOnly.authRegistrationDisabled && !readOnly.authLoginDisabled,
        offText: 'Ditutup Sebagian/Penuh',
      },
      {
        label: 'Interaksi Komunitas (/discord)',
        detail: 'Kirim pesan dan DM komunitas',
        icon: Lock,
        ok: !readOnly.communityDisabled,
        offText: 'Read-Only',
      },
      {
        label: 'Interaksi Streaming (/streming)',
        detail: 'Like dan komentar video',
        icon: Lock,
        ok: !readOnly.streamingDisabled,
        offText: 'Read-Only',
      },
    ];
  }, [config, liveChatMaintenance]);

  const coreOnlineCount = useMemo(
    () => coreServices.filter((s) => s.ok).length,
    [coreServices]
  );

  const recentIncidents = useMemo(
    () => (Array.isArray(config?.incidentHistory) ? config.incidentHistory.slice(0, 5) : []),
    [config?.incidentHistory]
  );

  const upcomingWindows = useMemo(() => {
    const now = Date.now();
    return (Array.isArray(config?.scheduledWindows) ? config.scheduledWindows : [])
      .filter((w) => {
        if (!w || w.status === 'cancelled' || w.status === 'completed') return false;
        const occ = resolveWindowOccurrence(w, now);
        return !occ || occ.endMs > now;
      })
      .map((w) => {
        const occ = resolveWindowOccurrence(w, now);
        return occ
          ? {
              ...w,
              startAt: new Date(occ.startMs).toISOString(),
              endAt: new Date(occ.endMs).toISOString(),
            }
          : w;
      });
  }, [config?.scheduledWindows]);

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setCategoryFilter('all');
  };

  if (config?.statusPageEnabled === false) {
    return (
      <main className="min-h-[75vh] bg-slate-950 flex flex-col items-center justify-center px-6 py-16 text-center text-slate-50">
        <SEO title="Status Layanan Tidak Aktif" noindex={true} canonicalPath="/status" />
        <div className="w-14 h-14 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center mb-5">
          <Activity className="w-7 h-7 text-slate-400" aria-hidden="true" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mb-2">
          Halaman Status Publik Dinonaktifkan
        </h1>
        <p className="text-sm text-slate-300 max-w-md mb-7 leading-relaxed">
          Administrator saat ini menonaktifkan tampilan halaman status layanan publik. Silakan kembali ke halaman utama untuk menjelajahi portofolio.
        </p>
        <Link
          to="/"
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-sm transition-colors focus-visible:outline-2 focus-visible:outline-cyan-300 focus-visible:outline-offset-2"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Kembali ke Beranda</span>
        </Link>
      </main>
    );
  }

  const isAllHealthy = !effectiveGlobal && routeCounts.maintenance === 0 && coreOnlineCount === coreServices.length;
  const activeMaintCount = routeCounts.maintenance;
  const onlinePct = routeCounts.total > 0 ? Math.round((routeCounts.online / routeCounts.total) * 100) : 0;
  const whitelistPct = routeCounts.total > 0 ? Math.round((routeCounts.whitelist / routeCounts.total) * 100) : 0;
  const maintPct = routeCounts.total > 0 ? Math.max(0, 100 - onlinePct - whitelistPct) : 0;

  const isRealtimeLive = realtimeStatus === 'SUBSCRIBED';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50">
      <SEO
        title="Status Layanan Sistem"
        description="Pemantauan status layanan, ketersediaan API, dan jadwal pemeliharaan sistem portofolio Syaiful Mukmin."
        keywords="Status Sistem, Uptime, Maintenance, Syaiful Mukmin"
        canonicalPath="/status"
        noindex={true}
      />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10 sm:space-y-12">
        {/* Top Command Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 pb-6 border-b border-slate-800/90">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs sm:text-sm font-medium text-slate-200 transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400 focus-visible:outline-offset-2"
            >
              <ArrowLeft className="w-4 h-4 text-cyan-400" aria-hidden="true" />
              <span>Beranda</span>
            </Link>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400 font-mono">
              <span>/</span>
              <span className="text-slate-200">status-sistem</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div
              className="hidden md:flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-300"
              title="Status koneksi sinkronisasi realtime"
            >
              <span
                className={`w-2 h-2 rounded-full ${isRealtimeLive ? 'bg-emerald-400' : 'bg-amber-400'}`}
                aria-hidden="true"
              />
              <span className="font-mono">
                {isRealtimeLive ? 'Realtime Terhubung' : `Sync: ${syncSource}`}
              </span>
            </div>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 disabled:cursor-not-allowed text-slate-950 text-xs sm:text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-300 focus-visible:outline-offset-2"
            >
              <RefreshCw
                className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{refreshing ? 'Memperbarui...' : 'Perbarui Status'}</span>
            </button>
          </div>
        </header>

        {/* Loading / Sync Error States (R-27) */}
        {loading && !lastSyncedAt && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-3 px-4 py-3 rounded-lg bg-slate-900 border border-slate-800 text-xs sm:text-sm text-slate-300"
          >
            <RefreshCw className="w-4 h-4 text-cyan-400 animate-spin shrink-0" aria-hidden="true" />
            <span>Menyinkronkan konfigurasi status terbaru dari server...</span>
          </div>
        )}

        {syncError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 rounded-lg bg-amber-950/50 border border-amber-400/50 text-xs sm:text-sm text-amber-100"
          >
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
              <span>{syncError}</span>
            </div>
            <button
              type="button"
              onClick={handleRefresh}
              className="min-h-[36px] px-3 py-1.5 rounded-md bg-amber-400 text-slate-950 font-semibold text-xs hover:bg-amber-300 cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {/* Section 1: Asymmetric Hero Mission Control (7 / 5 split) */}
        <motion.section
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          aria-labelledby="status-hero-heading"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
        >
          {/* Left Focal Block: Primary System Verdict */}
          <div className="lg:col-span-7 p-6 sm:p-8 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className={`inline-flex items-center gap-2 px-3 py-1 rounded-md text-xs font-semibold border ${
                    effectiveGlobal
                      ? 'bg-amber-950/60 text-amber-300 border-amber-400/40'
                      : activeMaintCount > 0 || !isAllHealthy
                        ? 'bg-cyan-950/60 text-cyan-300 border-cyan-400/40'
                        : 'bg-emerald-950/60 text-emerald-300 border-emerald-400/40'
                  }`}
                >
                  {effectiveGlobal || activeMaintCount > 0 ? (
                    <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {effectiveGlobal
                      ? 'Mode Perawatan Global'
                      : activeMaintCount > 0
                        ? 'Pemeliharaan Selektif'
                        : 'Operasional Normal'}
                  </span>
                </span>

                <span className="text-xs font-mono text-slate-400">
                  {lastSyncedAt
                    ? `Diperbarui ${new Date(lastSyncedAt).toLocaleString('id-ID')}`
                    : 'Memuat waktu sinkronisasi'}
                </span>
              </div>

              <h1
                id="status-hero-heading"
                className="text-2xl sm:text-4xl font-bold tracking-tight text-slate-50 leading-tight"
              >
                {effectiveGlobal
                  ? 'Seluruh Layanan Dalam Perawatan Terjadwal'
                  : activeMaintCount > 0
                    ? `${activeMaintCount} Grup Halaman Sedang Maintenance`
                    : !isAllHealthy
                      ? 'Sebagian Kontrol Interaksi Dibatasi'
                      : 'Semua Layanan Ekosistem Beroperasi Normal'}
              </h1>

              <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
                Pantau ketersediaan halaman portofolio, layanan chatbot SaipulAI, ruang diskusi langsung, serta agenda pemeliharaan secara real-time.
              </p>
            </div>

            {/* Real Proportion Distribution Bar */}
            <div className="space-y-2.5 pt-4 border-t border-slate-800">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span className="font-medium">Distribusi Ketersediaan Rute ({routeCounts.total} Grup)</span>
                <span className="font-mono text-cyan-300">{onlinePct}% Online</span>
              </div>
              <div
                className="h-2.5 w-full rounded-sm bg-slate-800 overflow-hidden flex"
                role="img"
                aria-label={`Distribusi rute: ${routeCounts.online} online, ${routeCounts.whitelist} whitelist, ${routeCounts.maintenance} maintenance`}
              >
                {onlinePct > 0 && (
                  <div
                    className="h-full bg-emerald-400 transition-all duration-300"
                    style={{ width: `${onlinePct}%` }}
                  />
                )}
                {whitelistPct > 0 && (
                  <div
                    className="h-full bg-cyan-400 transition-all duration-300"
                    style={{ width: `${whitelistPct}%` }}
                  />
                )}
                {maintPct > 0 && (
                  <div
                    className="h-full bg-amber-400 transition-all duration-300"
                    style={{ width: `${maintPct}%` }}
                  />
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-300 pt-1">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-emerald-400" aria-hidden="true" />
                  Online ({routeCounts.online})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-cyan-400" aria-hidden="true" />
                  Whitelist ({routeCounts.whitelist})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-amber-400" aria-hidden="true" />
                  Maintenance ({routeCounts.maintenance})
                </span>
              </div>
            </div>
          </div>

          {/* Right Telemetry Ledger: Real Metrics Only */}
          <aside
            aria-label="Ringkasan Telemetri Sistem"
            className="lg:col-span-5 rounded-2xl bg-slate-900 border border-slate-800 divide-y divide-slate-800 flex flex-col justify-between"
          >
            <div className="p-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-slate-400">Layanan Inti Aktif</p>
                <p className="text-2xl font-bold font-mono text-slate-50 mt-0.5">
                  {coreOnlineCount} / {coreServices.length}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-md bg-slate-800 text-xs font-mono text-cyan-300">
                Modul Utama
              </span>
            </div>

            <div className="p-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-slate-400">Pengunjung Aktif Saat Ini</p>
                <p className="text-2xl font-bold font-mono text-slate-50 mt-0.5">
                  {liveVisitors?.totalCount ?? 0}
                </p>
              </div>
              <div className="text-right text-xs font-mono text-slate-300 space-y-0.5">
                <p>Publik: {liveVisitors?.publicCount ?? 0}</p>
                <p>Admin: {liveVisitors?.adminCount ?? 0}</p>
              </div>
            </div>

            <div className="p-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-slate-400">Agenda Pemeliharaan</p>
                <p className="text-2xl font-bold font-mono text-slate-50 mt-0.5">
                  {upcomingWindows.length}
                </p>
              </div>
              <span className="text-xs text-slate-300">
                {upcomingWindows.length > 0 ? 'Jadwal Mendatang' : 'Tidak ada jadwal'}
              </span>
            </div>

            <div className="p-5 flex items-center justify-between gap-4 bg-slate-900/60 rounded-b-2xl">
              <div className="flex items-center gap-2 text-xs text-slate-300">
                <Radio className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
                <span>Sumber Data</span>
              </div>
              <span className="text-xs font-mono text-slate-200">
                {syncSource} ({realtimeStatus})
              </span>
            </div>
          </aside>
        </motion.section>

        {/* Conditional Alerts Band: Active Incident Reason & Announcement */}
        {(config?.announcement?.enabled || ((effectiveGlobal || activeMaintCount > 0) && config?.currentIncidentReason)) && (
          <section aria-label="Pemberitahuan Aktif" className="space-y-3">
            {config?.announcement?.enabled && (
              <div className="p-5 rounded-xl bg-cyan-950/35 border border-cyan-400/35 flex items-start gap-3.5">
                <Megaphone className="w-5 h-5 text-cyan-300 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <h2 className="text-sm font-bold text-slate-50">
                    {config.announcement.title || 'Pengumuman Layanan'}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                    {config.announcement.message}
                  </p>
                </div>
              </div>
            )}

            {(effectiveGlobal || activeMaintCount > 0) && config?.currentIncidentReason && (
              <div className="p-5 rounded-xl bg-amber-950/35 border border-amber-400/40 flex items-start gap-3.5">
                <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <h2 className="text-sm font-bold text-amber-200">Keterangan Insiden Aktif</h2>
                  <p className="text-xs sm:text-sm text-amber-100 leading-relaxed">
                    {config.currentIncidentReason}
                  </p>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Section 2: Core Ecosystem Ledger (2-column structured rows, distinct from Hero) */}
        <section aria-labelledby="core-services-heading" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="core-services-heading" className="text-lg sm:text-xl font-bold text-slate-50">
                Layanan Inti & Kontrol Interaksi
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                Status modul interaktif utama yang digunakan pengunjung di seluruh situs.
              </p>
            </div>
            <span className="text-xs font-mono text-slate-300">
              {coreOnlineCount} dari {coreServices.length} aktif
            </span>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900 overflow-hidden grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-800">
            {[coreServices.slice(0, 3), coreServices.slice(3, 6)].map((col, colIdx) => (
              <div key={colIdx} className="divide-y divide-slate-800">
                {col.map((svc) => {
                  const Icon = svc.icon;
                  return (
                    <div
                      key={svc.label}
                      className="p-4 sm:px-5 sm:py-4 flex items-center justify-between gap-4 hover:bg-slate-800/40 transition-colors"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                          <Icon className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-100 truncate">
                            {svc.label}
                          </p>
                          <p className="text-xs text-slate-400 truncate mt-0.5">
                            {svc.detail}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold shrink-0 border ${
                          svc.ok
                            ? 'bg-emerald-950/60 text-emerald-300 border-emerald-400/35'
                            : 'bg-amber-950/60 text-amber-300 border-amber-400/35'
                        }`}
                      >
                        {svc.ok ? (
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>{svc.ok ? (svc.label === 'Chatbot SaipulAI' ? (saipulPing.state === 'online' ? 'Online (live)' : saipulPing.state === 'offline' ? 'Tidak terjangkau' : 'Memeriksa...') : 'Online') : svc.offText}</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </section>

        {/* Live SaipulAI ping (/api/saipul) + ringkasan analytics lokal browser */}
        <section aria-label="Status langsung SaipulAI" className="rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-50">Chatbot SaipulAI — Pemeriksaan Langsung</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {saipulPing.state === 'online'
                  ? `Terjangkau via /api/saipul${saipulPing.version ? ` • versi ${saipulPing.version}` : ''}${saipulPing.latencyMs !== null ? ` • ${saipulPing.latencyMs} ms` : ''}`
                  : saipulPing.state === 'offline'
                    ? 'Tidak dapat dijangkau dari browser ini (endpoint /api/saipul tidak merespons — umum di konteks dev/statis tanpa server API).'
                    : 'Memeriksa endpoint /api/saipul...'}
                {config?.chatbotEnabled === false ? ' • Chatbot dinonaktifkan di konfigurasi.' : ''}
                {saipulPing.lastChecked ? ` • Terakhir diperiksa ${new Date(saipulPing.lastChecked).toLocaleString('id-ID')}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={pingSaipul}
              disabled={saipulPing.state === 'loading'}
              className="inline-flex items-center gap-2 min-h-[36px] px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-100 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${saipulPing.state === 'loading' ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Periksa ulang</span>
            </button>
          </div>
          {localAnalyticsSummary && (
            <p className="text-xs text-slate-400 border-t border-slate-800 pt-3">
              Data lokal browser ini:{' '}
              {localAnalyticsSummary.metrics !== null ? `${localAnalyticsSummary.metrics} catatan saipul_response_metrics` : null}
              {localAnalyticsSummary.metrics !== null && localAnalyticsSummary.events !== null ? ' • ' : null}
              {localAnalyticsSummary.events !== null ? `${localAnalyticsSummary.events} event saipul_analytics_events` : null}
              {' '}(hanya tersimpan di perangkat ini, bukan telemetri server).
            </p>
          )}
        </section>

        {/* Section 3: Scheduled Windows & Recent Incident Timeline */}
        {(upcomingWindows.length > 0 || recentIncidents.length > 0) && (
          <section
            aria-label="Agenda dan Riwayat Pemeliharaan"
            className="grid grid-cols-1 lg:grid-cols-12 gap-6"
          >
            {upcomingWindows.length > 0 && (
              <div className={`${recentIncidents.length > 0 ? 'lg:col-span-5' : 'lg:col-span-12'} space-y-3`}>
                <h2 className="text-lg font-bold text-slate-50">Agenda Pemeliharaan Terjadwal</h2>
                <div className="space-y-3">
                  {upcomingWindows.map((win) => (
                    <article
                      key={win.id}
                      className="p-4 sm:p-5 rounded-xl bg-slate-900 border border-cyan-400/30 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <CalendarClock className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
                          <h3 className="text-sm font-bold text-slate-50 truncate">{win.title}</h3>
                        </div>
                        <span className="px-2 py-0.5 rounded-md text-xs font-mono bg-slate-800 text-cyan-300 border border-slate-700 shrink-0">
                          {win.scope === 'global' ? 'Global' : `${win.pageKeys?.length || 0} Halaman`}
                        </span>
                      </div>
                      {win.description && (
                        <p className="text-xs text-slate-300 leading-relaxed">{win.description}</p>
                      )}
                      <p className="text-xs font-mono text-slate-400 pt-1 border-t border-slate-800">
                        {new Date(win.startAt).toLocaleString('id-ID')} - {new Date(win.endAt).toLocaleString('id-ID')}
                      </p>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {recentIncidents.length > 0 && (
              <div className={`${upcomingWindows.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-3`}>
                <h2 className="text-lg font-bold text-slate-50">Riwayat Insiden & Pemeliharaan Terbaru</h2>
                <ol className="relative border-l border-slate-800 ml-2.5 space-y-4 pl-5">
                  {recentIncidents.map((inc) => (
                    <li key={inc.id} className="relative">
                      <span
                        className={`absolute -left-[25px] top-1.5 w-2.5 h-2.5 rounded-full border-2 border-slate-950 ${
                          inc.resolvedAt ? 'bg-emerald-400' : 'bg-amber-400'
                        }`}
                        aria-hidden="true"
                      />
                      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-slate-50">{inc.title}</h3>
                          <span className="text-xs font-mono text-slate-400">
                            {inc.startedAt ? new Date(inc.startedAt).toLocaleString('id-ID') : ''}
                            {inc.resolvedAt
                              ? ` | Selesai ${new Date(inc.resolvedAt).toLocaleString('id-ID')}`
                              : ' | Berlangsung'}
                          </span>
                        </div>
                        {inc.reason && (
                          <p className="text-xs text-slate-300 leading-relaxed">{inc.reason}</p>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </section>
        )}

        {/* Section 4: Interactive Route & Page Catalog Explorer */}
        <section aria-labelledby="catalog-heading" className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 id="catalog-heading" className="text-lg sm:text-xl font-bold text-slate-50">
                Direktori Rute & Halaman ({routeCounts.total} Grup)
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                Cari atau saring status per halaman. Klik baris rute untuk melihat detail cakupan path.
              </p>
            </div>
          </div>

          {/* Filter & Search Toolbar */}
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
            <div className="flex flex-col md:flex-row gap-3">
              {/* Search Box */}
              <div className="relative flex-1">
                <label htmlFor="route-search" className="sr-only">
                  Cari rute atau nama halaman
                </label>
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="route-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape' && searchQuery) {
                      setSearchQuery('');
                    }
                  }}
                  placeholder="Cari nama halaman atau path (mis. /blog, /portal, SaipulAI)..."
                  className="w-full min-h-[44px] pl-10 pr-10 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-400 focus:outline-2 focus:outline-cyan-400 focus:outline-offset-0"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Hapus pencarian"
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-md flex items-center justify-center text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              {/* Status Filter Group */}
              <div
                role="group"
                aria-label="Filter berdasarkan status rute"
                className="flex flex-wrap gap-1.5"
              >
                {STATUS_FILTERS.map((f) => {
                  const active = statusFilter === f.id;
                  const count =
                    f.id === 'all'
                      ? routeCounts.total
                      : f.id === 'online'
                        ? routeCounts.online
                        : f.id === 'maintenance'
                          ? routeCounts.maintenance
                          : routeCounts.whitelist;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setStatusFilter(f.id)}
                      className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer border focus-visible:outline-2 focus-visible:outline-cyan-400 focus-visible:outline-offset-2 ${
                        active
                          ? 'bg-cyan-400 text-slate-950 border-cyan-400'
                          : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-slate-100'
                      }`}
                    >
                      {f.label} ({count})
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Category Filter Row */}
            <div
              role="group"
              aria-label="Filter berdasarkan kategori halaman"
              className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800/80"
            >
              <button
                type="button"
                aria-pressed={categoryFilter === 'all'}
                onClick={() => setCategoryFilter('all')}
                className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  categoryFilter === 'all'
                    ? 'bg-slate-800 text-cyan-300 border border-cyan-400/40'
                    : 'text-slate-300 hover:bg-slate-800/60 border border-transparent'
                }`}
              >
                Semua Kategori
              </button>
              {categories.map((cat) => {
                const active = categoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCategoryFilter(cat)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-800 text-cyan-300 border border-cyan-400/40'
                        : 'text-slate-300 hover:bg-slate-800/60 border border-transparent'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Empty State when filter yields 0 results (R-27) */}
          {filteredGroupedCatalog.length === 0 ? (
            <div className="p-10 rounded-xl bg-slate-900 border border-slate-800 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-100">
                Tidak ada rute yang cocok dengan filter saat ini.
              </p>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Coba ubah kata kunci pencarian atau atur ulang filter status dan kategori untuk menampilkan seluruh grup rute.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-semibold cursor-pointer"
              >
                Reset Filter
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
              {filteredGroupedCatalog.map(([category, items]) => (
                <section
                  key={category}
                  aria-label={`Kategori ${category}`}
                  className="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden"
                >
                  <div className="px-4 py-3 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-cyan-300">{category}</h3>
                    <span className="text-xs font-mono text-slate-400">
                      {items.length} rute
                    </span>
                  </div>

                  <div className="divide-y divide-slate-800/80">
                    {items.map((item) => {
                      const eta = item.customCfg?.targetTime || config?.targetTime;
                      const isExpanded = expandedRouteKey === item.key;
                      return (
                        <div key={item.key} className="bg-slate-900">
                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            onClick={() =>
                              setExpandedRouteKey(isExpanded ? null : item.key)
                            }
                            className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-800/40 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 focus-visible:-outline-offset-2"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-slate-100 truncate">
                                {item.label}
                              </p>
                              <p className="text-xs font-mono text-slate-400 truncate mt-0.5">
                                {item.key}
                              </p>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {item.isMaint && eta && (
                                <span className="hidden sm:inline-flex items-center gap-1 text-xs font-mono text-amber-300">
                                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                                  {new Date(eta).toLocaleTimeString('id-ID', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              )}

                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold border ${
                                  item.isMaint
                                    ? 'bg-amber-950/60 text-amber-300 border-amber-400/35'
                                    : item.isWhitelisted
                                      ? 'bg-cyan-950/60 text-cyan-300 border-cyan-400/35'
                                      : 'bg-emerald-950/60 text-emerald-300 border-emerald-400/35'
                                }`}
                              >
                                {item.isWhitelisted && (
                                  <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                                )}
                                <span>
                                  {item.isMaint
                                    ? 'Maintenance'
                                    : item.isWhitelisted
                                      ? 'Whitelist'
                                      : 'Online'}
                                </span>
                              </span>

                              <ChevronDown
                                className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                                  isExpanded ? 'rotate-180 text-cyan-300' : ''
                                }`}
                                aria-hidden="true"
                              />
                            </div>
                          </button>

                          <AnimatePresence initial={false}>
                            {isExpanded && (
                              <motion.div
                                initial={shouldReduceMotion ? false : { height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={shouldReduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                                transition={{ duration: 0.18 }}
                                className="overflow-hidden border-t border-slate-800/70 bg-slate-950/60"
                              >
                                <div className="px-4 py-3 space-y-2 text-xs">
                                  {item.description && (
                                    <p className="text-slate-300 leading-relaxed">
                                      {item.description}
                                    </p>
                                  )}
                                  {Array.isArray(item.matchPaths) && item.matchPaths.length > 0 && (
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="text-slate-400">Path tercakup:</span>
                                      {item.matchPaths.map((p) => (
                                        <code
                                          key={p}
                                          className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-cyan-300 font-mono"
                                        >
                                          {p}
                                        </code>
                                      ))}
                                    </div>
                                  )}
                                  {item.isMaint && eta && (
                                    <p className="text-amber-300 font-mono">
                                      Estimasi selesai: {new Date(eta).toLocaleString('id-ID')}
                                    </p>
                                  )}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
