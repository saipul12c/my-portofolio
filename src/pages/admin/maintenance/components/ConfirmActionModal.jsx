import React, { useEffect, useState } from 'react';
import { AlertTriangle, ShieldAlert, CheckCircle2, Info, X } from 'lucide-react';

export default function ConfirmActionModal({
  open,
  title,
  message,
  details = [],
  severity = 'warning', // 'warning' | 'danger' | 'success' | 'info'
  confirmLabel = 'Ya, Lanjutkan',
  cancelLabel = 'Batal',
  requireKeyword = '',
  reasonConfig = null,
  loading = false,
  onConfirm,
  onCancel,
}) {
  const [typed, setTyped] = useState('');
  const [reasonText, setReasonText] = useState('');

  useEffect(() => {
    if (open) {
      setTyped('');
      setReasonText(reasonConfig?.defaultValue || '');
    }
  }, [open, reasonConfig?.defaultValue]);

  if (!open) return null;

  const isKeywordValid = !requireKeyword || typed.trim().toUpperCase() === requireKeyword.toUpperCase();
  const isReasonValid = !reasonConfig?.required || Boolean(reasonText.trim());

  const styles = {
    danger: {
      icon: ShieldAlert,
      ring: 'border-rose-500/40',
      iconWrap: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
      btn: 'bg-rose-500 hover:bg-rose-400 text-white',
    },
    warning: {
      icon: AlertTriangle,
      ring: 'border-amber-500/40',
      iconWrap: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
      btn: 'bg-amber-500 hover:bg-amber-400 text-slate-950',
    },
    success: {
      icon: CheckCircle2,
      ring: 'border-emerald-500/40',
      iconWrap: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      btn: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950',
    },
    info: {
      icon: Info,
      ring: 'border-cyan-500/40',
      iconWrap: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
      btn: 'bg-cyan-500 hover:bg-cyan-400 text-slate-950',
    },
  }[severity] || {
    icon: AlertTriangle,
    ring: 'border-amber-500/40',
    iconWrap: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    btn: 'bg-amber-500 hover:bg-amber-400 text-slate-950',
  };

  const Icon = styles.icon;

  return (
    <div className="fixed inset-0 z-[70] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className={`w-full max-w-md bg-slate-900 border ${styles.ring} rounded-3xl shadow-2xl overflow-hidden`}>
        <div className="p-5 border-b border-white/10 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${styles.iconWrap}`}>
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">{title}</h3>
              <p className="text-xs text-gray-300 mt-1 leading-relaxed">{message}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {Array.isArray(details) && details.length > 0 && (
            <ul className="space-y-1.5 p-3.5 rounded-2xl bg-slate-950/70 border border-white/10 text-xs text-gray-300 list-disc pl-6">
              {details.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          )}

          {reasonConfig && (
            <div className="space-y-1.5">
              <label className="block text-xs text-gray-300">
                {reasonConfig.label || 'Catatan / Alasan Insiden (Opsional)'}
              </label>
              <textarea
                rows={2}
                value={reasonText}
                onChange={(e) => setReasonText(e.target.value)}
                placeholder={reasonConfig.placeholder || 'Tuliskan alasan singkat (tampil di log & halaman status)...'}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs text-white focus:outline-none focus:border-teal-400"
              />
            </div>
          )}

          {requireKeyword && (
            <div className="space-y-1.5">
              <label className="block text-xs text-gray-300">
                Ketik <span className="font-mono font-bold text-rose-300">{requireKeyword}</span> untuk konfirmasi:
              </label>
              <input
                type="text"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={requireKeyword}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs font-mono text-white focus:outline-none focus:border-rose-400"
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={loading}
              onClick={onCancel}
              className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-gray-300 font-medium cursor-pointer"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              disabled={loading || !isKeywordValid || !isReasonValid}
              onClick={() => onConfirm?.(reasonText.trim())}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold shadow-lg disabled:opacity-40 cursor-pointer transition-colors ${styles.btn}`}
            >
              {loading ? 'Memproses...' : confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
