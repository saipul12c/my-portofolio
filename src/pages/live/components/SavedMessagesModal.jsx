import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { X, Bookmark } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../../lib/supabaseClient';

export const SavedMessagesModal = ({ currentUser, onClose, onJumpToMessage, onUnsave }) => {
  const [saved, setSaved] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      if (!currentUser?.id || !isSupabaseConfigured || !supabase) {
        if (active) setLoading(false);
        return;
      }
      const { data, error: fetchErr } = await supabase
        .from('saved_messages')
        .select('id, created_at, message:messages(*)')
        .eq('user_id', currentUser.id)
        .order('created_at', { ascending: false })
        .limit(100);
      if (!active) return;
      if (fetchErr) {
        setError('Pesan tersimpan belum tersedia. Jalankan SQL Live Discussion terbaru.');
      } else {
        setSaved((data || []).filter((row) => row.message));
      }
      setLoading(false);
    })();
    return () => { active = false; };
  }, [currentUser?.id]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[var(--theme-overlay)]"
      role="dialog"
      aria-modal="true"
      aria-label="Pesan tersimpan"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.96, y: 12 }}
        animate={{ scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[85dvh] flex flex-col rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-2xl"
      >
        <div className="flex items-center gap-2 px-5 py-3.5 border-b border-[var(--theme-border)]">
          <Bookmark className="w-4 h-4 text-[var(--theme-accent-text)]" aria-hidden="true" />
          <h2 className="text-sm font-bold flex-1">Pesan Tersimpan</h2>
          <button type="button" onClick={onClose} aria-label="Tutup pesan tersimpan" className="p-1.5 rounded-lg hover:bg-[var(--theme-surface-hover)]">
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-2 min-h-0">
          {loading ? (
            <p className="text-xs text-[var(--theme-text-muted)] text-center py-10">Memuat…</p>
          ) : error ? (
            <p className="text-xs text-[var(--theme-danger)] text-center py-10">{error}</p>
          ) : saved.length === 0 ? (
            <p className="text-xs text-[var(--theme-text-muted)] text-center py-10">Belum ada pesan tersimpan. Tandai pesan dengan ikon bookmark.</p>
          ) : (
            saved.map((row) => {
              const msg = row.message;
              return (
                <div key={row.id} className="flex items-start gap-2 rounded-xl bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] px-3.5 py-2.5">
                  <button
                    type="button"
                    className="flex-1 min-w-0 text-left"
                    onClick={() => { onJumpToMessage?.(msg.id, msg); onClose(); }}
                  >
                    <p className="text-xs font-bold text-[var(--theme-accent-text)]">
                      {msg.username} <span className="font-medium text-[var(--theme-text-muted)]">#{msg.channel || 'umum'} · {new Date(msg.created_at || msg.timestamp).toLocaleString('id-ID')}</span>
                    </p>
                    <p className="text-sm mt-0.5 line-clamp-2 break-words">{msg.content || (msg.media_url ? 'Lampiran' : '')}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => { onUnsave?.(msg); setSaved((prev) => prev.filter((r) => r.id !== row.id)); }}
                    aria-label="Hapus dari tersimpan"
                    className="shrink-0 p-1.5 rounded-lg text-[var(--theme-text-muted)] hover:text-[var(--theme-danger)]"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};
