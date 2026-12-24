import React from 'react';
import { useNavigate } from 'react-router-dom';
import { LogIn, UserPlus } from 'lucide-react';

const GuestCTA = () => {
  const navigate = useNavigate();

  return (
    <div className="max-w-4xl mx-auto w-full flex flex-col sm:flex-row items-center justify-between gap-3 py-1">
      <div className="text-center sm:text-left">
        <p className="text-sm font-semibold text-[var(--theme-text)]">
          Ikut bergabung dalam diskusi
        </p>
        <p className="text-xs text-[var(--theme-text-muted)]">
          Masuk atau daftar akun gratis untuk mengirim pesan, reaksi, dan polling.
        </p>
      </div>

      <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
        <button
          type="button"
          onClick={() => navigate('/Live-Discussion/login')}
          className="flex-1 sm:flex-none min-h-[42px] px-5 rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
        >
          <LogIn className="w-4 h-4" aria-hidden="true" />
          <span>Masuk</span>
        </button>

        <button
          type="button"
          onClick={() => navigate('/Live-Discussion/daftar')}
          className="flex-1 sm:flex-none min-h-[42px] px-5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface-elevated)] hover:bg-[var(--theme-surface-hover)] text-[var(--theme-text)] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
        >
          <UserPlus className="w-4 h-4" aria-hidden="true" />
          <span>Daftar</span>
        </button>
      </div>
    </div>
  );
};

export default GuestCTA;
