import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Share2,
  Plus,
  Trash2,
  Copy,
  ArrowUp,
  ArrowDown,
  Save,
  RotateCcw,
  RefreshCw,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  Pencil,
  Search,
  Database,
  X,
} from 'lucide-react';
import SocialIcon from '../../../../components/social/SocialIcon';
import { useSocialMedia } from '../../../../context/useSocialMedia';
import {
  SOCIAL_PLACEMENTS,
  SOCIAL_PLATFORM_META,
  SOCIAL_PLATFORM_OPTIONS,
  createEmptySocialLink,
  fetchSocialMediaConfig,
  getActiveSocialLinks,
  isValidSocialUrl,
  normalizeSocialMediaConfig,
  saveSocialMediaConfig,
} from '../../../../services/socialMediaService';

function stableStringify(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const keys = Object.keys(value).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`;
}

export default function SocialMediaTab({ onNotify }) {
  const { refreshSocialMedia } = useSocialMedia();
  const [liveConfig, setLiveConfig] = useState(null);
  const [draftConfig, setDraftConfig] = useState(null);
  const [source, setSource] = useState('default');
  const [hasDbSeed, setHasDbSeed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'active' | 'inactive'
  const [placementFilter, setPlacementFilter] = useState('all');
  const [previewPlacement, setPreviewPlacement] = useState('footer');

  const notify = useCallback(
    (type, message) => {
      if (typeof onNotify === 'function') {
        onNotify(type, message);
      }
    },
    [onNotify]
  );

  const loadFromDb = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const result = await fetchSocialMediaConfig();
      const normalized = normalizeSocialMediaConfig(result.config);
      setLiveConfig(normalized);
      setDraftConfig(normalized);
      setSource(result.source || 'default');
      setHasDbSeed(Boolean(result.hasDbSeed));
      if (result.error && result.source === 'cache') {
        setLoadError(result.error);
      }
    } catch (err) {
      setLoadError(err?.message || 'Gagal memuat konfigurasi media sosial dari database.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFromDb();
  }, [loadFromDb]);

  const isDirty = useMemo(() => {
    if (!liveConfig || !draftConfig) return false;
    return stableStringify(liveConfig.links) !== stableStringify(draftConfig.links);
  }, [liveConfig, draftConfig]);

  const stats = useMemo(() => {
    const links = draftConfig?.links || [];
    const active = links.filter((l) => l.enabled).length;
    const inactive = links.length - active;
    const invalid = links.filter((l) => l.enabled && !isValidSocialUrl(l.url)).length;
    return { total: links.length, active, inactive, invalid };
  }, [draftConfig]);

  const filteredLinks = useMemo(() => {
    const links = draftConfig?.links || [];
    const q = searchQuery.trim().toLowerCase();
    return links.filter((link) => {
      if (statusFilter === 'active' && !link.enabled) return false;
      if (statusFilter === 'inactive' && link.enabled) return false;
      if (placementFilter !== 'all' && !(link.placements || []).includes(placementFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        link.label.toLowerCase().includes(q) ||
        link.platform.toLowerCase().includes(q) ||
        link.username.toLowerCase().includes(q) ||
        link.url.toLowerCase().includes(q)
      );
    });
  }, [draftConfig, searchQuery, statusFilter, placementFilter]);

  const previewLinks = useMemo(() => {
    if (!draftConfig) return [];
    return getActiveSocialLinks(draftConfig, previewPlacement);
  }, [draftConfig, previewPlacement]);

  const updateLinks = useCallback((updater) => {
    setDraftConfig((prev) => {
      if (!prev) return prev;
      const nextLinks = updater(prev.links || []).map((item, idx) => ({
        ...item,
        order: idx,
      }));
      return { ...prev, links: nextLinks };
    });
  }, []);

  const handleAddLink = () => {
    const nextOrder = draftConfig?.links?.length || 0;
    const created = createEmptySocialLink('instagram', nextOrder);
    updateLinks((links) => [created, ...links]);
    setEditingId(created.id);
    setStatusFilter('all');
    setPlacementFilter('all');
    setSearchQuery('');
  };

  const handleUpdateField = (id, field, value) => {
    updateLinks((links) =>
      links.map((item) => {
        if (item.id !== id) return item;
        if (field === 'platform') {
          const meta = SOCIAL_PLATFORM_META[value];
          const prevMeta = SOCIAL_PLATFORM_META[item.platform];
          const shouldSyncLabel = !item.label || item.label === prevMeta?.label;
          return {
            ...item,
            platform: value,
            label: shouldSyncLabel && meta ? meta.label : item.label,
          };
        }
        return { ...item, [field]: value };
      })
    );
  };

  const handleTogglePlacement = (id, placementId) => {
    updateLinks((links) =>
      links.map((item) => {
        if (item.id !== id) return item;
        const current = Array.isArray(item.placements) ? item.placements : [];
        const next = current.includes(placementId)
          ? current.filter((p) => p !== placementId)
          : [...current, placementId];
        return { ...item, placements: next };
      })
    );
  };

  const handleToggleEnabled = (id) => {
    updateLinks((links) =>
      links.map((item) => (item.id === id ? { ...item, enabled: !item.enabled } : item))
    );
  };

  const handleMove = (id, direction) => {
    updateLinks((links) => {
      const idx = links.findIndex((item) => item.id === id);
      if (idx === -1) return links;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= links.length) return links;
      const copy = [...links];
      const [moved] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, moved);
      return copy;
    });
  };

  const handleDuplicate = (link) => {
    const duplicated = {
      ...link,
      id: `soc-${link.platform}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: `${link.label} (Salinan)`,
      placements: [...(link.placements || [])],
    };
    updateLinks((links) => {
      const idx = links.findIndex((item) => item.id === link.id);
      if (idx === -1) return [duplicated, ...links];
      const copy = [...links];
      copy.splice(idx + 1, 0, duplicated);
      return copy;
    });
    setEditingId(duplicated.id);
  };

  const handleDelete = (link) => {
    const confirmed = window.confirm(`Hapus akun "${link.label}" dari daftar media sosial?`);
    if (!confirmed) return;
    updateLinks((links) => links.filter((item) => item.id !== link.id));
    if (editingId === link.id) setEditingId(null);
  };

  const handleResetDraft = () => {
    if (!liveConfig) return;
    setDraftConfig(normalizeSocialMediaConfig(liveConfig));
    setEditingId(null);
    notify('success', 'Draft dikembalikan ke data terakhir yang tersimpan.');
  };

  const handleSave = async () => {
    if (!draftConfig) return;
    const invalidActive = draftConfig.links.find(
      (item) => item.enabled && !isValidSocialUrl(item.url)
    );
    if (invalidActive) {
      setEditingId(invalidActive.id);
      notify(
        'error',
        `URL untuk "${invalidActive.label}" tidak valid. Gunakan awalan https://, http://, mailto:, tel:, atau /.`
      );
      return;
    }

    setSaving(true);
    try {
      const res = await saveSocialMediaConfig(draftConfig, {
        action: 'UPDATE_SOCIAL_LINKS',
      });
      setLiveConfig(res.config);
      setDraftConfig(res.config);
      setSource(res.source);
      setHasDbSeed(res.source === 'supabase');
      await refreshSocialMedia();
      notify(
        'success',
        res.source === 'supabase'
          ? 'Daftar media sosial berhasil disimpan ke Supabase dan langsung diperbarui di seluruh situs.'
          : 'Daftar media sosial disimpan secara lokal (Supabase belum dikonfigurasi).'
      );
    } catch (err) {
      notify('error', err?.message || 'Gagal menyimpan daftar media sosial.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6 rounded-2xl bg-slate-900 border border-white/10 space-y-4" aria-busy="true">
        <div className="flex items-center gap-3 text-sm text-gray-300">
          <RefreshCw className="w-4 h-4 animate-spin text-teal-400" aria-hidden="true" />
          <span>Memuat daftar media sosial dari database...</span>
        </div>
        <div className="space-y-3">
          {[1, 2, 3].map((row) => (
            <div key={row} className="h-16 rounded-xl bg-white/5 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Primary Action Bar */}
      <section className="p-5 sm:p-6 rounded-2xl bg-slate-900 border border-white/10 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <span className="mt-0.5 shrink-0 inline-flex items-center justify-center w-9 h-9 rounded-xl bg-teal-500/15 border border-teal-400/25 text-teal-300">
              <Share2 className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-white">
                Manajemen Media Sosial
              </h2>
              <p className="text-xs sm:text-sm text-gray-400 mt-1">
                Ubah tautan, username, urutan, dan lokasi tampil media sosial untuk seluruh halaman publik dari satu tempat.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleAddLink}
              className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 text-teal-300" aria-hidden="true" />
              <span>Tambah Akun</span>
            </button>
            <button
              type="button"
              onClick={loadFromDb}
              disabled={saving}
              aria-label="Muat ulang data media sosial dari database"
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
                isDirty
                  ? 'bg-teal-500 hover:bg-teal-400 text-slate-950'
                  : 'bg-slate-800 border border-white/10 text-gray-400'
              }`}
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>{saving ? 'Menyimpan...' : isDirty ? 'Simpan ke Database' : 'Tersimpan'}</span>
            </button>
          </div>
        </div>

        {/* Status Bar (Real state from DB) */}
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
              ? 'Terhubung ke Supabase (site_social_links)'
              : source === 'cache'
                ? 'Mode cache lokal (gagal memuat DB)'
                : 'Data bawaan (belum tersimpan di Supabase)'}
          </span>
          <span className="text-gray-400">
            Total: <strong className="text-white">{stats.total}</strong> akun
          </span>
          <span className="text-gray-400">
            Aktif: <strong className="text-emerald-300">{stats.active}</strong>
          </span>
          <span className="text-gray-400">
            Nonaktif: <strong className="text-gray-200">{stats.inactive}</strong>
          </span>
          {stats.invalid > 0 && (
            <span className="text-rose-300 font-semibold">
              {stats.invalid} akun aktif memiliki URL belum valid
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
              Key <code className="px-1.5 py-0.5 rounded bg-black/30 font-mono">site_social_links</code> belum ditemukan di <code className="px-1.5 py-0.5 rounded bg-black/30 font-mono">public.system_config</code>. Anda bisa langsung menyimpan dari tombol <strong>Simpan ke Database</strong> atau menjalankan file <code className="px-1.5 py-0.5 rounded bg-black/30 font-mono">database_supa/supabase-social-media.sql</code> di Supabase SQL Editor.
            </div>
          </div>
        )}

        {loadError && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-400/25 text-rose-100 text-xs flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" aria-hidden="true" />
              <span>Gagal memuat data terbaru dari Supabase: {loadError}. Saat ini menampilkan salinan lokal.</span>
            </div>
            <button
              type="button"
              onClick={loadFromDb}
              className="shrink-0 underline font-semibold hover:text-white cursor-pointer"
            >
              Coba lagi
            </button>
          </div>
        )}
      </section>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          <label htmlFor="social-search" className="sr-only">Cari akun media sosial</label>
          <input
            id="social-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari platform, label, username, atau URL..."
            className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-slate-900 border border-white/10 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-400/60"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <label htmlFor="social-status-filter" className="sr-only">Filter status</label>
          <select
            id="social-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="min-h-[44px] px-3.5 rounded-xl bg-slate-900 border border-white/10 text-xs font-semibold text-gray-200 focus:outline-none focus:ring-2 focus:ring-teal-400/60 cursor-pointer"
          >
            <option value="all">Semua Status</option>
            <option value="active">Hanya Aktif</option>
            <option value="inactive">Hanya Nonaktif</option>
          </select>

          <label htmlFor="social-placement-filter" className="sr-only">Filter lokasi tampil</label>
          <select
            id="social-placement-filter"
            value={placementFilter}
            onChange={(e) => setPlacementFilter(e.target.value)}
            className="min-h-[44px] px-3.5 rounded-xl bg-slate-900 border border-white/10 text-xs font-semibold text-gray-200 focus:outline-none focus:ring-2 focus:ring-teal-400/60 cursor-pointer"
          >
            <option value="all">Semua Lokasi</option>
            {SOCIAL_PLACEMENTS.map((p) => (
              <option key={p.id} value={p.id}>
                Lokasi: {p.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Content Grid: List + Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Accounts List */}
        <div className="xl:col-span-8 space-y-3">
          {filteredLinks.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-900 border border-white/10 text-center space-y-3">
              <p className="text-sm font-semibold text-white">
                {(draftConfig?.links || []).length === 0
                  ? 'Belum ada akun media sosial yang ditambahkan.'
                  : 'Tidak ada akun yang cocok dengan filter pencarian.'}
              </p>
              <p className="text-xs text-gray-400">
                {(draftConfig?.links || []).length === 0
                  ? 'Klik tombol Tambah Akun untuk mulai menampilkan tautan media sosial di situs Anda.'
                  : 'Ubah kata kunci pencarian atau reset filter untuk melihat semua akun.'}
              </p>
              {(draftConfig?.links || []).length === 0 ? (
                <button
                  type="button"
                  onClick={handleAddLink}
                  className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Tambah Akun Pertama</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('all');
                    setPlacementFilter('all');
                  }}
                  className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200 text-xs font-semibold cursor-pointer"
                >
                  <span>Reset Filter</span>
                </button>
              )}
            </div>
          ) : (
            filteredLinks.map((link) => {
              const globalIndex = (draftConfig?.links || []).findIndex((l) => l.id === link.id);
              const isFirst = globalIndex === 0;
              const isLast = globalIndex === (draftConfig?.links?.length || 1) - 1;
              const isEditing = editingId === link.id;
              const urlValid = isValidSocialUrl(link.url);
              const meta = SOCIAL_PLATFORM_META[link.platform] || SOCIAL_PLATFORM_META.website;

              return (
                <article
                  key={link.id}
                  className={`rounded-2xl border transition-colors ${
                    isEditing
                      ? 'bg-slate-900 border-teal-400/50'
                      : link.enabled
                        ? 'bg-slate-900 border-white/10'
                        : 'bg-slate-950/70 border-white/5 opacity-80'
                  }`}
                >
                  {/* Row Summary */}
                  <div className="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span className="w-10 h-10 shrink-0 rounded-xl bg-slate-950 border border-white/10 flex items-center justify-center text-teal-300">
                        <SocialIcon platform={link.platform} className="w-5 h-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-white truncate">{link.label}</h3>
                          {link.username && (
                            <span className="text-xs text-gray-400 truncate">{link.username}</span>
                          )}
                          {!urlValid && (
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-rose-500/15 text-rose-200 border border-rose-400/25">
                              URL belum valid
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-400 truncate mt-0.5">
                          {link.url || 'Belum diisi'}
                        </p>
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {(link.placements || []).length === 0 ? (
                            <span className="text-[11px] text-amber-300">Tidak ditampilkan di lokasi mana pun</span>
                          ) : (
                            (link.placements || []).map((pid) => {
                              const pMeta = SOCIAL_PLACEMENTS.find((p) => p.id === pid);
                              return (
                                <span
                                  key={pid}
                                  className="px-2 py-0.5 rounded-md text-[11px] bg-white/5 text-gray-300 border border-white/10"
                                >
                                  {pMeta ? pMeta.label : pid}
                                </span>
                              );
                            })
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Row Actions */}
                    <div className="flex items-center justify-end gap-1.5 shrink-0">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={link.enabled}
                        aria-label={`${link.enabled ? 'Nonaktifkan' : 'Aktifkan'} ${link.label}`}
                        onClick={() => handleToggleEnabled(link.id)}
                        className={`px-2.5 min-h-[36px] rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                          link.enabled
                            ? 'bg-emerald-500/15 text-emerald-200 border-emerald-400/30'
                            : 'bg-white/5 text-gray-400 border-white/10'
                        }`}
                      >
                        {link.enabled ? 'Aktif' : 'Nonaktif'}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleMove(link.id, 'up')}
                        disabled={isFirst}
                        aria-label={`Geser ${link.label} ke atas`}
                        className="w-9 h-9 inline-flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMove(link.id, 'down')}
                        disabled={isLast}
                        aria-label={`Geser ${link.label} ke bawah`}
                        className="w-9 h-9 inline-flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(isEditing ? null : link.id)}
                        aria-expanded={isEditing}
                        aria-label={`${isEditing ? 'Tutup editor' : 'Edit'} ${link.label}`}
                        className={`w-9 h-9 inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                          isEditing
                            ? 'bg-teal-500/20 border-teal-400/40 text-teal-200'
                            : 'bg-white/5 hover:bg-white/10 border-white/10 text-gray-300'
                        }`}
                      >
                        {isEditing ? (
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicate(link)}
                        aria-label={`Duplikat ${link.label}`}
                        className="w-9 h-9 inline-flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(link)}
                        aria-label={`Hapus ${link.label}`}
                        className="w-9 h-9 inline-flex items-center justify-center rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-400/25 text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Expanded Editor Form */}
                  {isEditing && (
                    <div className="px-4 pb-4 pt-3 border-t border-white/10 space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label htmlFor={`platform-${link.id}`} className="block text-xs font-semibold text-gray-300">
                            Platform
                          </label>
                          <select
                            id={`platform-${link.id}`}
                            value={link.platform}
                            onChange={(e) => handleUpdateField(link.id, 'platform', e.target.value)}
                            className="w-full min-h-[44px] px-3 rounded-xl bg-slate-950 border border-white/10 text-sm text-white focus:outline-none focus:ring-2 focus:ring-teal-400/60"
                          >
                            {SOCIAL_PLATFORM_OPTIONS.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <label htmlFor={`label-${link.id}`} className="block text-xs font-semibold text-gray-300">
                            Label Tampilan
                          </label>
                          <input
                            id={`label-${link.id}`}
                            type="text"
                            value={link.label}
                            onChange={(e) => handleUpdateField(link.id, 'label', e.target.value)}
                            placeholder={meta.label}
                            className="w-full min-h-[44px] px-3 rounded-xl bg-slate-950 border border-white/10 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-400/60"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label htmlFor={`username-${link.id}`} className="block text-xs font-semibold text-gray-300">
                            Username / Handle
                          </label>
                          <input
                            id={`username-${link.id}`}
                            type="text"
                            value={link.username}
                            onChange={(e) => handleUpdateField(link.id, 'username', e.target.value)}
                            placeholder={meta.usernamePlaceholder}
                            className="w-full min-h-[44px] px-3 rounded-xl bg-slate-950 border border-white/10 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-400/60"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label htmlFor={`desc-${link.id}`} className="block text-xs font-semibold text-gray-300">
                            Deskripsi Singkat
                          </label>
                          <input
                            id={`desc-${link.id}`}
                            type="text"
                            value={link.description}
                            onChange={(e) => handleUpdateField(link.id, 'description', e.target.value)}
                            placeholder="Contoh: Open source, Chat langsung"
                            className="w-full min-h-[44px] px-3 rounded-xl bg-slate-950 border border-white/10 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-400/60"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label htmlFor={`url-${link.id}`} className="block text-xs font-semibold text-gray-300">
                          URL Tujuan
                        </label>
                        <div className="flex gap-2">
                          <input
                            id={`url-${link.id}`}
                            type="text"
                            value={link.url}
                            onChange={(e) => handleUpdateField(link.id, 'url', e.target.value)}
                            placeholder={meta.urlPlaceholder}
                            className={`flex-1 min-h-[44px] px-3 rounded-xl bg-slate-950 border text-sm text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-teal-400/60 ${
                              urlValid ? 'border-white/10' : 'border-rose-400/60'
                            }`}
                          />
                          {urlValid && (
                            <a
                              href={link.url}
                              target={link.url.startsWith('http') ? '_blank' : undefined}
                              rel={link.url.startsWith('http') ? 'noopener noreferrer' : undefined}
                              aria-label={`Buka tautan ${link.label}`}
                              className="w-11 min-h-[44px] shrink-0 inline-flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200"
                            >
                              <ExternalLink className="w-4 h-4" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                        {!urlValid && (
                          <p className="text-xs text-rose-300">
                            URL harus diawali <code className="font-mono">https://</code>, <code className="font-mono">http://</code>, <code className="font-mono">mailto:</code>, <code className="font-mono">tel:</code>, atau <code className="font-mono">/</code>.
                          </p>
                        )}
                      </div>

                      <fieldset className="space-y-2">
                        <legend className="text-xs font-semibold text-gray-300">
                          Tampilkan di Lokasi
                        </legend>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                          {SOCIAL_PLACEMENTS.map((p) => {
                            const checked = (link.placements || []).includes(p.id);
                            return (
                              <label
                                key={p.id}
                                className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                                  checked
                                    ? 'bg-teal-500/10 border-teal-400/35 text-teal-100'
                                    : 'bg-slate-950 border-white/10 text-gray-300 hover:border-white/20'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => handleTogglePlacement(link.id, p.id)}
                                  className="mt-0.5 rounded border-white/20 accent-teal-500 cursor-pointer"
                                />
                                <span className="min-w-0">
                                  <span className="block font-semibold">{p.label}</span>
                                  <span className="block text-[11px] text-gray-400 mt-0.5 leading-snug">
                                    {p.description}
                                  </span>
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </fieldset>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>

        {/* Live Preview Panel */}
        <aside className="xl:col-span-4 xl:sticky xl:top-6 p-5 rounded-2xl bg-slate-900 border border-white/10 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white">Pratinjau Lokasi</h3>
              <p className="text-xs text-gray-400 mt-0.5">
                Menampilkan akun aktif sesuai urutan draft saat ini.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Pilih lokasi pratinjau">
            {SOCIAL_PLACEMENTS.map((p) => {
              const selected = previewPlacement === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setPreviewPlacement(p.id)}
                  className={`px-3 min-h-[36px] rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-teal-500/20 border-teal-400/40 text-teal-200'
                      : 'bg-slate-950 border-white/10 text-gray-400 hover:text-gray-200'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
            <div className="text-[11px] text-gray-400 flex items-center justify-between">
              <span>{SOCIAL_PLACEMENTS.find((p) => p.id === previewPlacement)?.label}</span>
              <span>{previewLinks.length} tautan aktif</span>
            </div>

            {previewLinks.length === 0 ? (
              <p className="text-xs text-gray-500 py-4 text-center">
                Belum ada akun aktif untuk lokasi ini.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {previewLinks.map((item) => (
                  <a
                    key={item.id}
                    href={item.url}
                    target={item.url.startsWith('http') ? '_blank' : undefined}
                    rel={item.url.startsWith('http') ? 'noopener noreferrer' : undefined}
                    className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-900 border border-white/10 hover:border-teal-400/40 text-xs text-gray-200 transition-colors"
                  >
                    <SocialIcon platform={item.platform} className="w-4 h-4 text-teal-300" />
                    <span className="font-semibold">{item.label}</span>
                  </a>
                ))}
              </div>
            )}
          </div>

          {liveConfig?.updatedAt && (
            <div className="pt-3 border-t border-white/10 text-[11px] text-gray-400 flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
              <span>
                Terakhir disimpan: {new Date(liveConfig.updatedAt).toLocaleString('id-ID')}
                {liveConfig.updatedBy ? ` oleh ${liveConfig.updatedBy}` : ''}
              </span>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
