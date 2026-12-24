import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { X, Send, MessageSquare } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../../lib/supabaseClient';

/**
 * Panel thread: pesan induk + balasan yang reply_to-nya menunjuk ke induk.
 * Balasan diambil dari DB (filter JSONB reply_to->>id) dengan fallback ke
 * pesan yang sudah termuat di state utama bila query server gagal/kosong.
 */
export const ThreadModal = ({ parent, currentUser, loadedMessages = [], onClose, onSendReply }) => {
  const [replies, setReplies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const local = loadedMessages.filter((m) => String(m.reply_to?.id) === String(parent?.id));
      let rows = local;
      if (isSupabaseConfigured && supabase && parent?.id) {
        const { data, error } = await supabase
          .from('messages')
          .select('*')
          .eq('reply_to->>id', String(parent.id))
          .order('timestamp', { ascending: true })
          .limit(100);
        if (!error && Array.isArray(data) && data.length > 0) rows = data;
      }
      if (!active) return;
      rows = [...rows].sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
      setReplies(rows);
      setLoading(false);
    })();
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parent?.id]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [replies.length]);

  if (!parent) return null;

  const handleSend = async (e) => {
    e.preventDefault();
    const content = text.trim();
    if (!content || sending || !currentUser) return;
    setSending(true);
    const saved = await onSendReply?.(parent, content);
    setSending(false);
    if (saved) {
      setText('');
      setReplies((prev) => (prev.some((m) => m.id === saved.id) ? prev : [...prev, saved]));
    }
  };

  const Bubble = ({ msg, isParent = false }) => (
    <div className={`rounded-2xl px-3.5 py-2.5 text-sm ${isParent ? 'bg-[var(--theme-accent-soft)] border border-[var(--theme-border)]' : 'bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)]'}`}>
      <p className="text-xs font-bold text-[var(--theme-accent-text)]">
        {msg.username}
        <span className="ml-2 font-medium text-[var(--theme-text-muted)]">
          {new Date(msg.created_at || msg.timestamp).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
        </span>
      </p>
      <p className="mt-1 leading-relaxed break-words whitespace-pre-wrap">{msg.content}</p>
      {msg.media_url && /^https?:\/\//i.test(msg.media_url) && (
        <a href={msg.media_url} target="_blank" rel="noopener noreferrer" className="mt-1.5 inline-block text-xs font-semibold text-[var(--theme-accent-text)] underline underline-offset-2">
          Lampiran
        </a>
      )}
    </div>
  );

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[var(--theme-overlay)]"
      role="dialog"
      aria-modal="true"
      aria-label="Thread percakapan"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.96, y: 12 }}
        animate={{ scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[85dvh] flex flex-col rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-2xl"
      >
        <div className="flex items-center gap-2 px-5 py-3.5 border-b border-[var(--theme-border)]">
          <MessageSquare className="w-4 h-4 text-[var(--theme-accent-text)]" aria-hidden="true" />
          <h2 className="text-sm font-bold flex-1">Thread</h2>
          <button type="button" onClick={onClose} aria-label="Tutup thread" className="p-1.5 rounded-lg hover:bg-[var(--theme-surface-hover)]">
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div ref={scrollRef} className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-2.5 min-h-0">
          <Bubble msg={parent} isParent />
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--theme-text-muted)] pt-1">
            {replies.length} balasan
          </p>
          {loading ? (
            <p className="text-xs text-[var(--theme-text-muted)] py-6 text-center">Memuat balasan…</p>
          ) : replies.length === 0 ? (
            <p className="text-xs text-[var(--theme-text-muted)] py-6 text-center">Belum ada balasan. Jadilah yang pertama.</p>
          ) : (
            replies.map((msg) => <Bubble key={msg.id || msg.correlation_id} msg={msg} />)
          )}
        </div>

        {currentUser ? (
          <form onSubmit={handleSend} className="p-3 border-t border-[var(--theme-border)] flex items-end gap-2">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Balas thread ini…"
              maxLength={1000}
              aria-label="Isi balasan thread"
              className="flex-1 min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] text-sm focus:outline-none focus:border-[var(--theme-accent)]"
            />
            <button
              type="submit"
              disabled={sending || !text.trim()}
              aria-label="Kirim balasan"
              className="w-11 h-11 shrink-0 rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-white flex items-center justify-center disabled:opacity-50"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        ) : (
          <p className="p-4 border-t border-[var(--theme-border)] text-xs text-[var(--theme-text-muted)] text-center">Masuk untuk membalas thread.</p>
        )}
      </motion.div>
    </motion.div>
  );
};
