import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, X, Users, BookOpen, MessageCircle, Lightbulb } from 'lucide-react';
import { summarizeMessages, generateAiSummaryParagraph } from '../utils/saipulRoomIntegration';
import { supabase, isSupabaseConfigured } from '../../../lib/supabaseClient';

export const AISummarizerModal = ({ isOpen, onClose, messages = [], activeChannel = 'umum' }) => {
  const [fetchedMessages, setFetchedMessages] = useState(null);
  const [fetching, setFetching] = useState(false);

  // Ambil riwayat channel dari server (bukan hanya yang termuat di client)
  // agar ringkasan mencakup konteks yang lebih penuh.
  useEffect(() => {
    if (!isOpen) return undefined;
    let active = true;
    setFetchedMessages(null);
    setFetching(true);
    (async () => {
      if (!isSupabaseConfigured || !supabase) {
        if (active) setFetching(false);
        return;
      }
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .eq('channel', activeChannel)
        .order('timestamp', { ascending: false })
        .limit(200);
      if (!active) return;
      if (!error && Array.isArray(data)) {
        setFetchedMessages([...data].reverse());
      } else {
        setFetchedMessages([]);
      }
      setFetching(false);
    })();
    return () => { active = false; };
  }, [isOpen, activeChannel]);

  const effectiveMessages = fetchedMessages && fetchedMessages.length > 0 ? fetchedMessages : messages;

  const summaryData = React.useMemo(() => {
    if (!isOpen || fetching) return null;
    return summarizeMessages(effectiveMessages);
  }, [isOpen, fetching, effectiveMessages]);

  // Paragraf naratif ditulis Saipul AI secara generatif (bukan template),
  // di-stream saat modal dibuka; bagian terstruktur di atas tetap dari
  // summarizeMessages. AbortController membatalkan saat modal ditutup/ganti channel.
  const [narrativeText, setNarrativeText] = useState('');
  const [narrativeWriting, setNarrativeWriting] = useState(false);
  const [narrativeSource, setNarrativeSource] = useState(null);

  useEffect(() => {
    if (!isOpen || fetching || !summaryData) return undefined;
    const controller = new AbortController();
    let active = true;
    setNarrativeText('');
    setNarrativeSource(null);
    setNarrativeWriting(true);
    generateAiSummaryParagraph(effectiveMessages, {
      channel: activeChannel,
      signal: controller.signal,
      summaryData,
      onToken: (text) => { if (active && text) setNarrativeText(text); },
    })
      .then((result) => {
        if (!active) return;
        setNarrativeText(result.text || '');
        setNarrativeSource(result.source || null);
        setNarrativeWriting(false);
      })
      .catch(() => { if (active) setNarrativeWriting(false); });
    return () => {
      active = false;
      controller.abort();
    };
    // summaryData sengaja tidak jadi dependensi: dihitung dari effectiveMessages yang sama.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, fetching, effectiveMessages, activeChannel]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="w-full max-w-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-3xl p-5 sm:p-6 shadow-2xl relative max-h-[85vh] overflow-y-auto custom-scrollbar"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[var(--theme-border)] mb-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-gradient-to-br from-purple-500 to-pink-500 text-white shadow-lg shadow-purple-500/20">
              <Sparkles className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-[var(--theme-text)]">Rangkuman AI Saipul</h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-purple-500/20 text-purple-300">
                  #{activeChannel}
                </span>
              </div>
              <p className="text-xs text-[var(--theme-text-muted)]">
                {fetching ? 'Mengambil riwayat dari server…' : `Dari ${effectiveMessages.length} pesan terakhir`}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-[var(--theme-surface-hover)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        {fetching || !summaryData ? (
          <p className="text-sm text-[var(--theme-text-muted)] text-center py-10">
            Mengambil riwayat #{activeChannel} dari server dan meringkas…
          </p>
        ) : (
        <div className="space-y-4">
          {/* Main Topic Card */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-purple-500/10 via-pink-500/10 to-transparent border border-purple-500/20">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-purple-400 mb-1">
              <Lightbulb className="w-4 h-4" />
              <span>Fokus Topik Utama</span>
            </div>
            <p className="text-sm font-semibold text-[var(--theme-text)]">
              {summaryData.topic}
            </p>
          </div>

          {/* Narrative Paragraph (ditulis Saipul AI, streaming) */}
          <div className="p-4 rounded-2xl bg-[var(--theme-surface-hover)]/60 border border-[var(--theme-border)]">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--theme-text-muted)] mb-2">
              <BookOpen className="w-3.5 h-3.5" />
              <span>Ringkasan Naratif</span>
              {narrativeSource && (
                <span className="ml-auto normal-case tracking-normal px-2 py-0.5 rounded-full text-[10px] font-mono bg-purple-500/15 text-purple-300 border border-purple-500/25">
                  {narrativeSource === 'local-extractive' ? 'fallback lokal' : 'ditulis Saipul AI'}
                </span>
              )}
            </div>
            {narrativeWriting && !narrativeText ? (
              <div className="space-y-2 animate-pulse" aria-label="Saipul sedang menulis paragraf rangkuman">
                <div className="h-3 rounded bg-white/10 w-full" />
                <div className="h-3 rounded bg-white/10 w-11/12" />
                <div className="h-3 rounded bg-white/10 w-2/3" />
                <p className="text-[11px] text-[var(--theme-text-muted)] pt-1">Saipul sedang menyusun paragraf dari percakapan…</p>
              </div>
            ) : (
              <p className="text-sm leading-relaxed text-[var(--theme-text)] whitespace-pre-line">
                {narrativeText || 'Paragraf naratif belum tersedia.'}
                {narrativeWriting && <span className="animate-pulse" aria-hidden="true"> ▍</span>}
              </p>
            )}
          </div>

          {/* Key Points */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--theme-text-muted)] mb-2 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" />
              Poin Penting Diskusi
            </h4>
            <div className="space-y-2">
              {summaryData.points.map((pt, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2.5 p-3 rounded-xl bg-[var(--theme-surface-hover)]/60 border border-[var(--theme-border)] text-xs text-[var(--theme-text)]"
                >
                  <div className="w-1.5 h-1.5 rounded-full bg-cyan-400 mt-1.5 shrink-0" />
                  <span>{pt}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Active Participants */}
          {summaryData.activeUsers.length > 0 && (
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--theme-text-muted)] mb-2 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                Partisipan Paling Aktif
              </h4>
              <div className="flex flex-wrap gap-2">
                {summaryData.activeUsers.map((u, i) => (
                  <span
                    key={i}
                    className="px-3 py-1 rounded-full text-xs font-semibold bg-cyan-500/10 text-cyan-300 border border-cyan-500/20"
                  >
                    👤 {u}
                  </span>
                ))}
              </div>
            </div>
          )}

        </div>

        )}

        {/* Footer */}
        <div className="mt-5 pt-3 border-t border-[var(--theme-border)] flex justify-end gap-2">
          {summaryData && (
            <button
              type="button"
              onClick={() => {
                const parts = [
                  `Ringkasan #${activeChannel}`,
                  `Fokus Topik Utama: ${summaryData.topic}`,
                  '',
                  'Ringkasan Naratif:',
                  narrativeText || summaryData.summary,
                  '',
                  'Poin Penting Diskusi:',
                  ...summaryData.points.map((pt) => `- ${pt}`),
                ];
                if (summaryData.activeUsers.length > 0) {
                  parts.push('', `Partisipan Paling Aktif: ${summaryData.activeUsers.join(', ')}`);
                }
                navigator.clipboard?.writeText(parts.join('\n')).catch(() => {});
              }}
              className="min-h-[40px] px-4 rounded-xl text-xs font-bold bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] hover:bg-[var(--theme-surface-hover)] transition-colors"
            >
              Salin Ringkasan
            </button>
          )}
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-purple-500 to-pink-500 text-white shadow-lg shadow-purple-500/20 hover:scale-105 active:scale-95 transition-all"
          >
            Mengerti, Terima Kasih
          </button>
        </div>
      </motion.div>
    </div>
  );
};
