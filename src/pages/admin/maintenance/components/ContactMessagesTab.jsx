import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Mail,
  RefreshCw,
  Search,
  Send,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Clock,
  CornerDownRight,
  ExternalLink,
  Loader2,
  ShieldCheck,
  ShieldAlert,
  Reply,
  X,
  Inbox,
} from 'lucide-react';
import { formatDateForSheetDB, formatSheetDBDateToHuman } from '../../utils/formatDate';
import { analyzePriority } from '../../utils/analyzePriority';
import { getEmailSecurityBadge } from '../../utils/emailValidator';

const CACHE_KEY = 'cached_sheetdb_contacts_v1';

function getRowMatcher(contact) {
  if (contact?.id) return { matchColumn: 'id', matchValue: String(contact.id) };
  if (contact?.timestamp) return { matchColumn: 'timestamp', matchValue: String(contact.timestamp) };
  if (contact?.date) return { matchColumn: 'date', matchValue: String(contact.date) };
  if (contact?.email) return { matchColumn: 'email', matchValue: String(contact.email) };
  return null;
}

function getReplyText(contact) {
  return String(
    contact?.admin_reply ??
      contact?.reply ??
      contact?.balasan ??
      contact?.balasan_admin ??
      contact?.adminReply ??
      contact?.response ??
      contact?.tanggapan ??
      ''
  ).trim();
}

function getReplyDate(contact) {
  return String(
    contact?.reply_date ??
      contact?.replied_at ??
      contact?.admin_reply_date ??
      contact?.tanggal_balasan ??
      ''
  ).trim();
}

function getReplyAuthor(contact) {
  return String(contact?.admin_name ?? contact?.replied_by ?? 'Admin').trim() || 'Admin';
}

function parseContactTime(contact) {
  const raw = contact?.timestamp || contact?.date || contact?.created_at || contact?.createdAt;
  if (!raw) return 0;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? 0 : d.getTime();
}

export default function ContactMessagesTab({ adminUser, onNotify }) {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState('all'); // all | unreplied | replied | priority

  // State untuk form balasan
  const [replyingKey, setReplyingKey] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [replySubject, setReplySubject] = useState('');
  const [adminNameInput, setAdminNameInput] = useState(
    () => adminUser?.nama || adminUser?.email?.split('@')[0] || 'Admin'
  );
  const [sendViaEmailJS, setSendViaEmailJS] = useState(true);
  const [submittingReply, setSubmittingReply] = useState(false);

  // State untuk konfirmasi hapus
  const [deletingKey, setDeletingKey] = useState(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState(null);

  const SERVICE_ID = import.meta.env.VITE_EMAILJS_SERVICE_ID;
  const REPLY_TEMPLATE_ID =
    import.meta.env.VITE_EMAILJS_REPLY_TEMPLATE_ID || import.meta.env.VITE_EMAILJS_TEMPLATE_ID;
  const PUBLIC_KEY = import.meta.env.VITE_EMAILJS_PUBLIC_KEY;
  const emailJsConfigured = Boolean(SERVICE_ID && REPLY_TEMPLATE_ID && PUBLIC_KEY);

  const fetchContacts = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/contact');
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || `Gagal mengambil data (${res.status})`);
      }

      const arr = Array.isArray(data)
        ? data
        : Array.isArray(data?.value)
          ? data.value
          : [];

      const sorted = [...arr].sort((a, b) => parseContactTime(b) - parseContactTime(a));
      setContacts(sorted);
    } catch (err) {
      setError(err?.message || 'Gagal memuat pesan kontak.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchContacts(false);
  }, [fetchContacts]);

  const enrichedContacts = useMemo(() => {
    return contacts.map((contact, idx) => {
      const rowKey = contact.id || `${contact.date || ''}-${contact.email || ''}-${idx}`;
      const reply = getReplyText(contact);
      const replyDate = getReplyDate(contact);
      const replyAuthor = getReplyAuthor(contact);
      const analysis = analyzePriority(contact.message, contact.email);
      const emailBadge = contact.email ? getEmailSecurityBadge(contact.email) : null;

      return {
        ...contact,
        _rowKey: rowKey,
        _reply: reply,
        _replyDate: replyDate,
        _replyAuthor: replyAuthor,
        _hasReply: Boolean(reply),
        _analysis: analysis,
        _emailBadge: emailBadge,
      };
    });
  }, [contacts]);

  const stats = useMemo(() => {
    const total = enrichedContacts.length;
    const replied = enrichedContacts.filter((c) => c._hasReply).length;
    const unreplied = total - replied;
    const highPriority = enrichedContacts.filter((c) => c._analysis.level === 'high').length;
    return { total, replied, unreplied, highPriority };
  }, [enrichedContacts]);

  const filteredContacts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedContacts.filter((c) => {
      if (filterMode === 'replied' && !c._hasReply) return false;
      if (filterMode === 'unreplied' && c._hasReply) return false;
      if (filterMode === 'priority' && c._analysis.level !== 'high') return false;

      if (!q) return true;
      return (
        String(c.name || '').toLowerCase().includes(q) ||
        String(c.email || '').toLowerCase().includes(q) ||
        String(c.message || '').toLowerCase().includes(q) ||
        String(c._reply || '').toLowerCase().includes(q)
      );
    });
  }, [enrichedContacts, filterMode, searchQuery]);

  const openReplyBox = (contact) => {
    setReplyingKey(contact._rowKey);
    setReplyText(contact._reply || '');
    setReplySubject(`Balasan pesan Anda - ${adminNameInput || 'Admin'}`);
    setSendViaEmailJS(emailJsConfigured && Boolean(contact.email));
    setConfirmDeleteKey(null);
  };

  const closeReplyBox = () => {
    setReplyingKey(null);
    setReplyText('');
    setReplySubject('');
  };

  const handleSendReply = async (contact) => {
    const trimmedReply = replyText.trim();
    if (!trimmedReply) {
      onNotify?.('error', 'Isi balasan tidak boleh kosong.');
      return;
    }

    const matcher = getRowMatcher(contact);
    if (!matcher) {
      onNotify?.('error', 'Data pesan tidak memiliki pengenal (date/email/id) untuk diperbarui.');
      return;
    }

    const finalAdminName = adminNameInput.trim() || 'Admin';
    const replyDate = formatDateForSheetDB();
    setSubmittingReply(true);

    let emailSent = false;
    let emailErrorMsg = null;

    try {
      // 1. Kirim email via EmailJS jika diaktifkan
      if (sendViaEmailJS && contact.email) {
        if (!emailJsConfigured) {
          emailErrorMsg = 'Konfigurasi EmailJS belum lengkap di .env';
        } else {
          try {
            const emailjsModule = await import('emailjs-com');
            const emailjs = emailjsModule.default || emailjsModule;
            await emailjs.send(
              SERVICE_ID,
              REPLY_TEMPLATE_ID,
              {
                to_name: contact.name || 'Pengguna',
                to_email: contact.email,
                reply_to: contact.email,
                from_name: finalAdminName,
                admin_name: finalAdminName,
                subject: replySubject.trim() || `Balasan dari ${finalAdminName}`,
                message: trimmedReply,
                admin_reply: trimmedReply,
                original_message: contact.message || '',
                reply_date: replyDate,
                timestamp: new Date().toISOString(),
              },
              PUBLIC_KEY
            );
            emailSent = true;
          } catch (emailErr) {
            emailErrorMsg = emailErr?.text || emailErr?.message || 'Gagal mengirim email via EmailJS.';
          }
        }
      }

      // 2. Simpan balasan ke SheetDB melalui /api/contact (PATCH)
      const res = await fetch('/api/contact', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          matchColumn: matcher.matchColumn,
          matchValue: matcher.matchValue,
          admin_reply: trimmedReply,
          reply_date: replyDate,
          admin_name: finalAdminName,
        }),
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload?.error || 'Gagal menyimpan balasan ke SheetDB.');
      }

      // 3. Perbarui state lokal & bersihkan cache halaman /contact
      setContacts((prev) =>
        prev.map((item) => {
          const itemMatch = getRowMatcher(item);
          if (
            itemMatch &&
            itemMatch.matchColumn === matcher.matchColumn &&
            itemMatch.matchValue === matcher.matchValue
          ) {
            return {
              ...item,
              admin_reply: trimmedReply,
              reply_date: replyDate,
              admin_name: finalAdminName,
            };
          }
          return item;
        })
      );

      try {
        sessionStorage.removeItem(CACHE_KEY);
      } catch {
        // Ignore storage error
      }

      closeReplyBox();

      if (sendViaEmailJS && emailSent) {
        onNotify?.('success', `Balasan dikirim ke ${contact.email} via EmailJS & disimpan ke SheetDB.`);
      } else if (sendViaEmailJS && emailErrorMsg) {
        onNotify?.(
          'warning',
          `Balasan tersimpan di SheetDB, namun EmailJS gagal: ${emailErrorMsg}`
        );
      } else {
        onNotify?.('success', 'Balasan berhasil disimpan ke SheetDB.');
      }
    } catch (err) {
      onNotify?.('error', err?.message || 'Gagal memproses balasan.');
    } finally {
      setSubmittingReply(false);
    }
  };

  const handleDeleteContact = async (contact) => {
    const matcher = getRowMatcher(contact);
    if (!matcher) {
      onNotify?.('error', 'Data pesan tidak memiliki pengenal untuk dihapus.');
      return;
    }

    setDeletingKey(contact._rowKey);
    try {
      const res = await fetch('/api/contact', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          matchColumn: matcher.matchColumn,
          matchValue: matcher.matchValue,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload?.error || 'Gagal menghapus pesan.');
      }

      setContacts((prev) =>
        prev.filter((item) => {
          const itemMatch = getRowMatcher(item);
          return !(
            itemMatch &&
            itemMatch.matchColumn === matcher.matchColumn &&
            itemMatch.matchValue === matcher.matchValue
          );
        })
      );

      try {
        sessionStorage.removeItem(CACHE_KEY);
      } catch {
        // Ignore storage error
      }

      setConfirmDeleteKey(null);
      onNotify?.('success', 'Pesan berhasil dihapus dari SheetDB.');
    } catch (err) {
      onNotify?.('error', err?.message || 'Gagal menghapus pesan.');
    } finally {
      setDeletingKey(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Ringkasan */}
      <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 shrink-0">
              <Mail size={20} />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">
                Kelola Pesan Halaman Kontak
              </h2>
              <p className="text-xs text-gray-400 mt-0.5">
                Lihat pesan masuk dari <code className="text-cyan-300">/contact</code>, balas via EmailJS, dan sinkronkan <code className="text-cyan-300">admin_reply</code>, <code className="text-cyan-300">reply_date</code>, &amp; <code className="text-cyan-300">admin_name</code> ke SheetDB.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/contact"
              target="_blank"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-200 transition-colors"
            >
              <ExternalLink size={14} className="text-cyan-400" />
              <span>Buka /contact</span>
            </Link>
            <button
              type="button"
              onClick={() => fetchContacts(true)}
              disabled={refreshing || loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-500/15 hover:bg-teal-500/25 border border-teal-500/30 text-xs font-medium text-teal-300 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Stat cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4">
          <div className="bg-slate-950/70 border border-white/10 rounded-xl p-3">
            <div className="text-[11px] text-gray-400">Total Pesan</div>
            <div className="text-lg font-bold text-white mt-0.5">{stats.total}</div>
          </div>
          <div className="bg-slate-950/70 border border-white/10 rounded-xl p-3">
            <div className="text-[11px] text-gray-400">Belum Dibalas</div>
            <div className="text-lg font-bold text-amber-400 mt-0.5">{stats.unreplied}</div>
          </div>
          <div className="bg-slate-950/70 border border-white/10 rounded-xl p-3">
            <div className="text-[11px] text-gray-400">Sudah Dibalas</div>
            <div className="text-lg font-bold text-emerald-400 mt-0.5">{stats.replied}</div>
          </div>
          <div className="bg-slate-950/70 border border-white/10 rounded-xl p-3">
            <div className="text-[11px] text-gray-400">EmailJS Status</div>
            <div className={`text-xs font-semibold mt-1 flex items-center gap-1 ${emailJsConfigured ? 'text-cyan-300' : 'text-rose-400'}`}>
              {emailJsConfigured ? <CheckCircle2 size={13} /> : <AlertCircle size={13} />}
              <span>{emailJsConfigured ? 'Siap Kirim' : 'Belum Konfigurasi'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Pencarian */}
      <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama, email, isi pesan, atau balasan..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs sm:text-sm text-white placeholder-gray-500 focus:outline-none focus:border-cyan-500/50"
          />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {[
            { id: 'all', label: `Semua (${stats.total})` },
            { id: 'unreplied', label: `Belum Dibalas (${stats.unreplied})` },
            { id: 'replied', label: `Sudah Dibalas (${stats.replied})` },
            { id: 'priority', label: `Prioritas (${stats.highPriority})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterMode(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                filterMode === tab.id
                  ? 'bg-teal-500 text-slate-950 font-bold'
                  : 'bg-slate-950 text-gray-300 hover:text-white border border-white/10'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Daftar Pesan */}
      <div className="space-y-3">
        {loading ? (
          <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-10 flex flex-col items-center justify-center text-gray-400 gap-2">
            <Loader2 size={28} className="animate-spin text-cyan-400" />
            <span className="text-xs">Memuat pesan dari SheetDB...</span>
          </div>
        ) : error ? (
          <div className="bg-slate-900/80 border border-rose-500/30 rounded-2xl p-6 text-center space-y-2">
            <AlertCircle size={28} className="mx-auto text-rose-400" />
            <p className="text-sm font-medium text-rose-300">{error}</p>
            <button
              type="button"
              onClick={() => fetchContacts(true)}
              className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-xs text-rose-200 border border-rose-500/30 cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
        ) : filteredContacts.length === 0 ? (
          <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-10 text-center text-gray-400 space-y-2">
            <Inbox size={34} className="mx-auto opacity-40" />
            <p className="text-sm font-medium text-gray-300">Tidak ada pesan ditemukan</p>
            <p className="text-xs text-gray-500">Coba ubah kata kunci pencarian atau filter status.</p>
          </div>
        ) : (
          filteredContacts.map((contact) => {
            const isReplying = replyingKey === contact._rowKey;
            const isConfirmingDelete = confirmDeleteKey === contact._rowKey;
            const verification = contact._emailBadge?.verification;

            return (
              <div
                key={contact._rowKey}
                className="bg-slate-900/80 border border-white/10 rounded-2xl p-4 space-y-3 hover:border-cyan-500/30 transition-colors"
              >
                {/* Top row */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white font-bold text-sm shrink-0">
                      {contact.name ? contact.name.charAt(0).toUpperCase() : '?'}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-semibold text-white truncate">
                          {contact.name || 'Anonymous'}
                        </h3>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                            contact._hasReply
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                              : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                          }`}
                        >
                          {contact._hasReply ? 'Sudah Dibalas' : 'Belum Dibalas'}
                        </span>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${
                            contact._analysis.level === 'high'
                              ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                              : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
                          }`}
                        >
                          {contact._analysis.level.toUpperCase()}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 text-xs text-gray-400 mt-1 flex-wrap">
                        <span className="truncate">{contact.email || 'Email tidak tersedia'}</span>
                        {verification && (
                          <span className="inline-flex items-center gap-1 text-[11px]">
                            {verification.securityLevel === 'high' || verification.securityLevel === 'medium' ? (
                              <ShieldCheck size={12} className="text-emerald-400" />
                            ) : (
                              <ShieldAlert size={12} className="text-amber-400" />
                            )}
                            <span>
                              {verification.securityLevel === 'high'
                                ? 'Terverifikasi'
                                : verification.isSpam
                                  ? 'Suspect Spam'
                                  : 'Valid'}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 text-[11px] text-gray-400 shrink-0">
                    <Clock size={12} />
                    <span>{contact.date ? formatSheetDBDateToHuman(contact.date) : 'N/A'}</span>
                  </div>
                </div>

                {/* Isi Pesan */}
                <div className="bg-slate-950/70 border border-white/5 rounded-xl p-3 text-xs sm:text-sm text-gray-200 whitespace-pre-wrap break-words">
                  {contact.message || 'Tidak ada isi pesan.'}
                </div>

                {/* Balasan Admin jika sudah ada */}
                {contact._hasReply && !isReplying && (
                  <div className="bg-cyan-950/30 border border-cyan-500/25 rounded-xl p-3 ml-2 sm:ml-4 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-1.5 font-semibold text-cyan-300">
                        <CornerDownRight size={13} className="text-cyan-400" />
                        <span>Balasan {contact._replyAuthor}</span>
                      </div>
                      {contact._replyDate && (
                        <span className="text-gray-400">
                          {formatSheetDBDateToHuman(contact._replyDate)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm text-cyan-100/90 whitespace-pre-wrap break-words">
                      {contact._reply}
                    </p>
                  </div>
                )}

                {/* Action buttons */}
                {!isReplying && (
                  <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                    <button
                      type="button"
                      onClick={() => openReplyBox(contact)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-xs font-medium text-cyan-300 transition-colors cursor-pointer"
                    >
                      <Reply size={13} />
                      <span>{contact._hasReply ? 'Edit Balasan' : 'Balas Pesan'}</span>
                    </button>

                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-rose-300">Yakin hapus permanen?</span>
                        <button
                          type="button"
                          onClick={() => handleDeleteContact(contact)}
                          disabled={deletingKey === contact._rowKey}
                          className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium disabled:opacity-50 cursor-pointer"
                        >
                          {deletingKey === contact._rowKey ? 'Menghapus...' : 'Ya, Hapus'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteKey(null)}
                          className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 text-xs cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteKey(contact._rowKey)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-xs text-rose-300 transition-colors cursor-pointer"
                      >
                        <Trash2 size={13} />
                        <span>Hapus</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Form Balasan Inline */}
                {isReplying && (
                  <div className="bg-slate-950/90 border border-cyan-500/30 rounded-xl p-3.5 space-y-3 mt-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-cyan-300 flex items-center gap-1.5">
                        <Send size={13} />
                        Balas ke {contact.name || 'Pengirim'} ({contact.email || 'tanpa email'})
                      </span>
                      <button
                        type="button"
                        onClick={closeReplyBox}
                        className="text-gray-400 hover:text-white cursor-pointer"
                      >
                        <X size={15} />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] text-gray-400 mb-1">
                          Nama Admin (<code className="text-cyan-300">admin_name</code>)
                        </label>
                        <input
                          type="text"
                          value={adminNameInput}
                          onChange={(e) => setAdminNameInput(e.target.value)}
                          placeholder="Admin"
                          className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-500/50"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-gray-400 mb-1">
                          Subjek Email (EmailJS)
                        </label>
                        <input
                          type="text"
                          value={replySubject}
                          onChange={(e) => setReplySubject(e.target.value)}
                          placeholder="Balasan pesan Anda"
                          className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-500/50"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] text-gray-400 mb-1">
                        Isi Balasan (<code className="text-cyan-300">admin_reply</code>)
                      </label>
                      <textarea
                        rows={3}
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="Tulis balasan untuk pengirim..."
                        className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-white/10 text-xs sm:text-sm text-white placeholder-gray-500 focus:outline-none focus:border-cyan-500/50"
                      />
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <label className="inline-flex items-center gap-2 text-xs text-gray-300 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={sendViaEmailJS}
                          disabled={!emailJsConfigured || !contact.email}
                          onChange={(e) => setSendViaEmailJS(e.target.checked)}
                          className="rounded border-white/20 bg-slate-900 text-cyan-500 focus:ring-cyan-500"
                        />
                        <span>
                          Kirim balasan ke email pengirim via EmailJS
                          {!emailJsConfigured && ' (EmailJS belum dikonfigurasi)'}
                        </span>
                      </label>

                      <div className="flex items-center gap-2 self-end sm:self-auto">
                        <button
                          type="button"
                          onClick={closeReplyBox}
                          disabled={submittingReply}
                          className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-gray-300 cursor-pointer"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSendReply(contact)}
                          disabled={submittingReply || !replyText.trim()}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-400 hover:to-teal-400 text-slate-950 font-bold text-xs disabled:opacity-50 cursor-pointer"
                        >
                          {submittingReply ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : (
                            <Send size={13} />
                          )}
                          <span>{submittingReply ? 'Mengirim...' : 'Kirim & Simpan'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
