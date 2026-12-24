import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { X, History } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../../lib/supabaseClient';

export const MessageEditHistoryModal = ({ message, onClose }) => {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      if (!isSupabaseConfigured || !supabase || !message?.id) {
        if (active) { setLoading(false); setError('Riwayat edit tidak tersedia.'); }
        return;
      }
      const { data, error: fetchErr } = await supabase
        .from('message_edit_history')
        .select('*')
        .eq('message_id', message.id)
        .order('created_at', { ascending: false })
        .limit(20);
      if (!active) return;
      if (fetchErr) {
        setError('Tabel riwayat edit belum tersedia. Jalankan SQL Live Discussion terbaru.');
      } else {
        setHistory(data || []);
      }
      setLoading(false);
    })();
    return () => { active = false; };
  }, [message?.id]);

  if (!message) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[var(--theme-overlay)]"
      role="dialog"
      aria-modal="true"
      aria-label="Riwayat edit pesan"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.96, y: 12 }}
        animate={{ scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[80dvh] flex flex-col rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-2xl"
      >
        <div className="flex items-center gap-2 px-5 py-3.5 border-b border-[var(--theme-border)]">
          <History className="w-4 h-4 text-[var(--theme-accent-text)]" aria-hidden="true" />
          <h2 className="text-sm font-bold flex-1">Riwayat Edit</h2>
          <button type="button" onClick={onClose} aria-label="Tutup riwayat edit" className="p-1.5 rounded-lg hover:bg-[var(--theme-surface-hover)]">
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <div className="px-5 py-3 border-b border-[var(--theme-border)]">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--theme-text-muted)]">Versi sekarang</p>
          <p className="text-sm mt-1 whitespace-pre-wrap break-words">{message.content}</p>
        </div>
        <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-3 min-h-0">
          {loading ? (
            <p className="text-xs text-[var(--theme-text-muted)] text-center py-8">Memuat riwayat…</p>
          ) : error ? (
            <p className="text-xs text-[var(--theme-danger)] text-center py-8">{error}</p>
          ) : history.length === 0 ? (
            <p className="text-xs text-[var(--theme-text-muted)] text-center py-8">
              Belum ada versi sebelumnya yang tercatat (riwayat hanya direkam untuk edit setelah fitur ini aktif).
            </p>
          ) : (
            history.map((h) => (
              <div key={h.id} className="rounded-xl bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] px-3.5 py-2.5">
                <p className="text-[11px] font-semibold text-[var(--theme-text-muted)]">
                  {new Date(h.created_at).toLocaleString('id-ID')}
                </p>
                <p className="text-sm mt-1 whitespace-pre-wrap break-words line-through opacity-80">{h.old_content}</p>
              </div>
            ))
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};
