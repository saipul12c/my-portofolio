import React, { useEffect, useMemo, useState } from 'react';
import {
  Megaphone,
  Plus,
  Trash2,
  Copy,
  ArrowUp,
  ArrowDown,
  Save,
  RotateCcw,
  Eye,
  Image as ImageIcon,
  Link2,
  AlertCircle,
  CheckCircle2,
  LayoutTemplate,
  Clock,
  Power,
  Pencil,
  Sparkles,
} from 'lucide-react';
import AdCard from '../../../../components/ads/AdCard';
import {
  AD_ACCENTS,
  AD_INTENT_SUGGESTIONS,
  AD_PLACEMENTS,
  AD_PLACEMENT_GROUPS,
  AD_VARIANTS,
  getAdPlacement,
  isPlacementEnabled,
} from '../../../../config/adsConfig';
import {
  DEFAULT_ADS_CONFIG,
  createEmptyAd,
  fetchAdsConfig,
  isAdLive,
  normalizeAdWordList,
  pickAdForPlacement,
  saveAdsConfig,
} from '../../../../services/adsService';
import { generateAdDraft } from '../../../../services/adsAiDraft';

function stableStringify(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const keys = Object.keys(value).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`;
}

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

function getAdStatus(ad, nowMs = Date.now()) {
  if (!ad.enabled) {
    return { label: 'Nonaktif', className: 'bg-slate-700/40 text-gray-300 border-white/10' };
  }
  if (!ad.title && !ad.imageUrl) {
    return { label: 'Belum Lengkap', className: 'bg-slate-700/40 text-gray-300 border-white/10' };
  }
  if (isAdLive(ad, nowMs)) {
    return { label: 'Tayang', className: 'bg-emerald-500/15 text-emerald-200 border-emerald-400/30' };
  }
  const startMs = ad.startAt ? new Date(ad.startAt).getTime() : NaN;
  if (!Number.isNaN(startMs) && nowMs < startMs) {
    return { label: 'Terjadwal', className: 'bg-amber-500/15 text-amber-200 border-amber-400/30' };
  }
  return { label: 'Kedaluwarsa', className: 'bg-rose-500/15 text-rose-200 border-rose-400/30' };
}

function SectionCard({ icon: Icon, title, description, actions, children, className = '' }) {
  return (
    <section className={`p-5 sm:p-6 rounded-2xl bg-slate-900 border border-white/10 space-y-5 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          {Icon && (
            <span className="mt-0.5 shrink-0 inline-flex items-center justify-center w-8 h-8 rounded-xl bg-teal-500/15 border border-teal-400/25 text-teal-300">
              <Icon className="w-4 h-4" />
            </span>
          )}
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-white">{title}</h3>
            {description && <p className="text-xs text-gray-400 mt-1 leading-relaxed">{description}</p>}
          </div>
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

function TogglePill({ active, onClick, activeLabel, inactiveLabel, disabled = false }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={active}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer disabled:opacity-50 min-h-[38px] ${
        active
          ? 'bg-emerald-500/15 text-emerald-200 border-emerald-400/30'
          : 'bg-white/5 text-gray-300 border-white/10'
      }`}
    >
      <span className="inline-flex items-center gap-1.5">
        <span className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-emerald-400' : 'bg-gray-500'}`} />
        {active ? activeLabel : inactiveLabel}
      </span>
    </button>
  );
}

function PlacementCard({ placement, enabled, assignedAd, isPreviewing, onToggle, onPreview }) {
  return (
    <div
      className={`p-3.5 rounded-xl border transition-colors min-w-0 ${
        enabled ? 'bg-slate-950 border-teal-400/25' : 'bg-slate-950/50 border-white/10'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-bold text-white truncate">{placement.label}</p>
          <p className="text-[11px] text-gray-400 mt-0.5 leading-snug line-clamp-2">{placement.description}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label={`${enabled ? 'Nonaktifkan' : 'Aktifkan'} penempatan ${placement.label}`}
          onClick={() => onToggle(placement.id)}
          className={`shrink-0 w-9 h-5 rounded-full relative cursor-pointer transition-colors ${
            enabled ? 'bg-teal-500' : 'bg-slate-700'
          }`}
        >
          <span
            className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-[left] ${
              enabled ? 'left-[18px]' : 'left-0.5'
            }`}
          />
        </button>
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <p className="text-[11px] truncate min-w-0">
          {assignedAd ? (
            <span className="text-cyan-300 truncate">{assignedAd.title || 'Iklan tanpa judul'}</span>
          ) : (
            <span className="text-gray-500">Belum ada iklan aktif</span>
          )}
        </p>
        <button
          type="button"
          onClick={() => onPreview(placement.id)}
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] cursor-pointer shrink-0 ${
            isPreviewing
              ? 'bg-teal-500 text-slate-950 font-bold'
              : 'text-gray-300 hover:text-white hover:bg-white/10'
          }`}
        >
          <Eye className="w-3 h-3" />
          Pratinjau
        </button>
      </div>
    </div>
  );
}

function AdListRow({
  ad,
  isEditing,
  isFirst,
  isLast,
  onEdit,
  onToggle,
  onDuplicate,
  onDeleteRequest,
  onMoveUp,
  onMoveDown,
}) {
  const status = getAdStatus(ad);
  return (
    <div
      className={`p-3.5 rounded-xl border transition-colors ${
        isEditing ? 'bg-teal-500/[0.07] border-teal-400/40' : 'bg-slate-950 border-white/10 hover:border-white/25'
      }`}
    >
      <div className="flex items-start gap-3">
        <div className="w-14 h-14 shrink-0 rounded-xl overflow-hidden bg-slate-900 border border-white/10 flex items-center justify-center">
          {ad.imageUrl ? (
            <img
              src={ad.imageUrl}
              alt=""
              loading="lazy"
              className="w-full h-full object-cover"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          ) : (
            <Megaphone className="w-5 h-5 text-gray-500" />
          )}
        </div>
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-bold text-white truncate max-w-full">
              {ad.title || '(Iklan tanpa judul)'}
            </p>
            <span className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold ${status.className}`}>
              {status.label}
            </span>
          </div>
          <p className="text-[11px] text-gray-400 truncate">
            {ad.placements.length > 0
              ? ad.placements.map((id) => getAdPlacement(id)?.label || id).join(' • ')
              : 'Belum ditempatkan'}
          </p>
          {((ad.tags?.length || 0) > 0 || (ad.intents?.length || 0) > 0) && (
            <p className="text-[11px] text-gray-500 truncate">
              {[
                (ad.tags?.length || 0) > 0 ? `Tag: ${ad.tags.join(', ')}` : '',
                (ad.intents?.length || 0) > 0 ? `Intent: ${ad.intents.join(', ')}` : '',
              ].filter(Boolean).join(' • ')}
            </p>
          )}
          <div className="flex items-center gap-2 text-[11px] text-gray-500">
            {ad.targetUrl && (
              <span className="inline-flex items-center gap-1 truncate max-w-[220px]">
                <Link2 className="w-3 h-3 shrink-0" />
                {ad.targetUrl}
              </span>
            )}
            {ad.priority !== 0 && <span>Prioritas {ad.priority}</span>}
          </div>
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0">
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={isFirst}
              onClick={onMoveUp}
              aria-label="Naikkan prioritas"
              title="Naikkan"
              className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={isLast}
              onClick={onMoveDown}
              aria-label="Turunkan prioritas"
              title="Turunkan"
              className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onToggle}
              aria-label={ad.enabled ? 'Nonaktifkan iklan' : 'Aktifkan iklan'}
              title={ad.enabled ? 'Nonaktifkan' : 'Aktifkan'}
              className={`p-1.5 rounded-lg cursor-pointer ${
                ad.enabled ? 'text-emerald-300 hover:bg-emerald-500/15' : 'text-gray-400 hover:bg-white/10'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onEdit}
              aria-label="Edit iklan"
              title="Edit"
              className={`p-1.5 rounded-lg cursor-pointer ${
                isEditing ? 'text-teal-300 bg-teal-500/15' : 'text-gray-400 hover:text-white hover:bg-white/10'
              }`}
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onDuplicate}
              aria-label="Duplikat iklan"
              title="Duplikat"
              className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onDeleteRequest}
              aria-label="Hapus iklan"
              title="Hapus"
              className="p-1.5 rounded-lg text-rose-300 hover:bg-rose-500/15 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function FieldLabel({ children, hint }) {
  return (
    <div className="mb-1.5">
      <span className="text-[11px] font-semibold text-gray-300 uppercase tracking-wide">{children}</span>
      {hint && <p className="text-[11px] text-gray-500 mt-0.5 leading-snug">{hint}</p>}
    </div>
  );
}

const inputClass =
  'w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white placeholder:text-gray-600 focus:outline-none focus:border-teal-400';

function AdEditor({ ad, onChange, onDone, onDelete, onDuplicate, onNotify }) {
  const [aiTopic, setAiTopic] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiSource, setAiSource] = useState('');

  const togglePlacement = (placementId) => {
    const next = ad.placements.includes(placementId)
      ? ad.placements.filter((id) => id !== placementId)
      : [...ad.placements, placementId];
    onChange({ placements: next });
  };

  const handleAiDraft = async () => {
    const topic = aiTopic.trim() || ad.title.trim();
    if (!topic) {
      onNotify?.('error', 'Isi topik iklan dulu (atau judul), lalu klik Bantu Tulis.');
      return;
    }
    setAiGenerating(true);
    try {
      // SaipulAI lokal bukan LLM: generateResponse dicoba lebih dulu,
      // bila balasannya tidak berformat draft, adsAiDraft memakai templat.
      const draft = await generateAdDraft(topic, async (prompt) => {
        const mod = await import('../../../../../api/saipul.js');
        return mod.generateResponse(prompt);
      });
      onChange({
        title: draft.title || ad.title,
        description: draft.description || ad.description,
        ctaLabel: draft.ctaLabel || ad.ctaLabel,
        ...(draft.tags?.length ? { tags: draft.tags } : {}),
        ...(draft.intents?.length ? { intents: draft.intents } : {}),
      });
      setAiSource(draft.source === 'saipul-ai' ? 'dari SaipulAI' : 'dari templat cerdas');
      onNotify?.('success', `Draft iklan dibuat (${draft.source === 'saipul-ai' ? 'SaipulAI' : 'templat'}). Periksa & edit sebelum disimpan.`);
    } catch (err) {
      onNotify?.('error', err?.message || 'Gagal membuat draft iklan.');
    } finally {
      setAiGenerating(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold text-teal-300 uppercase tracking-wide">
          {ad.title ? 'Edit Iklan' : 'Iklan Baru'}
        </p>
        <button
          type="button"
          onClick={onDone}
          className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-gray-300 cursor-pointer"
        >
          Tutup Editor
        </button>
      </div>

      <div className="space-y-3">
        <div className="p-3 rounded-xl bg-slate-950 border border-white/10 space-y-2">
          <FieldLabel hint="SaipulAI membantu menyusun draft judul/deskripsi/CTA dari topik. Tetap periksa sebelum disimpan.">
            Bantu tulis dengan SaipulAI
          </FieldLabel>
          <div className="flex gap-2">
            <input
              type="text"
              value={aiTopic}
              onChange={(e) => setAiTopic(e.target.value)}
              placeholder="Topik: kelas desain UI, jasa website, promo..."
              className={inputClass}
            />
            <button
              type="button"
              disabled={aiGenerating}
              onClick={handleAiDraft}
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 text-[11px] font-bold cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {aiGenerating ? 'Menyusun...' : 'Bantu Tulis'}
            </button>
          </div>
          {aiSource && <p className="text-[11px] text-gray-500">Draft terakhir dibuat {aiSource}.</p>}
        </div>

        <div>
          <FieldLabel>Judul iklan</FieldLabel>
          <input
            type="text"
            value={ad.title}
            onChange={(e) => onChange({ title: e.target.value })}
            placeholder="Contoh: Kelas Desain UI/UX Batch 5"
            className={inputClass}
          />
        </div>

        <div>
          <FieldLabel>Deskripsi singkat</FieldLabel>
          <textarea
            rows={2}
            value={ad.description}
            onChange={(e) => onChange({ description: e.target.value })}
            placeholder="Satu-dua kalimat pendukung (opsional)..."
            className={`${inputClass} resize-y`}
          />
        </div>

        <div>
          <FieldLabel hint="URL gambar eksternal atau path lokal. Kosongkan untuk iklan teks saja.">
            URL gambar
          </FieldLabel>
          <div className="flex gap-2 items-start">
            <input
              type="url"
              value={ad.imageUrl}
              onChange={(e) => onChange({ imageUrl: e.target.value })}
              placeholder="https://... atau /images/iklan.jpg"
              className={inputClass}
            />
            <span className="shrink-0 w-10 h-9 rounded-xl overflow-hidden border border-white/10 bg-slate-950 flex items-center justify-center">
              {ad.imageUrl ? (
                <img src={ad.imageUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                <ImageIcon className="w-4 h-4 text-gray-600" />
              )}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <FieldLabel hint="Wajib http(s):// atau /path internal.">URL tujuan</FieldLabel>
            <input
              type="text"
              value={ad.targetUrl}
              onChange={(e) => onChange({ targetUrl: e.target.value })}
              placeholder="https://mitra.example.com atau /projects"
              className={inputClass}
            />
          </div>
          <div>
            <FieldLabel>Label tombol</FieldLabel>
            <input
              type="text"
              value={ad.ctaLabel}
              onChange={(e) => onChange({ ctaLabel: e.target.value })}
              placeholder="Selengkapnya"
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <FieldLabel>Warna aksen</FieldLabel>
            <select
              value={ad.accent}
              onChange={(e) => onChange({ accent: e.target.value })}
              className={inputClass}
            >
              {AD_ACCENTS.map((accent) => (
                <option key={accent.id} value={accent.id}>
                  {accent.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel hint="Angka lebih besar didahulukan bila beberapa iklan aktif di slot yang sama.">Prioritas</FieldLabel>
            <input
              type="number"
              value={ad.priority}
              onChange={(e) => onChange({ priority: Number(e.target.value) || 0 })}
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <FieldLabel>Mulai tampil (opsional)</FieldLabel>
            <input
              type="datetime-local"
              value={toLocalDateTimeInput(ad.startAt)}
              onChange={(e) => onChange({ startAt: fromLocalDateTimeInput(e.target.value) })}
              className={inputClass}
            />
          </div>
          <div>
            <FieldLabel>Selesai tampil (opsional)</FieldLabel>
            <input
              type="datetime-local"
              value={toLocalDateTimeInput(ad.endAt)}
              onChange={(e) => onChange({ endAt: fromLocalDateTimeInput(e.target.value) })}
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <FieldLabel hint="Iklan tampil pada penempatan yang dicentang (selama penempatannya aktif).">
            Penempatan
          </FieldLabel>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {AD_PLACEMENTS.map((placement) => {
              const checked = ad.placements.includes(placement.id);
              return (
                <label
                  key={placement.id}
                  className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-[11px] cursor-pointer ${
                    checked
                      ? 'bg-teal-500/10 border-teal-400/30 text-teal-100'
                      : 'bg-slate-950 border-white/10 text-gray-300 hover:border-white/25'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => togglePlacement(placement.id)}
                    className="accent-teal-400"
                  />
                  <span className="truncate">{placement.label}</span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <FieldLabel hint="Kata topik (pisah koma), dicocokkan dengan konteks percakapan SaipulAI. Kosongkan = tampil untuk semua konteks.">
              Tag topik
            </FieldLabel>
            <input
              key={`tags-${ad.id}`}
              type="text"
              defaultValue={(ad.tags || []).join(', ')}
              onBlur={(e) => onChange({ tags: normalizeAdWordList(e.target.value, 12) })}
              placeholder="proyek, skill, jasa"
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel hint="Intent SaipulAI yang diprioritaskan untuk iklan ini (pisah koma).">
                Target intent
              </FieldLabel>
              <input
                key={`intents-${ad.id}`}
                type="text"
                defaultValue={(ad.intents || []).join(', ')}
                onBlur={(e) => onChange({ intents: normalizeAdWordList(e.target.value, 8) })}
                placeholder="projects, skills"
                list={`ad-intent-suggestions-${ad.id}`}
                className={inputClass}
              />
              <datalist id={`ad-intent-suggestions-${ad.id}`}>
                {AD_INTENT_SUGGESTIONS.map((intent) => (
                  <option key={intent} value={intent} />
                ))}
              </datalist>
            </div>
            <div>
              <FieldLabel hint="Intent yang tidak boleh menampilkan iklan ini (pisah koma).">
                Kecuali intent
              </FieldLabel>
              <input
                key={`exclude-${ad.id}`}
                type="text"
                defaultValue={(ad.excludeIntents || []).join(', ')}
                onBlur={(e) => onChange({ excludeIntents: normalizeAdWordList(e.target.value, 8) })}
                placeholder="complaint, concern"
                className={inputClass}
              />
            </div>
          </div>
          <p className="text-[11px] text-gray-500 leading-snug">
            Intent <b>complaint</b>/<b>concern</b>, sentimen negatif, dan pesan ber-PII selalu menekan semua iklan chatbot/API.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
          <TogglePill
            active={ad.enabled}
            onClick={() => onChange({ enabled: !ad.enabled })}
            activeLabel="Iklan Aktif"
            inactiveLabel="Iklan Nonaktif"
          />
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onDuplicate}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-gray-200 cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              Duplikat
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-400/25 text-[11px] text-rose-200 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              Hapus
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdsTab({ onNotify }) {
  const [config, setConfig] = useState(DEFAULT_ADS_CONFIG);
  const [savedConfig, setSavedConfig] = useState(DEFAULT_ADS_CONFIG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [source, setSource] = useState('cache');
  const [loadError, setLoadError] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [previewPlacementId, setPreviewPlacementId] = useState('global-bottom');
  const [previewVariant, setPreviewVariant] = useState('card');
  const [pendingDeleteId, setPendingDeleteId] = useState(null);

  useEffect(() => {
    let active = true;
    fetchAdsConfig().then((res) => {
      if (!active) return;
      setConfig(res.config);
      setSavedConfig(res.config);
      setSource(res.source);
      setLoadError(res.error || '');
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const dirty = useMemo(
    () => stableStringify(config) !== stableStringify(savedConfig),
    [config, savedConfig]
  );

  const editingAd = useMemo(
    () => config.ads.find((ad) => ad.id === editingId) || null,
    [config.ads, editingId]
  );

  const previewAd = useMemo(() => {
    if (editingAd) return editingAd;
    return pickAdForPlacement(config, previewPlacementId) || config.ads.find((ad) => isAdLive(ad)) || config.ads[0] || null;
  }, [editingAd, config, previewPlacementId]);

  const effectivePreviewVariant = editingAd
    ? previewVariant
    : getAdPlacement(previewPlacementId)?.variant || previewVariant;

  const liveCount = config.ads.filter((ad) => isAdLive(ad)).length;
  const activePlacements = AD_PLACEMENTS.filter((p) => isPlacementEnabled(config, p.id)).length;
  const assignedCount = config.ads.filter((ad) => ad.placements.length > 0).length;

  const updateConfig = (patch) => setConfig((prev) => ({ ...prev, ...patch }));

  const updateAd = (id, patch) =>
    setConfig((prev) => ({
      ...prev,
      ads: prev.ads.map((ad) =>
        ad.id === id ? { ...ad, ...patch, updatedAt: new Date().toISOString() } : ad
      ),
    }));

  const handleAddAd = () => {
    const ad = createEmptyAd({ placements: [previewPlacementId] });
    setConfig((prev) => ({ ...prev, ads: [ad, ...prev.ads] }));
    setEditingId(ad.id);
  };

  const handleDuplicateAd = (id) => {
    const sourceAd = config.ads.find((ad) => ad.id === id);
    if (!sourceAd) return;
    const copy = {
      ...sourceAd,
      id: createEmptyAd().id,
      title: `${sourceAd.title || 'Iklan'} (Salinan)`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setConfig((prev) => {
      const idx = prev.ads.findIndex((ad) => ad.id === id);
      const next = [...prev.ads];
      next.splice(idx + 1, 0, copy);
      return { ...prev, ads: next };
    });
    setEditingId(copy.id);
  };

  const handleDeleteAd = (id) => {
    setConfig((prev) => ({ ...prev, ads: prev.ads.filter((ad) => ad.id !== id) }));
    if (editingId === id) setEditingId(null);
    setPendingDeleteId(null);
  };

  const handleMoveAd = (id, direction) => {
    setConfig((prev) => {
      const idx = prev.ads.findIndex((ad) => ad.id === id);
      const target = idx + direction;
      if (idx < 0 || target < 0 || target >= prev.ads.length) return prev;
      const next = [...prev.ads];
      const moving = next[idx];
      const neighbor = next[target];
      // Tukar posisi sekaligus nilai prioritas agar urutan daftar
      // konsisten dengan iklan yang tampil di slot.
      next[idx] = { ...neighbor, priority: moving.priority };
      next[target] = { ...moving, priority: neighbor.priority };
      return { ...prev, ads: next };
    });
  };

  const handleTogglePlacement = (placementId) => {
    const effective = isPlacementEnabled(config, placementId);
    setConfig((prev) => ({
      ...prev,
      placements: { ...prev.placements, [placementId]: !effective },
    }));
  };

  const validate = () => {
    const errors = [];
    const isValidUrl = (url) => /^https?:\/\/.+/i.test(url) || (url.startsWith('/') && !url.startsWith('//'));
    config.ads.forEach((ad, idx) => {
      const name = ad.title.trim() || `Iklan #${idx + 1}`;
      if (!ad.title.trim()) errors.push(`"${name}" belum memiliki judul.`);
      if (!ad.targetUrl || !isValidUrl(ad.targetUrl)) {
        errors.push(`"${name}" belum memiliki URL tujuan yang valid (http(s):// atau /path).`);
      }
      if (ad.imageUrl && !isValidUrl(ad.imageUrl)) {
        errors.push(`"${name}": URL gambar harus diawali http(s):// atau /path.`);
      }
      if (ad.enabled && ad.placements.length === 0) {
        errors.push(`"${name}" aktif tetapi belum dipilih penempatannya.`);
      }
      if (ad.startAt && ad.endAt && new Date(ad.endAt).getTime() <= new Date(ad.startAt).getTime()) {
        errors.push(`"${name}": waktu selesai harus setelah waktu mulai.`);
      }
    });
    return errors;
  };

  const handleSave = async () => {
    const errors = validate();
    if (errors.length > 0) {
      onNotify?.('error', errors[0]);
      return;
    }
    setSaving(true);
    try {
      const res = await saveAdsConfig(config, { action: 'UPDATE_ADS_CONFIG' });
      setConfig(res.config);
      setSavedConfig(res.config);
      setSource(res.source);
      onNotify?.('success', 'Konfigurasi iklan disimpan & disinkronkan ke database.');
    } catch (err) {
      onNotify?.('error', err?.message || 'Gagal menyimpan konfigurasi iklan.');
    } finally {
      setSaving(false);
    }
  };

  const handleDiscard = () => {
    setConfig(savedConfig);
    setEditingId(null);
    setPendingDeleteId(null);
  };

  if (loading) {
    return (
      <div className="p-10 rounded-2xl bg-slate-900 border border-white/10 flex items-center justify-center gap-3 text-xs text-gray-400">
        <span className="w-5 h-5 border-2 border-teal-500/30 border-t-teal-400 rounded-full animate-spin" />
        Memuat konfigurasi iklan...
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <SectionCard
        icon={Megaphone}
        title="Iklan & Sponsor (House Ads)"
        description="Kelola iklan milik sendiri yang tampil di halaman publik. Semua perubahan tersimpan ke Supabase dan langsung disinkronkan ke pengunjung."
        actions={
          <span
            className={`px-2.5 py-1 rounded-full border text-[11px] font-semibold ${
              source === 'supabase'
                ? 'bg-emerald-500/15 text-emerald-200 border-emerald-400/30'
                : 'bg-amber-500/15 text-amber-200 border-amber-400/30'
            }`}
          >
            {source === 'supabase' ? 'Supabase Live' : `Sumber: ${source}`}
          </span>
        }
      >
        {loadError && (
          <p className="text-xs text-amber-200 bg-amber-500/10 border border-amber-400/25 rounded-xl px-3 py-2">
            {loadError}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <TogglePill
            active={config.enabled}
            onClick={() => updateConfig({ enabled: !config.enabled })}
            activeLabel="Iklan Tampil"
            inactiveLabel="Iklan Global Nonaktif"
          />
          <TogglePill
            active={config.dismissible}
            onClick={() => updateConfig({ dismissible: !config.dismissible })}
            activeLabel="Bisa Ditutup Pengunjung"
            inactiveLabel="Tidak Bisa Ditutup"
          />
          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-gray-300">
            <span className="text-gray-400 shrink-0">Label:</span>
            <input
              type="text"
              value={config.label}
              maxLength={24}
              onChange={(e) => updateConfig({ label: e.target.value })}
              className="w-24 bg-transparent text-white focus:outline-none"
              placeholder="Iklan"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: 'Total Iklan', value: config.ads.length, tone: 'text-white' },
            { label: 'Tayang Sekarang', value: liveCount, tone: 'text-emerald-300' },
            { label: 'Penempatan Aktif', value: `${activePlacements}/${AD_PLACEMENTS.length}`, tone: 'text-cyan-300' },
            { label: 'Iklan Ditempatkan', value: assignedCount, tone: 'text-violet-300' },
          ].map((stat) => (
            <div key={stat.label} className="p-3.5 rounded-xl bg-slate-950 border border-white/10">
              <p className="text-[11px] text-gray-400">{stat.label}</p>
              <p className={`text-xl font-bold tracking-tight ${stat.tone}`}>{stat.value}</p>
            </div>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        icon={LayoutTemplate}
        title="Penempatan Iklan"
        description="Aktifkan hanya slot yang diinginkan. Slot nonaktif tidak merender apa pun sehingga tata letak tetap rapi tanpa ruang kosong."
      >
        {AD_PLACEMENT_GROUPS.map((group) => {
          const items = AD_PLACEMENTS.filter((p) => p.group === group);
          if (items.length === 0) return null;
          return (
            <div key={group} className="space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">{group}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
                {items.map((placement) => (
                  <PlacementCard
                    key={placement.id}
                    placement={placement}
                    enabled={isPlacementEnabled(config, placement.id)}
                    assignedAd={pickAdForPlacement(config, placement.id)}
                    isPreviewing={previewPlacementId === placement.id && !editingAd}
                    onToggle={handleTogglePlacement}
                    onPreview={(id) => {
                      setPreviewPlacementId(id);
                      setEditingId(null);
                      setPreviewVariant(getAdPlacement(id)?.variant || 'card');
                    }}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </SectionCard>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <SectionCard
          icon={Megaphone}
          title={`Daftar Iklan (${config.ads.length})`}
          description="Iklan diurutkan dari atas ke bawah. Gunakan panah untuk mengatur urutan prioritas."
          className="xl:col-span-2"
          actions={
            <button
              type="button"
              onClick={handleAddAd}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold cursor-pointer min-h-[38px]"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Iklan
            </button>
          }
        >
          {config.ads.length === 0 ? (
            <div className="py-10 text-center space-y-2 rounded-xl border border-dashed border-white/15 bg-slate-950/50">
              <Megaphone className="w-8 h-8 text-gray-600 mx-auto" />
              <p className="text-xs text-gray-400">Belum ada iklan. Klik "Tambah Iklan" untuk membuat yang pertama.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {config.ads.map((ad, idx) => (
                <AdListRow
                  key={ad.id}
                  ad={ad}
                  isEditing={editingId === ad.id}
                  isFirst={idx === 0}
                  isLast={idx === config.ads.length - 1}
                  onEdit={() => setEditingId(ad.id)}
                  onToggle={() => updateAd(ad.id, { enabled: !ad.enabled })}
                  onDuplicate={() => handleDuplicateAd(ad.id)}
                  onDeleteRequest={() => setPendingDeleteId(ad.id)}
                  onMoveUp={() => handleMoveAd(ad.id, -1)}
                  onMoveDown={() => handleMoveAd(ad.id, 1)}
                />
              ))}
            </div>
          )}

          {pendingDeleteId && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-400/30 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-100">
              <span className="inline-flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                Hapus iklan ini? Perubahan baru permanen setelah disimpan.
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPendingDeleteId(null)}
                  className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteAd(pendingDeleteId)}
                  className="px-2.5 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-slate-950 font-bold cursor-pointer"
                >
                  Ya, Hapus
                </button>
              </div>
            </div>
          )}
        </SectionCard>

        <SectionCard
          icon={Pencil}
          title="Editor Iklan"
          description={
            editingAd
              ? 'Perubahan editor langsung terlihat pada pratinjau di bawah.'
              : 'Pilih iklan dari daftar atau tambahkan iklan baru untuk mulai mengedit.'
          }
        >
          {editingAd ? (
            <AdEditor
              ad={editingAd}
              onChange={(patch) => updateAd(editingAd.id, patch)}
              onDone={() => setEditingId(null)}
              onDelete={() => {
                setPendingDeleteId(editingAd.id);
                setEditingId(null);
              }}
              onDuplicate={() => handleDuplicateAd(editingAd.id)}
              onNotify={onNotify}
            />
          ) : (
            <div className="py-8 text-center space-y-2">
              <Pencil className="w-7 h-7 text-gray-600 mx-auto" />
              <p className="text-xs text-gray-400">Tidak ada iklan yang sedang diedit.</p>
            </div>
          )}
        </SectionCard>
      </div>

      <SectionCard
        icon={Eye}
        title="Pratinjau Tampilan"
        description="Simulasi tampilan iklan di halaman publik. Pratinjau memakai tema gelap situs."
        actions={
          <div className="inline-flex rounded-xl bg-slate-950 border border-white/10 p-1">
            {AD_VARIANTS.map((variant) => (
              <button
                key={variant.id}
                type="button"
                onClick={() => setPreviewVariant(variant.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] cursor-pointer transition-colors ${
                  effectivePreviewVariant === variant.id
                    ? 'bg-teal-500 text-slate-950 font-bold'
                    : 'text-gray-300 hover:text-white'
                }`}
              >
                {variant.label.split(' ')[0]}
              </button>
            ))}
          </div>
        }
      >
        {previewAd ? (
          <div className="rounded-2xl border border-white/10 bg-[#0b1222] p-4 sm:p-6 space-y-3">
            <div className="flex items-center justify-between text-[11px] text-gray-500">
              <span>
                Penempatan: {getAdPlacement(previewPlacementId)?.label || '-'}
              </span>
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                {getAdStatus(previewAd).label}
              </span>
            </div>
            <AdCard
              ad={previewAd}
              variant={effectivePreviewVariant}
              label={config.label}
              dismissible={false}
            />
            <div className="h-2 rounded-full bg-white/5" aria-hidden="true" />
            <div className="h-2 w-2/3 rounded-full bg-white/5" aria-hidden="true" />
          </div>
        ) : (
          <div className="py-10 text-center rounded-2xl border border-dashed border-white/15 bg-slate-950/50 space-y-2">
            <Eye className="w-7 h-7 text-gray-600 mx-auto" />
            <p className="text-xs text-gray-400">
              Belum ada iklan untuk dipratinjau. Tambahkan iklan terlebih dahulu.
            </p>
          </div>
        )}
      </SectionCard>

      {dirty && (
        <div className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-slate-900/95 backdrop-blur border border-amber-400/30 shadow-2xl shadow-black/40">
          <p className="text-xs text-amber-200 inline-flex items-center gap-2">
            <Clock className="w-3.5 h-3.5" />
            Ada perubahan iklan yang belum disimpan.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={handleDiscard}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-200 cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Batalkan
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {saving ? (
                <span className="w-3.5 h-3.5 border-2 border-slate-950/30 border-t-slate-950 rounded-full animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              Simpan ke Database
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
