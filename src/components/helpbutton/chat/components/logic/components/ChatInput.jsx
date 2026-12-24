import { useRef, useEffect, useState, useCallback } from "react";
import { Send, Paperclip, Loader2, Mic, MicOff, Smile, Square, X } from "lucide-react";
import { AI_DOCS_PATH, CHATBOT_VERSION } from '../../../config';
import { useSpeechRecognition } from '../hook/useSpeechRecognition';

function formatSize(bytes) {
  if (!bytes && bytes !== 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ChatInput({
  input,
  setInput,
  handleSend,
  inputRef,
  handleKeyDown,
  onFileUpload,
  isUploading = false,
  settings,
  isStreaming = false,
  onStop
}) {
  const attachmentInputRef = useRef(null);
  const [pendingFiles, setPendingFiles] = useState([]); // [{file, url}]
  const [showEmoji, setShowEmoji] = useState(false);
  const [EmojiPicker, setEmojiPicker] = useState(null);
  const [emojiError, setEmojiError] = useState(false);

  useEffect(() => {
    const handleOpenUpload = () => {
      if (typeof onFileUpload === 'function' && !isUploading) {
        attachmentInputRef.current?.click();
      }
    };
    window.addEventListener('saipul_open_upload', handleOpenUpload);
    return () => window.removeEventListener('saipul_open_upload', handleOpenUpload);
  }, [onFileUpload, isUploading]);

  // Revoke object URLs on unmount
  useEffect(() => () => {
    pendingFiles.forEach(p => { try { if (p.url) URL.revokeObjectURL(p.url); } catch { /* ignore */ } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Textarea autosize (max ~120px, then scrolls)
  useEffect(() => {
    const el = inputRef?.current;
    if (el && el.tagName === 'TEXTAREA') {
      el.style.height = 'auto';
      el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
    }
  }, [input, inputRef]);

  const toggleEmoji = useCallback(async () => {
    setShowEmoji(prev => {
      const next = !prev;
      if (next && !EmojiPicker) {
        import('emoji-picker-react')
          .then(m => setEmojiPicker(() => m.default || m))
          .catch(() => setEmojiError(true));
      }
      return next;
    });
  }, [EmojiPicker]);

  const insertEmoji = (emojiData) => {
    const emoji = emojiData?.emoji || emojiData;
    if (!emoji) return;
    try { setInput(`${input || ''}${emoji}`); } catch { /* ignore */ }
    try { inputRef?.current?.focus(); } catch { /* ignore */ }
  };

  const stageFiles = (e) => {
    const files = e?.target?.files ? Array.from(e.target.files) : [];
    if (files.length) {
      setPendingFiles(prev => [...prev, ...files.map(file => ({
        file,
        url: file.type?.startsWith('image/') ? URL.createObjectURL(file) : null
      }))]);
    }
    try { if (e?.target) e.target.value = ''; } catch { /* ignore */ }
  };

  const removePending = (idx) => {
    setPendingFiles(prev => {
      const next = [...prev];
      const [removed] = next.splice(idx, 1);
      try { if (removed?.url) URL.revokeObjectURL(removed.url); } catch { /* ignore */ }
      return next;
    });
  };

  // Integrasi Web Speech API (Speech-to-Text)
  const {
    isListening,
    isSupported,
    toggleListening,
    error: speechError,
    speechLang,
    toggleSpeechLang
  } = useSpeechRecognition({
    settings,
    setInput,
    inputRef
  });

  const isEn = settings?.language === 'en';
  const handleMicClick = () => {
    toggleListening(null, input);
  };

  const canUpload = typeof onFileUpload === 'function' && settings?.enableFileUpload !== false;
  const hasPending = pendingFiles.length > 0;
  const showStop = Boolean(isStreaming && onStop);

  const handleSendClick = () => {
    if (showStop) { try { onStop(); } catch { /* ignore */ } return; }
    if (hasPending && typeof onFileUpload === 'function') {
      const files = pendingFiles.map(p => p.file);
      try { onFileUpload({ target: { files, value: '' } }); } catch { /* ignore */ }
      pendingFiles.forEach(p => { try { if (p.url) URL.revokeObjectURL(p.url); } catch { /* ignore */ } });
      setPendingFiles([]);
    }
    if (input?.trim()) { try { handleSend(); } catch { /* ignore */ } }
  };

  const iconBtnStyle = (active) => ({
    borderColor: active ? '#ef4444' : 'var(--saipul-border)',
    background: active ? 'rgba(239, 68, 68, 0.15)' : 'var(--saipul-bg-card, var(--saipul-surface))',
    color: active ? '#ef4444' : 'var(--saipul-accent)'
  });

  return (
    <div className="p-2 sm:p-3 relative" style={{ background: 'var(--saipul-surface)', borderTop: '1px solid var(--saipul-border)' }}>
      {/* Input File Tersembunyi — file di-stage dulu, diunggah saat pesan dikirim */}
      <input
        type="file"
        ref={attachmentInputRef}
        onChange={stageFiles}
        multiple
        aria-label={isEn ? "Attach files" : "Lampirkan berkas"}
        accept={(settings?.allowedFileTypes?.length ? settings.allowedFileTypes : ['txt', 'md', 'csv', 'json', 'pdf', 'doc', 'docx', 'xls', 'xlsx', 'jpg', 'jpeg', 'png']).map(ext => `.${String(ext).replace(/^\./, '')}`).join(',')}
        className="hidden"
      />

      {/* Emoji picker (lazy-loaded) */}
      {showEmoji && (
        <div className="absolute bottom-full left-2 mb-2 z-50 max-w-[calc(100vw-1rem)]" role="dialog" aria-label={isEn ? "Emoji picker" : "Pemilih emoji"}>
          {EmojiPicker ? (
            <EmojiPicker onEmojiClick={insertEmoji} />
          ) : emojiError ? (
            <div className="text-xs p-2 rounded-lg border" style={{ borderColor: 'var(--saipul-border)', background: 'var(--saipul-surface)', color: 'var(--saipul-text)' }}>
              {isEn ? 'Emoji picker failed to load.' : 'Pemilih emoji gagal dimuat.'}
            </div>
          ) : (
            <div className="text-xs p-2 rounded-lg border flex items-center gap-1" style={{ borderColor: 'var(--saipul-border)', background: 'var(--saipul-surface)', color: 'var(--saipul-text)' }}>
              <Loader2 size={14} className="animate-spin" /> {isEn ? 'Loading…' : 'Memuat…'}
            </div>
          )}
        </div>
      )}

      {/* Staged attachment chips */}
      {hasPending && (
        <div className="flex flex-wrap gap-1.5 mb-2">
          {pendingFiles.map((p, idx) => (
            <span key={`${p.file.name}-${idx}`} className="inline-flex items-center gap-1.5 pl-1 pr-1.5 py-1 rounded-lg border text-[11px]"
              style={{ borderColor: 'var(--saipul-border)', background: 'var(--saipul-bg-card, var(--saipul-surface))', color: 'var(--saipul-text)' }}>
              {p.url ? (
                <img src={p.url} alt="" className="w-6 h-6 rounded object-cover" />
              ) : (
                <Paperclip size={12} style={{ color: 'var(--saipul-accent)' }} />
              )}
              <span className="max-w-[140px] truncate">{p.file.name}</span>
              <span style={{ color: 'var(--saipul-muted)' }}>{formatSize(p.file.size)}</span>
              <button type="button" onClick={() => removePending(idx)} aria-label={`${isEn ? 'Remove' : 'Hapus'} ${p.file.name}`} title={isEn ? 'Remove attachment' : 'Hapus lampiran'}
                className="p-0.5 rounded hover:brightness-125 active:scale-95">
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="flex items-center gap-1.5 sm:gap-2">
        {/* Tombol Lampiran Dokumen */}
        {canUpload && (
          <button
            type="button"
            aria-label={isEn ? "Attach documents" : "Lampirkan dokumen"}
            onClick={() => attachmentInputRef.current?.click()}
            disabled={isUploading || isListening}
            title={isEn ? "Attach documents (TXT, MD, CSV, JSON, PDF, etc)" : "Lampirkan dokumen (TXT, MD, CSV, JSON, dll)"}
            className="p-2 rounded-lg transition-colors hover:brightness-110 active:scale-95 flex items-center justify-center border"
            style={{
              borderColor: 'var(--saipul-border)',
              background: 'var(--saipul-bg-card, var(--saipul-surface))',
              color: 'var(--saipul-accent)',
              opacity: isUploading || isListening ? 0.6 : 1
            }}
          >
            {isUploading ? (
              <Loader2 size={18} className="animate-spin text-[var(--saipul-accent)]" />
            ) : (
              <Paperclip size={18} />
            )}
          </button>
        )}

        {/* Tombol Emoji */}
        <button
          type="button"
          aria-label={isEn ? "Insert emoji" : "Sisipkan emoji"}
          aria-expanded={showEmoji}
          onClick={toggleEmoji}
          disabled={isUploading || isListening}
          title={isEn ? "Insert emoji" : "Sisipkan emoji"}
          className="p-2 rounded-lg transition-colors hover:brightness-110 active:scale-95 flex items-center justify-center border"
          style={{ ...iconBtnStyle(false), opacity: isUploading || isListening ? 0.6 : 1 }}
        >
          <Smile size={18} />
        </button>

        {/* Tombol Input Suara / Speech Recognition */}
        {isSupported && (
          <div className="relative flex items-center">
            <button
              type="button"
              aria-label={isListening
                ? (isEn ? "Stop voice input" : "Berhenti input suara")
                : (isEn ? "Voice input" : "Input suara")}
              onClick={handleMicClick}
              disabled={isUploading}
              title={isListening
                ? (isEn ? `Listening (${speechLang === 'en-US' ? 'English' : 'Indonesian'})... Click to stop` : `Sedang mendengarkan (${speechLang === 'en-US' ? 'English' : 'Indonesia'})... Klik untuk berhenti`)
                : (isEn ? `Voice input (${speechLang === 'en-US' ? 'English' : 'Indonesian'})` : `Bicara dengan suara (${speechLang === 'en-US' ? 'English' : 'Bahasa Indonesia'})`)}
              className={`p-2 rounded-lg transition-all active:scale-95 flex items-center justify-center border ${isListening ? 'animate-pulse ring-2 ring-red-500 shadow-md shadow-red-500/30' : 'hover:brightness-110'
                }`}
              style={{
                borderColor: isListening ? '#ef4444' : 'var(--saipul-border)',
                background: isListening ? 'rgba(239, 68, 68, 0.15)' : 'var(--saipul-bg-card, var(--saipul-surface))',
                color: isListening ? '#ef4444' : 'var(--saipul-accent)',
                opacity: isUploading ? 0.6 : 1
              }}
            >
              {isListening ? <MicOff size={18} className="text-red-500" /> : <Mic size={18} />}
            </button>
            <button
              type="button"
              aria-label={isEn ? "Switch voice language" : "Ganti bahasa suara"}
              onClick={(e) => {
                e.stopPropagation();
                if (typeof toggleSpeechLang === 'function') toggleSpeechLang();
              }}
              title={isEn ? `Current voice language: ${speechLang === 'en-US' ? 'English' : 'Indonesian'}. Click to switch.` : `Bahasa suara saat ini: ${speechLang === 'en-US' ? 'English' : 'Bahasa Indonesia'}. Klik untuk beralih.`}
              className="absolute -top-1.5 -right-1 px-1 py-0.2 rounded-full text-[9px] font-bold border shadow-sm transition-transform hover:scale-110 active:scale-95 select-none"
              style={{
                background: 'var(--saipul-surface)',
                borderColor: 'var(--saipul-border)',
                color: 'var(--saipul-accent)',
                lineHeight: '12px'
              }}
            >
              {speechLang === 'en-US' ? 'EN' : 'ID'}
            </button>
          </div>
        )}

        {/* Input Teks Pesan (textarea; Enter mengirim, Shift+Enter baris baru) */}
        <textarea
          ref={inputRef}
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          aria-label={isEn ? "Message" : "Pesan"}
          placeholder={
            isListening
              ? (isEn ? "Listening to your voice..." : "Mendengarkan suara Anda...")
              : isUploading
                ? (isEn ? "Uploading & processing files..." : "Mengunggah & memproses berkas...")
                : (isEn ? "Type a message or ask anything..." : "Tulis pesan atau tanya seputar dokumen...")
          }
          className={`flex-grow p-2 border rounded-lg focus:outline-none text-sm sm:text-base transition-colors resize-none max-h-[120px] overflow-y-auto ${isListening ? 'ring-1 ring-red-400 placeholder:text-red-400' : ''
            }`}
          style={{ borderColor: isListening ? '#ef4444' : 'var(--saipul-border)', background: 'var(--saipul-surface)', color: 'var(--saipul-text)' }}
        />

        {/* Tombol Kirim / Berhenti */}
        {showStop ? (
          <button
            type="button"
            onClick={handleSendClick}
            aria-label={isEn ? "Stop generating" : "Berhentikan jawaban"}
            title={isEn ? "Stop generating" : "Berhentikan jawaban"}
            className="p-2 sm:p-2.5 rounded-lg transition-all active:scale-95 flex items-center justify-center bg-red-500 text-white"
          >
            <Square size={18} />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSendClick}
            disabled={!input?.trim() && !hasPending}
            aria-label={isEn ? "Send message" : "Kirim pesan"}
            title={isEn ? "Send message" : "Kirim pesan"}
            className="p-2 sm:p-2.5 rounded-lg transition-all active:scale-95 flex items-center justify-center"
            style={{ background: 'var(--saipul-accent)', color: 'var(--saipul-surface)', opacity: !input?.trim() && !hasPending ? 0.5 : 1 }}
          >
            <Send size={18} />
          </button>
        )}
      </div>

      {speechError && (
        <div className="mt-1 text-xs text-red-400">
          ⚠️ {speechError}
        </div>
      )}

      <div style={{ marginTop: 8, fontSize: 12, color: 'var(--saipul-muted)', textAlign: 'left' }}>
        SaipulAI dapat melakukan kesalahan, periksa kembali V{' '}
        <a
          href={AI_DOCS_PATH}
          style={{ textDecoration: 'none', color: 'var(--saipul-accent)', cursor: 'pointer', borderBottom: '1px dashed transparent' }}
          onMouseEnter={e => e.target.style.textDecoration = 'underline'}
          onMouseLeave={e => e.target.style.textDecoration = 'none'}
          target="_blank"
          rel="noopener noreferrer"
        >
          {CHATBOT_VERSION}
        </a>
      </div>
    </div>
  );
}
