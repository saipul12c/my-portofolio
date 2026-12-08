import { useEffect, useState, useCallback, useMemo } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet";
import {
  Wrench,
  Database,
  Rocket,
  ShieldAlert,
  Cpu,
  Sparkles,
  Clock,
  Loader2,
  RefreshCw,
  Home,
  Mail,
  EyeOff,
  CheckCircle2,
  CircleDot,
  Circle,
  ExternalLink,
  Activity,
} from "lucide-react";
import { motion } from "framer-motion";
import { useMaintenance } from "../../context/useMaintenance";
import { normalizeMaintenanceConfig } from "../../services/maintenanceService";
import { getMaintenanceTheme } from "../../config/maintenancePresets";
import { SYSTEM_STATUS_PATH } from "../../config/maintenanceRoutes";

const ICON_MAP = {
  Wrench,
  Database,
  Rocket,
  ShieldAlert,
  Cpu,
  Sparkles,
};

export default function Maintenance({
  previewConfig = null,
  matchedPage = null,
  scope = "global",
  pageNote = "",
  pageConfig = null,
  isPreview = false,
  simulateExpired = false,
  onExitPreview,
}) {
  const { config: liveConfig, scheduleState } = useMaintenance();

  const activeConfig = useMemo(
    () => normalizeMaintenanceConfig(previewConfig || liveConfig),
    [previewConfig, liveConfig]
  );

  const [visitorLang, setVisitorLang] = useState(() => {
    if (activeConfig.languageMode === 'en') return 'en';
    if (activeConfig.languageMode === 'id') return 'id';
    if (typeof navigator !== 'undefined' && String(navigator.language || '').toLowerCase().startsWith('en')) {
      return 'en';
    }
    return 'id';
  });

  useEffect(() => {
    if (activeConfig.languageMode === 'en' || activeConfig.languageMode === 'id') {
      setVisitorLang(activeConfig.languageMode);
    }
  }, [activeConfig.languageMode]);

  const useEn = visitorLang === 'en';

  const isGlobalScope = Boolean(
    scope === "global" ||
      (previewConfig ? previewConfig.globalEnabled : scheduleState?.effectiveGlobalEnabled)
  );

  // Gabungkan info bawaan halaman + kustomisasi admin + fallback global
  const resolvedInfo = useMemo(() => {
    const pageKey = matchedPage?.key;
    const defaultPageInfo = matchedPage?.defaultMaintenance || {};
    const customPageInfo =
      pageConfig || (pageKey ? activeConfig.pageConfigs?.[pageKey] : null) || {};
    const legacyNote = pageNote || (pageKey ? activeConfig.pageNotes?.[pageKey] : "") || "";
    const customCtas = Array.isArray(customPageInfo.ctaLinks) ? customPageInfo.ctaLinks : [];

    if (isGlobalScope) {
      return {
        badge: customPageInfo.badge?.trim() || (useEn ? "Global System Maintenance" : "Pemeliharaan Sistem Global"),
        title: customPageInfo.title?.trim() || (useEn ? activeConfig.titleEn || activeConfig.title : activeConfig.title),
        description: customPageInfo.description?.trim() || (useEn ? activeConfig.descriptionEn || activeConfig.description : activeConfig.description),
        footerNote: customPageInfo.footerNote?.trim() || (useEn ? activeConfig.footerNoteEn || activeConfig.footerNote : activeConfig.footerNote),
        contactEmail: customPageInfo.contactEmail?.trim() || activeConfig.contactEmail,
        theme: customPageInfo.theme || activeConfig.theme || "teal",
        iconName: customPageInfo.iconName || activeConfig.iconName || "Wrench",
        messages: useEn && Array.isArray(activeConfig.messagesEn) && activeConfig.messagesEn.length > 0 ? activeConfig.messagesEn : activeConfig.messages,
        progressSteps: activeConfig.progressSteps || [],
        ctaLinks: customCtas.length > 0 ? customCtas : activeConfig.ctaLinks || [],
        startedAt: customPageInfo.startedAt || activeConfig.startedAt,
        targetTime: customPageInfo.targetTime || activeConfig.targetTime,
      };
    }

    const customMessages = Array.isArray(customPageInfo.messages)
      ? customPageInfo.messages.filter(Boolean)
      : [];
    const defaultMessages = Array.isArray(defaultPageInfo.messages)
      ? defaultPageInfo.messages.filter(Boolean)
      : [];
    const customSteps = Array.isArray(customPageInfo.progressSteps)
      ? customPageInfo.progressSteps
      : [];

    const activeMsgs = useEn && Array.isArray(activeConfig.messagesEn) && activeConfig.messagesEn.length > 0 ? activeConfig.messagesEn : activeConfig.messages;
    return {
      badge:
        customPageInfo.badge?.trim() ||
        defaultPageInfo.badge ||
        (matchedPage?.category ? `Pemeliharaan • ${matchedPage.category}` : "Pemeliharaan Halaman"),
      title:
        customPageInfo.title?.trim() ||
        defaultPageInfo.title ||
        (matchedPage?.label
          ? `${matchedPage.label} Sedang Dalam Perawatan`
          : (useEn ? activeConfig.titleEn || activeConfig.title : activeConfig.title)),
      description:
        customPageInfo.description?.trim() ||
        legacyNote ||
        defaultPageInfo.description ||
        (useEn ? activeConfig.descriptionEn || activeConfig.description : activeConfig.description),
      footerNote:
        customPageInfo.footerNote?.trim() ||
        defaultPageInfo.footerNote ||
        (useEn ? activeConfig.footerNoteEn || activeConfig.footerNote : activeConfig.footerNote),
      contactEmail: customPageInfo.contactEmail?.trim() || activeConfig.contactEmail,
      theme: customPageInfo.theme || activeConfig.theme || "teal",
      iconName: customPageInfo.iconName || activeConfig.iconName || "Wrench",
      messages:
        customMessages.length > 0
          ? customMessages
          : defaultMessages.length > 0
            ? defaultMessages
            : activeMsgs,
      progressSteps:
        customSteps.length > 0 ? customSteps : activeConfig.progressSteps || [],
      ctaLinks: customCtas.length > 0 ? customCtas : activeConfig.ctaLinks || [],
      startedAt: customPageInfo.startedAt || activeConfig.startedAt,
      targetTime: customPageInfo.targetTime || activeConfig.targetTime,
    };
  }, [activeConfig, isGlobalScope, matchedPage, pageConfig, pageNote, useEn]);

  const theme = useMemo(() => getMaintenanceTheme(resolvedInfo.theme), [resolvedInfo.theme]);
  const HeroIcon = ICON_MAP[resolvedInfo.iconName] || Wrench;
  const messages = resolvedInfo.messages;
  const progressSteps = resolvedInfo.progressSteps || [];
  const ctaLinks = resolvedInfo.ctaLinks || [];

  const targetDate = useMemo(() => {
    if (simulateExpired) return new Date(Date.now() - 60000);
    if (!resolvedInfo.targetTime) return null;
    const parsed = new Date(resolvedInfo.targetTime);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }, [resolvedInfo.targetTime, simulateExpired]);

  const startedDate = useMemo(() => {
    if (!resolvedInfo.startedAt) return null;
    const parsed = new Date(resolvedInfo.startedAt);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }, [resolvedInfo.startedAt]);

  const calculateCountdown = useCallback(() => {
    if (!targetDate) {
      return {
        hasTarget: false,
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0,
        totalSeconds: 0,
        progress: 65,
      };
    }

    const nowMs = Date.now();
    const targetMs = targetDate.getTime();
    const diffMs = Math.max(0, targetMs - nowMs);
    const totalSeconds = Math.floor(diffMs / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    let progress = 100;
    if (diffMs > 0) {
      const startMs =
        startedDate && startedDate.getTime() < targetMs
          ? startedDate.getTime()
          : targetMs - 3600 * 1000;
      const totalSpan = Math.max(1, targetMs - startMs);
      const elapsed = Math.max(0, nowMs - startMs);
      progress = Math.min(99, Math.max(5, Math.round((elapsed / totalSpan) * 100)));
    }

    return {
      hasTarget: true,
      days,
      hours,
      minutes,
      seconds,
      totalSeconds,
      progress,
    };
  }, [targetDate, startedDate]);

  const [countdownState, setCountdownState] = useState(calculateCountdown);
  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    setCountdownState(calculateCountdown());

    const timer = setInterval(() => {
      setCountdownState(calculateCountdown());
    }, 1000);

    const messageInterval = setInterval(() => {
      setMessageIndex((prev) => (messages.length > 0 ? (prev + 1) % messages.length : 0));
    }, 5000);

    return () => {
      clearInterval(timer);
      clearInterval(messageInterval);
    };
  }, [calculateCountdown, messages.length]);

  useEffect(() => {
    if (messageIndex >= messages.length) {
      setMessageIndex(0);
    }
  }, [messageIndex, messages.length]);

  const isHomeOnline =
    !isGlobalScope &&
    !(previewConfig
      ? activeConfig.pageOverrides?.["/"]
      : scheduleState?.effectivePageOverrides?.["/"]);
  const { hasTarget, days, hours, minutes, seconds, totalSeconds, progress } = countdownState;

  return (
    <div
      className={`flex flex-col items-center justify-center text-center space-y-6 bg-gradient-to-br from-slate-950 via-slate-900 to-gray-900 text-white px-6 py-12 relative overflow-hidden ${
        isPreview ? "min-h-[640px] rounded-2xl border border-white/10" : "min-h-[100vh]"
      }`}
    >
      {!isPreview && (
        <Helmet>
          <title>{resolvedInfo.title}</title>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>
      )}

      {/* Efek latar dinamis */}
      {activeConfig.showAnimatedBg !== false && (
        <div
          className="absolute inset-0 animate-pulse pointer-events-none"
          style={{
            background: `radial-gradient(circle at center, ${theme.radialRgba}, transparent 70%)`,
          }}
        />
      )}

      {/* Badge status scope & kategori halaman */}
      {activeConfig.showBadge !== false && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`z-10 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-medium ${theme.badgeClass}`}
        >
          <span className={`w-2 h-2 rounded-full animate-ping ${theme.dotClass}`} />
          <span>
            {resolvedInfo.badge}
            {!isGlobalScope && matchedPage?.key ? ` • ${matchedPage.key}` : ""}
          </span>
        </motion.div>
      )}

      {/* Ikon & status berputar */}
      <motion.div
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.7 }}
        className="relative flex flex-col items-center z-10"
      >
        <div className="relative">
          <HeroIcon className={`w-16 h-16 md:w-20 md:h-20 ${theme.iconClass}`} />
          <div className={`absolute inset-0 blur-3xl rounded-full animate-pulse pointer-events-none ${theme.glowClass}`} />
        </div>
        <p className="mt-4 text-gray-300 text-sm flex items-center justify-center gap-2 max-w-md text-center min-h-[24px]">
          <Loader2 className="w-4 h-4 animate-spin text-teal-400 shrink-0" />
          <span>{messages[messageIndex] || "Menjalankan pemeliharaan sistem..."}</span>
        </p>
      </motion.div>

      {/* Judul */}
      <motion.h1
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.6 }}
        className={`text-3xl sm:text-4xl md:text-5xl font-extrabold bg-gradient-to-r ${theme.titleGradient} bg-clip-text text-transparent z-10 max-w-3xl leading-tight`}
      >
        {resolvedInfo.title}
      </motion.h1>

      {/* Deskripsi */}
      <motion.p
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.35, duration: 0.6 }}
        className="text-gray-300 text-base md:text-lg max-w-xl leading-relaxed z-10 whitespace-pre-line"
      >
        {resolvedInfo.description}
      </motion.p>

      {isGlobalScope && activeConfig.currentIncidentReason && (
        <div className="z-10 max-w-lg px-4 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-gray-300">
          <span className="text-teal-300 font-semibold">Catatan Insiden: </span>
          <span>{activeConfig.currentIncidentReason}</span>
        </div>
      )}

      {/* Checklist Tahapan Pengerjaan (Progress Steps) */}
      {progressSteps.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.45, duration: 0.5 }}
          className="z-10 w-full max-w-md bg-slate-900/75 border border-white/10 rounded-2xl p-4 text-left space-y-2 backdrop-blur-md"
        >
          <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
            Tahapan Pemeliharaan
          </p>
          <div className="space-y-1.5">
            {progressSteps.map((step) => (
              <div
                key={step.id}
                className="flex items-center gap-2.5 text-xs py-1 px-2 rounded-lg bg-white/[0.02]"
              >
                {step.status === "done" ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : step.status === "active" ? (
                  <CircleDot className="w-4 h-4 text-amber-300 animate-pulse shrink-0" />
                ) : (
                  <Circle className="w-4 h-4 text-gray-500 shrink-0" />
                )}
                <span
                  className={
                    step.status === "done"
                      ? "text-emerald-200 line-through decoration-emerald-500/40"
                      : step.status === "active"
                        ? "text-white font-semibold"
                        : "text-gray-400"
                  }
                >
                  {step.label}
                </span>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Progress bar */}
      {activeConfig.showProgressBar && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5, duration: 0.5 }}
          className="w-full max-w-md space-y-1.5 z-10"
        >
          <div className="w-full bg-gray-800/90 border border-white/10 rounded-full h-3 overflow-hidden shadow-inner">
            <div
              className={`h-3 bg-gradient-to-r ${theme.progressGradient} transition-all duration-700 ${
                !hasTarget ? "animate-pulse" : ""
              }`}
              style={{ width: `${progress}%` }}
            />
          </div>
          {hasTarget && (
            <div className="flex justify-between text-[11px] text-gray-400 font-mono px-1">
              <span>Progres Pemeliharaan</span>
              <span>{progress}%</span>
            </div>
          )}
        </motion.div>
      )}

      {/* Countdown */}
      {activeConfig.showCountdown && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.65, duration: 0.5 }}
          className="flex flex-col items-center bg-gray-800/60 border border-white/10 px-6 py-4 rounded-2xl shadow-lg backdrop-blur-sm z-10"
        >
          <div className="flex items-center space-x-2.5">
            <Clock className="w-5 h-5 text-teal-400 shrink-0" />
            {!hasTarget ? (
              <span className="text-sm text-gray-300">
                Sedang berlangsung — layanan akan segera kembali normal
              </span>
            ) : totalSeconds > 0 ? (
              <span className="text-sm text-gray-200">
                Estimasi selesai:{" "}
                <strong className="font-mono text-teal-300">
                  {days > 0 ? `${days}h ` : ""}
                  {hours.toString().padStart(2, "0")}:
                  {minutes.toString().padStart(2, "0")}:
                  {seconds.toString().padStart(2, "0")}
                </strong>
              </span>
            ) : (
              <span className="text-sm text-teal-300 font-semibold">
                ✅ Estimasi waktu tercapai — silakan muat ulang halaman
              </span>
            )}
          </div>
        </motion.div>
      )}

      {/* Tombol Aksi */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.8, duration: 0.5 }}
        className="z-10 flex flex-wrap items-center justify-center gap-3"
      >
        {activeConfig.showHomeButton && isHomeOnline && !isPreview && (
          <Link
            to="/"
            className={`inline-flex items-center gap-2 px-6 py-3 transition-all rounded-xl font-bold shadow-lg ${theme.primaryBtnClass}`}
          >
            <Home className="w-4 h-4" />
            Kembali ke Beranda
          </Link>
        )}

        {!isPreview && (
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 px-6 py-3 bg-white/10 hover:bg-white/15 border border-white/15 transition-all rounded-xl font-semibold text-white cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Muat Ulang Status
          </button>
        )}

        {activeConfig.statusPageEnabled !== false && !isPreview && (
          <Link
            to={SYSTEM_STATUS_PATH}
            className="inline-flex items-center gap-2 px-5 py-3 bg-white/5 hover:bg-white/10 border border-white/15 transition-all rounded-xl font-medium text-gray-200 text-sm"
          >
            <Activity className="w-4 h-4 text-teal-300" />
            Status Layanan
          </Link>
        )}

        {resolvedInfo.contactEmail && (
          <a
            href={`mailto:${resolvedInfo.contactEmail}`}
            className="inline-flex items-center gap-2 px-5 py-3 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-400/25 transition-all rounded-xl font-medium text-cyan-200 text-sm"
          >
            <Mail className="w-4 h-4" />
            Hubungi Admin
          </a>
        )}

        {ctaLinks.map((cta) => {
          const isInternal = cta.url.startsWith("/");
          const btnClass =
            cta.style === "accent"
              ? "bg-cyan-500/20 hover:bg-cyan-500/30 border-cyan-400/35 text-cyan-100"
              : "bg-white/5 hover:bg-white/10 border-white/15 text-gray-200";
          return isInternal ? (
            <Link
              key={cta.id}
              to={isPreview ? "#" : cta.url}
              onClick={isPreview ? (e) => e.preventDefault() : undefined}
              className={`inline-flex items-center gap-2 px-4 py-3 border transition-all rounded-xl font-medium text-sm ${btnClass}`}
            >
              <span>{cta.label}</span>
            </Link>
          ) : (
            <a
              key={cta.id}
              href={cta.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-2 px-4 py-3 border transition-all rounded-xl font-medium text-sm ${btnClass}`}
            >
              <span>{cta.label}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          );
        })}

        {onExitPreview && (
          <button
            type="button"
            onClick={onExitPreview}
            className="inline-flex items-center gap-2 px-5 py-3 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/30 transition-all rounded-xl font-semibold text-amber-200 text-sm cursor-pointer"
          >
            <EyeOff className="w-4 h-4" />
            Keluar dari Mode Preview
          </button>
        )}
      </motion.div>

      {/* Catatan bawah (tanpa link admin agar halaman login/dashboard tetap tersembunyi) */}
      {resolvedInfo.footerNote && (
        <p className="z-10 text-sm text-gray-400 italic mt-2 max-w-lg">
          {resolvedInfo.footerNote}
        </p>
      )}
    </div>
  );
}
