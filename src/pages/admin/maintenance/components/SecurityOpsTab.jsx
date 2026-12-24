import React, { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  Smartphone,
  Users,
  Globe,
  CheckCircle2,
  XCircle,
  Trash2,
  Plus,
  LogOut,
  MessageSquareText,
  Lock,
  RefreshCw,
} from 'lucide-react';
import { supabase } from '../../../../lib/supabaseClient';
import {
  ALL_CONSOLE_TABS,
  AVAILABLE_CONSOLE_ROLES,
  DEFAULT_RBAC_PERMISSIONS,
  addIncidentNote,
  addIpRule,
  deleteIncidentNote,
  deleteIpRule,
  fetchAdminSessions,
  fetchApprovalRequests,
  fetchIncidentNotes,
  fetchIpRules,
  getCurrentConsoleSessionId,
  resolveApprovalRequest,
  revokeAdminSession,
  toggleIpRule,
} from '../../../../services/maintenanceEnterpriseService';

const TAB_LABELS = {
  overview: 'Kontrol Global',
  pages: 'Per Halaman',
  schedule: 'Jadwal & Pengumuman',
  access: 'Akses & Bypass',
  appearance: 'Tampilan & Pesan',
  contacts: 'Pesan Kontak',
  preview: 'Live Preview',
  database: 'Database & Riwayat',
  security: 'Keamanan & Akses Tim',
  analytics: 'Uptime & Analitik',
  cms: 'Hub CMS',
  ads: 'Iklan & Sponsor',
};

export default function SecurityOpsTab({
  draftConfig,
  adminUser,
  saving,
  onCommitConfig,
  onExecuteApprovedAction,
  onNotify,
}) {
  const currentSessionId = getCurrentConsoleSessionId();

  // MFA / 2FA state
  const [mfaFactors, setMfaFactors] = useState([]);
  const [mfaLoading, setMfaLoading] = useState(false);
  const [enrollData, setEnrollData] = useState(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [mfaMessage, setMfaMessage] = useState('');

  // Sessions state
  const [sessions, setSessions] = useState([]);
  const [sessionsSource, setSessionsSource] = useState('local');
  const [loadingSessions, setLoadingSessions] = useState(true);

  // Approvals state
  const [approvals, setApprovals] = useState([]);
  const [approvalsSource, setApprovalsSource] = useState('local');
  const [loadingApprovals, setLoadingApprovals] = useState(true);

  // IP Rules state
  const [ipRules, setIpRules] = useState([]);
  const [ipSource, setIpSource] = useState('local');
  const [ipForm, setIpForm] = useState({ ruleType: 'allow', value: '', label: '' });

  // Incident handoff notes state
  const [notes, setNotes] = useState([]);
  const [notesSource, setNotesSource] = useState('local');
  const [newNote, setNewNote] = useState('');
  const [noteRefType, setNoteRefType] = useState('handoff');

  const rbacMap = draftConfig?.rbacPermissions || DEFAULT_RBAC_PERMISSIONS;
  const requireApproval = Boolean(draftConfig?.requireApprovalForCritical);

  const loadAll = useCallback(async () => {
    setLoadingSessions(true);
    setLoadingApprovals(true);
    const [sessRes, aprRes, ipRes, noteRes] = await Promise.all([
      fetchAdminSessions(),
      fetchApprovalRequests(),
      fetchIpRules(),
      fetchIncidentNotes(),
    ]);
    setSessions(sessRes.sessions || []);
    setSessionsSource(sessRes.source);
    setLoadingSessions(false);

    setApprovals(aprRes.approvals || []);
    setApprovalsSource(aprRes.source);
    setLoadingApprovals(false);

    setIpRules(ipRes.rules || []);
    setIpSource(ipRes.source);

    setNotes(noteRes.notes || []);
    setNotesSource(noteRes.source);
  }, []);

  const loadMfaFactors = useCallback(async () => {
    if (!supabase?.auth?.mfa) return;
    setMfaLoading(true);
    try {
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (!error && data?.totp) {
        setMfaFactors(data.totp);
      }
    } catch {
      setMfaFactors([]);
    } finally {
      setMfaLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
    loadMfaFactors();
  }, [loadAll, loadMfaFactors]);

  const handleEnrollMfa = async () => {
    setMfaMessage('');
    if (!supabase?.auth?.mfa) {
      setMfaMessage('Supabase Auth MFA tidak tersedia di konfigurasi ini.');
      return;
    }
    setMfaLoading(true);
    try {
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: `Console ${adminUser?.email || 'Admin'}`,
      });
      if (error) throw error;
      setEnrollData(data);
    } catch (err) {
      setMfaMessage(err?.message || 'Gagal memulai pendaftaran 2FA.');
    } finally {
      setMfaLoading(false);
    }
  };

  const handleVerifyMfa = async (e) => {
    e.preventDefault();
    if (!enrollData?.id || !verifyCode.trim()) return;
    setMfaLoading(true);
    setMfaMessage('');
    try {
      const { data: challenge, error: chErr } = await supabase.auth.mfa.challenge({
        factorId: enrollData.id,
      });
      if (chErr) throw chErr;
      const { error: verErr } = await supabase.auth.mfa.verify({
        factorId: enrollData.id,
        challengeId: challenge.id,
        code: verifyCode.trim(),
      });
      if (verErr) throw verErr;
      setEnrollData(null);
      setVerifyCode('');
      await loadMfaFactors();
      onNotify?.('success', '2FA (TOTP) berhasil diaktifkan pada akun admin.');
    } catch (err) {
      setMfaMessage(err?.message || 'Kode OTP tidak valid.');
    } finally {
      setMfaLoading(false);
    }
  };

  const handleUnenrollMfa = async (factorId) => {
    if (!supabase?.auth?.mfa) return;
    setMfaLoading(true);
    try {
      const { error } = await supabase.auth.mfa.unenroll({ factorId });
      if (error) throw error;
      await loadMfaFactors();
      onNotify?.('success', 'Faktor 2FA berhasil dihapus.');
    } catch (err) {
      setMfaMessage(err?.message || 'Gagal menghapus faktor 2FA.');
    } finally {
      setMfaLoading(false);
    }
  };

  const handleToggleRequireApproval = () => {
    const nextVal = !requireApproval;
    onCommitConfig(
      { ...draftConfig, requireApprovalForCritical: nextVal },
      { action: 'TOGGLE_APPROVAL_RULE', scope: 'security', details: { enabled: nextVal } },
      `Aturan Persetujuan Dua Admin ${nextVal ? 'diaktifkan' : 'dinonaktifkan'}.`
    );
  };

  const handleResolveApproval = async (item, status) => {
    try {
      const result = await resolveApprovalRequest(
        item.id,
        status,
        adminUser?.nama || adminUser?.email || 'Admin',
        adminUser?.id || null,
        status === 'approved' ? 'Disetujui dari konsol.' : 'Ditolak dari konsol.'
      );
      if (!result?.ok) throw new Error('Persetujuan gagal disimpan.');
      if (status === 'approved' && item.payload && typeof onExecuteApprovedAction === 'function') {
        await onExecuteApprovedAction(item);
      }
      await loadAll();
      onNotify?.('success', status === 'approved' ? 'Permintaan disetujui & dijalankan.' : 'Permintaan ditolak.');
    } catch (err) {
      onNotify?.('error', err?.message || 'Gagal memproses permintaan persetujuan.');
      await loadAll();
    }
  };

  const handleRevokeSession = async (sessionId) => {
    const ok = await revokeAdminSession(sessionId, adminUser?.nama || adminUser?.email || 'Admin');
    await loadAll();
    if (ok) {
      onNotify?.('success', 'Sesi perangkat dicabut. Perangkat tersebut akan diminta keluar otomatis.');
    } else {
      onNotify?.('error', 'Gagal mencabut sesi di server. Periksa koneksi/SQL enhancement lalu coba lagi.');
    }
  };

  const handleAddIpRule = async (e) => {
    e.preventDefault();
    if (!ipForm.value.trim()) return;
    try {
      await addIpRule({
        ruleType: ipForm.ruleType,
        value: ipForm.value.trim(),
        label: ipForm.label.trim(),
        createdBy: adminUser?.nama || adminUser?.email || 'Admin',
      });
      setIpForm({ ruleType: 'allow', value: '', label: '' });
      await loadAll();
      onNotify?.('success', 'Aturan IP/Geo berhasil ditambahkan.');
    } catch (err) {
      onNotify?.('error', err?.message || 'Gagal menambah aturan IP.');
    }
  };

  const handleToggleRbac = (role, tabId) => {
    if (role === 'SUPER_ADMIN') return;
    const currentTabs = Array.isArray(rbacMap[role])
      ? rbacMap[role]
      : DEFAULT_RBAC_PERMISSIONS[role] || [];
    const nextTabs = currentTabs.includes(tabId)
      ? currentTabs.filter((t) => t !== tabId)
      : [...currentTabs, tabId];
    const nextMap = {
      ...DEFAULT_RBAC_PERMISSIONS,
      ...rbacMap,
      [role]: nextTabs,
    };
    onCommitConfig(
      { ...draftConfig, rbacPermissions: nextMap },
      { action: 'UPDATE_RBAC', scope: role, details: { role, count: nextTabs.length } },
      `Hak akses tab untuk role ${role} diperbarui.`
    );
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!newNote.trim()) return;
    try {
      await addIncidentNote({
        refType: noteRefType,
        refId: 'active',
        note: newNote.trim(),
        authorName: adminUser?.nama || adminUser?.email || 'Admin',
        authorId: adminUser?.id || null,
      });
      setNewNote('');
      await loadAll();
      onNotify?.('success', 'Catatan internal disimpan.');
    } catch (err) {
      onNotify?.('error', err?.message || 'Gagal menyimpan catatan.');
    }
  };

  const handleDeleteNote = async (id) => {
    const ok = await deleteIncidentNote(id);
    await loadAll();
    if (!ok) onNotify?.('error', 'Gagal menghapus catatan di server.');
  };

  return (
    <div className="space-y-8">
      {/* Row 1: Two-Person Rule & 2FA */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Two-Person Approval */}
        <section className="p-6 rounded-2xl bg-slate-900 border border-white/10 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <ShieldCheck className="w-4 h-4 text-teal-400" aria-hidden="true" />
                <h2>Persetujuan Dua Admin (Two-Person Rule)</h2>
              </div>
              <p className="text-xs text-gray-400 leading-relaxed">
                Jika aktif, perubahan Maintenance Global masuk ke antrean persetujuan sebelum diterapkan.
              </p>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={handleToggleRequireApproval}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer min-h-[40px] border transition-colors ${
                requireApproval
                  ? 'bg-teal-500/20 text-teal-200 border-teal-400/40'
                  : 'bg-white/5 text-gray-300 border-white/10 hover:bg-white/10'
              }`}
            >
              {requireApproval ? 'Aturan Aktif' : 'Aturan Nonaktif'}
            </button>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs text-gray-400">
              <span>Antrean Persetujuan ({approvals.filter((a) => a.status === 'pending').length} menunggu)</span>
              <span className="font-mono text-[11px]">{approvalsSource === 'supabase' ? 'Supabase' : 'Lokal'}</span>
            </div>

            {loadingApprovals ? (
              <p className="text-xs text-gray-400 py-4">Memuat daftar persetujuan...</p>
            ) : approvals.length === 0 ? (
              <p className="text-xs text-gray-400 py-4 rounded-xl bg-slate-950 border border-white/5 px-4">
                Belum ada permintaan persetujuan. Aktifkan aturan di atas untuk menahan aksi berisiko tinggi sampai admin kedua menyetujuinya.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {approvals.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl bg-slate-950 border border-white/10 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white">{item.title}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                          item.status === 'approved'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : item.status === 'rejected'
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-amber-500/20 text-amber-200'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <p className="text-gray-400">
                      Oleh {item.requested_by_name} · {new Date(item.created_at).toLocaleString('id-ID')}
                    </p>
                    {item.reason && <p className="text-gray-300">{item.reason}</p>}
                    {item.status === 'pending' && item.requested_by_id && String(item.requested_by_id) === String(adminUser?.id) ? (
                      <p className="text-amber-300">Anda pengaju permintaan ini — menunggu persetujuan admin lain.</p>
                    ) : item.status === 'pending' && (
                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleResolveApproval(item, 'approved')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 hover:bg-emerald-500/30 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Setujui
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolveApproval(item, 'rejected')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/15 text-rose-200 border border-rose-400/30 hover:bg-rose-500/25 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          Tolak
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 2FA / MFA TOTP */}
        <section className="p-6 rounded-2xl bg-slate-900 border border-white/10 space-y-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Smartphone className="w-4 h-4 text-teal-400" aria-hidden="true" />
              <h2>Autentikasi Dua Faktor (2FA / TOTP)</h2>
            </div>
            <p className="text-xs text-gray-400 leading-relaxed">
              Tambahkan lapisan verifikasi aplikasi authenticator (Google Authenticator, Authy, 1Password) melalui Supabase MFA.
            </p>
          </div>

          {mfaMessage && (
            <p className="text-xs text-amber-200 bg-amber-500/10 border border-amber-400/30 rounded-xl px-3.5 py-2.5">
              {mfaMessage}
            </p>
          )}

          {mfaFactors.length > 0 && (
            <div className="space-y-2">
              {mfaFactors.map((factor) => (
                <div
                  key={factor.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-emerald-500/30 text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">{factor.friendly_name || 'Authenticator TOTP'}</p>
                    <p className="text-emerald-300 text-[11px]">Status: {factor.status}</p>
                  </div>
                  <button
                    type="button"
                    disabled={mfaLoading}
                    onClick={() => handleUnenrollMfa(factor.id)}
                    className="px-3 py-1.5 rounded-lg bg-rose-500/15 text-rose-200 border border-rose-400/30 hover:bg-rose-500/25 cursor-pointer"
                  >
                    Hapus
                  </button>
                </div>
              ))}
            </div>
          )}

          {enrollData ? (
            <form onSubmit={handleVerifyMfa} className="space-y-3 p-4 rounded-xl bg-slate-950 border border-white/10">
              <p className="text-xs text-gray-300">
                Pindai QR code di aplikasi authenticator Anda, lalu masukkan 6 digit kode konfirmasi.
              </p>
              {enrollData.totp?.qr_code && (
                <img
                  src={enrollData.totp.qr_code}
                  alt="Kode QR pendaftaran autentikasi dua faktor"
                  width={168}
                  height={168}
                  className="w-42 h-42 bg-white p-2 rounded-lg mx-auto"
                />
              )}
              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value)}
                  placeholder="6 digit OTP"
                  aria-label="Kode verifikasi 6 digit OTP"
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs text-white focus:outline-none focus:border-teal-400"
                />
                <button
                  type="submit"
                  disabled={mfaLoading || verifyCode.trim().length < 6}
                  className="px-4 py-2 rounded-xl bg-teal-500 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  Verifikasi
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEnrollData(null);
                  setVerifyCode('');
                }}
                className="text-xs text-gray-400 hover:text-white cursor-pointer"
              >
                Batalkan pendaftaran
              </button>
            </form>
          ) : (
            <button
              type="button"
              disabled={mfaLoading}
              onClick={handleEnrollMfa}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-50 min-h-[40px]"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              Aktifkan 2FA Authenticator
            </button>
          )}
        </section>
      </div>

      {/* Row 2: Active Sessions & IP Rules */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Active Sessions */}
        <section className="p-6 rounded-2xl bg-slate-900 border border-white/10 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Users className="w-4 h-4 text-teal-400" aria-hidden="true" />
              <h2>Sesi Aktif & Force Logout</h2>
            </div>
            <button
              type="button"
              onClick={loadAll}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-gray-300 cursor-pointer"
              aria-label="Segarkan daftar sesi"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{sessionsSource === 'supabase' ? 'Supabase' : 'Lokal'}</span>
            </button>
          </div>

          {loadingSessions ? (
            <p className="text-xs text-gray-400 py-4">Memuat sesi admin aktif...</p>
          ) : sessions.length === 0 ? (
            <p className="text-xs text-gray-400 py-4 rounded-xl bg-slate-950 border border-white/5 px-4">
              Belum ada sesi perangkat tercatat. Sesi Anda akan muncul otomatis setelah membuka konsol.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {sessions.map((sess) => {
                const isCurrent = sess.session_id === currentSessionId;
                return (
                  <div
                    key={sess.session_id}
                    className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-950 border border-white/10 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-white truncate">
                        {sess.device_label || 'Browser'}{' '}
                        {isCurrent && <span className="text-teal-300">(Sesi ini)</span>}
                      </p>
                      <p className="text-gray-400 truncate">
                        {sess.user_name} ({sess.user_role}) · {new Date(sess.last_seen_at).toLocaleString('id-ID')}
                      </p>
                    </div>
                    {sess.revoked ? (
                      <span className="text-[11px] font-semibold text-rose-300">Dicabut</span>
                    ) : !isCurrent ? (
                      <button
                        type="button"
                        onClick={() => handleRevokeSession(sess.session_id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/15 text-rose-200 border border-rose-400/30 hover:bg-rose-500/25 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                        Cabut
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* IP Allowlist / Blocklist / Geo */}
        <section className="p-6 rounded-2xl bg-slate-900 border border-white/10 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Globe className="w-4 h-4 text-teal-400" aria-hidden="true" />
              <h2>IP Allowlist, Blocklist & Geo Rule</h2>
            </div>
            <span className="text-[11px] font-mono text-gray-400">
              {ipSource === 'supabase' ? 'Supabase' : 'Lokal'}
            </span>
          </div>

          <p className="text-[11px] text-amber-300/90">Aturan di bawah ini belum ditegakkan otomatis pada request masuk (memerlukan Edge/Proxy) — berfungsi sebagai catatan konfigurasi.</p>

          <form onSubmit={handleAddIpRule} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <select
              value={ipForm.ruleType}
              onChange={(e) => setIpForm((p) => ({ ...p, ruleType: e.target.value }))}
              aria-label="Jenis aturan IP"
              className="px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
            >
              <option value="allow">Allow IP/CIDR</option>
              <option value="block">Block IP/CIDR</option>
              <option value="geo_block">Block Negara (ISO)</option>
            </select>
            <input
              type="text"
              value={ipForm.value}
              onChange={(e) => setIpForm((p) => ({ ...p, value: e.target.value }))}
              placeholder="Contoh: 203.0.113.10 atau ID"
              aria-label="Nilai IP, CIDR, atau kode negara"
              className="px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white focus:outline-none focus:border-teal-400"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={ipForm.label}
                onChange={(e) => setIpForm((p) => ({ ...p, label: e.target.value }))}
                placeholder="Label"
                aria-label="Label aturan IP"
                className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white focus:outline-none focus:border-teal-400"
              />
              <button
                type="submit"
                aria-label="Tambah aturan IP"
                className="px-3 py-2 rounded-xl bg-teal-500 text-slate-950 font-bold text-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </form>

          {ipRules.length === 0 ? (
            <p className="text-xs text-gray-400 py-3 rounded-xl bg-slate-950 border border-white/5 px-4">
              Belum ada aturan IP atau kode negara. Catatan: aturan ini saat ini hanya tersimpan sebagai catatan administratif dan <strong>belum ditegakkan otomatis</strong> pada request masuk — penegakan IP/geo memerlukan Edge/Proxy (mis. Cloudflare WAF atau Netlify Edge) yang membaca tabel <code>maintenance_ip_rules</code>.
            </p>
          ) : (
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {ipRules.map((rule) => (
                <div
                  key={rule.id}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs"
                >
                  <div className="min-w-0 truncate">
                    <span
                      className={`mr-2 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${
                        rule.rule_type === 'allow'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {rule.rule_type}
                    </span>
                    <span className="font-mono text-white">{rule.value}</span>
                    {rule.label && <span className="ml-2 text-gray-400">{rule.label}</span>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await toggleIpRule(rule.id, !rule.enabled);
                        await loadAll();
                        if (!ok) onNotify?.('error', 'Gagal mengubah aturan IP di server.');
                      }}
                      className={`text-[11px] font-medium cursor-pointer ${
                        rule.enabled ? 'text-teal-300' : 'text-gray-500'
                      }`}
                    >
                      {rule.enabled ? 'Aktif' : 'Nonaktif'}
                    </button>
                    <button
                      type="button"
                      aria-label={`Hapus aturan ${rule.value}`}
                      onClick={async () => {
                        const ok = await deleteIpRule(rule.id);
                        await loadAll();
                        if (!ok) onNotify?.('error', 'Gagal menghapus aturan IP di server.');
                      }}
                      className="p-1 text-rose-300 hover:bg-rose-500/15 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Row 3: RBAC Matrix */}
      <section className="p-6 rounded-2xl bg-slate-900 border border-white/10 space-y-4">
        <div>
          <h2 className="text-sm font-bold text-white">Matriks RBAC Granular per Tab</h2>
          <p className="text-xs text-gray-400 mt-1">
            Atur tab konsol yang boleh diakses masing-masing role. <code>SUPER_ADMIN</code> selalu memiliki akses penuh.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-white/10 text-gray-400">
                <th className="py-2.5 pr-4 font-semibold">Tab Konsol</th>
                {AVAILABLE_CONSOLE_ROLES.map((role) => (
                  <th key={role} className="py-2.5 px-3 font-semibold text-center">
                    {role}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ALL_CONSOLE_TABS.map((tabId) => (
                <tr key={tabId} className="border-b border-white/5 hover:bg-white/[0.02]">
                  <td className="py-2.5 pr-4 text-gray-200 font-medium">
                    {TAB_LABELS[tabId] || tabId}
                  </td>
                  {AVAILABLE_CONSOLE_ROLES.map((role) => {
                    const checked =
                      role === 'SUPER_ADMIN' ||
                      (Array.isArray(rbacMap[role])
                        ? rbacMap[role].includes(tabId)
                        : (DEFAULT_RBAC_PERMISSIONS[role] || []).includes(tabId));
                    return (
                      <td key={role} className="py-2.5 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={role === 'SUPER_ADMIN' || saving}
                          aria-label={`Izinkan ${role} membuka tab ${TAB_LABELS[tabId] || tabId}`}
                          onChange={() => handleToggleRbac(role, tabId)}
                          className="w-4 h-4 accent-teal-400 cursor-pointer disabled:cursor-not-allowed"
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Row 4: Incident Handoff Notes */}
      <section className="p-6 rounded-2xl bg-slate-900 border border-white/10 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <MessageSquareText className="w-4 h-4 text-teal-400" aria-hidden="true" />
            <h2>Catatan Handoff & Komentar Insiden Internal</h2>
          </div>
          <span className="text-[11px] font-mono text-gray-400">
            {notesSource === 'supabase' ? 'Supabase' : 'Lokal'}
          </span>
        </div>

        <form onSubmit={handleAddNote} className="flex flex-col sm:flex-row gap-2.5">
          <select
            value={noteRefType}
            onChange={(e) => setNoteRefType(e.target.value)}
            aria-label="Kategori catatan"
            className="px-3 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
          >
            <option value="handoff">Handoff Shift</option>
            <option value="incident">Insiden Aktif</option>
            <option value="log">Komentar Log</option>
          </select>
          <input
            type="text"
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            placeholder="Tulis catatan singkat untuk admin berikutnya..."
            aria-label="Isi catatan handoff internal"
            className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs text-white focus:outline-none focus:border-teal-400"
          />
          <button
            type="submit"
            disabled={!newNote.trim()}
            className="px-4 py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            Simpan Catatan
          </button>
        </form>

        {notes.length === 0 ? (
          <p className="text-xs text-gray-400 py-3 rounded-xl bg-slate-950 border border-white/5 px-4">
            Belum ada catatan handoff internal.
          </p>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {notes.map((n) => (
              <div
                key={n.id}
                className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-slate-950 border border-white/10 text-xs"
              >
                <div className="space-y-1 min-w-0">
                  <p className="text-gray-200 leading-relaxed">{n.note}</p>
                  <p className="text-[11px] text-gray-400">
                    {n.author_name} · {n.ref_type} · {new Date(n.created_at).toLocaleString('id-ID')}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Hapus catatan"
                  onClick={() => handleDeleteNote(n.id)}
                  className="p-1 text-rose-300 hover:bg-rose-500/15 rounded cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
