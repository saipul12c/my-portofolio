import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  Fingerprint,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Save,
  RotateCcw,
  RefreshCw,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  Pencil,
  Database,
  X,
  Lock,
} from 'lucide-react';
import { DEFAULT_LIVE_CS_CONFIG } from '../../../../data/liveCsContentDefaults';
import {
  LIVE_CS_ACCENT_OPTIONS,
  LIVE_CS_ICON_NAMES,
  createEmptyLiveCsCard,
  fetchLiveCsConfig,
  fetchLiveCsMaintenancePayload,
  normalizeLiveCsConfig,
  saveLiveCsConfig,
  saveLiveCsMaintenancePayload,
  LIVE_CS_BLOG_ADMIN_ENC_KEY,
} from '../../../../services/liveCsContentService';
import {
  LIVE_CS_MAINTENANCE_PAYLOAD,
  LIVE_CS_BLOG_ADMIN_PAYLOAD,
  decryptLiveCsPayload,
  encryptLiveCsPayload,
} from '../../../../data/liveCsContexts';
import { LIVE_CS_MAINTENANCE_KEY_B64 } from '../liveCsMaintenanceKey';
import { LIVE_CS_BLOG_ADMIN_KEY_B64 } from '../../../../pages/blog/admin/liveCsBlogAdminKey';

const PAGES = [
  { id: 'privacy', label: 'Privasi', path: '/live-cs/privacy', icon: Fingerprint },
  { id: 'security', label: 'Keamanan', path: '/live-cs/security', icon: ShieldCheck },
];

const TEXT_FIELD_LABELS = {
  seoTitle: 'Judul SEO (tab browser)',
  seoDescription: 'Deskripsi SEO',
  heroBadge: 'Lencana hero',
  heroTitleA: 'Judul hero (kata pertama)',
  heroTitleB: 'Judul hero (kata aksen)',
  heroSubtitle: 'Subjudul hero',
  heroQuote: 'Kutipan hero',
  alertTitle: 'Judul banner peringatan',
  alertText: 'Isi banner peringatan',
  contactEmail: 'Email kontak resmi',
  pdpSubject: 'Subjek email permohonan PDP',
  securitySubject: 'Subjek email laporan keamanan',
  footerVersion: 'Label versi footer',
  footerNote: 'Catatan footer',
  updatedLabel: 'Label tanggal diperbarui',
  statusTitle: 'Judul widget status',
  breadcrumbCurrent: 'Label breadcrumb halaman ini',
  mobileControlsLabel: 'Label tombol kontrol (mobile)',
  controlsTitle: 'Judul panel kontrol',
  togglePrivacyLabel: 'Label toggle Mode Privasi',
  togglePrivacyDesc: 'Deskripsi toggle Mode Privasi',
  toggleAnalyticsLabel: 'Label toggle Telemetri',
  toggleAnalyticsDesc: 'Deskripsi toggle Telemetri',
  quickProfileLabelUser: 'Tautan profil — label saat login',
  quickProfileLabelGuest: 'Tautan profil — label saat tamu',
  quickProfileSubtitleUser: 'Tautan profil — subjudul saat login',
  quickProfileSubtitleGuest: 'Tautan profil — subjudul saat tamu',
  quickAiLabel: 'Tautan pengaturan AI — label',
  quickAiSubtitle: 'Tautan pengaturan AI — subjudul',
  quickSecurityLabel: 'Tautan Keamanan — label',
  quickSecuritySubtitle: 'Tautan Keamanan — subjudul',
  clearAiLabel: 'Tombol bersihkan memori AI — label',
  clearAiDesc: 'Tombol bersihkan memori AI — deskripsi',
  clearAllLabel: 'Tombol reset data — label',
  clearAllDesc: 'Tombol reset data — deskripsi',
  clearAiConfirm: 'Konfirmasi bersihkan memori AI',
  clearAllConfirm: 'Konfirmasi reset semua data',
  pdpTitle: 'Judul blok permohonan PDP',
  pdpBody: 'Isi blok PDP (sebelum subjek)',
  pdpBodyAfter: 'Isi blok PDP (sesudah subjek)',
  pdpResponseTime: 'Estimasi waktu tanggapan PDP',
  scopeTitle: 'Judul seksi Cakupan Privasi',
  matrixTitle: 'Judul seksi Matriks Transparansi',
  matrixSubtitle: 'Subjudul seksi Matriks Transparansi',
  rightsTitle: 'Judul seksi Hak Subjek Data',
  footerLinkDocs: 'Tautan footer — Dokumentasi',
  footerLinkSecurity: 'Tautan footer — Keamanan Sistem',
  footerLinkCommitment: 'Tautan footer — Komitmen Layanan',
  footerLinkContact: 'Tautan footer — Kontak Pengelola',
  linkPrivacyLabel: 'Tautan Privasi — label',
  linkPrivacySubtitle: 'Tautan Privasi — subjudul',
  linkAccountLabel: 'Tautan Profil — label',
  linkAccountSubtitle: 'Tautan Profil — subjudul',
  linkDocsLabel: 'Tautan Dokumentasi AI — label',
  linkDocsSubtitle: 'Tautan Dokumentasi AI — subjudul',
  linkAiPrivacyLabel: 'Tautan Atur Privasi — label',
  linkAiPrivacySubtitle: 'Tautan Atur Privasi — subjudul',
  linkGlobalLabel: 'Tautan Global Setup — label',
  linkGlobalSubtitle: 'Tautan Global Setup — subjudul',
  linkContactLabel: 'Tautan Kontak — label',
  linkContactSubtitle: 'Tautan Kontak — subjudul',
  purgeChatLabel: 'Tombol bersihkan chat — label',
  purgeChatDesc: 'Tombol bersihkan chat — deskripsi',
  purgeAllLabel: 'Tombol purge data — label',
  purgeAllDesc: 'Tombol purge data — deskripsi',
  purgeChatConfirm: 'Konfirmasi bersihkan chat',
  purgeAllConfirm: 'Konfirmasi purge semua data',
  disclosureTitle: 'Judul blok Security Disclosure',
  disclosureBody: 'Isi blok Security Disclosure (sebelum email)',
  cardsTitle: 'Judul seksi Arsitektur Keamanan',
};

const LONG_TEXT_FIELDS = new Set(['seoDescription', 'heroSubtitle', 'heroQuote', 'alertText']);

function isLongTextField(field) {
  return LONG_TEXT_FIELDS.has(field) || field.endsWith('Confirm') || field.endsWith('Body') || field.endsWith('Desc') || field.endsWith('Subtitle');
}

const SECTIONS = {
  privacy: [
    { key: 'texts', label: 'Teks Halaman', type: 'texts' },
    { key: 'principles', label: 'Prinsip Utama', type: 'cards', prefix: 'principle' },
    { key: 'cards', label: 'Kartu Cakupan Privasi', type: 'cards', prefix: 'card' },
    { key: 'matrix', label: 'Matriks Transparansi Data', type: 'matrix' },
    { key: 'rights', label: 'Hak Subjek Data (UU PDP)', type: 'cards', prefix: 'right', simple: true },
  ],
  security: [
    { key: 'texts', label: 'Teks Halaman', type: 'texts' },
    { key: 'cards', label: 'Kartu Arsitektur Keamanan', type: 'cards', prefix: 'card' },
    { key: 'pillars', label: 'Pilar Ringkasan Bawah', type: 'cards', prefix: 'pillar', simple: true },
  ],
};

const inputClass =
  'w-full min-h-[44px] px-3 rounded-xl bg-slate-950 border border-white/10 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-400/60';
const labelClass = 'block text-xs font-semibold text-gray-300';

function stableStringify(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const keys = Object.keys(value).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`;
}

export default function LiveCsTab({ onNotify }) {
  const [liveConfig, setLiveConfig] = useState(null);
  const [draftConfig, setDraftConfig] = useState(null);
  const [source, setSource] = useState('default');
  const [hasDbSeed, setHasDbSeed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [activePage, setActivePage] = useState('privacy');
  const [editingKey, setEditingKey] = useState(null); // `${section}:${itemId}`
  // Konteks maintenance terenkripsi: plaintext hanya hidup di state komponen
  // ini (dashboard terproteksi); yang ditulis ke DB hanyalah ciphertext.
  const [maintDraft, setMaintDraft] = useState(null);
  const [maintSaved, setMaintSaved] = useState(null);
  const [maintSource, setMaintSource] = useState('source');
  const [maintLoading, setMaintLoading] = useState(true);
  const [maintSaving, setMaintSaving] = useState(false);
  const [maintError, setMaintError] = useState('');
  // Konteks blog-admin terenkripsi: sama seperti maintenance, plaintext hanya
  // hidup di state dashboard ini; DB hanya menerima ciphertext.
  const [blogDraft, setBlogDraft] = useState(null);
  const [blogSaved, setBlogSaved] = useState(null);
  const [blogSource, setBlogSource] = useState('source');
  const [blogLoading, setBlogLoading] = useState(true);
  const [blogSaving, setBlogSaving] = useState(false);
  const [blogError, setBlogError] = useState('');

  const notify = useCallback(
    (type, message) => {
      if (typeof onNotify === 'function') onNotify(type, message);
    },
    [onNotify]
  );

  const loadFromDb = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const result = await fetchLiveCsConfig();
      const normalized = normalizeLiveCsConfig(result.config);
      setLiveConfig(normalized);
      setDraftConfig(normalized);
      setSource(result.source || 'default');
      setHasDbSeed(Boolean(result.hasDbSeed));
      if (result.error && result.source === 'cache') setLoadError(result.error);
    } catch (err) {
      setLoadError(err?.message || 'Gagal memuat konten privasi & keamanan dari database.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFromDb();
  }, [loadFromDb]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetchLiveCsMaintenancePayload();
        const payloadObj = res.payload || LIVE_CS_MAINTENANCE_PAYLOAD;
        const plain = await decryptLiveCsPayload(LIVE_CS_MAINTENANCE_KEY_B64, payloadObj);
        if (!active) return;
        const draft = {
          privacyIntro: plain.privacyIntro || '',
          securityIntro: plain.securityIntro || '',
          loginPath: plain.loginPath || '',
        };
        setMaintDraft(draft);
        setMaintSaved(draft);
        setMaintSource(res.source);
      } catch (err) {
        if (active) setMaintError(err?.message || 'Gagal mendekripsi payload maintenance.');
      } finally {
        if (active) setMaintLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetchLiveCsMaintenancePayload(LIVE_CS_BLOG_ADMIN_ENC_KEY);
        const plain = await decryptLiveCsPayload(LIVE_CS_BLOG_ADMIN_KEY_B64, res.payload || LIVE_CS_BLOG_ADMIN_PAYLOAD);
        if (!active) return;
        const draft = {
          privacyIntro: plain.privacyIntro || '',
          securityIntro: plain.securityIntro || '',
          loginPath: plain.loginPath || '',
        };
        setBlogDraft(draft);
        setBlogSaved(draft);
        setBlogSource(res.source);
      } catch (err) {
        if (active) setBlogError(err?.message || 'Gagal mendekripsi payload blog admin.');
      } finally {
        if (active) setBlogLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const blogDirty =
    blogDraft && blogSaved ? stableStringify(blogDraft) !== stableStringify(blogSaved) : false;

  const handleSaveBlogAdmin = async () => {
    if (!blogDraft) return;
    setBlogSaving(true);
    try {
      const encrypted = await encryptLiveCsPayload(LIVE_CS_BLOG_ADMIN_KEY_B64, blogDraft);
      await saveLiveCsMaintenancePayload(encrypted, LIVE_CS_BLOG_ADMIN_ENC_KEY);
      setBlogSaved(blogDraft);
      setBlogSource('supabase');
      notify(
        'success',
        'Konteks blog admin tersimpan terenkripsi (AES-GCM) ke Supabase. Plaintext hanya tampil di dashboard ini dan tidak pernah masuk database.'
      );
    } catch (err) {
      notify('error', err?.message || 'Gagal menyimpan payload blog admin terenkripsi.');
    } finally {
      setBlogSaving(false);
    }
  };

  const maintDirty =
    maintDraft && maintSaved ? stableStringify(maintDraft) !== stableStringify(maintSaved) : false;

  const handleSaveMaintenance = async () => {
    if (!maintDraft) return;
    setMaintSaving(true);
    try {
      const encrypted = await encryptLiveCsPayload(LIVE_CS_MAINTENANCE_KEY_B64, maintDraft);
      await saveLiveCsMaintenancePayload(encrypted);
      setMaintSaved(maintDraft);
      setMaintSource('supabase');
      notify(
        'success',
        'Konteks maintenance tersimpan terenkripsi (AES-GCM) ke Supabase. Plaintext hanya tampil di dashboard ini dan tidak pernah masuk database.'
      );
    } catch (err) {
      notify('error', err?.message || 'Gagal menyimpan payload terenkripsi.');
    } finally {
      setMaintSaving(false);
    }
  };

  const isDirty = useMemo(() => {
    if (!liveConfig || !draftConfig) return false;
    return stableStringify({ ...liveConfig, updatedAt: '', updatedBy: '' }) !==
      stableStringify({ ...draftConfig, updatedAt: '', updatedBy: '' });
  }, [liveConfig, draftConfig]);

  const pageMeta = PAGES.find((p) => p.id === activePage) || PAGES[0];

  const updateTexts = useCallback(
    (field, value) => {
      setDraftConfig((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          [activePage]: {
            ...prev[activePage],
            texts: { ...prev[activePage].texts, [field]: value },
          },
        };
      });
    },
    [activePage]
  );

  const updateSectionItems = useCallback(
    (sectionKey, updater) => {
      setDraftConfig((prev) => {
        if (!prev) return prev;
        const items = Array.isArray(prev[activePage]?.[sectionKey]) ? prev[activePage][sectionKey] : [];
        return {
          ...prev,
          [activePage]: { ...prev[activePage], [sectionKey]: updater(items) },
        };
      });
    },
    [activePage]
  );

  const updateItemField = useCallback(
    (sectionKey, itemId, field, value) => {
      updateSectionItems(sectionKey, (items) =>
        items.map((item) => (item.id === itemId ? { ...item, [field]: value } : item))
      );
    },
    [updateSectionItems]
  );

  const handleMove = (sectionKey, itemId, direction) => {
    updateSectionItems(sectionKey, (items) => {
      const idx = items.findIndex((i) => i.id === itemId);
      if (idx === -1) return items;
      const target = direction === 'up' ? idx - 1 : idx + 1;
      if (target < 0 || target >= items.length) return items;
      const copy = [...items];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const handleAddItem = (section) => {
    const item =
      section.type === 'matrix'
        ? { id: `matrix-${Date.now().toString(36)}`, feature: '', data: '', storage: '', visibility: '', control: '', enabled: true }
        : createEmptyLiveCsCard(section.prefix || 'card');
    updateSectionItems(section.key, (items) => [...items, item]);
    setEditingKey(`${section.key}:${item.id}`);
  };

  const handleResetSection = (section) => {
    const confirmed = window.confirm(
      `Kembalikan bagian "${section.label}" halaman ${pageMeta.label} ke konten bawaan? Perubahan pada bagian ini yang belum disimpan akan hilang dari draft.`
    );
    if (!confirmed) return;
    const defaults = DEFAULT_LIVE_CS_CONFIG[activePage][section.key];
    setDraftConfig((prev) => {
      if (!prev) return prev;
      const restored = Array.isArray(defaults) ? structuredClone(defaults) : { ...defaults };
      return { ...prev, [activePage]: { ...prev[activePage], [section.key]: restored } };
    });
    notify('success', `Bagian "${section.label}" dikembalikan ke bawaan di draft. Klik Simpan untuk menerapkan.`);
  };

  const handleResetDraft = () => {
    if (!liveConfig) return;
    setDraftConfig(normalizeLiveCsConfig(liveConfig));
    setEditingKey(null);
    notify('success', 'Draft dikembalikan ke data terakhir yang tersimpan.');
  };

  const handleSave = async () => {
    if (!draftConfig) return;
    // Validasi ringan: kartu aktif tanpa judul akan terbuang saat normalisasi.
    const emptyTitle = ['privacy', 'security'].some((page) =>
      ['principles', 'cards', 'rights', 'pillars'].some((key) =>
        (draftConfig[page]?.[key] || []).some((item) => item.enabled !== false && !String(item.title || '').trim())
      )
    );
    const emptyMatrix = (draftConfig.privacy?.matrix || []).some(
      (row) => row.enabled !== false && !String(row.feature || '').trim()
    );
    if (emptyTitle || emptyMatrix) {
      notify('error', 'Ada kartu/baris aktif tanpa judul/fitur. Isi judulnya atau nonaktifkan sebelum menyimpan.');
      return;
    }
    setSaving(true);
    try {
      const res = await saveLiveCsConfig(draftConfig, { action: 'UPDATE_LIVE_CS_CONTENT' });
      setLiveConfig(res.config);
      setDraftConfig(res.config);
      setSource(res.source);
      setHasDbSeed(res.source === 'supabase');
      notify(
        'success',
        res.source === 'supabase'
          ? 'Konten halaman Privasi & Keamanan berhasil disimpan ke Supabase dan langsung tampil di halaman publik.'
          : 'Konten disimpan secara lokal (Supabase belum dikonfigurasi).'
      );
    } catch (err) {
      notify('error', err?.message || 'Gagal menyimpan konten halaman.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6 rounded-2xl bg-slate-900 border border-white/10 space-y-4" aria-busy="true">
        <div className="flex items-center gap-3 text-sm text-gray-300">
          <RefreshCw className="w-4 h-4 animate-spin text-teal-400" aria-hidden="true" />
          <span>Memuat konten halaman privasi &amp; keamanan...</span>
        </div>
        <div className="space-y-3">
          {[1, 2, 3].map((row) => (
            <div key={row} className="h-16 rounded-xl bg-white/5 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const draftPage = draftConfig?.[activePage] || {};

  return (
    <div className="space-y-6">
      <section className="p-5 sm:p-6 rounded-2xl bg-slate-900 border border-white/10 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <span className="mt-0.5 shrink-0 inline-flex items-center justify-center w-9 h-9 rounded-xl bg-teal-500/15 border border-teal-400/25 text-teal-300">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-white">Manajemen Halaman Privasi &amp; Keamanan</h2>
              <p className="text-xs sm:text-sm text-gray-400 mt-1">
                Edit teks, kartu, matriks, dan hak pengguna pada <code className="text-teal-300">/live-cs/privacy</code> dan{' '}
                <code className="text-teal-300">/live-cs/security</code> — halaman publik langsung mengikuti perubahan setelah disimpan.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadFromDb}
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 px-3.5 min-h-[44px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Muat Ulang</span>
            </button>
            {isDirty && (
              <button
                type="button"
                onClick={handleResetDraft}
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 px-3.5 min-h-[44px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Reset Draft</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || !isDirty}
              className={`inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                isDirty ? 'bg-teal-500 hover:bg-teal-400 text-slate-950' : 'bg-slate-800 border border-white/10 text-gray-400'
              }`}
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>{saving ? 'Menyimpan...' : isDirty ? 'Simpan ke Database' : 'Tersimpan'}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-white/10 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${
              source === 'supabase'
                ? 'bg-emerald-500/10 text-emerald-200 border-emerald-400/25'
                : 'bg-amber-500/10 text-amber-200 border-amber-400/25'
            }`}
          >
            <Database className="w-3.5 h-3.5" aria-hidden="true" />
            {source === 'supabase'
              ? 'Terhubung ke Supabase (site_live_cs_content)'
              : source === 'cache'
                ? 'Mode cache lokal (gagal memuat DB)'
                : 'Konten bawaan (belum tersimpan di Supabase)'}
          </span>
          {liveConfig?.updatedAt && (
            <span className="inline-flex items-center gap-1.5 text-gray-400">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              Terakhir disimpan {new Date(liveConfig.updatedAt).toLocaleString('id-ID')}
              {liveConfig.updatedBy ? ` oleh ${liveConfig.updatedBy}` : ''}
            </span>
          )}
          {isDirty && (
            <span className="inline-flex items-center gap-1.5 text-amber-300 font-semibold ml-auto">
              <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
              Perubahan belum disimpan
            </span>
          )}
        </div>

        {!hasDbSeed && source !== 'supabase' && (
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-400/25 text-amber-100 text-xs leading-relaxed flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" aria-hidden="true" />
            <div>
              Key <code className="px-1.5 py-0.5 rounded bg-black/30 font-mono">site_live_cs_content</code> belum ditemukan di{' '}
              <code className="px-1.5 py-0.5 rounded bg-black/30 font-mono">public.system_config</code>. Halaman publik tetap menampilkan
              konten bawaan. Klik <strong>Simpan ke Database</strong> untuk membuat key ini, atau jalankan{' '}
              <code className="px-1.5 py-0.5 rounded bg-black/30 font-mono">database_supa/supabase-live-cs-content.sql</code> di Supabase SQL Editor.
            </div>
          </div>
        )}

        {loadError && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-400/25 text-rose-100 text-xs flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" aria-hidden="true" />
              <span>Gagal memuat data terbaru dari Supabase: {loadError}. Saat ini menampilkan salinan lokal.</span>
            </div>
            <button type="button" onClick={loadFromDb} className="shrink-0 underline font-semibold hover:text-white cursor-pointer">
              Coba lagi
            </button>
          </div>
        )}

        {/* Page switcher */}
        <div className="flex flex-wrap items-center gap-2 pt-1" role="tablist" aria-label="Pilih halaman">
          {PAGES.map((page) => {
            const Icon = page.icon;
            const selected = activePage === page.id;
            return (
              <button
                key={page.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  setActivePage(page.id);
                  setEditingKey(null);
                }}
                className={`inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  selected
                    ? 'bg-teal-500 text-slate-950 border-teal-400'
                    : 'bg-slate-950 border-white/10 text-gray-300 hover:border-white/25'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span>{page.label}</span>
                <span className={`font-mono text-[11px] ${selected ? 'text-slate-800' : 'text-teal-300/80'}`}>{page.path}</span>
              </button>
            );
          })}
          <a
            href={pageMeta.path}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200 text-xs font-semibold"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Lihat halaman publik</span>
          </a>
        </div>
      </section>

      {/* Konteks Maintenance (Terenkripsi) — plaintext hanya di dashboard ini */}
      <section className="p-5 sm:p-6 rounded-2xl bg-slate-900 border border-teal-400/25 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span className="mt-0.5 shrink-0 inline-flex items-center justify-center w-9 h-9 rounded-xl bg-teal-500/15 border border-teal-400/25 text-teal-300">
              <Lock className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white">Konteks Maintenance (Terenkripsi AES-GCM)</h3>
              <p className="text-xs text-gray-400 mt-1 leading-relaxed">
                Teks ini hanya terbuka di halaman Privasi &amp; Keamanan bila pengunjung datang dari halaman login
                maintenance. Yang tersimpan di database hanyalah ciphertext — plaintext tidak pernah ditulis ke DB
                dan hanya tampil di dashboard terproteksi ini.
              </p>
              <p className="text-[11px] mt-1.5">
                {maintSource === 'supabase' ? (
                  <span className="text-emerald-300">Payload aktif dari Supabase (site_live_cs_maintenance_enc).</span>
                ) : (
                  <span className="text-amber-300">Payload aktif masih bawaan source — klik Simpan untuk mengaktifkannya di database.</span>
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSaveMaintenance}
            disabled={maintSaving || !maintDirty || maintLoading || Boolean(maintError)}
            className={`inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
              maintDirty ? 'bg-teal-500 hover:bg-teal-400 text-slate-950' : 'bg-slate-800 border border-white/10 text-gray-400'
            }`}
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>{maintSaving ? 'Menyimpan...' : maintDirty ? 'Simpan Terenkripsi ke Database' : 'Tersimpan Terenkripsi'}</span>
          </button>
        </div>

        {maintLoading ? (
          <p className="text-xs text-gray-400 flex items-center gap-2">
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-teal-400" aria-hidden="true" />
            Mendekripsi payload maintenance...
          </p>
        ) : maintError ? (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-400/25 text-rose-100 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" aria-hidden="true" />
            <span>Gagal mendekripsi payload maintenance: {maintError}</span>
          </div>
        ) : maintDraft && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="livecs-maint-login-path" className={labelClass}>
                Alamat login maintenance (tautan kembali di banner konteks)
              </label>
              <input
                id="livecs-maint-login-path"
                type="text"
                value={maintDraft.loginPath}
                onChange={(e) => setMaintDraft((prev) => ({ ...prev, loginPath: e.target.value }))}
                className={inputClass}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="livecs-maint-privacy-intro" className={labelClass}>
                Pengantar konteks di halaman Privasi
              </label>
              <textarea
                id="livecs-maint-privacy-intro"
                rows={4}
                value={maintDraft.privacyIntro}
                onChange={(e) => setMaintDraft((prev) => ({ ...prev, privacyIntro: e.target.value }))}
                className={`${inputClass} py-2.5`}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="livecs-maint-security-intro" className={labelClass}>
                Pengantar konteks di halaman Keamanan
              </label>
              <textarea
                id="livecs-maint-security-intro"
                rows={4}
                value={maintDraft.securityIntro}
                onChange={(e) => setMaintDraft((prev) => ({ ...prev, securityIntro: e.target.value }))}
                className={`${inputClass} py-2.5`}
              />
            </div>
            {maintDirty && (
              <p className="inline-flex items-center gap-1.5 text-amber-300 text-xs font-semibold">
                <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                Perubahan teks terenkripsi belum disimpan
              </p>
            )}
          </div>
        )}
      </section>

      {/* Konteks Blog Admin (Terenkripsi) — plaintext hanya di dashboard ini */}
      <section className="p-5 sm:p-6 rounded-2xl bg-slate-900 border border-teal-400/25 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span className="mt-0.5 shrink-0 inline-flex items-center justify-center w-9 h-9 rounded-xl bg-teal-500/15 border border-teal-400/25 text-teal-300">
              <Lock className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white">Konteks Blog Admin (Terenkripsi AES-GCM)</h3>
              <p className="text-xs text-gray-400 mt-1 leading-relaxed">
                Setara dengan konteks maintenance: teks ini hanya terbuka di halaman Privasi &amp; Keamanan bila
                pengunjung datang dari halaman login blog admin. Yang tersimpan di database hanyalah ciphertext —
                plaintext tidak pernah ditulis ke DB dan hanya tampil di dashboard terproteksi ini.
              </p>
              <p className="text-[11px] mt-1.5">
                {blogSource === 'supabase' ? (
                  <span className="text-emerald-300">Payload aktif dari Supabase (site_live_cs_blogadmin_enc).</span>
                ) : (
                  <span className="text-amber-300">Payload aktif masih bawaan source — klik Simpan untuk mengaktifkannya di database.</span>
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSaveBlogAdmin}
            disabled={blogSaving || !blogDirty || blogLoading || Boolean(blogError)}
            className={`inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
              blogDirty ? 'bg-teal-500 hover:bg-teal-400 text-slate-950' : 'bg-slate-800 border border-white/10 text-gray-400'
            }`}
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>{blogSaving ? 'Menyimpan...' : blogDirty ? 'Simpan Terenkripsi ke Database' : 'Tersimpan Terenkripsi'}</span>
          </button>
        </div>

        {blogLoading ? (
          <p className="text-xs text-gray-400 flex items-center gap-2">
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-teal-400" aria-hidden="true" />
            Mendekripsi payload blog admin...
          </p>
        ) : blogError ? (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-400/25 text-rose-100 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" aria-hidden="true" />
            <span>Gagal mendekripsi payload blog admin: {blogError}</span>
          </div>
        ) : blogDraft && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="livecs-blog-login-path" className={labelClass}>
                Alamat login blog admin (tautan kembali di banner konteks)
              </label>
              <input
                id="livecs-blog-login-path"
                type="text"
                value={blogDraft.loginPath}
                onChange={(e) => setBlogDraft((prev) => ({ ...prev, loginPath: e.target.value }))}
                className={inputClass}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="livecs-blog-privacy-intro" className={labelClass}>
                Pengantar konteks di halaman Privasi
              </label>
              <textarea
                id="livecs-blog-privacy-intro"
                rows={4}
                value={blogDraft.privacyIntro}
                onChange={(e) => setBlogDraft((prev) => ({ ...prev, privacyIntro: e.target.value }))}
                className={`${inputClass} py-2.5`}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="livecs-blog-security-intro" className={labelClass}>
                Pengantar konteks di halaman Keamanan
              </label>
              <textarea
                id="livecs-blog-security-intro"
                rows={4}
                value={blogDraft.securityIntro}
                onChange={(e) => setBlogDraft((prev) => ({ ...prev, securityIntro: e.target.value }))}
                className={`${inputClass} py-2.5`}
              />
            </div>
            {blogDirty && (
              <p className="inline-flex items-center gap-1.5 text-amber-300 text-xs font-semibold">
                <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                Perubahan teks terenkripsi blog admin belum disimpan
              </p>
            )}
          </div>
        )}
      </section>

      {SECTIONS[activePage].map((section) => {
        if (section.type === 'texts') {
          const textKeys = Object.keys(DEFAULT_LIVE_CS_CONFIG[activePage].texts);
          return (
            <section key={section.key} className="p-5 sm:p-6 rounded-2xl bg-slate-900 border border-white/10 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white">{section.label}</h3>
                <button
                  type="button"
                  onClick={() => handleResetSection(section)}
                  className="text-[11px] font-semibold text-gray-400 hover:text-teal-300 cursor-pointer"
                >
                  Kembalikan ke bawaan
                </button>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {textKeys.map((field) => {
                  const id = `livecs-text-${activePage}-${field}`;
                  return (
                    <div key={field} className={`space-y-1.5 ${isLongTextField(field) ? 'lg:col-span-2' : ''}`}>
                      <label htmlFor={id} className={labelClass}>
                        {TEXT_FIELD_LABELS[field] || field}
                      </label>
                      {isLongTextField(field) ? (
                        <textarea
                          id={id}
                          value={draftPage.texts?.[field] || ''}
                          onChange={(e) => updateTexts(field, e.target.value)}
                          rows={field === 'alertText' || field === 'heroSubtitle' ? 3 : 2}
                          className={`${inputClass} py-2.5`}
                        />
                      ) : (
                        <input
                          id={id}
                          type={field === 'contactEmail' ? 'email' : 'text'}
                          value={draftPage.texts?.[field] || ''}
                          onChange={(e) => updateTexts(field, e.target.value)}
                          className={inputClass}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        }

        const items = Array.isArray(draftPage[section.key]) ? draftPage[section.key] : [];
        const titleField = section.type === 'matrix' ? 'feature' : 'title';

        return (
          <section key={section.key} className="p-5 sm:p-6 rounded-2xl bg-slate-900 border border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">
                {section.label} <span className="text-gray-500 font-normal">({items.filter((i) => i.enabled !== false).length} aktif / {items.length})</span>
              </h3>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleResetSection(section)}
                  className="text-[11px] font-semibold text-gray-400 hover:text-teal-300 cursor-pointer"
                >
                  Kembalikan ke bawaan
                </button>
                <button
                  type="button"
                  onClick={() => handleAddItem(section)}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg bg-teal-500/15 hover:bg-teal-500/25 border border-teal-400/30 text-teal-200 text-[11px] font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tambah</span>
                </button>
              </div>
            </div>

            {items.length === 0 && (
              <p className="text-xs text-gray-500 py-4 text-center">Belum ada item. Klik Tambah atau kembalikan ke bawaan.</p>
            )}

            {items.map((item, idx) => {
              const editId = `${section.key}:${item.id}`;
              const isEditing = editingKey === editId;
              const isFirst = idx === 0;
              const isLast = idx === items.length - 1;
              return (
                <article
                  key={item.id}
                  className={`rounded-2xl border transition-colors ${
                    isEditing ? 'bg-slate-950 border-teal-400/50' : item.enabled === false ? 'bg-slate-950/70 border-white/5 opacity-80' : 'bg-slate-950 border-white/10'
                  }`}
                >
                  <div className="p-3.5 flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <h4 className="text-sm font-bold text-white truncate">
                        {String(item[titleField] || '').trim() || 'Tanpa judul'}
                      </h4>
                      {!section.simple && section.type === 'cards' && item.category && (
                        <p className="text-[11px] text-gray-500 truncate mt-0.5">{item.category}</p>
                      )}
                      {section.type === 'cards' && <p className="text-xs text-gray-400 line-clamp-2 mt-0.5">{item.desc}</p>}
                    </div>
                    <div className="flex items-center justify-end gap-1.5 shrink-0">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={item.enabled !== false}
                        aria-label={`${item.enabled !== false ? 'Nonaktifkan' : 'Aktifkan'} ${item[titleField] || 'item'}`}
                        onClick={() => updateItemField(section.key, item.id, 'enabled', item.enabled === false)}
                        className={`px-2.5 min-h-[36px] rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                          item.enabled !== false
                            ? 'bg-emerald-500/15 text-emerald-200 border-emerald-400/30'
                            : 'bg-white/5 text-gray-400 border-white/10'
                        }`}
                      >
                        {item.enabled !== false ? 'Aktif' : 'Nonaktif'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMove(section.key, item.id, 'up')}
                        disabled={isFirst}
                        aria-label="Geser ke atas"
                        className="w-9 h-9 inline-flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMove(section.key, item.id, 'down')}
                        disabled={isLast}
                        aria-label="Geser ke bawah"
                        className="w-9 h-9 inline-flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingKey(isEditing ? null : editId)}
                        aria-expanded={isEditing}
                        aria-label={`${isEditing ? 'Tutup editor' : 'Edit'} ${item[titleField] || 'item'}`}
                        className={`w-9 h-9 inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                          isEditing ? 'bg-teal-500/20 border-teal-400/40 text-teal-200' : 'bg-white/5 hover:bg-white/10 border-white/10 text-gray-300'
                        }`}
                      >
                        {isEditing ? <X className="w-3.5 h-3.5" aria-hidden="true" /> : <Pencil className="w-3.5 h-3.5" aria-hidden="true" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!window.confirm(`Hapus "${item[titleField] || 'item ini'}" dari draft? Perubahan berlaku setelah Simpan.`)) return;
                          updateSectionItems(section.key, (list) => list.filter((i) => i.id !== item.id));
                          if (isEditing) setEditingKey(null);
                        }}
                        aria-label="Hapus item"
                        className="w-9 h-9 inline-flex items-center justify-center rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-400/25 text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {isEditing && section.type === 'matrix' && (
                    <div className="px-4 pb-4 pt-3 border-t border-white/10 grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {[
                        ['feature', 'Fitur / Rute', false],
                        ['data', 'Data yang Diproses', true],
                        ['storage', 'Lokasi Penyimpanan', true],
                        ['visibility', 'Visibilitas', true],
                        ['control', 'Kontrol Pengguna', true],
                      ].map(([field, label, long]) => {
                        const id = `livecs-${item.id}-${field}`;
                        return (
                          <div key={field} className={`space-y-1.5 ${long ? '' : 'lg:col-span-2'}`}>
                            <label htmlFor={id} className={labelClass}>{label}</label>
                            {long ? (
                              <textarea id={id} rows={3} value={item[field] || ''} onChange={(e) => updateItemField(section.key, item.id, field, e.target.value)} className={`${inputClass} py-2.5`} />
                            ) : (
                              <input id={id} type="text" value={item[field] || ''} onChange={(e) => updateItemField(section.key, item.id, field, e.target.value)} className={inputClass} />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {isEditing && section.type === 'cards' && (
                    <div className="px-4 pb-4 pt-3 border-t border-white/10 space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5 sm:col-span-2">
                          <label htmlFor={`livecs-${item.id}-title`} className={labelClass}>Judul</label>
                          <input id={`livecs-${item.id}-title`} type="text" value={item.title || ''} onChange={(e) => updateItemField(section.key, item.id, 'title', e.target.value)} className={inputClass} />
                        </div>
                        {!section.simple && (
                          <>
                            <div className="space-y-1.5">
                              <label htmlFor={`livecs-${item.id}-category`} className={labelClass}>Kategori</label>
                              <input
                                id={`livecs-${item.id}-category`}
                                type="text"
                                value={item.category || ''}
                                list={`livecs-categories-${activePage}-${section.key}`}
                                onChange={(e) => updateItemField(section.key, item.id, 'category', e.target.value)}
                                placeholder="Contoh: Akun & Database"
                                className={inputClass}
                              />
                              <datalist id={`livecs-categories-${activePage}-${section.key}`}>
                                {[...new Set(items.map((i) => i.category).filter(Boolean))].map((cat) => (
                                  <option key={cat} value={cat} />
                                ))}
                              </datalist>
                            </div>
                            <div className="space-y-1.5">
                              <label htmlFor={`livecs-${item.id}-accent`} className={labelClass}>Aksen warna</label>
                              <select id={`livecs-${item.id}-accent`} value={item.accent || 'cyan'} onChange={(e) => updateItemField(section.key, item.id, 'accent', e.target.value)} className={inputClass}>
                                {LIVE_CS_ACCENT_OPTIONS.map((accent) => (
                                  <option key={accent} value={accent}>{accent}</option>
                                ))}
                              </select>
                            </div>
                            <div className="space-y-1.5">
                              <label htmlFor={`livecs-${item.id}-icon`} className={labelClass}>Ikon</label>
                              <select id={`livecs-${item.id}-icon`} value={item.icon || 'ShieldCheck'} onChange={(e) => updateItemField(section.key, item.id, 'icon', e.target.value)} className={inputClass}>
                                {LIVE_CS_ICON_NAMES.map((icon) => (
                                  <option key={icon} value={icon}>{icon}</option>
                                ))}
                              </select>
                            </div>
                          </>
                        )}
                      </div>
                      <div className="space-y-1.5">
                        <label htmlFor={`livecs-${item.id}-desc`} className={labelClass}>Deskripsi</label>
                        <textarea id={`livecs-${item.id}-desc`} rows={4} value={item.desc || ''} onChange={(e) => updateItemField(section.key, item.id, 'desc', e.target.value)} className={`${inputClass} py-2.5`} />
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}
