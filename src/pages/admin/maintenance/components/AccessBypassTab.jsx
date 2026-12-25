import React, { useCallback, useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Shield,
  KeyRound,
  Plus,
  Copy,
  Check,
  Trash2,
  Rocket,
  Save,
  Ban,
  CheckCircle2,
  RotateCcw,
  QrCode,
  Download,
  Users,
  Globe,
  RefreshCw,
  Lock,
  ArrowRightLeft,
  ExternalLink,
} from 'lucide-react';
import { AVAILABLE_BYPASS_ROLES } from '../../../../config/maintenancePresets';
import {
  DEFAULT_COMING_SOON_REDIRECTS,
  MAINTENANCE_BYPASS_PREFIXES,
  MAINTENANCE_PAGE_CATALOG,
  normalizeRoutePath,
} from '../../../../config/maintenanceRoutes';
import {
  fetchBypassPrivilegeUsers,
  fetchBypassTokenUsageMap,
  generateBypassTokenEntry,
  readBypassTokenUsageMap,
} from '../../../../services/maintenanceService';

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

export default function AccessBypassTab({
  draftConfig,
  setDraftConfig,
  isDirty = false,
  saving,
  adminUser,
  onCommitConfig,
  onDiscardDraft,
}) {
  const [tokenLabel, setTokenLabel] = useState('');
  const [expiresHours, setExpiresHours] = useState(24);
  const [maxUses, setMaxUses] = useState(0);
  const [targetRoute, setTargetRoute] = useState('/');
  const [scopeOnlyTargetRoute, setScopeOnlyTargetRoute] = useState(false);
  const [createdRawToken, setCreatedRawToken] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const [newWhitelistPath, setNewWhitelistPath] = useState('');
  const [newRedirectPath, setNewRedirectPath] = useState('');
  const [newRedirectTarget, setNewRedirectTarget] = useState('/coming-soon');
  const [newRedirectLabel, setNewRedirectLabel] = useState('');
  const [redirectError, setRedirectError] = useState('');
  const [privilegeUsers, setPrivilegeUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [usersError, setUsersError] = useState('');
  const [gateAttempts, setGateAttempts] = useState(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = localStorage.getItem('saipul_m_gate_attempts');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const bypassRoles = useMemo(
    () =>
      Array.isArray(draftConfig.bypassRoles)
        ? draftConfig.bypassRoles
        : ['ADMIN', 'SUPER_ADMIN'],
    [draftConfig.bypassRoles]
  );
  const bypassTokens = useMemo(
    () => (Array.isArray(draftConfig.bypassTokens) ? draftConfig.bypassTokens : []),
    [draftConfig.bypassTokens]
  );
  const bypassPaths = Array.isArray(draftConfig.bypassPaths) ? draftConfig.bypassPaths : [];
  const comingSoonRedirects = useMemo(
    () =>
      Array.isArray(draftConfig.comingSoonRedirects)
        ? draftConfig.comingSoonRedirects
        : DEFAULT_COMING_SOON_REDIRECTS,
    [draftConfig.comingSoonRedirects]
  );
  const launchCfg = draftConfig.launchGuardConfig || {
    enabled: false,
    launchDate: '',
    allowBypassForAdmin: true,
  };

  const [localUsageMap, setLocalUsageMap] = useState(() => readBypassTokenUsageMap());
  const [serverUsageMap, setServerUsageMap] = useState({});

  // Gabungkan pemakaian token lokal (per-browser) dengan agregat server (lintas perangkat).
  useEffect(() => {
    let alive = true;
    setLocalUsageMap(readBypassTokenUsageMap());
    fetchBypassTokenUsageMap().then((map) => {
      if (alive) setServerUsageMap(map || {});
    });
    return () => {
      alive = false;
    };
  }, [bypassTokens]);

  const tokenUsageMap = useMemo(() => {
    const merged = { ...localUsageMap };
    Object.entries(serverUsageMap || {}).forEach(([id, entry]) => {
      const localEntry = merged[id] || {};
      const localLast = localEntry.lastUsedAt ? new Date(localEntry.lastUsedAt).getTime() : 0;
      const serverLast = entry?.lastUsedAt ? new Date(entry.lastUsedAt).getTime() : 0;
      merged[id] = {
        usageCount: Math.max(
          Number(localEntry.usageCount) || 0,
          Number(entry?.usageCount) || 0
        ),
        lastUsedAt:
          serverLast >= localLast ? entry?.lastUsedAt || '' : localEntry.lastUsedAt || '',
      };
    });
    return merged;
  }, [localUsageMap, serverUsageMap]);

  const routeOptions = useMemo(() => {
    const custom = (draftConfig.customPaths || []).map((p) => ({
      key: p,
      label: `Rute Kustom (${p})`,
      matchPaths: [p],
    }));
    return [...MAINTENANCE_PAGE_CATALOG, ...custom];
  }, [draftConfig.customPaths]);

  const createdLink = useMemo(() => {
    if (!createdRawToken) return '';
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const path = targetRoute || '/';
    return `${origin}${path}?bypass=${createdRawToken}`;
  }, [createdRawToken, targetRoute]);

  useEffect(() => {
    let active = true;
    if (!createdLink) {
      setQrDataUrl('');
      return undefined;
    }
    QRCode.toDataURL(createdLink, {
      width: 220,
      margin: 1,
      color: { dark: '#0f172a', light: '#f8fafc' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [createdLink]);

  const loadPrivilegeUsers = useCallback(async () => {
    setLoadingUsers(true);
    setUsersError('');
    const res = await fetchBypassPrivilegeUsers(bypassRoles);
    setPrivilegeUsers(res.users || []);
    if (res.error) setUsersError(res.error);
    setLoadingUsers(false);
  }, [bypassRoles]);

  useEffect(() => {
    loadPrivilegeUsers();
  }, [loadPrivilegeUsers]);

  const handleToggleRole = (role) => {
    const nextRoles = bypassRoles.includes(role)
      ? bypassRoles.filter((r) => r !== role)
      : [...bypassRoles, role];
    const nextConfig = {
      ...draftConfig,
      bypassRoles: Array.from(new Set(['ADMIN', 'SUPER_ADMIN', ...nextRoles])),
    };
    onCommitConfig(
      nextConfig,
      { action: 'UPDATE_BYPASS_ROLES', scope: 'access', details: { bypassRoles: nextConfig.bypassRoles } },
      'Daftar role bypass berhasil diperbarui.'
    );
  };

  const handleCreateToken = async (e) => {
    e.preventDefault();
    const { rawToken, entry } = await generateBypassTokenEntry({
      label: tokenLabel || 'Link Preview QA',
      expiresInHours: Number(expiresHours),
      createdBy: adminUser?.nama || adminUser?.email || 'Admin',
      allowedRoutes: scopeOnlyTargetRoute && targetRoute ? [targetRoute] : [],
    });

    const nextEntry = {
      ...entry,
      maxUses: Number(maxUses) > 0 ? Number(maxUses) : null,
    };

    const nextConfig = {
      ...draftConfig,
      bypassTokens: [nextEntry, ...bypassTokens],
    };

    const ok = await onCommitConfig(
      nextConfig,
      { action: 'CREATE_BYPASS_TOKEN', scope: 'access', details: { label: entry.label } },
      `Token bypass "${entry.label}" dibuat & di-hash SHA-256 ke database.`
    );

    if (ok) {
      setCreatedRawToken(rawToken);
      setTokenLabel('');
      setCopied(false);
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `qa-bypass-qr-${Date.now()}.png`;
    a.click();
  };

  const handleAddBypassPath = (rawPath) => {
    const cleaned = normalizeRoutePath(rawPath);
    if (!cleaned) return;
    if (bypassPaths.includes(cleaned)) return;
    const nextPaths = [...bypassPaths, cleaned];
    onCommitConfig(
      { ...draftConfig, bypassPaths: nextPaths },
      { action: 'ADD_BYPASS_PATH', scope: cleaned },
      `Rute ${cleaned} ditambahkan ke whitelist pengecualian maintenance.`
    );
    setNewWhitelistPath('');
  };

  const handleRemoveBypassPath = (path) => {
    const nextPaths = bypassPaths.filter((p) => p !== path);
    onCommitConfig(
      { ...draftConfig, bypassPaths: nextPaths },
      { action: 'REMOVE_BYPASS_PATH', scope: path },
      `Rute ${path} dihapus dari whitelist pengecualian maintenance.`
    );
  };

  const commitRedirects = (nextRedirects, message, scope = 'coming_soon_redirects') =>
    onCommitConfig(
      { ...draftConfig, comingSoonRedirects: nextRedirects },
      { action: 'UPDATE_COMING_SOON_REDIRECTS', scope, details: { count: nextRedirects.length } },
      message
    );

  const handleAddRedirect = (e) => {
    e.preventDefault();
    setRedirectError('');
    const cleanedPath = normalizeRoutePath(newRedirectPath);
    if (!cleanedPath || cleanedPath === '/') {
      setRedirectError('Masukkan path asal yang valid selain "/".');
      return;
    }
    const rawTarget = String(newRedirectTarget || '').trim();
    const cleanedTarget = rawTarget.startsWith('/')
      ? rawTarget
      : rawTarget
        ? `/${rawTarget}`
        : '/coming-soon';
    if (comingSoonRedirects.some((r) => normalizeRoutePath(r.path) === cleanedPath)) {
      setRedirectError(`Redirect untuk ${cleanedPath} sudah ada di daftar.`);
      return;
    }
    const nextEntry = {
      id: `cs-${Date.now()}`,
      path: cleanedPath,
      target: cleanedTarget,
      label: String(newRedirectLabel || cleanedPath).trim(),
      enabled: true,
      allowRoleBypass: true,
      allowTokenBypass: true,
    };
    commitRedirects(
      [nextEntry, ...comingSoonRedirects],
      `Redirect ${cleanedPath} ke ${cleanedTarget} ditambahkan.`,
      cleanedPath
    );
    setNewRedirectPath('');
    setNewRedirectLabel('');
    setNewRedirectTarget('/coming-soon');
  };

  const handleUpdateRedirect = (id, patch) => {
    const next = comingSoonRedirects.map((item) =>
      item.id === id ? { ...item, ...patch } : item
    );
    setDraftConfig((prev) => ({
      ...prev,
      comingSoonRedirects: next,
    }));
  };

  const handleToggleRedirectField = (id, field, labelText) => {
    const targetItem = comingSoonRedirects.find((r) => r.id === id);
    if (!targetItem) return;
    const nextVal = field === 'enabled' ? targetItem.enabled === false : targetItem[field] === false;
    const next = comingSoonRedirects.map((item) =>
      item.id === id ? { ...item, [field]: nextVal } : item
    );
    commitRedirects(
      next,
      `${labelText} untuk ${targetItem.path} ${nextVal ? 'diaktifkan' : 'dinonaktifkan'}.`,
      targetItem.path
    );
  };

  const handleDeleteRedirect = (id) => {
    const targetItem = comingSoonRedirects.find((r) => r.id === id);
    const next = comingSoonRedirects.filter((item) => item.id !== id);
    commitRedirects(
      next,
      `Aturan redirect ${targetItem?.path || ''} dihapus.`,
      targetItem?.path || 'coming_soon_redirects'
    );
  };

  const handleBulkToggleRedirects = (enabled) => {
    const next = comingSoonRedirects.map((item) => ({ ...item, enabled }));
    commitRedirects(
      next,
      enabled
        ? 'Semua redirect Coming Soon diaktifkan.'
        : 'Semua redirect Coming Soon dinonaktifkan.'
    );
  };

  const handleResetDefaultRedirects = () => {
    const next = DEFAULT_COMING_SOON_REDIRECTS.map((r) => ({ ...r }));
    commitRedirects(next, 'Daftar redirect dikembalikan ke 6 rute default.');
  };

  const handleResetLocalGateAttempts = () => {
    try {
      localStorage.removeItem('saipul_m_gate_attempts');
      setGateAttempts(null);
    } catch {
      // Abaikan error storage
    }
  };

  const handleCopyLink = async () => {
    if (!createdLink) return;
    try {
      await navigator.clipboard.writeText(createdLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Abaikan error clipboard
    }
  };

  const handleToggleToken = (id) => {
    const nextTokens = bypassTokens.map((t) =>
      t.id === id ? { ...t, enabled: !t.enabled } : t
    );
    onCommitConfig(
      { ...draftConfig, bypassTokens: nextTokens },
      { action: 'TOGGLE_BYPASS_TOKEN', scope: 'access' },
      'Status token bypass diperbarui.'
    );
  };

  const handleDeleteToken = (id) => {
    const nextTokens = bypassTokens.filter((t) => t.id !== id);
    onCommitConfig(
      { ...draftConfig, bypassTokens: nextTokens },
      { action: 'DELETE_BYPASS_TOKEN', scope: 'access' },
      'Token bypass dihapus.'
    );
  };

  const handleSaveLaunchGuard = () => {
    onCommitConfig(
      draftConfig,
      {
        action: 'UPDATE_LAUNCH_GUARD',
        scope: 'launch_guard',
        details: draftConfig.launchGuardConfig,
      },
      'Pengaturan LaunchGuard disimpan ke database.'
    );
  };

  return (
    <div className="space-y-6">
      {isDirty && (
        <div className="p-4 rounded-2xl bg-amber-500/15 border border-amber-400/40 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-100">
          <span>
            Anda memiliki perubahan LaunchGuard yang belum disimpan ke database.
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
              onClick={handleSaveLaunchGuard}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Simpan LaunchGuard
            </button>
          </div>
        </div>
      )}

      {/* Role Bypass */}
      <div className="bg-slate-900/80 border border-white/10 rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-cyan-500/15 text-cyan-300">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Role yang Diizinkan Bypass Maintenance</h3>
            <p className="text-xs text-gray-400">
              Selain ADMIN & SUPER_ADMIN, Anda dapat mengizinkan role tertentu (mis. MODERATOR/QA) tetap mengakses situs saat maintenance.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {AVAILABLE_BYPASS_ROLES.map((item) => {
            const active = bypassRoles.includes(item.role);
            return (
              <button
                key={item.role}
                type="button"
                disabled={saving || item.locked}
                onClick={() => handleToggleRole(item.role)}
                className={`p-4 rounded-2xl border text-left transition-colors ${
                  active
                    ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-100'
                    : 'bg-slate-950/70 border-white/10 text-gray-400 hover:border-white/20'
                } ${item.locked ? 'opacity-80 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold font-mono">{item.role}</span>
                  {active && <CheckCircle2 className="w-3.5 h-3.5 text-cyan-300" />}
                </div>
                <p className="text-[11px] opacity-80 mt-1">
                  {item.label} {item.locked ? '(Wajib)' : ''}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Secret QA / Reviewer Bypass Token */}
      <div className="bg-slate-900/80 border border-white/10 rounded-3xl p-6 space-y-5">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-teal-500/15 text-teal-300">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">
              Link Bypass Rahasia untuk Penguji / Klien (QA Token)
            </h3>
            <p className="text-xs text-gray-400">
              Hanya hash SHA-256 yang disimpan di database <code className="text-teal-300">system_config</code> sehingga token asli tidak bocor ke publik.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreateToken} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            value={tokenLabel}
            onChange={(e) => setTokenLabel(e.target.value)}
            placeholder="Label (mis: Preview Klien / Tim QA)"
            className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
          />
          <select
            value={targetRoute}
            onChange={(e) => setTargetRoute(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
          >
            {routeOptions.map((r) => {
              const aliasCount = Array.isArray(r.matchPaths) && r.matchPaths.length > 1 ? r.matchPaths.length - 1 : 0;
              return (
                <option key={r.key} value={r.key}>
                  Target: {r.key} ({r.label}{aliasCount > 0 ? ` • +${aliasCount} alias` : ''})
                </option>
              );
            })}
          </select>
          <select
            value={expiresHours}
            onChange={(e) => setExpiresHours(Number(e.target.value))}
            className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
          >
            <option value={1}>Kedaluwarsa dalam 1 Jam</option>
            <option value={6}>Kedaluwarsa dalam 6 Jam</option>
            <option value={24}>Kedaluwarsa dalam 24 Jam</option>
            <option value={168}>Kedaluwarsa dalam 7 Hari</option>
            <option value={0}>Tanpa Batas Waktu</option>
          </select>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Link & QR Bypass</span>
          </button>
          <label className="md:col-span-2 flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
            <input
              type="checkbox"
              checked={scopeOnlyTargetRoute}
              onChange={(e) => setScopeOnlyTargetRoute(e.target.checked)}
              className="w-4 h-4 accent-teal-400"
            />
            <span>
              Batasi token hanya untuk rute target (<code className="text-teal-300">{targetRoute}</code>)
            </span>
          </label>
          <label className="md:col-span-2 flex items-center gap-2 text-xs text-gray-300">
            <span className="shrink-0">Batas Kuota Pakai (0 = tanpa batas):</span>
            <input
              type="number"
              min={0}
              max={1000}
              value={maxUses}
              onChange={(e) => setMaxUses(Number(e.target.value) || 0)}
              aria-label="Batas maksimum pemakaian token"
              className="w-24 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-white/10 text-xs text-white"
            />
          </label>
        </form>

        {createdLink && (
          <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-400/35 flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
            <div className="flex-1 space-y-2 w-full">
              <p className="text-xs font-bold text-emerald-200">
                Link Bypass Siap Dibagikan (Simpan sekarang — token asli hanya tampil sekali!):
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={createdLink}
                  className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs font-mono text-emerald-300"
                />
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Disalin' : 'Salin'}</span>
                </button>
              </div>
              <p className="text-[11px] text-emerald-200/80">
                Anda dapat mengganti dropdown <strong>Target</strong> di atas untuk langsung mengubah URL rute dan QR Code.
              </p>
            </div>

            {qrDataUrl && (
              <div className="flex flex-col items-center gap-2 p-3 rounded-2xl bg-slate-950/90 border border-white/10 shrink-0">
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-gray-300">
                  <QrCode className="w-3 h-3 text-teal-300" />
                  Scan Uji Mobile
                </span>
                <img
                  src={qrDataUrl}
                  alt="QR Code QA Bypass"
                  className="w-28 h-28 rounded-xl bg-white p-1"
                />
                <button
                  type="button"
                  onClick={handleDownloadQr}
                  className="inline-flex items-center gap-1 text-[11px] text-cyan-300 hover:text-cyan-200 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>Unduh QR</span>
                </button>
              </div>
            )}
          </div>
        )}

        {bypassTokens.length === 0 ? (
          <p className="text-xs text-gray-500 text-center py-3">
            Belum ada token bypass yang dibuat.
          </p>
        ) : (
          <div className="space-y-2">
            {bypassTokens.map((tok) => {
              const isExpired =
                tok.expiresAt && !Number.isNaN(new Date(tok.expiresAt).getTime())
                  ? Date.now() > new Date(tok.expiresAt).getTime()
                  : false;
              return (
                <div
                  key={tok.id}
                  className="p-3.5 rounded-2xl bg-slate-950/70 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-white">{tok.label}</span>
                      <span className="px-2 py-0.5 rounded bg-white/5 text-[10px] font-mono text-gray-300">
                        {tok.tokenPrefix}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          !tok.enabled || isExpired
                            ? 'bg-rose-500/15 text-rose-300 border border-rose-400/25'
                            : 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/25'
                        }`}
                      >
                        {isExpired ? 'Kedaluwarsa' : tok.enabled ? 'Aktif' : 'Nonaktif'}
                      </span>
                      {Array.isArray(tok.allowedRoutes) && tok.allowedRoutes.length > 0 ? (
                        <span className="px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-200 border border-cyan-400/30 text-[10px] font-mono">
                          Scope: {tok.allowedRoutes.join(', ')}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-white/5 text-gray-400 text-[10px]">
                          Semua Rute
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-gray-400">
                      Dibuat oleh {tok.createdBy || 'Admin'}
                      {tok.expiresAt
                        ? ` • Exp: ${new Date(tok.expiresAt).toLocaleString('id-ID')}`
                        : ' • Tanpa batas waktu'}
                      {` • Dipakai: ${Math.max(Number(tok.usageCount) || 0, Number(tokenUsageMap[tok.id]?.usageCount) || 0)}${tok.maxUses ? `/${tok.maxUses}` : ''}x`}
                      {tok.maxUses &&
                        Math.max(Number(tok.usageCount) || 0, Number(tokenUsageMap[tok.id]?.usageCount) || 0) >= tok.maxUses &&
                        ' (Kuota Penuh)'}
                      {(tokenUsageMap[tok.id]?.lastUsedAt || tok.lastUsedAt)
                        ? ` (terakhir ${new Date(tokenUsageMap[tok.id]?.lastUsedAt || tok.lastUsedAt).toLocaleString('id-ID')})`
                        : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleToggleToken(tok.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-200 cursor-pointer"
                    >
                      <Ban className="w-3.5 h-3.5 text-amber-300" />
                      <span>{tok.enabled ? 'Cabut' : 'Aktifkan'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleDeleteToken(tok.id)}
                      className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 cursor-pointer"
                      aria-label="Hapus token"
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

      {/* Auto-Lock Idle Console */}
      <div className="bg-slate-900/80 border border-white/10 rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-300">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Auto-Lock Layar Konsol</h3>
            <p className="text-xs text-gray-400">
              Kunci layar dashboard otomatis saat admin tidak aktif untuk menjaga keamanan sesi.
            </p>
          </div>
        </div>
        <select
          value={Number(draftConfig.autoLockMinutes ?? 15)}
          onChange={(e) =>
            setDraftConfig((prev) => ({
              ...prev,
              autoLockMinutes: Number(e.target.value),
            }))
          }
          className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
        >
          <option value={0}>Nonaktif</option>
          <option value={5}>5 Menit Idle</option>
          <option value={15}>15 Menit Idle (Default)</option>
          <option value={30}>30 Menit Idle</option>
          <option value={60}>60 Menit Idle</option>
        </select>
      </div>

      {/* Redirect Coming Soon (Bypass & Kelola) */}
      <div className="bg-slate-900/80 border border-white/10 rounded-3xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-300">
              <ArrowRightLeft className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                Redirect Coming Soon ({comingSoonRedirects.filter((r) => r.enabled !== false).length}/{comingSoonRedirects.length} Aktif)
              </h3>
              <p className="text-xs text-gray-400">
                Kelola rute yang dialihkan ke <code className="text-teal-300">/coming-soon</code> (sebelumnya hardcoded di <code className="text-teal-300">App.jsx</code>). Matikan redirect agar terbuka ke publik, atau biarkan aktif dengan bypass role/token QA.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={saving || comingSoonRedirects.length === 0}
              onClick={() => handleBulkToggleRedirects(true)}
              className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 text-amber-200 text-xs font-semibold cursor-pointer disabled:opacity-40"
            >
              Aktifkan Semua
            </button>
            <button
              type="button"
              disabled={saving || comingSoonRedirects.length === 0}
              onClick={() => handleBulkToggleRedirects(false)}
              className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-emerald-200 text-xs font-semibold cursor-pointer disabled:opacity-40"
            >
              Nonaktifkan Semua
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleResetDefaultRedirects}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200 text-xs cursor-pointer disabled:opacity-40"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Default</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleAddRedirect} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            value={newRedirectPath}
            onChange={(e) => {
              setNewRedirectPath(e.target.value);
              if (redirectError) setRedirectError('');
            }}
            placeholder="Path asal (mis. /discord)"
            aria-label="Path asal redirect"
            className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs font-mono text-white"
          />
          <input
            type="text"
            value={newRedirectTarget}
            onChange={(e) => setNewRedirectTarget(e.target.value)}
            placeholder="Tujuan (mis. /coming-soon/discond)"
            aria-label="Path tujuan redirect"
            className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs font-mono text-white"
          />
          <input
            type="text"
            value={newRedirectLabel}
            onChange={(e) => setNewRedirectLabel(e.target.value)}
            placeholder="Label (opsional)"
            aria-label="Label redirect"
            className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
          />
          <button
            type="submit"
            disabled={saving || !newRedirectPath.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-40"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Redirect</span>
          </button>
        </form>
        {redirectError && <p className="text-[11px] text-rose-300">{redirectError}</p>}

        {comingSoonRedirects.length === 0 ? (
          <p className="text-xs text-gray-400 text-center py-4 rounded-2xl bg-slate-950/60 border border-white/10">
            Tidak ada aturan redirect aktif. Klik Reset Default untuk memulihkan 6 rute bawaan.
          </p>
        ) : (
          <div className="space-y-2.5">
            {comingSoonRedirects.map((rule) => {
              const isEnabled = rule.enabled !== false;
              const roleBypassOn = rule.allowRoleBypass !== false;
              const tokenBypassOn = rule.allowTokenBypass !== false;
              return (
                <div
                  key={rule.id}
                  className={`p-4 rounded-2xl border space-y-3 ${
                    isEnabled
                      ? 'bg-amber-500/[0.06] border-amber-400/30'
                      : 'bg-slate-950/70 border-white/10'
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 flex-1">
                      <input
                        type="text"
                        value={rule.label || ''}
                        onChange={(e) => handleUpdateRedirect(rule.id, { label: e.target.value })}
                        placeholder="Label"
                        aria-label={`Label untuk ${rule.path}`}
                        className="px-3 py-1.5 rounded-lg bg-slate-950 border border-white/10 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={rule.path || ''}
                        onChange={(e) => handleUpdateRedirect(rule.id, { path: e.target.value })}
                        placeholder="Path asal"
                        aria-label={`Path asal ${rule.path}`}
                        className="px-3 py-1.5 rounded-lg bg-slate-950 border border-white/10 text-xs font-mono text-teal-300"
                      />
                      <input
                        type="text"
                        value={rule.target || ''}
                        onChange={(e) => handleUpdateRedirect(rule.id, { target: e.target.value })}
                        placeholder="Tujuan redirect"
                        aria-label={`Tujuan redirect ${rule.path}`}
                        className="px-3 py-1.5 rounded-lg bg-slate-950 border border-white/10 text-xs font-mono text-amber-200"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleToggleRedirectField(rule.id, 'enabled', 'Redirect')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer disabled:opacity-50 ${
                          isEnabled
                            ? 'bg-amber-500/20 text-amber-200 border-amber-400/35'
                            : 'bg-emerald-500/15 text-emerald-200 border-emerald-400/30'
                        }`}
                      >
                        {isEnabled ? 'Redirect Aktif' : 'Nonaktif (Terbuka)'}
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() =>
                          commitRedirects(
                            comingSoonRedirects,
                            `Perubahan redirect ${rule.path} disimpan.`,
                            rule.path
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/30 text-cyan-200 text-xs font-medium cursor-pointer"
                        title="Simpan perubahan label/path/tujuan"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Simpan</span>
                      </button>
                      <a
                        href={rule.target || '/coming-soon'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-200"
                        title={`Buka ${rule.target || '/coming-soon'} di tab baru`}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleDeleteRedirect(rule.id)}
                        className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 cursor-pointer"
                        aria-label={`Hapus redirect ${rule.path}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-white/10 text-xs">
                    <label className="inline-flex items-center gap-2 text-gray-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={roleBypassOn}
                        disabled={saving}
                        onChange={() =>
                          handleToggleRedirectField(rule.id, 'allowRoleBypass', 'Bypass Role')
                        }
                        className="w-4 h-4 accent-cyan-400"
                      />
                      <span>Izinkan Bypass Role (ADMIN / Role aktif)</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-gray-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={tokenBypassOn}
                        disabled={saving}
                        onChange={() =>
                          handleToggleRedirectField(rule.id, 'allowTokenBypass', 'Bypass Token QA')
                        }
                        className="w-4 h-4 accent-teal-400"
                      />
                      <span>Izinkan Bypass Token QA</span>
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Kontrol LaunchGuard */}
      <div className="bg-slate-900/80 border border-white/10 rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-purple-500/15 text-purple-300">
            <Rocket className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Kontrol LaunchGuard (/launching)</h3>
            <p className="text-xs text-gray-400">
              Meng-override mode pre-launch dari database tanpa perlu mengubah variabel <code className="text-teal-300">VITE_LAUNCH_DATE</code> di .env.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-slate-950/70 border border-white/10 cursor-pointer">
            <span className="text-xs font-bold text-white">Aktifkan Mode Pre-Launch</span>
            <input
              type="checkbox"
              checked={Boolean(launchCfg.enabled)}
              onChange={(e) =>
                setDraftConfig((prev) => ({
                  ...prev,
                  launchGuardConfig: {
                    ...(prev.launchGuardConfig || {}),
                    enabled: e.target.checked,
                  },
                }))
              }
              className="w-4 h-4 accent-teal-400"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-slate-950/70 border border-white/10 cursor-pointer">
            <span className="text-xs font-bold text-white">Admin Bisa Bypass LaunchGuard</span>
            <input
              type="checkbox"
              checked={launchCfg.allowBypassForAdmin !== false}
              onChange={(e) =>
                setDraftConfig((prev) => ({
                  ...prev,
                  launchGuardConfig: {
                    ...(prev.launchGuardConfig || {}),
                    allowBypassForAdmin: e.target.checked,
                  },
                }))
              }
              className="w-4 h-4 accent-teal-400"
            />
          </label>

          <div className="p-3 rounded-2xl bg-slate-950/70 border border-white/10">
            <label className="block text-[11px] text-gray-400 mb-1">Target Tanggal Peluncuran</label>
            <input
              type="datetime-local"
              value={toLocalDateTimeInput(launchCfg.launchDate)}
              onChange={(e) =>
                setDraftConfig((prev) => ({
                  ...prev,
                  launchGuardConfig: {
                    ...(prev.launchGuardConfig || {}),
                    launchDate: fromLocalDateTimeInput(e.target.value),
                  },
                }))
              }
              className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveLaunchGuard}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-teal-500 to-cyan-600 text-slate-950 font-bold text-xs cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Simpan Pengaturan LaunchGuard</span>
          </button>
        </div>
      </div>

      {/* Whitelist Rute Dinamis */}
      <div className="bg-slate-900/80 border border-white/10 rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-300">
            <Globe className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">
              Whitelist Rute Pengecualian Dinamis ({bypassPaths.length})
            </h3>
            <p className="text-xs text-gray-400">
              Rute di bawah ini selalu tetap terbuka untuk semua pengunjung meski Maintenance Global atau Per-Halaman diaktifkan.
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAddBypassPath(newWhitelistPath);
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <input
            type="text"
            value={newWhitelistPath}
            onChange={(e) => setNewWhitelistPath(e.target.value)}
            placeholder="Ketik path (mis. /cv-saya atau /contact)"
            className="flex-1 px-3.5 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs font-mono text-white"
          />
          <select
            value=""
            onChange={(e) => {
              if (e.target.value) handleAddBypassPath(e.target.value);
            }}
            className="px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-gray-200"
          >
            <option value="">+ Pilih Cepat dari Katalog...</option>
            {routeOptions.map((r) => (
              <option key={r.key} value={r.key}>
                {r.key} — {r.label}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={saving || !newWhitelistPath.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 text-emerald-200 text-xs font-semibold cursor-pointer disabled:opacity-40"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Whitelist</span>
          </button>
        </form>

        {bypassPaths.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {bypassPaths.map((p) => (
              <span
                key={p}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-xs font-mono text-emerald-200"
              >
                {p}
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleRemoveBypassPath(p)}
                  className="text-emerald-300 hover:text-white font-bold cursor-pointer"
                  aria-label={`Hapus whitelist ${p}`}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="pt-2 border-t border-white/10 space-y-1.5">
          <p className="text-[11px] text-gray-400">
            Prefix sistem yang selalu dikecualikan permanen:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {MAINTENANCE_BYPASS_PREFIXES.map((prefix) => (
              <span
                key={prefix}
                className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-[10px] font-mono text-gray-400"
              >
                {prefix}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Daftar Akun dengan Hak Bypass & Status Gate Lokal */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-slate-900/80 border border-white/10 rounded-3xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-cyan-500/15 text-cyan-300">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  Akun dengan Hak Bypass ({privilegeUsers.length})
                </h3>
                <p className="text-xs text-gray-400">
                  Pengguna di <code className="text-teal-300">public.users</code> yang role-nya masuk daftar bypass aktif.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={loadingUsers}
              onClick={loadPrivilegeUsers}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-200 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingUsers ? 'animate-spin' : ''}`} />
              <span>Muat Ulang</span>
            </button>
          </div>

          {usersError ? (
            <p className="text-xs text-rose-300">{usersError}</p>
          ) : privilegeUsers.length === 0 ? (
            <p className="text-xs text-gray-500 py-3">
              Tidak ditemukan akun dengan role bypass aktif.
            </p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {privilegeUsers.map((u) => (
                <div
                  key={u.id}
                  className="p-3 rounded-2xl bg-slate-950/70 border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-white truncate">{u.nama || 'Tanpa Nama'}</p>
                    <p className="text-[11px] font-mono text-gray-400 truncate">{u.email}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-2 py-0.5 rounded-md bg-cyan-500/15 text-cyan-200 border border-cyan-400/25 text-[10px] font-mono font-bold">
                      {u.role}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        String(u.status).toLowerCase() === 'aktif'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      {u.status || 'aktif'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-slate-900/80 border border-white/10 rounded-3xl p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-300">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Proteksi Login Gate</h3>
                <p className="text-xs text-gray-400">
                  Status rate-limit brute-force pada browser ini (maks 5x gagal / 60 detik).
                </p>
              </div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-white/10 text-xs space-y-1">
              <p className="text-gray-300">
                Percobaan gagal tersimpan:{' '}
                <strong className="font-mono text-teal-300">{gateAttempts?.count || 0} / 5</strong>
              </p>
              <p className="text-[11px] text-gray-500">
                {gateAttempts?.lockUntil && Date.now() < gateAttempts.lockUntil
                  ? `Terkunci hingga ${new Date(gateAttempts.lockUntil).toLocaleTimeString('id-ID')}`
                  : 'Status gate terbuka normal'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={!gateAttempts?.count}
            onClick={handleResetLocalGateAttempts}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-200 cursor-pointer disabled:opacity-40"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Counter Gate Lokal</span>
          </button>
        </div>
      </div>
    </div>
  );
}
