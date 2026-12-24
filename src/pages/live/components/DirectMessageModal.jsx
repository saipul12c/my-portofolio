import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { X, Send, ShieldAlert } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../../lib/supabaseClient';

/**
 * Chat privat 1-lawan-1 berbasis tabel live_direct_messages.
 * Memuat percakapan dua arah, berlangganan insert masuk secara realtime,
 * dan menandai pesan masuk sebagai terbaca saat percakapan dibuka.
 */
export const DirectMessageModal = ({ currentUser, targetUser, canInitiateDm = true, onClose }) => {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const scrollRef = useRef(null);

  const myId = currentUser?.id;
  const targetId = targetUser?.id;

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    if (!myId || !targetId || !isSupabaseConfigured || !supabase) return undefined;
    let active = true;

    const markIncomingRead = async () => {
      await supabase
        .from('live_direct_messages')
        .update({ is_read: true })
        .eq('sender_id', targetId)
        .eq('recipient_id', myId)
        .eq('is_read', false);
    };

    (async () => {
      const { data, error: fetchErr } = await supabase
        .from('live_direct_messages')
        .select('*')
        .or(`and(sender_id.eq.${myId},recipient_id.eq.${targetId}),and(sender_id.eq.${targetId},recipient_id.eq.${myId})`)
        .order('created_at', { ascending: true })
        .limit(100);
      if (!active) return;
      if (fetchErr) {
        setError('Fitur DM belum aktif. Jalankan SQL Live Discussion terbaru di Supabase.');
      } else {
        setMessages(data || []);
        markIncomingRead().catch(() => {});
      }
      setLoading(false);
    })();

    const channel = supabase
      .channel(`live-dm-${myId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'live_direct_messages', filter: `recipient_id=eq.${myId}` },
        (payload) => {
          const incoming = payload.new;
          if (!incoming || String(incoming.sender_id) !== String(targetId)) return;
          setMessages((prev) => (prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]));
          markIncomingRead().catch(() => {});
        }
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [myId, targetId]);

  if (!targetUser) return null;

  const handleSend = async (e) => {
    e.preventDefault();
    const content = text.trim();
    if (!content || sending || !myId) return;
    setSending(true);
    setError('');
    const tempId = `temp-dm-${Date.now()}`;
    const optimistic = {
      id: tempId,
      sender_id: myId,
      recipient_id: targetId,
      content,
      media_url: null,
      is_read: false,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);
    setText('');
    const { data, error: sendErr } = await supabase
      .from('live_direct_messages')
      .insert({ sender_id: myId, recipient_id: targetId, content })
      .select()
      .maybeSingle();
    setSending(false);
    if (sendErr) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setText(content);
      setError('Gagal mengirim DM. Coba lagi.');
      return;
    }
    if (data) {
      setMessages((prev) => prev.map((m) => (m.id === tempId ? data : m)));
    }
  };

  const targetName = targetUser.nama || targetUser.username || 'Anggota';
  const canSend = canInitiateDm || messages.length > 0;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[var(--theme-overlay)]"
      role="dialog"
      aria-modal="true"
      aria-label={`DM dengan ${targetName}`}
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.96, y: 12 }}
        animate={{ scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[85dvh] flex flex-col rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-2xl"
      >
        <div className="flex items-center gap-2.5 px-5 py-3.5 border-b border-[var(--theme-border)]">
          {targetUser.avatar_url || targetUser.avatarUrl ? (
            <img src={targetUser.avatar_url || targetUser.avatarUrl} alt="" className="w-8 h-8 rounded-full object-cover" />
          ) : (
            <span className="w-8 h-8 rounded-full bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] flex items-center justify-center text-xs font-bold">
              {targetName?.[0]?.toUpperCase()}
            </span>
          )}
          <div className="flex-1 min-w-0">
            <h2 className="text-sm font-bold truncate">{targetName}</h2>
            <p className="text-[11px] text-[var(--theme-text-muted)]">Pesan langsung</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup DM" className="p-1.5 rounded-lg hover:bg-[var(--theme-surface-hover)]">
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {error && (
          <div className="mx-4 mt-3 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-600 dark:text-amber-300">
            <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div ref={scrollRef} className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-2 min-h-[220px]">
          {loading ? (
            <p className="text-xs text-[var(--theme-text-muted)] text-center py-10">Memuat percakapan…</p>
          ) : messages.length === 0 ? (
            <p className="text-xs text-[var(--theme-text-muted)] text-center py-10">Belum ada pesan. Sapa {targetName}!</p>
          ) : (
            messages.map((msg) => {
              const mine = String(msg.sender_id) === String(myId);
              return (
                <div key={msg.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm ${mine ? 'bg-[var(--theme-accent)] text-white rounded-br-sm' : 'bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] rounded-bl-sm'}`}>
                    <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                    <p className={`text-[10px] mt-1 ${mine ? 'text-white/70' : 'text-[var(--theme-text-muted)]'}`}>
                      {new Date(msg.created_at).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      {mine ? ` · ${msg.is_read ? 'Dibaca' : 'Terkirim'}` : ''}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {!loading && !canSend && (
          <p className="mx-4 mt-3 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface-elevated)] px-3 py-2.5 text-xs text-[var(--theme-text-muted)]">
            Akun baru belum bisa memulai DM ke pengguna yang belum pernah menghubunginya. Kamu bisa membalas setelah mereka mengirim pesan lebih dulu.
          </p>
        )}
        <form onSubmit={handleSend} className="p-3 border-t border-[var(--theme-border)] flex items-end gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={!canSend}
            placeholder={`Kirim pesan ke ${targetName}…`}
            maxLength={3000}
            aria-label="Isi pesan langsung"
            className="flex-1 min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] text-sm focus:outline-none focus:border-[var(--theme-accent)]"
          />
          <button
            type="submit"
            disabled={sending || !text.trim() || !canSend}
            aria-label="Kirim DM"
            className="w-11 h-11 shrink-0 rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-white flex items-center justify-center disabled:opacity-50"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
      </motion.div>
    </motion.div>
  );
};
