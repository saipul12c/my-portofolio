import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  Edit2,
  Reply,
  Paperclip,
  Lock,
  Smile,
  Send,
  ShieldAlert,
  X,
  Code,
  Bold,
  Sparkles,
  BarChart3,
  Clock,
  Mic,
  Square
} from 'lucide-react';
import { MentionInput } from './MentionInput';

const EmojiPicker = lazy(() => import('emoji-picker-react'));

export const ChatInputArea = ({
  user,
  systemConfig,
  replyTo,
  editingMessage,
  cancelEdit,
  cancelReply,
  handleSaveEdit,
  handleSendMessage,
  newMessage,
  setNewMessage,
  handleTyping,
  fileInputRef,
  uploadingMedia,
  handleFileSelect,
  showEmojiPicker,
  setShowEmojiPicker,
  emojiPickerRef,
  handleEmojiClick,
  theme,
  sending,
  error,
  setError,
  cooldownSeconds = 0,
  onOpenPollModal,
  onSendVoice,
  voiceMaxSeconds = 60,
  onScheduleMessage,
  canUseStickers = false
}) => {
  const appearsToBeCode = React.useMemo(() => {
    if (!newMessage || newMessage.includes('```')) return false;
    const codeKeywords = /\b(const|let|var|function|return|import|export|class|def|for|while|console\.log|<div|<\/)\b/;
    return newMessage.split('\n').length > 1 && codeKeywords.test(newMessage);
  }, [newMessage]);

  // --- Perekam voice note (MediaRecorder, maks 60 detik) ---
  const [isRecording, setIsRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [pendingVoice, setPendingVoice] = useState(null);
  const [sendingVoice, setSendingVoice] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);
  const [scheduleAt, setScheduleAt] = useState('');
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const streamRef = useRef(null);
  const discardRef = useRef(false);
  const timerRef = useRef(null);

  const stopStreamTracks = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const stopRecording = (discard = false) => {
    discardRef.current = discard;
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    } else {
      stopStreamTracks();
      setIsRecording(false);
    }
  };

  useEffect(() => {
    if (isRecording && recSeconds >= voiceMaxSeconds) stopRecording(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recSeconds, isRecording]);

  useEffect(() => () => {
    discardRef.current = true;
    try { if (recorderRef.current?.state !== 'inactive') recorderRef.current?.stop(); } catch { /* ignore */ }
    stopStreamTracks();
  }, []);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg']
        .find((m) => typeof window !== 'undefined' && 'MediaRecorder' in window && MediaRecorder.isTypeSupported(m)) || '';
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      discardRef.current = false;
      recorder.ondataavailable = (event) => {
        if (event.data?.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        stopStreamTracks();
        setIsRecording(false);
        setRecSeconds(0);
        if (discardRef.current) {
          setPendingVoice(null);
          return;
        }
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        chunksRef.current = [];
        if (blob.size > 0) setPendingVoice(blob);
      };
      recorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecSeconds(0);
      timerRef.current = setInterval(() => setRecSeconds((s) => s + 1), 1000);
    } catch {
      setError('Izin mikrofon ditolak atau tidak tersedia di perangkat ini.');
      stopStreamTracks();
    }
  };

  const handleSendVoice = async () => {
    if (!pendingVoice || sendingVoice) return;
    setSendingVoice(true);
    const sent = await onSendVoice?.(pendingVoice);
    setSendingVoice(false);
    if (sent) setPendingVoice(null);
  };

  if (!user) return null;

  const isMuted = user.muteUntil && new Date(user.muteUntil) > new Date();
  const limit = systemConfig.message_limits[user.role] || 5;
  const isLimitReached = !editingMessage && user.messageCount >= limit;
  const isMaintenanceLocked =
    systemConfig.maintenance_mode && !['SUPER_ADMIN', 'ADMIN'].includes(user.role);
  const isCooldownActive =
    cooldownSeconds > 0 && !['SUPER_ADMIN', 'ADMIN'].includes(user.role);

  const insertText = (prefix, suffix = '') => {
    setNewMessage((prev) => `${prev}${prefix}${suffix}`);
  };

  const wrapWithCodeBlock = () => {
    setNewMessage(`\`\`\`javascript\n${newMessage.trim()}\n\`\`\``);
  };

  if (isMuted) {
    return (
      <div className="max-w-4xl mx-auto w-full p-4 rounded-2xl bg-[var(--theme-warning-soft)] border border-amber-500/25 flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-[var(--theme-warning)] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[var(--theme-text)]">
            Akun Anda sedang dibatasi sementara
          </p>
          <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">
            Berakhir pada {new Date(user.muteUntil).toLocaleString('id-ID')}. Alasan: {user.muteReason || 'Pelanggaran aturan diskusi.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto w-full space-y-2">
      {/* Reply / Edit Context Bar */}
      <AnimatePresence>
        {(replyTo || editingMessage) && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-[var(--theme-surface-elevated)] rounded-xl border border-[var(--theme-border)]"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="text-[var(--theme-accent-text)] shrink-0">
                {editingMessage ? (
                  <Edit2 className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Reply className="w-4 h-4" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--theme-accent-text)]">
                  {editingMessage ? 'Mengedit pesan' : `Membalas @${replyTo.username}`}
                </p>
                <p className="text-xs text-[var(--theme-text-muted)] truncate">
                  {editingMessage ? editingMessage.content : replyTo.content}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={editingMessage ? cancelEdit : cancelReply}
              aria-label="Batalkan"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Smart Code Detection */}
      <AnimatePresence>
        {appearsToBeCode && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            className="px-3.5 py-2 rounded-xl bg-[var(--theme-accent-soft)] border border-[var(--theme-accent)]/25 flex items-center justify-between gap-2"
          >
            <span className="flex items-center gap-2 text-xs font-medium text-[var(--theme-text)] min-w-0">
              <Code className="w-4 h-4 text-[var(--theme-accent-text)] shrink-0" aria-hidden="true" />
              <span className="truncate">Terdeteksi potongan kode. Format sebagai blok kode?</span>
            </span>
            <button
              type="button"
              onClick={wrapWithCodeBlock}
              className="px-2.5 py-1 rounded-lg bg-[var(--theme-accent)] text-white text-xs font-semibold shrink-0 hover:bg-[var(--theme-accent-hover)] transition-colors"
            >
              Format
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Compact Quick Format Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
          <button
            type="button"
            onClick={() => insertText('```javascript\n// kode Anda\n```')}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] transition-colors shrink-0"
            title="Sisipkan blok kode"
          >
            <Code className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Kode</span>
          </button>
          <button
            type="button"
            onClick={() => insertText('**', '**')}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] transition-colors shrink-0"
            title="Teks tebal"
          >
            <Bold className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tebal</span>
          </button>
          <button
            type="button"
            onClick={() => insertText('@Saipul ')}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium text-[var(--theme-accent-text)] hover:bg-[var(--theme-accent-soft)] transition-colors shrink-0"
            title="Tanya @Saipul AI"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>@Saipul</span>
          </button>
          {onOpenPollModal && (
            <button
              type="button"
              onClick={onOpenPollModal}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] transition-colors shrink-0"
              title="Buat polling"
            >
              <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Polling</span>
            </button>
          )}
          {onScheduleMessage && (
            <button
              type="button"
              onClick={() => setShowSchedule((v) => !v)}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium text-[var(--theme-text-muted)] hover:text-[var(--theme-accent-text)] hover:bg-[var(--theme-accent-soft)] transition-colors shrink-0"
              title="Jadwalkan pesan"
            >
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Jadwalkan</span>
            </button>
          )}
          {canUseStickers && (
            <button
              type="button"
              onClick={() => {
                if (fileInputRef.current) {
                  fileInputRef.current.accept = 'image/gif,image/png,image/webp,image/jpeg';
                  fileInputRef.current.click();
                }
              }}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium text-[var(--theme-text-muted)] hover:text-[var(--theme-accent-text)] hover:bg-[var(--theme-accent-soft)] transition-colors shrink-0"
              title="Kirim stiker (Premium+)"
            >
              <span aria-hidden="true">🎞️</span>
              <span>Stiker</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0 text-[11px] text-[var(--theme-text-muted)]">
          {isCooldownActive && (
            <span className="inline-flex items-center gap-1 font-medium text-[var(--theme-warning)]">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              {cooldownSeconds}d
            </span>
          )}
          <span className="hidden sm:inline" title="Batas pesan harian Anda">
            Kuota: <strong className="font-semibold text-[var(--theme-text)]">{user?.messageCount || 0}/{limit}</strong>
          </span>
        </div>
      </div>

      {showSchedule && onScheduleMessage && (
        <div className="flex flex-wrap items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[var(--theme-accent-soft)] border border-[var(--theme-accent)]/30 text-xs">
          <Clock className="w-3.5 h-3.5 text-[var(--theme-accent-text)] shrink-0" aria-hidden="true" />
          <span className="font-medium text-[var(--theme-text)]">Kirim pesan saat:</span>
          <input
            type="datetime-local"
            value={scheduleAt}
            onChange={(e) => setScheduleAt(e.target.value)}
            aria-label="Waktu pengiriman terjadwal"
            className="min-h-[36px] px-2.5 rounded-lg bg-[var(--theme-surface)] border border-[var(--theme-border)] text-xs text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-accent)]"
          />
          <button
            type="button"
            disabled={!newMessage.trim() || !scheduleAt}
            onClick={async () => {
              const ok = await onScheduleMessage(newMessage, new Date(scheduleAt).toISOString());
              if (ok) { setShowSchedule(false); setScheduleAt(''); }
            }}
            className="px-3 py-2 rounded-lg bg-[var(--theme-accent)] text-white font-bold disabled:opacity-50"
          >
            Jadwalkan
          </button>
          <button type="button" onClick={() => setShowSchedule(false)} aria-label="Tutup penjadwalan" className="p-1.5 rounded-lg hover:bg-black/10">
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {(isRecording || pendingVoice) && (
        <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[var(--theme-danger-soft)] border border-red-500/25 text-xs">
          <span className={`w-2.5 h-2.5 rounded-full bg-red-500 shrink-0 ${isRecording ? 'animate-pulse' : ''}`} aria-hidden="true" />
          <span className="flex-1 min-w-0 truncate font-medium text-[var(--theme-text)]">
            {isRecording
              ? `Merekam voice note… ${recSeconds}s / ${voiceMaxSeconds}s`
              : `Voice note siap dikirim (${Math.max(1, Math.round(pendingVoice.size / 1024))} KB)`}
          </span>
          {isRecording ? (
            <>
              <button type="button" onClick={() => stopRecording(false)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-500 text-white font-bold">
                <Square className="w-3 h-3" aria-hidden="true" /> Stop
              </button>
              <button type="button" onClick={() => stopRecording(true)} aria-label="Batalkan rekaman" className="p-1.5 rounded-lg hover:bg-black/10">
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={handleSendVoice} disabled={sendingVoice} className="px-3 py-1.5 rounded-lg bg-[var(--theme-accent)] text-white font-bold disabled:opacity-50">
                {sendingVoice ? 'Mengirim…' : 'Kirim'}
              </button>
              <button type="button" onClick={() => setPendingVoice(null)} aria-label="Buang voice note" className="p-1.5 rounded-lg hover:bg-black/10">
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      )}

      {/* Input Row */}
      <form
        onSubmit={
          editingMessage
            ? (e) => {
                e.preventDefault();
                handleSaveEdit();
              }
            : handleSendMessage
        }
        className="flex items-end gap-2"
      >
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploadingMedia || isMaintenanceLocked}
          aria-label="Lampirkan file"
          className="w-11 h-11 shrink-0 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface-elevated)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] flex items-center justify-center transition-colors disabled:opacity-50"
          title="Kirim gambar, video, audio, PDF, atau teks"
        >
          {uploadingMedia ? (
            <span className="w-4 h-4 border-2 border-[var(--theme-border)] border-t-[var(--theme-accent)] rounded-full animate-spin" />
          ) : (
            <Paperclip className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
        <input
          type="file"
          ref={fileInputRef}
          className="hidden"
          accept="image/*,video/*,audio/*,.pdf,.txt,.md"
          onChange={handleFileSelect}
        />

        {onSendVoice && (
          <button
            type="button"
            onClick={isRecording ? () => stopRecording(false) : startRecording}
            disabled={uploadingMedia || isMaintenanceLocked || Boolean(pendingVoice)}
            aria-label={isRecording ? 'Berhenti merekam' : 'Rekam voice note'}
            title={isRecording ? 'Berhenti merekam' : 'Rekam voice note'}
            className={`w-11 h-11 shrink-0 rounded-xl border flex items-center justify-center transition-colors disabled:opacity-50 ${isRecording ? 'border-red-500/50 bg-red-500/15 text-red-500 animate-pulse' : 'border-[var(--theme-border)] bg-[var(--theme-surface-elevated)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)]'}`}
          >
            {isRecording ? <Square className="w-4 h-4" aria-hidden="true" /> : <Mic className="w-4 h-4" aria-hidden="true" />}
          </button>
        )}

        <div className="relative flex-1 min-w-0">
          {isMaintenanceLocked ? (
            <div className="w-full min-h-[46px] px-4 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface-elevated)] flex items-center justify-center gap-2 text-xs font-medium text-[var(--theme-text-muted)]">
              <Lock className="w-4 h-4" aria-hidden="true" />
              <span>Ruang diskusi sedang dikunci sementara.</span>
            </div>
          ) : (
            <>
              <div className="absolute left-1.5 bottom-1.5 z-10" ref={emojiPickerRef}>
                <button
                  type="button"
                  onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                  aria-label="Pilih emoji"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] transition-colors"
                  title="Emoji"
                >
                  <Smile className="w-4 h-4" aria-hidden="true" />
                </button>
                {showEmojiPicker && (
                  <div className="absolute bottom-12 left-0 z-50">
                    <Suspense
                      fallback={
                        <div className="w-[280px] sm:w-[320px] h-[280px] bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-2xl flex items-center justify-center text-xs text-[var(--theme-text-muted)] shadow-xl">
                          Memuat emoji...
                        </div>
                      }
                    >
                      <EmojiPicker
                        onEmojiClick={handleEmojiClick}
                        theme={theme === 'light' ? 'light' : 'dark'}
                        width={typeof window !== 'undefined' && window.innerWidth < 640 ? 280 : 320}
                        height={360}
                      />
                    </Suspense>
                  </div>
                )}
              </div>

              <MentionInput
                value={newMessage}
                onChange={(v) => {
                  setNewMessage(v);
                  handleTyping();
                }}
              />

              <span
                className={`absolute right-3 bottom-3.5 text-[10px] font-medium pointer-events-none ${
                  newMessage.length > 900
                    ? 'text-[var(--theme-danger)]'
                    : 'text-[var(--theme-text-muted)]/70'
                }`}
              >
                {newMessage.length > 0 ? `${newMessage.length}/1000` : ''}
              </span>
            </>
          )}
        </div>

        <button
          type="submit"
          disabled={
            sending ||
            (!newMessage.trim() && !systemConfig.maintenance_mode) ||
            isLimitReached ||
            isMaintenanceLocked ||
            isCooldownActive
          }
          aria-label={editingMessage ? 'Simpan perubahan' : 'Kirim pesan'}
          className="w-11 h-11 shrink-0 rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-white flex items-center justify-center transition-colors disabled:opacity-45 disabled:bg-[var(--theme-surface-elevated)] disabled:text-[var(--theme-text-muted)] disabled:border disabled:border-[var(--theme-border)]"
          title={editingMessage ? 'Simpan perubahan' : 'Kirim pesan'}
        >
          {sending ? (
            <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : isCooldownActive ? (
            <span className="text-xs font-bold">{cooldownSeconds}</span>
          ) : isMaintenanceLocked ? (
            <Lock className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Send className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      </form>

      {/* Inline error */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            role="alert"
            className="overflow-hidden"
          >
            <div className="px-3.5 py-2.5 rounded-xl bg-[var(--theme-danger-soft)] border border-red-500/25 flex items-center justify-between gap-2 text-xs text-[var(--theme-danger)]">
              <span className="flex items-center gap-2 font-medium">
                <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                {error}
              </span>
              <button
                type="button"
                onClick={() => setError('')}
                aria-label="Tutup pesan error"
                className="p-1 hover:bg-red-500/10 rounded-lg shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
