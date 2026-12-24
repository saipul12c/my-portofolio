import { useState, useRef, useEffect } from 'react';
import { Brain, X, MoreVertical, Download, Maximize2, Minimize2 } from "lucide-react";

export function ChatHeader({ onClose, onOpenSettings, onToggleSpeech, onNewChat, onOpenHistory, ttsEnabled = false, onExport, onToggleFullscreen, isFullscreen = false, modelLabel }) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (!menuRef.current) return;
      if (!menuRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const iconBtnClass = "p-2 rounded-full transition hover:brightness-125 active:scale-95";

  return (
    <div className="flex items-center justify-between p-3" style={{ background: 'var(--saipul-accent)', color: 'var(--saipul-surface)' }}>
      <div className="flex items-center gap-2">
        <Brain size={20} aria-hidden="true" />
        <div>
          <span className="font-bold">Live Chat</span>
          <div className="text-xs opacity-80">Customer Support{modelLabel ? ` • ${modelLabel}` : ''}</div>
        </div>
      </div>

      <div className="flex items-center gap-1">
        {typeof onExport === 'function' && (
          <button
            type="button"
            onClick={() => { try { onExport(); } catch (e) { void e; } }}
            className={iconBtnClass}
            style={{ background: 'transparent', color: 'inherit' }}
            title="Ekspor obrolan (.json)"
            aria-label="Ekspor obrolan (.json)"
          >
            <Download size={18} />
          </button>
        )}
        {typeof onToggleFullscreen === 'function' && (
          <button
            type="button"
            onClick={() => { try { onToggleFullscreen(); } catch (e) { void e; } }}
            className={iconBtnClass}
            style={{ background: 'transparent', color: 'inherit' }}
            title={isFullscreen ? "Keluar layar penuh" : "Layar penuh"}
            aria-label={isFullscreen ? "Keluar layar penuh" : "Layar penuh"}
            aria-pressed={isFullscreen}
          >
            {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          </button>
        )}
        <button
          type="button"
          onClick={() => { try { if (onClose) onClose(); } catch (e) { void e; } }}
          className={iconBtnClass}
          style={{ background: 'transparent', color: 'inherit' }}
          title="Tutup chat"
          aria-label="Tutup chat"
        >
          <X size={18} />
        </button>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setOpen(v => !v)}
            className={iconBtnClass}
            title="Lainnya"
            aria-label="Menu lainnya"
            aria-haspopup="menu"
            aria-expanded={open}
            style={{ background: 'transparent', color: 'inherit' }}
          >
            <MoreVertical size={18} />
          </button>

          {open && (
            <div role="menu" className="absolute right-0 mt-2 w-44 rounded shadow-lg z-50" style={{ background: 'var(--saipul-surface)', color: 'var(--saipul-text)', border: '1px solid var(--saipul-border)' }}>
              <button
                className="w-full text-left px-3 py-2"
                onClick={() => { try { if (onNewChat) onNewChat(); } catch (e) { void e; } setOpen(false); }}
                style={{ background: 'transparent', color: 'var(--saipul-text)' }}
              >
                Obrolan Baru
              </button>
              <button
                className="w-full text-left px-3 py-2"
                onClick={() => { try { if (onOpenHistory) onOpenHistory(); } catch (e) { void e; } setOpen(false); }}
                style={{ background: 'transparent', color: 'var(--saipul-text)' }}
              >
                Riwayat
              </button>
              {typeof onExport === 'function' && (
                <button
                  className="w-full text-left px-3 py-2"
                  onClick={() => { try { onExport(); } catch (e) { void e; } setOpen(false); }}
                  style={{ background: 'transparent', color: 'var(--saipul-text)' }}
                >
                  Ekspor Chat
                </button>
              )}
              <button
                className="w-full text-left px-3 py-2"
                onClick={() => { try { if (onToggleSpeech) onToggleSpeech(); } catch (e) { void e; } setOpen(false); }}
                style={{ background: 'transparent', color: 'var(--saipul-text)' }}
                aria-label={ttsEnabled ? 'Matikan suara otomatis' : 'Aktifkan suara otomatis'}
              >
                {ttsEnabled ? 'Matikan Suara Otomatis' : 'Aktifkan Suara Otomatis'}
              </button>
              <button
                className="w-full text-left px-3 py-2"
                onClick={() => { try { window.location.href = '/live-cs/privacy'; } catch (e) { void e; } setOpen(false); }}
                style={{ background: 'transparent', color: 'var(--saipul-text)' }}
                aria-label="Buka halaman Privasi"
              >
                Privasi
              </button>
              <button
                className="w-full text-left px-3 py-2"
                onClick={() => { try { window.location.href = '/live-cs/security'; } catch (e) { void e; } setOpen(false); }}
                style={{ background: 'transparent', color: 'var(--saipul-text)' }}
                aria-label="Buka halaman Keamanan"
              >
                Keamanan
              </button>
              <button
                className="w-full text-left px-3 py-2"
                onClick={() => { try { if (onOpenSettings) onOpenSettings(); } catch (e) { void e; } setOpen(false); }}
                style={{ background: 'transparent', color: 'var(--saipul-text)' }}
              >
                Pengaturan
              </button>
              <button
                className="w-full text-left px-3 py-2 border-t"
                onClick={() => { try { if (onClose) onClose(); } catch (e) { void e; } setOpen(false); }}
                style={{ background: 'transparent', color: 'var(--saipul-text)', borderTop: '1px solid var(--saipul-border)' }}
              >
                Tutup Chat
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
