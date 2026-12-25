import React from 'react';
import { Link } from 'react-router-dom';
import { LogOut, User } from 'lucide-react';
import { useAuth } from '../../../context/useAuth';

export default function AuthButtons({ compact = false }) {
  const { user, logout } = useAuth();

  if (user) {
    const displayName = user.display_name || user.username || user.email || 'Akun';
    return (
      <div className={`flex items-center gap-2 ${compact ? 'w-full justify-between' : ''}`}>
        <Link
          to="/profile"
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
          style={{
            color: 'var(--theme-text)',
            backgroundColor: 'var(--theme-surface-elevated)',
            border: '1px solid var(--theme-border)'
          }}
        >
          <User size={15} aria-hidden="true" />
          <span className="max-w-[140px] truncate">{displayName}</span>
        </Link>
        <button
          type="button"
          onClick={() => logout()}
          aria-label="Keluar dari akun"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
          style={{
            color: 'var(--theme-danger)',
            backgroundColor: 'var(--theme-danger-soft)'
          }}
        >
          <LogOut size={15} aria-hidden="true" />
          <span className={compact ? 'inline' : 'hidden xl:inline'}>Keluar</span>
        </button>
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-2 ${compact ? 'w-full' : ''}`}>
      <Link
        to="/login"
        state={{ from: '/streming' }}
        className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors text-center ${compact ? 'flex-1' : ''}`}
        style={{
          color: 'var(--theme-text)',
          backgroundColor: 'var(--theme-surface-elevated)',
          border: '1px solid var(--theme-border)'
        }}
      >
        Masuk
      </Link>
      <Link
        to="/register"
        state={{ from: '/streming' }}
        className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors text-center ${compact ? 'flex-1' : ''}`}
        style={{
          backgroundColor: 'var(--theme-accent)',
          color: '#041219'
        }}
      >
        Daftar
      </Link>
    </div>
  );
}
