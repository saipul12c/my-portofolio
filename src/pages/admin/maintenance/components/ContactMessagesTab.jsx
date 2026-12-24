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
  Download,
  Archive,
} from 'lucide-react';
import { formatDateForSheetDB, formatSheetDBDateToHuman } from '../../utils/formatDate';
import { analyzePriority } from '../../utils/analyzePriority';
import { getEmailSecurityBadge } from '../../utils/emailValidator';
import { fetchContactTags, saveContactTag } from '../../../../services/maintenanceEnterpriseService';

const CACHE_KEY = 'cached_sheetdb_contacts_v1';
const CONTACT_TAGS_KEY = 'saipul_contact_local_tags_v1';
const CANNED_REPLIES = [
  {
    id: 'thanks',
    label: 'Terima Kasih',
    subject: 'Terima kasih telah menghubungi kami',
    body: 'Halo,\n\nTerima kasih sudah menghubungi melalui halaman kontak. Pesan Anda telah kami terima dan akan segera kami tindak lanjuti.\n\nSalam hangat,',
  },
  {
    id: 'review',
    label: 'Sedang Ditinjau',
    subject: 'Pembaruan terkait pesan Anda',
    body: 'Halo,\n\nSaat ini pesan/permintaan Anda sedang dalam proses peninjauan oleh tim kami. Kami akan mengabari kembali secepatnya.\n\nTerima kasih,',
  },
  {
    id: 'more_info',
    label: 'Butuh Detail',
    subject: 'Informasi tambahan diperlukan',
    body: 'Halo,\n\nTerima kasih atas pesannya. Bisakah Anda memberikan detail tambahan agar kami dapat membantu lebih tepat?\n\nTerima kasih,',
  },
];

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

export default function ContactMessagesTab({
  adminUser,
  onNotify,
  onStatsChange,
  cannedReplies = [],
  onSaveCannedReplies,
}) {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState('all'); // all | unreplied | replied | priority | archived | spam
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedKeys, setSelectedKeys] = useState([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [newTplTitle, setNewTplTitle] = useState('');
  const [tagsSyncSource, setTagsSyncSource] = useState('local');
  const [contactTags, setContactTags] = useState(() => {
    try {
      const raw = localStorage.getItem(CONTACT_TAGS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    let active = true;
    fetchContactTags().then((res) => {
      if (!active) return;
      const flat = {};
      Object.entries(res.tags || {}).forEach(([k, v]) => {
        if (Array.isArray(v) && v.length > 0) flat[k] = v[0];
        else if (typeof v === 'string' && v) flat[k] = v;
      });
      setContactTags((prev) => ({ ...prev, ...flat }));
      setTagsSyncSource(res.source || 'local');
    });
    return () => {
      active = false;
    };
  }, []);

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
    const archived = enrichedContacts.filter((c) => contactTags[c._rowKey] === 'archived').length;
    const spam = enrichedContacts.filter((c) => contactTags[c._rowKey] === 'spam').length;
    return { total, replied, unreplied, highPriority, archived, spam };
  }, [enrichedContacts, contactTags]);

  useEffect(() => {
    onStatsChange?.(stats);
  }, [stats, onStatsChange]);

  const allCannedReplies = useMemo(
    () => [
      ...CANNED_REPLIES,
      ...(Array.isArray(cannedReplies) ? cannedReplies : []).map((c) => ({ ...c, isCustom: true })),
    ],
    [cannedReplies]
  );

  const setContactTag = async (contact, tag) => {
    const rowKey = contact._rowKey;
    const isSame = contactTags[rowKey] === tag;
    const nextTag = isSame ? '' : tag;

    setContactTags((prev) => {
      const next = { ...prev };
      if (!nextTag) delete next[rowKey];
      else next[rowKey] = nextTag;
      try {
        localStorage.setItem(CONTACT_TAGS_KEY, JSON.stringify(next));
      } catch {
        // Abaikan error storage
      }
      return next;
    });

    // Sinkronkan tag ke Supabase (fallback lokal otomatis bila tabel belum dibuat)
    saveContactTag(
      rowKey,
      nextTag ? [nextTag] : [],
      adminUser?.nama || adminUser?.email || 'Admin'
    )
      .then((res) => {
        if (res?.source) setTagsSyncSource(res.source);
      })
      .catch(() => {});

    const matcher = getRowMatcher(contact);
    if (matcher) {
      fetch('/api/contact', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          matchColumn: matcher.matchColumn,
          matchValue: matcher.matchValue,
          status: nextTag || 'active',
        }),
      }).catch(() => {});
    }
  };

  const filteredContacts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedContacts.filter((c) => {
      const tag = contactTags[c._rowKey] || '';
      if (filterMode === 'archived') {
        if (tag !== 'archived') return false;
      } else if (filterMode === 'spam') {
        if (tag !== 'spam') return false;
      } else {
        if (tag === 'archived' || tag === 'spam') return false;
        if (filterMode === 'replied' && !c._hasReply) return false;
        if (filterMode === 'unreplied' && c._hasReply) return false;
        if (filterMode === 'priority' && c._analysis.level !== 'high') return false;
      }

      if (!q) return true;
      return (
        String(c.name || '').toLowerCase().includes(q) ||
        String(c.email || '').toLowerCase().includes(q) ||
        String(c.message || '').toLowerCase().includes(q) ||
        String(c._reply || '').toLowerCase().includes(q)
      );
    });
  }, [enrichedContacts, filterMode, searchQuery, contactTags]);

  const PAGE_SIZE = 10;
  const totalPages = Math.max(1, Math.ceil(filteredContacts.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedContacts = useMemo(
    () => filteredContacts.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredContacts, safePage]
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [filterMode, searchQuery]);

  const handleExportContacts = (format) => {
    if (filteredContacts.length === 0) return;
    let content = '';
    let mime = 'application/json';
    let ext = 'json';
    if (format === 'csv') {
      const headers = ['name', 'email', 'date', 'message', 'admin_reply', 'reply_date', 'admin_name'];
      const rows = filteredContacts.map((c) =>
        headers.map((h) => `"${String(c[h] ?? '').replace(/"/g, '""')}"`).join(',')
      );
      content = [headers.join(','), ...rows].join('\n');
      mime = 'text/csv;charset=utf-8;';
      ext = 'csv';
    } else {
      content = JSON.stringify(filteredContacts, null, 2);
    }
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `contact-messages-${new Date().toISOString().slice(0, 10)}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleBulkDelete = async () => {
    const targets = enrichedContacts.filter((c) => selectedKeys.includes(c._rowKey));
    if (targets.length === 0) return;
    setBulkDeleting(true);
    let deleted = 0;
    for (const c of targets) {
      const matcher = getRowMatcher(c);
      if (!matcher) continue;
      try {
        const res = await fetch('/api/contact', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(matcher),
        });
        if (res.ok) deleted += 1;
      } catch {
        // Lanjut ke item berikutnya
      }
    }
    setBulkDeleting(false);
    setConfirmBulkDelete(false);
    setSelectedKeys([]);
    await fetchContacts(true);
    onNotify?.('success', `${deleted} pesan kontak berhasil dihapus.`);
  };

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

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleExportContacts('csv')}
              disabled={filteredContacts.length === 0}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-200 cursor-pointer disabled:opacity-40"
            >
              <Download size={13} />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={() => handleExportContacts('json')}
              disabled={filteredContacts.length === 0}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-200 cursor-pointer disabled:opacity-40"
            >
              <Download size={13} />
              <span>JSON</span>
            </button>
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
            <div className="text-[10px] text-gray-500 mt-1">
              Tag: {tagsSyncSource === 'supabase' ? 'Supabase' : 'Lokal'}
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
            { id: 'all', label: `Semua (${stats.total - stats.archived - stats.spam})` },
            { id: 'unreplied', label: `Belum Dibalas (${stats.unreplied})` },
            { id: 'replied', label: `Sudah Dibalas (${stats.replied})` },
            { id: 'priority', label: `Prioritas (${stats.highPriority})` },
            { id: 'archived', label: `Arsip (${stats.archived})` },
            { id: 'spam', label: `Spam (${stats.spam})` },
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

      {/* Bulk Bar */}
      {paginatedContacts.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-slate-900/70 border border-white/10 text-xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedKeys(paginatedContacts.map((c) => c._rowKey))}
              className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 cursor-pointer"
            >
              Pilih Halaman Ini ({paginatedContacts.length})
            </button>
            {selectedKeys.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedKeys([])}
                className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-gray-400 cursor-pointer"
              >
                Batal ({selectedKeys.length})
              </button>
            )}
          </div>
          {selectedKeys.length > 0 && (
            confirmBulkDelete ? (
              <div className="flex items-center gap-2">
                <span className="text-rose-300 font-semibold">
                  Hapus permanen {selectedKeys.length} pesan?
                </span>
                <button
                  type="button"
                  disabled={bulkDeleting}
                  onClick={handleBulkDelete}
                  className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {bulkDeleting ? 'Menghapus...' : 'Ya, Hapus'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmBulkDelete(false)}
                  className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 cursor-pointer"
                >
                  Batal
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={bulkDeleting}
                onClick={() => setConfirmBulkDelete(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/30 text-rose-200 font-semibold cursor-pointer disabled:opacity-50"
              >
                <Trash2 size={13} />
                <span>Hapus Terpilih ({selectedKeys.length})</span>
              </button>
            )
          )}
        </div>
      )}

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
          paginatedContacts.map((contact) => {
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
                    <input
                      type="checkbox"
                      checked={selectedKeys.includes(contact._rowKey)}
                      onChange={() =>
                        setSelectedKeys((prev) =>
                          prev.includes(contact._rowKey)
                            ? prev.filter((k) => k !== contact._rowKey)
                            : [...prev, contact._rowKey]
                        )
                      }
                      className="mt-2.5 w-4 h-4 accent-teal-400 cursor-pointer shrink-0"
                      aria-label={`Pilih pesan ${contact.name || 'Anonymous'}`}
                    />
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
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => openReplyBox(contact)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-xs font-medium text-cyan-300 transition-colors cursor-pointer"
                      >
                        <Reply size={13} />
                        <span>{contact._hasReply ? 'Edit Balasan' : 'Balas Pesan'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setContactTag(contact, 'archived')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer ${
                          contactTags[contact._rowKey] === 'archived'
                            ? 'bg-indigo-500/25 border-indigo-400/40 text-indigo-200'
                            : 'bg-white/5 hover:bg-white/10 border-white/10 text-gray-300'
                        }`}
                      >
                        <Archive size={12} />
                        <span>{contactTags[contact._rowKey] === 'archived' ? 'Batal Arsip' : 'Arsip'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setContactTag(contact, 'spam')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer ${
                          contactTags[contact._rowKey] === 'spam'
                            ? 'bg-amber-500/25 border-amber-400/40 text-amber-200'
                            : 'bg-white/5 hover:bg-white/10 border-white/10 text-gray-300'
                        }`}
                      >
                        <ShieldAlert size={12} />
                        <span>{contactTags[contact._rowKey] === 'spam' ? 'Bukan Spam' : 'Spam'}</span>
                      </button>
                    </div>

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
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                        <label className="block text-[11px] text-gray-400">
                          Isi Balasan (<code className="text-cyan-300">admin_reply</code>)
                        </label>
                        <div className="flex flex-wrap items-center gap-1">
                          {allCannedReplies.map((tpl) => (
                            <span
                              key={tpl.id}
                              className="inline-flex items-center gap-1 rounded-md bg-white/5 border border-white/10 text-[10px] text-teal-200 overflow-hidden"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setReplySubject(tpl.subject || replySubject);
                                  setReplyText(tpl.body);
                                }}
                                className="px-2 py-0.5 hover:bg-white/10 cursor-pointer"
                              >
                                + {tpl.label || tpl.title}
                              </button>
                              {tpl.isCustom && onSaveCannedReplies && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSaveCannedReplies(
                                      (cannedReplies || []).filter((c) => c.id !== tpl.id)
                                    )
                                  }
                                  className="px-1 py-0.5 text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                                  title="Hapus template kustom"
                                >
                                  ×
                                </button>
                              )}
                            </span>
                          ))}
                        </div>
                      </div>
                      {onSaveCannedReplies && replyText.trim() && (
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <input
                            type="text"
                            value={newTplTitle}
                            onChange={(e) => setNewTplTitle(e.target.value)}
                            placeholder="Nama template baru (opsional)..."
                            className="flex-1 px-2.5 py-1 rounded-lg bg-slate-900 border border-white/10 text-[11px] text-white"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const title = newTplTitle.trim() || `Template ${(cannedReplies?.length || 0) + 1}`;
                              const next = [
                                {
                                  id: `tpl-${Date.now()}`,
                                  title,
                                  label: title,
                                  subject: replySubject.trim(),
                                  body: replyText.trim(),
                                },
                                ...(cannedReplies || []),
                              ].slice(0, 20);
                              onSaveCannedReplies(next);
                              setNewTplTitle('');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-teal-500/20 hover:bg-teal-500/30 border border-teal-400/30 text-[11px] text-teal-200 font-semibold cursor-pointer"
                          >
                            Simpan Jadi Template
                          </button>
                        </div>
                      )}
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

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between gap-3 pt-2 text-xs text-gray-300">
            <span>
              Halaman {safePage} dari {totalPages} ({filteredContacts.length} pesan)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 disabled:opacity-40 cursor-pointer"
              >
                Sebelumnya
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 disabled:opacity-40 cursor-pointer"
              >
                Berikutnya
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
