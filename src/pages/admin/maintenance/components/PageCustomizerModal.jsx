import React, { useEffect, useState } from 'react';
import {
  X,
  Save,
  RotateCcw,
  Sparkles,
  Plus,
  Trash2,
  Eye,
  Clock,
  CheckCircle2,
  CircleDot,
  Circle,
  ArrowUp,
  ArrowDown,
  Link2,
  Wand2,
} from 'lucide-react';
import {
  MAINTENANCE_ICON_OPTIONS,
  MAINTENANCE_MESSAGE_TEMPLATES,
  MAINTENANCE_THEMES,
} from '../../../../config/maintenancePresets';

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

export default function PageCustomizerModal({
  item,
  existingPageConfig,
  allEntries = [],
  allPageConfigs = {},
  legacyNote,
  saving,
  onClose,
  onSave,
  onPreviewPage,
}) {
  const defaults = item?.defaultMaintenance || {};

  const [form, setForm] = useState({
    badge: '',
    title: '',
    description: '',
    footerNote: '',
    contactEmail: '',
    theme: '',
    iconName: '',
    startedAt: '',
    targetTime: '',
    messages: [],
    progressSteps: [],
    ctaLinks: [],
  });
  const [newMsg, setNewMsg] = useState('');
  const [newStepLabel, setNewStepLabel] = useState('');
  const [newCta, setNewCta] = useState({ label: '', url: '', style: 'secondary' });
  const [extraTargets, setExtraTargets] = useState([]);

  useEffect(() => {
    if (!item) return;
    setForm({
      badge: existingPageConfig?.badge || '',
      title: existingPageConfig?.title || '',
      description: existingPageConfig?.description || legacyNote || '',
      footerNote: existingPageConfig?.footerNote || '',
      contactEmail: existingPageConfig?.contactEmail || '',
      theme: existingPageConfig?.theme || '',
      iconName: existingPageConfig?.iconName || '',
      startedAt: existingPageConfig?.startedAt || '',
      targetTime: existingPageConfig?.targetTime || '',
      messages: Array.isArray(existingPageConfig?.messages) ? [...existingPageConfig.messages] : [],
      progressSteps: Array.isArray(existingPageConfig?.progressSteps)
        ? [...existingPageConfig.progressSteps]
        : [],
      ctaLinks: Array.isArray(existingPageConfig?.ctaLinks)
        ? [...existingPageConfig.ctaLinks]
        : [],
    });
    setExtraTargets([]);
  }, [item, existingPageConfig, legacyNote]);

  if (!item) return null;

  const handleLoadPageDefaults = () => {
    setForm((prev) => ({
      ...prev,
      badge: defaults.badge || '',
      title: defaults.title || '',
      description: defaults.description || '',
      footerNote: defaults.footerNote || '',
      messages: Array.isArray(defaults.messages) ? [...defaults.messages] : [],
    }));
  };

  const cloneableKeys = Object.keys(allPageConfigs || {}).filter(
    (k) => k !== item?.key && allPageConfigs[k]
  );

  const handleCloneFromPage = (sourceKey) => {
    const src = allPageConfigs?.[sourceKey];
    if (!src) return;
    setForm({
      badge: src.badge || '',
      title: src.title || '',
      description: src.description || '',
      footerNote: src.footerNote || '',
      contactEmail: src.contactEmail || '',
      theme: src.theme || '',
      iconName: src.iconName || '',
      startedAt: src.startedAt || '',
      targetTime: src.targetTime || '',
      messages: Array.isArray(src.messages) ? [...src.messages] : [],
      progressSteps: Array.isArray(src.progressSteps) ? src.progressSteps.map((s) => ({ ...s })) : [],
      ctaLinks: Array.isArray(src.ctaLinks) ? src.ctaLinks.map((c) => ({ ...c })) : [],
    });
  };

  const applyTemplateToPage = (tpl) => {
    setForm((prev) => ({
      ...prev,
      theme: tpl.theme || prev.theme,
      iconName: tpl.iconName || prev.iconName,
      title: tpl.title || prev.title,
      description: tpl.description || prev.description,
      footerNote: tpl.footerNote || prev.footerNote,
      messages: Array.isArray(tpl.messages) ? [...tpl.messages] : prev.messages,
      progressSteps: Array.isArray(tpl.progressSteps)
        ? tpl.progressSteps.map((s) => ({ ...s }))
        : prev.progressSteps,
    }));
  };

  const handleResetToEmpty = () => {
    setForm({
      badge: '',
      title: '',
      description: '',
      footerNote: '',
      contactEmail: '',
      theme: '',
      iconName: '',
      startedAt: '',
      targetTime: '',
      messages: [],
      progressSteps: [],
      ctaLinks: [],
    });
  };

  const moveFormItem = (field, index, direction) => {
    setForm((prev) => {
      const list = Array.isArray(prev[field]) ? [...prev[field]] : [];
      const targetIdx = index + direction;
      if (targetIdx < 0 || targetIdx >= list.length) return prev;
      const [moved] = list.splice(index, 1);
      list.splice(targetIdx, 0, moved);
      return { ...prev, [field]: list };
    });
  };

  const handleAddCta = () => {
    const label = newCta.label.trim();
    const url = newCta.url.trim();
    if (!label || !url) return;
    setForm((prev) => ({
      ...prev,
      ctaLinks: [
        ...(prev.ctaLinks || []),
        { id: `pcta-${Date.now()}`, label, url, style: newCta.style },
      ],
    }));
    setNewCta({ label: '', url: '', style: 'secondary' });
  };

  const applyDurationPreset = (minutes) => {
    const now = new Date();
    const target = new Date(now.getTime() + minutes * 60 * 1000);
    setForm((prev) => ({
      ...prev,
      startedAt: now.toISOString(),
      targetTime: target.toISOString(),
    }));
  };

  const handleAddMessage = () => {
    const cleaned = newMsg.trim();
    if (!cleaned) return;
    setForm((prev) => ({ ...prev, messages: [...prev.messages, cleaned] }));
    setNewMsg('');
  };

  const handleAddStep = () => {
    const cleaned = newStepLabel.trim();
    if (!cleaned) return;
    setForm((prev) => ({
      ...prev,
      progressSteps: [
        ...prev.progressSteps,
        { id: `pstep-${Date.now()}`, label: cleaned, status: 'pending' },
      ],
    }));
    setNewStepLabel('');
  };

  const cycleStepStatus = (idx) => {
    const order = ['pending', 'active', 'done'];
    setForm((prev) => ({
      ...prev,
      progressSteps: prev.progressSteps.map((s, i) =>
        i === idx ? { ...s, status: order[(order.indexOf(s.status) + 1) % order.length] } : s
      ),
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(item.key, form, extraTargets);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-slate-900 border border-white/15 rounded-3xl shadow-2xl overflow-hidden my-6">
        <div className="p-5 border-b border-white/10 flex items-center justify-between gap-3 bg-slate-900/95">
          <div>
            <h3 className="text-base font-bold text-white">
              Kustomisasi Info Maintenance: {item.label}
            </h3>
            <p className="text-xs font-mono text-teal-300 mt-0.5">{item.key}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[78vh] overflow-y-auto">
          <div className="p-3.5 rounded-2xl bg-teal-500/10 border border-teal-400/25 text-xs text-teal-100 flex flex-wrap items-center justify-between gap-2">
            <span>
              Kolom yang dikosongkan otomatis memakai <strong>info bawaan halaman ini</strong> ({defaults.badge || 'khusus halaman'}).
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {cloneableKeys.length > 0 && (
                <select
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) {
                      handleCloneFromPage(e.target.value);
                      e.target.value = '';
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-950 border border-cyan-400/30 text-cyan-200 text-xs cursor-pointer"
                  aria-label="Salin konfigurasi dari halaman lain"
                >
                  <option value="">Salin dari Halaman Lain...</option>
                  {cloneableKeys.map((k) => {
                    const matched = allEntries.find((entry) => entry.key === k);
                    return (
                      <option key={k} value={k}>
                        {matched ? `${matched.label} (${k})` : k}
                      </option>
                    );
                  })}
                </select>
              )}
              <button
                type="button"
                onClick={handleLoadPageDefaults}
                className="px-2.5 py-1 rounded-lg bg-teal-500/20 hover:bg-teal-500/30 border border-teal-400/30 text-teal-200 font-semibold cursor-pointer"
              >
                Isi dari Default Halaman
              </button>
              <button
                type="button"
                onClick={handleResetToEmpty}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-indigo-500/10 border border-indigo-400/20 space-y-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-indigo-200">
              <Wand2 className="w-3.5 h-3.5" />
              Template Cepat Skenario (Isi Otomatis Halaman Ini):
            </span>
            <div className="flex flex-wrap gap-1.5">
              {MAINTENANCE_MESSAGE_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => applyTemplateToPage(tpl)}
                  className="px-2.5 py-1 rounded-lg bg-slate-950/70 hover:bg-indigo-500/20 border border-white/10 hover:border-indigo-400/40 text-[11px] text-gray-200 cursor-pointer"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1">
                Badge Status Halaman
              </label>
              <input
                type="text"
                value={form.badge}
                onChange={(e) => setForm((p) => ({ ...p, badge: e.target.value }))}
                placeholder={defaults.badge || 'Pemeliharaan Halaman'}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-teal-400"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1">
                Catatan Footer Halaman
              </label>
              <input
                type="text"
                value={form.footerNote}
                onChange={(e) => setForm((p) => ({ ...p, footerNote: e.target.value }))}
                placeholder={defaults.footerNote || 'Ikuti catatan footer global'}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-teal-400"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1">
                Email Kontak Khusus (Opsional)
              </label>
              <input
                type="email"
                value={form.contactEmail}
                onChange={(e) => setForm((p) => ({ ...p, contactEmail: e.target.value }))}
                placeholder="Ikuti email kontak global"
                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-teal-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">Tema</label>
                <select
                  value={form.theme}
                  onChange={(e) => setForm((p) => ({ ...p, theme: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
                >
                  <option value="">Ikuti Global</option>
                  {MAINTENANCE_THEMES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">Ikon</label>
                <select
                  value={form.iconName}
                  onChange={(e) => setForm((p) => ({ ...p, iconName: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
                >
                  <option value="">Ikuti Global</option>
                  {MAINTENANCE_ICON_OPTIONS.map((ic) => (
                    <option key={ic.id} value={ic.id}>
                      {ic.id}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1">
              Judul Maintenance Khusus
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder={defaults.title || `${item.label} Sedang Dalam Perawatan`}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-teal-400"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1">
              Deskripsi / Informasi Alasan Perawatan
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder={defaults.description || 'Deskripsi khusus halaman ini...'}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-teal-400"
            />
          </div>

          {/* Jadwal Khusus Halaman */}
          <div className="p-4 rounded-2xl bg-slate-950/70 border border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-cyan-300 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                Jadwal Countdown Khusus Halaman (Opsional)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: '+30m', mins: 30 },
                  { label: '+1j', mins: 60 },
                  { label: '+3j', mins: 180 },
                ].map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => applyDurationPreset(p.mins)}
                    className="px-2 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/25 text-cyan-200 text-[11px] cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3 inline mr-0.5" />
                    {p.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, startedAt: '', targetTime: '' }))}
                  className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 text-[11px] cursor-pointer"
                >
                  Ikuti Global
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-gray-400 mb-1">Waktu Mulai</label>
                <input
                  type="datetime-local"
                  value={toLocalDateTimeInput(form.startedAt)}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, startedAt: fromLocalDateTimeInput(e.target.value) }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-gray-400 mb-1">Estimasi Selesai</label>
                <input
                  type="datetime-local"
                  value={toLocalDateTimeInput(form.targetTime)}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, targetTime: fromLocalDateTimeInput(e.target.value) }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
                />
              </div>
            </div>
          </div>

          {/* Checklist Tahapan Khusus Halaman */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-gray-300">
              Checklist Tahapan Khusus Halaman ({form.progressSteps.length})
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newStepLabel}
                onChange={(e) => setNewStepLabel(e.target.value)}
                placeholder="Tambah langkah pengerjaan (klik ikon untuk ubah status)..."
                className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white placeholder-gray-500"
              />
              <button
                type="button"
                onClick={handleAddStep}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/30 text-cyan-200 text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Step
              </button>
            </div>
            {form.progressSteps.length > 0 && (
              <div className="space-y-1.5">
                {form.progressSteps.map((step, idx) => (
                  <div key={step.id || idx} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => cycleStepStatus(idx)}
                      title="Klik untuk ganti status: Menunggu / Proses / Selesai"
                      className="p-1.5 rounded-lg bg-slate-950 border border-white/10 cursor-pointer"
                    >
                      {step.status === 'done' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      ) : step.status === 'active' ? (
                        <CircleDot className="w-3.5 h-3.5 text-amber-300" />
                      ) : (
                        <Circle className="w-3.5 h-3.5 text-gray-400" />
                      )}
                    </button>
                    <input
                      type="text"
                      value={step.label}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          progressSteps: prev.progressSteps.map((s, i) =>
                            i === idx ? { ...s, label: e.target.value } : s
                          ),
                        }))
                      }
                      className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-white/10 text-xs text-white"
                    />
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveFormItem('progressSteps', idx, -1)}
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 disabled:opacity-30 cursor-pointer"
                      aria-label="Naikkan langkah"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === form.progressSteps.length - 1}
                      onClick={() => moveFormItem('progressSteps', idx, 1)}
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 disabled:opacity-30 cursor-pointer"
                      aria-label="Turunkan langkah"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          progressSteps: prev.progressSteps.filter((_, i) => i !== idx),
                        }))
                      }
                      className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Pesan Status Berputar Khusus Halaman */}
          <div className="space-y-2.5">
            <label className="block text-xs font-medium text-gray-300">
              Pesan Status Berputar Khusus Halaman ({form.messages.length} pesan kustom)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newMsg}
                onChange={(e) => setNewMsg(e.target.value)}
                placeholder="Tambah pesan status khusus halaman ini..."
                className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white placeholder-gray-500"
              />
              <button
                type="button"
                onClick={handleAddMessage}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-teal-500/20 hover:bg-teal-500/30 border border-teal-400/30 text-teal-200 text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah
              </button>
            </div>
            {form.messages.length > 0 && (
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {form.messages.map((msg, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={msg}
                      onChange={(e) =>
                        setForm((prev) => {
                          const next = [...prev.messages];
                          next[idx] = e.target.value;
                          return { ...prev, messages: next };
                        })
                      }
                      className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-white/10 text-xs text-white"
                    />
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveFormItem('messages', idx, -1)}
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 disabled:opacity-30 cursor-pointer"
                      aria-label="Naikkan pesan"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === form.messages.length - 1}
                      onClick={() => moveFormItem('messages', idx, 1)}
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 disabled:opacity-30 cursor-pointer"
                      aria-label="Turunkan pesan"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          messages: prev.messages.filter((_, i) => i !== idx),
                        }))
                      }
                      className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Tombol CTA Alternatif Khusus Halaman */}
          <div className="space-y-2.5">
            <label className="block text-xs font-medium text-gray-300 flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5 text-blue-300" />
              Tombol Tautan Alternatif / CTA Khusus Halaman ({form.ctaLinks.length})
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                type="text"
                value={newCta.label}
                onChange={(e) => setNewCta((p) => ({ ...p, label: e.target.value }))}
                placeholder="Label (mis: Portofolio)"
                className="px-3 py-1.5 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
              />
              <input
                type="text"
                value={newCta.url}
                onChange={(e) => setNewCta((p) => ({ ...p, url: e.target.value }))}
                placeholder="URL (/projects atau https://...)"
                className="sm:col-span-2 px-3 py-1.5 rounded-xl bg-slate-950 border border-white/10 text-xs text-white font-mono"
              />
              <div className="flex gap-1.5">
                <select
                  value={newCta.style}
                  onChange={(e) => setNewCta((p) => ({ ...p, style: e.target.value }))}
                  className="flex-1 px-2 py-1.5 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
                >
                  <option value="secondary">Sekunder</option>
                  <option value="accent">Aksen</option>
                </select>
                <button
                  type="button"
                  onClick={handleAddCta}
                  className="px-2.5 py-1.5 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 border border-blue-400/30 text-blue-200 text-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            {form.ctaLinks.length > 0 && (
              <div className="space-y-1.5">
                {form.ctaLinks.map((cta, idx) => (
                  <div
                    key={cta.id || idx}
                    className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-slate-950 border border-white/10 text-xs"
                  >
                    <div className="truncate">
                      <span className="font-semibold text-white">{cta.label}</span>
                      <span className="mx-1.5 text-gray-500">→</span>
                      <span className="font-mono text-cyan-300">{cta.url}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          ctaLinks: prev.ctaLinks.filter((_, i) => i !== idx),
                        }))
                      }
                      className="p-1 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {allEntries.length > 1 && (
            <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-white/10 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-gray-200">
                  Terapkan juga kustomisasi ini ke halaman lain ({extraTargets.length} dipilih)
                </span>
                {extraTargets.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setExtraTargets([])}
                    className="text-[11px] text-gray-400 hover:text-white cursor-pointer"
                  >
                    Reset Pilihan
                  </button>
                )}
              </div>
              <div className="max-h-28 overflow-y-auto flex flex-wrap gap-1.5 pr-1">
                {allEntries
                  .filter((e) => e.key !== item.key)
                  .map((e) => {
                    const checked = extraTargets.includes(e.key);
                    return (
                      <button
                        key={e.key}
                        type="button"
                        onClick={() =>
                          setExtraTargets((prev) =>
                            checked ? prev.filter((k) => k !== e.key) : [...prev, e.key]
                          )
                        }
                        className={`px-2 py-1 rounded-lg text-[11px] font-mono border cursor-pointer ${
                          checked
                            ? 'bg-teal-500/20 border-teal-400/40 text-teal-200'
                            : 'bg-slate-900 border-white/10 text-gray-400 hover:text-gray-200'
                        }`}
                      >
                        {e.key}
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onPreviewPage(item.key, form)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-cyan-200 font-semibold cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              Preview Halaman Ini
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-gray-300 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-teal-500 to-cyan-600 hover:from-teal-400 hover:to-cyan-500 text-slate-950 font-bold text-xs shadow-lg disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Menyimpan...' : 'Simpan Kustomisasi ke DB'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
