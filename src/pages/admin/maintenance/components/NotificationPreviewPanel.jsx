import React, { useMemo, useState } from 'react';
import {
  Wrench,
  Megaphone,
  CalendarClock,
  Clock,
  CheckCircle2,
  MessageSquare,
  HelpCircle,
  Bot,
  RefreshCw,
  Activity,
  X,
} from 'lucide-react';
import {
  MAINTENANCE_PAGE_CATALOG,
  computeEffectiveScheduleState,
} from '../../../../config/maintenanceRoutes';

function formatPreviewTime(isoVal) {
  if (!isoVal) return null;
  const date = new Date(isoVal);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function NotificationPreviewPanel({
  draftConfig,
  liveChatMaintenance = false,
  viewport = 'desktop',
  broadcastForm = null,
}) {
  const [simType, setSimType] = useState('all'); // 'all' | 'announcement' | 'maintenance' | 'recovery'

  const scheduleState = useMemo(
    () => computeEffectiveScheduleState(draftConfig, Date.now()),
    [draftConfig]
  );

  const activePages = useMemo(() => {
    const overrides = scheduleState.effectivePageOverrides || draftConfig?.pageOverrides || {};
    const pageConfigs = draftConfig?.pageConfigs || {};
    const catalogPages = MAINTENANCE_PAGE_CATALOG.filter((p) => overrides[p.key] === true).map(
      (p) => ({
        key: p.key,
        label: p.label,
        badge: pageConfigs[p.key]?.badge || p.defaultMaintenance?.badge || 'Dalam Perawatan',
        description:
          pageConfigs[p.key]?.description ||
          p.defaultMaintenance?.description ||
          draftConfig?.description,
        targetTime:
          pageConfigs[p.key]?.targetTime ||
          scheduleState?.activeWindow?.endAt ||
          draftConfig?.targetTime ||
          '',
      })
    );
    const customPages = (draftConfig?.customPaths || [])
      .filter((p) => overrides[p] === true)
      .map((p) => ({
        key: p,
        label: p,
        badge: pageConfigs[p]?.badge || 'Dalam Perawatan',
        description: pageConfigs[p]?.description || draftConfig?.description,
        targetTime:
          pageConfigs[p]?.targetTime ||
          scheduleState?.activeWindow?.endAt ||
          draftConfig?.targetTime ||
          '',
      }));
    return [...catalogPages, ...customPages];
  }, [draftConfig, scheduleState]);

  const announcements = useMemo(() => {
    const list =
      Array.isArray(draftConfig?.announcements) && draftConfig.announcements.length > 0
        ? draftConfig.announcements
        : draftConfig?.announcement?.enabled
          ? [draftConfig.announcement]
          : [];
    return list.filter((a) => a && a.enabled);
  }, [draftConfig?.announcements, draftConfig?.announcement]);
  const upcomingWindow = scheduleState?.upcomingWindow || null;

  const annTypeStyles = {
    info: 'bg-cyan-950/95 border-cyan-500/40 text-cyan-100',
    warning: 'bg-amber-950/95 border-amber-500/40 text-amber-100',
    success: 'bg-emerald-950/95 border-emerald-500/40 text-emerald-100',
    danger: 'bg-rose-950/95 border-rose-500/50 text-rose-100',
  };

  const singlePage = activePages.length === 1 ? activePages[0] : null;
  const isGlobal = Boolean(scheduleState.effectiveGlobalEnabled);
  const headingText = isGlobal
    ? 'Mode Maintenance Global Aktif'
    : singlePage
      ? `Maintenance: ${singlePage.label}`
      : activePages.length > 1
        ? `${activePages.length} Halaman Sedang Maintenance`
        : liveChatMaintenance
          ? 'Live Discussion Terkunci Sementara'
          : draftConfig?.chatbotEnabled === false
            ? 'Asisten SaipulAI Dinonaktifkan Sementara'
            : draftConfig?.helpButtonMaintenance
              ? 'Tombol Bantuan Dalam Perawatan'
              : 'Contoh Simulasi Toast Maintenance';

  const displayPages =
    activePages.length > 0
      ? activePages.slice(0, 3)
      : [
          {
            key: '/blog',
            label: 'Blog & Artikel (Contoh)',
            badge: 'Pemeliharaan Editorial Blog',
            targetTime: draftConfig?.targetTime || new Date(Date.now() + 3600000).toISOString(),
          },
        ];

  return (
    <div className="space-y-4">
      <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-gray-300 font-medium">Simulasi Komponen:</span>
          {[
            { id: 'all', label: 'Semua Kartu' },
            { id: 'announcement', label: 'Banner Pengumuman' },
            { id: 'maintenance', label: 'Toast Maintenance' },
            { id: 'recovery', label: 'Toast Pemulihan' },
            { id: 'broadcast', label: 'Siaran Darurat' },
            { id: 'update', label: 'Update Versi' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSimType(opt.id)}
              className={`px-3 py-1.5 rounded-xl text-xs cursor-pointer transition-colors ${
                simType === opt.id
                  ? 'bg-teal-500 text-slate-950 font-bold'
                  : 'bg-white/5 text-gray-300 hover:bg-white/10 border border-white/10'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <span className="text-[11px] text-gray-400">
          Menampilkan pratinjau langsung dari <code className="text-teal-300">draftConfig</code> saat ini
        </span>
      </div>

      <div className="rounded-3xl border border-white/10 bg-gradient-to-br from-slate-950 via-slate-900 to-gray-900 p-6 min-h-[420px] relative overflow-hidden">
        <div className="text-xs text-gray-500 font-mono mb-4">
          Simulasi pojok kanan atas pengunjung ({viewport === 'mobile' ? 'Mobile' : 'Desktop'})
        </div>

        <div
          className={`flex flex-col gap-3 ml-auto ${
            viewport === 'mobile'
              ? 'max-w-[330px]'
              : viewport === 'tablet'
                ? 'max-w-md'
                : 'max-w-sm'
          }`}
        >
          {(simType === 'all' || simType === 'broadcast') && (
            <div
              className={`relative rounded-2xl border p-3.5 shadow-xl ${
                broadcastForm?.severity === 'danger'
                  ? 'border-rose-500/50 bg-rose-950/95 text-rose-100'
                  : broadcastForm?.severity === 'success'
                    ? 'border-emerald-500/50 bg-emerald-950/95 text-emerald-100'
                    : broadcastForm?.severity === 'info'
                      ? 'border-cyan-500/50 bg-cyan-950/95 text-cyan-100'
                      : 'border-amber-500/50 bg-amber-950/95 text-amber-100'
              }`}
            >
              <div className="flex items-start gap-3 pr-5">
                <div className="shrink-0 mt-0.5 w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center">
                  <Megaphone className="w-4 h-4" />
                </div>
                <div className="flex-1 text-xs space-y-1">
                  <p className="font-bold leading-snug">
                    {broadcastForm?.title || 'Contoh Siaran Darurat Real-Time'}
                  </p>
                  <p className="opacity-90 leading-relaxed">
                    {broadcastForm?.message?.trim() ||
                      'Server akan restart dalam 2 menit, harap simpan pekerjaan Anda.'}
                  </p>
                  {broadcastForm?.targetRoute && (
                    <p className="text-[10px] font-mono opacity-80">
                      Target Rute: {broadcastForm.targetRoute}
                    </p>
                  )}
                </div>
              </div>
              <span className="absolute top-3 right-3 opacity-60">
                <X className="w-3.5 h-3.5" />
              </span>
            </div>
          )}

          {(simType === 'all' || simType === 'update') && (
            <div className="relative rounded-2xl border border-teal-500/40 bg-slate-900/95 text-teal-100 p-3.5 shadow-xl">
              <div className="flex items-start gap-3 pr-5">
                <div className="shrink-0 mt-0.5 w-8 h-8 rounded-xl bg-teal-500/20 flex items-center justify-center">
                  <RefreshCw className="w-4 h-4 text-teal-300" />
                </div>
                <div className="flex-1 text-xs space-y-1">
                  <p className="font-bold leading-snug">
                    Pembaruan Aplikasi Tersedia ({draftConfig?.updateNotificationEnabled !== false ? 'Aktif' : 'Nonaktif'})
                  </p>
                  <p className="opacity-90 leading-relaxed">
                    Versi baru situs telah dirilis. Muat ulang halaman untuk menerapkan pembaruan.
                  </p>
                </div>
              </div>
            </div>
          )}
          {(simType === 'all' || simType === 'announcement') && (
            <>
              {(announcements.length > 0 ? announcements : [null]).map((item, idx) => (
                <div
                  key={item?.id || `preview-ann-${idx}`}
                  className={`relative rounded-2xl border p-3.5 shadow-xl ${
                    item
                      ? annTypeStyles[item.type] || annTypeStyles.info
                      : 'bg-cyan-950/95 border-cyan-500/40 text-cyan-100'
                  }`}
                >
                  <div className={`flex items-start gap-3 ${item?.dismissible !== false ? 'pr-5' : ''}`}>
                    <div className="shrink-0 mt-0.5 w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center">
                      <Megaphone className="w-4 h-4" />
                    </div>
                    <div className="flex-1 text-xs space-y-1">
                      <p className="font-bold leading-snug">
                        {item?.title || 'Contoh Banner Pengumuman Pra-Maintenance'}
                      </p>
                      <p className="opacity-90 leading-relaxed">
                        {item?.message ||
                          'Aktifkan banner di tab Jadwal & Pengumuman untuk mengisi pesan pengumuman Anda.'}
                      </p>
                      {(item?.targetTime || item?.endAt) && (
                        <p className="text-[11px] font-mono opacity-80 flex items-center gap-1 pt-0.5">
                          <Clock className="w-3 h-3" />
                          <span>
                            {item.targetTime
                              ? `Target: ${formatPreviewTime(item.targetTime)}`
                              : `Berakhir: ${formatPreviewTime(item.endAt)}`}
                          </span>
                        </p>
                      )}
                      {item?.ctaLabel && item?.ctaUrl && (
                        <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-lg bg-white/15 text-[11px] font-semibold">
                          {item.ctaLabel} →
                        </span>
                      )}
                    </div>
                  </div>
                  {item?.dismissible !== false && (
                    <span className="absolute top-3 right-3 opacity-60">
                      <X className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>
              ))}

              {upcomingWindow && (
                <div className="relative rounded-2xl border p-3.5 shadow-xl bg-indigo-950/95 border-indigo-400/40 text-indigo-100">
                  <div className="flex items-start gap-3 pr-5">
                    <div className="shrink-0 mt-0.5 w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center">
                      <CalendarClock className="w-4 h-4 text-indigo-300" />
                    </div>
                    <div className="flex-1 text-xs space-y-1">
                      <p className="font-bold leading-snug">
                        Jadwal Maintenance: {upcomingWindow.title}
                      </p>
                      <p className="opacity-90 leading-relaxed">
                        Pemeliharaan terjadwal akan dimulai pada{' '}
                        {formatPreviewTime(upcomingWindow.startAt) || 'sebentar lagi'}.
                      </p>
                      <p className="text-[11px] font-mono opacity-80 flex items-center gap-1 pt-0.5">
                        <Clock className="w-3 h-3" />
                        <span>Mulai: {formatPreviewTime(upcomingWindow.startAt)}</span>
                      </p>
                    </div>
                  </div>
                  <span className="absolute top-3 right-3 opacity-60">
                    <X className="w-3.5 h-3.5" />
                  </span>
                </div>
              )}
            </>
          )}

          {(simType === 'all' || simType === 'maintenance') && (
            <div className="relative overflow-hidden rounded-2xl bg-zinc-900/95 border border-amber-500/35 p-4 text-white shadow-2xl">
              <div className="flex items-start gap-3">
                <div className="shrink-0 mt-0.5 w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/35 flex items-center justify-center text-amber-300">
                  <Wrench className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0 pr-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-sm font-semibold text-zinc-100 leading-tight">
                      {headingText}
                    </h4>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-400/30">
                      Maintenance
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-300 leading-relaxed">
                    {isGlobal
                      ? 'Seluruh situs sedang dalam perawatan terjadwal (tampil untuk user bypass).'
                      : singlePage
                        ? singlePage.description
                        : 'Halaman berikut sedang menjalani pembaruan sementara. Halaman lain tetap dapat diakses normal.'}
                  </p>

                  <div className="mt-2.5 space-y-1.5">
                    {displayPages.map((page) => {
                      const eta = formatPreviewTime(page.targetTime);
                      return (
                        <div
                          key={page.key}
                          className="px-2.5 py-1.5 rounded-xl bg-black/30 border border-white/10 text-[11px]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-amber-200 truncate">
                              {page.label}
                            </span>
                            <span className="text-[10px] font-mono text-zinc-400 shrink-0">
                              {page.key}
                            </span>
                          </div>
                          <div className="text-[10px] text-zinc-400 mt-0.5 flex flex-wrap items-center gap-2">
                            <span>{page.badge}</span>
                            {eta && (
                              <span className="inline-flex items-center gap-1 text-teal-300">
                                <Clock className="w-2.5 h-2.5" />
                                s/d {eta}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {(liveChatMaintenance ||
                    draftConfig?.helpButtonMaintenance ||
                    draftConfig?.chatbotEnabled === false) && (
                    <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
                      {liveChatMaintenance && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-400/25 text-rose-200">
                          <MessageSquare className="w-3 h-3" />
                          Chat Dikunci
                        </span>
                      )}
                      {draftConfig?.helpButtonMaintenance && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-500/15 border border-blue-400/25 text-blue-200">
                          <HelpCircle className="w-3 h-3" />
                          HelpButton Maintenance
                        </span>
                      )}
                      {draftConfig?.chatbotEnabled === false && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-500/15 border border-purple-400/25 text-purple-200">
                          <Bot className="w-3 h-3" />
                          SaipulAI Perawatan
                        </span>
                      )}
                    </div>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-950 bg-gradient-to-r from-amber-400 to-orange-400">
                      <RefreshCw className="w-3 h-3" />
                      Cek Ulang
                    </span>
                    {draftConfig?.statusPageEnabled !== false && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-teal-300">
                        <Activity className="w-3 h-3" />
                        Status
                      </span>
                    )}
                    <span className="px-2.5 py-1.5 rounded-lg text-xs text-zinc-400">Mengerti</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {(simType === 'all' || simType === 'recovery') && (
            <div className="relative rounded-2xl bg-emerald-950/95 border border-emerald-500/40 p-3.5 text-emerald-100 shadow-xl flex items-start gap-3">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div className="flex-1 text-xs">
                <p className="font-semibold text-emerald-200">Layanan Kembali Online</p>
                <p className="text-emerald-100/80 mt-0.5">
                  {draftConfig?.recoveryMessage ||
                    'Semua halaman dan layanan telah selesai perawatan dan kembali normal.'}
                </p>
              </div>
              <X className="w-3.5 h-3.5 text-emerald-300/70 shrink-0" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
