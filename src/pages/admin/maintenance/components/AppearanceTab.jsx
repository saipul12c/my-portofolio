import React, { lazy, Suspense, useState } from 'react';
import {
  Save,
  Plus,
  Trash2,
  RotateCcw,
  Clock,
  MessageSquare,
  Type,
  Sparkles,
  Palette,
  ListChecks,
  Link2,
  CheckCircle2,
  CircleDot,
  Circle,
  Wand2,
  ArrowUp,
  ArrowDown,
  Eye,
} from 'lucide-react';
import maintenanceData from '../../../../data/maintenance/maintenanceData.json';
import {
  MAINTENANCE_ICON_OPTIONS,
  MAINTENANCE_MESSAGE_TEMPLATES,
  MAINTENANCE_THEMES,
} from '../../../../config/maintenancePresets';

const Maintenance = lazy(() => import('../../../errors/Maintenance'));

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

export default function AppearanceTab({
  draftConfig,
  setDraftConfig,
  isDirty,
  saving,
  onSaveTextSettings,
  onDiscardDraft,
}) {
  const [newMessage, setNewMessage] = useState('');
  const [messageLang, setMessageLang] = useState('id');
  const [newStepLabel, setNewStepLabel] = useState('');
  const [newCta, setNewCta] = useState({ label: '', url: '', style: 'secondary' });
  const [showSplitPreview, setShowSplitPreview] = useState(false);

  const updateField = (field, value) => {
    setDraftConfig((prev) => ({ ...prev, [field]: value }));
  };

  const applyTemplate = (tpl) => {
    setDraftConfig((prev) => ({
      ...prev,
      theme: tpl.theme,
      iconName: tpl.iconName,
      title: tpl.title,
      description: tpl.description,
      footerNote: tpl.footerNote,
      messages: [...tpl.messages],
      progressSteps: tpl.progressSteps.map((s) => ({ ...s })),
    }));
  };

  const applyDurationPreset = (minutes) => {
    const now = new Date();
    const target = new Date(now.getTime() + minutes * 60 * 1000);
    setDraftConfig((prev) => ({
      ...prev,
      startedAt: now.toISOString(),
      targetTime: target.toISOString(),
    }));
  };

  const clearSchedule = () => {
    setDraftConfig((prev) => ({
      ...prev,
      startedAt: '',
      targetTime: '',
    }));
  };

  // Editor pesan status mendukung dua bahasa: "messages" (utama/ID) dan "messagesEn".
  const messageField = messageLang === 'en' ? 'messagesEn' : 'messages';
  const activeMessages = draftConfig[messageField] || [];

  const handleAddMessage = () => {
    const cleaned = newMessage.trim();
    if (!cleaned) return;
    setDraftConfig((prev) => ({
      ...prev,
      [messageField]: [...(prev[messageField] || []), cleaned],
    }));
    setNewMessage('');
  };

  const handleUpdateMessage = (index, val) => {
    setDraftConfig((prev) => {
      const next = [...(prev[messageField] || [])];
      next[index] = val;
      return { ...prev, [messageField]: next };
    });
  };

  const handleDeleteMessage = (index) => {
    setDraftConfig((prev) => ({
      ...prev,
      [messageField]: (prev[messageField] || []).filter((_, i) => i !== index),
    }));
  };

  const handleResetMessages = () => {
    if (messageLang === 'en') {
      // Salin daftar pesan Indonesia sebagai titik awal terjemahan.
      updateField('messagesEn', [...(draftConfig.messages || [])]);
      return;
    }
    const defaults = Array.isArray(maintenanceData?.messages) ? maintenanceData.messages : [];
    updateField('messages', [...defaults]);
  };

  const handleAddStep = () => {
    const cleaned = newStepLabel.trim();
    if (!cleaned) return;
    setDraftConfig((prev) => ({
      ...prev,
      progressSteps: [
        ...(prev.progressSteps || []),
        { id: `step-${Date.now()}`, label: cleaned, status: 'pending' },
      ],
    }));
    setNewStepLabel('');
  };

  const handleCycleStepStatus = (index) => {
    const order = ['pending', 'active', 'done'];
    setDraftConfig((prev) => ({
      ...prev,
      progressSteps: (prev.progressSteps || []).map((step, i) =>
        i === index
          ? { ...step, status: order[(order.indexOf(step.status) + 1) % order.length] }
          : step
      ),
    }));
  };

  const handleDeleteStep = (index) => {
    setDraftConfig((prev) => ({
      ...prev,
      progressSteps: (prev.progressSteps || []).filter((_, i) => i !== index),
    }));
  };

  const handleAddCta = () => {
    const label = newCta.label.trim();
    const url = newCta.url.trim();
    if (!label || !url) return;
    setDraftConfig((prev) => ({
      ...prev,
      ctaLinks: [
        ...(prev.ctaLinks || []),
        { id: `cta-${Date.now()}`, label, url, style: newCta.style },
      ],
    }));
    setNewCta({ label: '', url: '', style: 'secondary' });
  };

  const handleDeleteCta = (index) => {
    setDraftConfig((prev) => ({
      ...prev,
      ctaLinks: (prev.ctaLinks || []).filter((_, i) => i !== index),
    }));
  };

  const moveDraftArrayItem = (field, index, direction) => {
    setDraftConfig((prev) => {
      const list = Array.isArray(prev[field]) ? [...prev[field]] : [];
      const targetIdx = index + direction;
      if (targetIdx < 0 || targetIdx >= list.length) return prev;
      const [moved] = list.splice(index, 1);
      list.splice(targetIdx, 0, moved);
      return { ...prev, [field]: list };
    });
  };

  return (
    <div className={showSplitPreview ? 'grid grid-cols-1 xl:grid-cols-12 gap-6 items-start' : ''}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSaveTextSettings();
        }}
        className={`space-y-6 ${showSplitPreview ? 'xl:col-span-7' : ''}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-slate-900/80 border border-white/10 text-xs">
          <span className="text-gray-300">
            Ingin melihat perubahan secara langsung saat mengedit?
          </span>
          <button
            type="button"
            onClick={() => setShowSplitPreview((p) => !p)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-semibold border cursor-pointer transition-colors ${
              showSplitPreview
                ? 'bg-teal-500 text-slate-950 border-teal-400'
                : 'bg-white/5 hover:bg-white/10 text-teal-200 border-white/10'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{showSplitPreview ? 'Tutup Split-View Preview' : 'Buka Split-View Live Preview'}</span>
          </button>
        </div>
      {isDirty && (
        <div className="p-4 rounded-2xl bg-amber-500/15 border border-amber-400/40 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-100">
          <span>
            Ada perubahan tampilan/teks yang belum disimpan. Perubahan realtime tidak akan menimpa draft Anda selama belum disimpan.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onDiscardDraft}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Draft
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Simpan Perubahan
            </button>
          </div>
        </div>
      )}

      {/* Template Cepat */}
      <div className="bg-slate-900/80 border border-white/10 rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-500/15 text-indigo-300">
            <Wand2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Template Cepat Berdasarkan Skenario</h3>
            <p className="text-xs text-gray-400">
              Terapkan judul, deskripsi, tema warna, ikon, pesan berputar, dan checklist langkah sekaligus.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {MAINTENANCE_MESSAGE_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => applyTemplate(tpl)}
              className="p-3.5 rounded-2xl bg-slate-950/70 hover:bg-slate-950 border border-white/10 hover:border-teal-400/40 text-left transition-all cursor-pointer space-y-1"
            >
              <p className="text-xs font-bold text-white">{tpl.label}</p>
              <p className="text-[11px] text-gray-400 line-clamp-2">{tpl.description}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Tema & Ikon Visual */}
      <div className="bg-slate-900/80 border border-white/10 rounded-3xl p-6 space-y-5">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-cyan-500/15 text-cyan-300">
            <Palette className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Tema Visual & Ikon Layar Maintenance</h3>
            <p className="text-xs text-gray-400">
              Sesuaikan palet warna aksen dan ikon utama pada halaman Maintenance.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {MAINTENANCE_THEMES.map((t) => {
            const active = (draftConfig.theme || 'teal') === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => updateField('theme', t.id)}
                className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                  active
                    ? 'bg-white/10 border-teal-400 shadow-md'
                    : 'bg-slate-950/70 border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0"
                    style={{ backgroundColor: t.accentColor }}
                  />
                  <span className="text-xs font-bold text-white">{t.label}</span>
                </div>
                <p className="text-[11px] text-gray-400 mt-1">{t.description}</p>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1.5">Ikon Utama Halaman</label>
            <select
              value={draftConfig.iconName || 'Wrench'}
              onChange={(e) => updateField('iconName', e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-sm text-white focus:outline-none focus:border-teal-400"
            >
              {MAINTENANCE_ICON_OPTIONS.map((ic) => (
                <option key={ic.id} value={ic.id}>
                  {ic.label} ({ic.id})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-950/70 border border-white/10 cursor-pointer">
              <span className="text-xs text-gray-200 font-medium">Tampilkan Badge</span>
              <input
                type="checkbox"
                checked={draftConfig.showBadge !== false}
                onChange={(e) => updateField('showBadge', e.target.checked)}
                className="w-4 h-4 accent-teal-400"
              />
            </label>
            <label className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-950/70 border border-white/10 cursor-pointer">
              <span className="text-xs text-gray-200 font-medium">Efek Latar Berdenyut</span>
              <input
                type="checkbox"
                checked={draftConfig.showAnimatedBg !== false}
                onChange={(e) => updateField('showAnimatedBg', e.target.checked)}
                className="w-4 h-4 accent-teal-400"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Konten Utama */}
      <div className="bg-slate-900/80 border border-white/10 rounded-3xl p-6 space-y-5">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-teal-500/10 text-teal-300">
            <Type className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Teks & Informasi Halaman Maintenance</h3>
            <p className="text-xs text-gray-400">
              Ubah judul, deskripsi, catatan footer, dan email kontak yang tampil ke pengunjung.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-gray-300 mb-1.5">Judul Utama</label>
            <input
              type="text"
              value={draftConfig.title}
              onChange={(e) => updateField('title', e.target.value)}
              required
              className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-sm text-white focus:outline-none focus:border-teal-400"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-gray-300 mb-1.5">Deskripsi Umum</label>
            <textarea
              rows={3}
              value={draftConfig.description}
              onChange={(e) => updateField('description', e.target.value)}
              required
              className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-sm text-white focus:outline-none focus:border-teal-400"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1.5">Catatan Bawah (Footer)</label>
            <input
              type="text"
              value={draftConfig.footerNote}
              onChange={(e) => updateField('footerNote', e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-sm text-white focus:outline-none focus:border-teal-400"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1.5">
              Email Kontak Darurat (Opsional)
            </label>
            <input
              type="email"
              value={draftConfig.contactEmail}
              onChange={(e) => updateField('contactEmail', e.target.value)}
              placeholder="admin@domain.com"
              className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-sm text-white focus:outline-none focus:border-teal-400"
            />
          </div>
        </div>

        {/* Dukungan Multi-Bahasa (ID / EN) */}
        <div className="pt-4 border-t border-white/10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-xs font-bold text-cyan-300">Dukungan Multi-Bahasa (Indonesia / English)</h4>
              <p className="text-[11px] text-gray-400">
                Pilih bahasa default layar Maintenance atau gunakan deteksi otomatis browser pengunjung.
              </p>
            </div>
            <select
              value={draftConfig.languageMode || 'id'}
              onChange={(e) => updateField('languageMode', e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
            >
              <option value="id">Bahasa Indonesia (Default)</option>
              <option value="en">English Only</option>
              <option value="auto">Otomatis Sesuai Browser</option>
            </select>
          </div>

          {(draftConfig.languageMode === 'en' || draftConfig.languageMode === 'auto') && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-950/70 border border-cyan-500/20">
              <div className="md:col-span-2">
                <label className="block text-[11px] text-gray-300 mb-1">English Title</label>
                <input
                  type="text"
                  value={draftConfig.titleEn || ''}
                  onChange={(e) => updateField('titleEn', e.target.value)}
                  placeholder="Site Under Maintenance"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] text-gray-300 mb-1">English Description</label>
                <textarea
                  rows={2}
                  value={draftConfig.descriptionEn || ''}
                  onChange={(e) => updateField('descriptionEn', e.target.value)}
                  placeholder="We are upgrading our system..."
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] text-gray-300 mb-1">English Footer Note</label>
                <input
                  type="text"
                  value={draftConfig.footerNoteEn || ''}
                  onChange={(e) => updateField('footerNoteEn', e.target.value)}
                  placeholder="We will be back shortly."
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white"
                />
              </div>
            </div>
          )}
        </div>

        {/* Toggle Elemen Tampilan */}
        <div className="pt-3 border-t border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { key: 'showProgressBar', label: 'Tampilkan Progress Bar' },
            { key: 'showCountdown', label: 'Tampilkan Countdown Waktu' },
            { key: 'showHomeButton', label: 'Tombol Kembali ke Beranda' },
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-950/70 border border-white/10 cursor-pointer"
            >
              <span className="text-xs text-gray-200 font-medium">{item.label}</span>
              <input
                type="checkbox"
                checked={Boolean(draftConfig[item.key])}
                onChange={(e) => updateField(item.key, e.target.checked)}
                className="w-4 h-4 accent-teal-400"
              />
            </label>
          ))}
        </div>
      </div>

      {/* Checklist Tahapan Pengerjaan */}
      <div className="bg-slate-900/80 border border-white/10 rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-300">
            <ListChecks className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">
              Checklist Tahapan Pengerjaan ({(draftConfig.progressSteps || []).length})
            </h3>
            <p className="text-xs text-gray-400">
              Klik ikon status di kiri tiap langkah untuk mengganti antara Menunggu, Sedang Proses, dan Selesai.
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={newStepLabel}
            onChange={(e) => setNewStepLabel(e.target.value)}
            placeholder="Tambah tahapan (misal: Migrasi indeks tabel blog_posts)..."
            className="flex-1 px-4 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-sm text-white placeholder-gray-500"
          />
          <button
            type="button"
            onClick={handleAddStep}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 text-emerald-200 text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Step</span>
          </button>
        </div>

        {(draftConfig.progressSteps || []).length > 0 && (
          <div className="space-y-2">
            {(draftConfig.progressSteps || []).map((step, idx) => (
              <div key={step.id || idx} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCycleStepStatus(idx)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-slate-950 border border-white/10 text-[11px] font-medium cursor-pointer shrink-0"
                  title="Klik untuk ubah status"
                >
                  {step.status === 'done' ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-300">Selesai</span>
                    </>
                  ) : step.status === 'active' ? (
                    <>
                      <CircleDot className="w-3.5 h-3.5 text-amber-300" />
                      <span className="text-amber-200">Proses</span>
                    </>
                  ) : (
                    <>
                      <Circle className="w-3.5 h-3.5 text-gray-400" />
                      <span className="text-gray-400">Antre</span>
                    </>
                  )}
                </button>
                <input
                  type="text"
                  value={step.label}
                  onChange={(e) =>
                    setDraftConfig((prev) => ({
                      ...prev,
                      progressSteps: (prev.progressSteps || []).map((s, i) =>
                        i === idx ? { ...s, label: e.target.value } : s
                      ),
                    }))
                  }
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
                />
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveDraftArrayItem('progressSteps', idx, -1)}
                  className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 border border-white/10 disabled:opacity-30 cursor-pointer"
                  aria-label="Naikkan langkah"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === (draftConfig.progressSteps || []).length - 1}
                  onClick={() => moveDraftArrayItem('progressSteps', idx, 1)}
                  className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 border border-white/10 disabled:opacity-30 cursor-pointer"
                  aria-label="Turunkan langkah"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteStep(idx)}
                  className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Tombol CTA Alternatif */}
      <div className="bg-slate-900/80 border border-white/10 rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-300">
            <Link2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">
              Tombol Tautan Alternatif / CTA ({(draftConfig.ctaLinks || []).length})
            </h3>
            <p className="text-xs text-gray-400">
              Tambahkan tombol link eksternal atau rute yang masih aktif (mis. GitHub, WhatsApp, atau /projects).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <input
            type="text"
            value={newCta.label}
            onChange={(e) => setNewCta((p) => ({ ...p, label: e.target.value }))}
            placeholder="Label Tombol (mis: GitHub)"
            className="px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
          />
          <input
            type="text"
            value={newCta.url}
            onChange={(e) => setNewCta((p) => ({ ...p, url: e.target.value }))}
            placeholder="URL (https://... atau /about)"
            className="sm:col-span-2 px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white font-mono"
          />
          <div className="flex gap-2">
            <select
              value={newCta.style}
              onChange={(e) => setNewCta((p) => ({ ...p, style: e.target.value }))}
              className="flex-1 px-2.5 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
            >
              <option value="secondary">Sekunder</option>
              <option value="accent">Aksen Cyan</option>
            </select>
            <button
              type="button"
              onClick={handleAddCta}
              className="px-3 py-2 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 border border-blue-400/30 text-blue-200 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {(draftConfig.ctaLinks || []).length > 0 && (
          <div className="space-y-2">
            {(draftConfig.ctaLinks || []).map((cta, idx) => (
              <div
                key={cta.id || idx}
                className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-950/70 border border-white/10 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-bold text-white">{cta.label}</span>
                  <span className="mx-2 text-gray-500">→</span>
                  <span className="font-mono text-cyan-300 break-all">{cta.url}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteCta(idx)}
                  className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Jadwal & Countdown */}
      <div className="bg-slate-900/80 border border-white/10 rounded-3xl p-6 space-y-5">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-300">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Jadwal & Estimasi Selesai (Countdown)</h3>
            <p className="text-xs text-gray-400">
              Atur waktu mulai dan target selesai agar progress bar & hitung mundur berjalan otomatis.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { label: '+15 Menit', mins: 15 },
            { label: '+30 Menit', mins: 30 },
            { label: '+1 Jam', mins: 60 },
            { label: '+2 Jam', mins: 120 },
            { label: '+6 Jam', mins: 360 },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => applyDurationPreset(preset.mins)}
              className="px-3 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/30 text-cyan-200 text-xs font-semibold cursor-pointer"
            >
              <Sparkles className="w-3 h-3 inline mr-1" />
              {preset.label}
            </button>
          ))}
          <button
            type="button"
            onClick={clearSchedule}
            className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 text-xs cursor-pointer"
          >
            Kosongkan Estimasi
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1.5">Waktu Mulai</label>
            <input
              type="datetime-local"
              value={toLocalDateTimeInput(draftConfig.startedAt)}
              onChange={(e) => updateField('startedAt', fromLocalDateTimeInput(e.target.value))}
              className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-sm text-white focus:outline-none focus:border-teal-400"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1.5">
              Target Estimasi Selesai
            </label>
            <input
              type="datetime-local"
              value={toLocalDateTimeInput(draftConfig.targetTime)}
              onChange={(e) => updateField('targetTime', fromLocalDateTimeInput(e.target.value))}
              className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-sm text-white focus:outline-none focus:border-teal-400"
            />
          </div>
        </div>
      </div>

      {/* Pesan Status Berputar */}
      <div className="bg-slate-900/80 border border-white/10 rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-300">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                Pesan Status Berputar ({activeMessages.length})
              </h3>
              <p className="text-xs text-gray-400">
                Pesan yang berganti otomatis setiap 5 detik di halaman Maintenance
                ({messageLang === 'en' ? 'versi Inggris' : 'versi utama/Indonesia'}).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-950 border border-white/10 p-1">
              {[
                { id: 'id', label: 'ID' },
                { id: 'en', label: 'EN' },
              ].map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => {
                    setMessageLang(lang.id);
                    setNewMessage('');
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase cursor-pointer transition-colors ${
                    messageLang === lang.id
                      ? 'bg-teal-500 text-slate-950'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleResetMessages}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-300 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{messageLang === 'en' ? 'Salin dari ID' : 'Reset Default JSON'}</span>
            </button>
          </div>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder={
              messageLang === 'en'
                ? 'Add a new English status message...'
                : 'Tambah pesan status baru...'
            }
            className="flex-1 px-4 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-teal-400"
          />
          <button
            type="button"
            onClick={handleAddMessage}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-500/20 hover:bg-teal-500/30 border border-teal-400/30 text-teal-200 text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah</span>
          </button>
        </div>

        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {activeMessages.map((msg, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <span className="text-[11px] font-mono text-gray-500 w-6 text-right">{idx + 1}.</span>
              <input
                type="text"
                value={msg}
                onChange={(e) => handleUpdateMessage(idx, e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white focus:outline-none focus:border-teal-400"
              />
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => moveDraftArrayItem(messageField, idx, -1)}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 border border-white/10 disabled:opacity-30 cursor-pointer"
                aria-label="Naikkan pesan"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={idx === activeMessages.length - 1}
                onClick={() => moveDraftArrayItem(messageField, idx, 1)}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 border border-white/10 disabled:opacity-30 cursor-pointer"
                aria-label="Turunkan pesan"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleDeleteMessage(idx)}
                className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 cursor-pointer"
                aria-label="Hapus pesan"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-teal-500 to-cyan-600 hover:from-teal-400 hover:to-cyan-500 text-slate-950 font-bold text-sm shadow-lg shadow-teal-500/20 disabled:opacity-50 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Menyimpan ke Database...' : 'Simpan Pengaturan Tampilan ke Database'}</span>
        </button>
      </div>
      </form>

      {showSplitPreview && (
        <div className="xl:col-span-5 xl:sticky xl:top-28 rounded-3xl border border-white/10 bg-slate-900/80 overflow-hidden shadow-2xl">
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between text-xs">
            <span className="font-bold text-teal-300 flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5" />
              Live Split-View Preview (Global)
            </span>
            <span className="text-[11px] text-gray-400">Otomatis mengikuti draft</span>
          </div>
          <div className="max-h-[75vh] overflow-y-auto">
            <Suspense
              fallback={
                <div className="h-64 flex items-center justify-center">
                  <div className="w-7 h-7 border-4 border-teal-500/30 border-t-teal-400 rounded-full animate-spin" />
                </div>
              }
            >
              <Maintenance
                isPreview
                previewConfig={{ ...draftConfig, globalEnabled: true }}
                scope="global"
              />
            </Suspense>
          </div>
        </div>
      )}
    </div>
  );
}
