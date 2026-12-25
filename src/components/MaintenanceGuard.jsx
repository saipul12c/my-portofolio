import React, { lazy, Suspense, useEffect, useMemo } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert, Eye, Settings, KeyRound, X, ArrowRightLeft } from 'lucide-react';
import { useMaintenance } from '../context/useMaintenance';
import { useAuth } from '../context/useAuth';
import {
  MAINTENANCE_ADMIN_DASHBOARD_PATH,
  resolveComingSoonRedirect,
  resolveRouteMaintenance,
} from '../config/maintenanceRoutes';
import { recordMaintenanceMetric } from '../services/maintenanceService';
import GlobalErrorBoundary from './GlobalErrorBoundary';

const Maintenance = lazy(() => import('../pages/errors/Maintenance'));

export default function MaintenanceGuard({ children }) {
  const location = useLocation();
  const { config, nowMs, isPreviewMode, setPreviewMode, bypassTokenInfo, clearBypassToken } =
    useMaintenance();
  const { user } = useAuth();

  const resolution = useMemo(
    () => resolveRouteMaintenance(location.pathname, config, nowMs),
    [location.pathname, config, nowMs]
  );

  const redirectRule = useMemo(
    () => resolveComingSoonRedirect(location.pathname, config),
    [location.pathname, config]
  );

  const allowedRoles = useMemo(() => {
    const raw = Array.isArray(config?.bypassRoles) ? config.bypassRoles : ['ADMIN', 'SUPER_ADMIN'];
    return new Set(raw.map((r) => String(r || '').toUpperCase()));
  }, [config?.bypassRoles]);

  const userRole = String(user?.role || '').toUpperCase();
  const isRoleBypassUser = Boolean(user && allowedRoles.has(userRole));
  const isStrictAdmin = userRole === 'ADMIN' || userRole === 'SUPER_ADMIN';

  const canBypassByRole = Boolean(
    resolution.isUnderMaintenance &&
      config?.allowAdminBypass !== false &&
      isRoleBypassUser &&
      !isPreviewMode
  );

  const canBypassByToken = Boolean(
    resolution.isUnderMaintenance && bypassTokenInfo && !isPreviewMode
  );

  const canBypass = canBypassByRole || canBypassByToken;

  const canBypassRedirectByRole = Boolean(
    redirectRule &&
      redirectRule.allowRoleBypass !== false &&
      isRoleBypassUser
  );

  const canBypassRedirectByToken = Boolean(
    redirectRule &&
      redirectRule.allowTokenBypass !== false &&
      bypassTokenInfo
  );

  const canBypassRedirect = canBypassRedirectByRole || canBypassRedirectByToken;

  useEffect(() => {
    if (!resolution.isUnderMaintenance) return;
    if (canBypassByRole) {
      recordMaintenanceMetric('adminBypass', location.pathname);
    } else if (canBypassByToken) {
      recordMaintenanceMetric('bypass', location.pathname);
    } else {
      recordMaintenanceMetric('blocked', location.pathname);
    }
  }, [resolution.isUnderMaintenance, canBypassByRole, canBypassByToken, location.pathname]);

  const maintenanceElement = (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[var(--color-gray-900)]">
          <div className="w-10 h-10 border-4 border-cyan-500/30 border-t-cyan-500 rounded-full animate-spin" />
        </div>
      }
    >
      <Maintenance
        matchedPage={resolution.matchedPage}
        scope={resolution.scope}
        pageNote={resolution.pageNote}
        pageConfig={resolution.pageConfig}
        isPreview={isPreviewMode}
        onExitPreview={isPreviewMode ? () => setPreviewMode(false) : undefined}
      />
    </Suspense>
  );

  if (resolution.isUnderMaintenance && !canBypass) {
    return maintenanceElement;
  }

  if (redirectRule && !canBypassRedirect) {
    return <Navigate to={redirectRule.target} replace />;
  }

  return (
    <>
      <GlobalErrorBoundary
        resetKey={location.pathname}
        fallback={resolution.isUnderMaintenance ? maintenanceElement : undefined}
      >
        {children}
      </GlobalErrorBoundary>
      {(canBypass || canBypassRedirect) && (
        <div className="fixed bottom-4 left-4 z-[9990] max-w-[calc(100vw-2rem)] bg-slate-900/95 backdrop-blur-xl border border-amber-500/40 text-amber-100 rounded-2xl px-4 py-2.5 shadow-2xl shadow-amber-950/40 flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-2">
            {canBypass ? (
              canBypassByRole ? (
                <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
              ) : (
                <KeyRound className="w-4 h-4 text-cyan-400 shrink-0" />
              )
            ) : (
              <ArrowRightLeft className="w-4 h-4 text-cyan-400 shrink-0" />
            )}
            <span>
              {canBypass ? (
                <>
                  <strong className="text-amber-300">Mode Maintenance Aktif</strong>
                  {resolution.scope === 'global'
                    ? ' (Global)'
                    : ` (${resolution.matchedPage?.label || location.pathname})`}
                  {' '}•{' '}
                  {canBypassByRole
                    ? `Bypass ${userRole}`
                    : `Token QA: ${bypassTokenInfo?.label || 'Tamu'}`}
                </>
              ) : (
                <>
                  <strong className="text-cyan-300">Redirect Coming Soon Dibypass</strong>
                  {` (${redirectRule.path} -> ${redirectRule.target})`}
                  {' '}•{' '}
                  {canBypassRedirectByRole
                    ? `Bypass ${userRole}`
                    : `Token QA: ${bypassTokenInfo?.label || 'Tamu'}`}
                </>
              )}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {canBypass && (
              <button
                type="button"
                onClick={() => setPreviewMode(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/30 text-amber-200 font-medium transition-colors cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                Preview Pengunjung
              </button>
            )}
            {!canBypass && canBypassRedirect && (
              <Link
                to={redirectRule.target}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/30 text-amber-200 font-medium transition-colors"
              >
                <Eye className="w-3.5 h-3.5" />
                Lihat Tujuan
              </Link>
            )}
            {isStrictAdmin && (
              <Link
                to={
                  canBypass
                    ? MAINTENANCE_ADMIN_DASHBOARD_PATH
                    : `${MAINTENANCE_ADMIN_DASHBOARD_PATH}?tab=access`
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/30 text-cyan-200 font-medium transition-colors"
              >
                <Settings className="w-3.5 h-3.5" />
                {canBypass ? 'Dashboard' : 'Kelola Redirect'}
              </Link>
            )}
            {((canBypassByToken && !canBypassByRole) ||
              (canBypassRedirectByToken && !canBypassRedirectByRole)) && (
              <button
                type="button"
                onClick={clearBypassToken}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/30 text-rose-200 font-medium transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Keluar Bypass
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
