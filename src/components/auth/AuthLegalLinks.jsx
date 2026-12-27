import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { getLiveCsContext, markLiveCsContextAccess, storeLiveCsContextKey } from '../../data/liveCsContexts';

const ACTION_PHRASE = {
  login: 'masuk',
  register: 'mendaftar',
  reset: 'mengatur ulang kata sandi',
};

/**
 * Tautan transparansi Privasi & Keamanan untuk halaman login/daftar.
 * Catatan singkatnya menyesuaikan konteks halaman auth asal
 * (data yang diproses tiap halaman memang berbeda), dan tautannya membawa
 * ?from=<konteks>&action=<aksi> agar /live-cs/privacy dan /live-cs/security
 * dapat menyesuaikan penjelasan, filter, dan kartu relevan dengan asal
 * pengunjung.
 */
export default function AuthLegalLinks({ context, action = 'login', className = '', encryptedContextKey = '' }) {
  const ctx = getLiveCsContext(context);
  if (!ctx) return null;

  const query = `?from=${encodeURIComponent(context)}&action=${encodeURIComponent(action)}`;
  const phrase = ACTION_PHRASE[action] || ACTION_PHRASE.login;
  // Konteks maintenance terenkripsi AES-GCM: kunci hanya tersedia bila
  // komponen ini dirender halaman login maintenance (prop
  // encryptedContextKey dari modul khusus halaman itu). Klik tautan
  // meneruskan kunci lewat sessionStorage; mengetik URL transparansi
  // langsung tidak pernah membawa kunci, jadi tidak bisa dibuka.
  const handleGateClick = () => {
    markLiveCsContextAccess(context, action);
    if (encryptedContextKey) storeLiveCsContextKey(encryptedContextKey);
  };

  return (
    <p className={`text-[11px] leading-relaxed ${className}`}>
      <ShieldCheck size={12} className="inline-block align-[-2px] mr-1 text-cyan-400" aria-hidden="true" />
      <span>{ctx.shortNote} </span>
      Dengan {phrase}, Anda menyetujui{' '}
      <Link
        to={`/live-cs/privacy${query}`}
        onClick={handleGateClick}
        className="font-medium text-cyan-300 hover:text-cyan-200 hover:underline underline-offset-2"
      >
        Kebijakan Privasi
      </Link>{' '}
      dan{' '}
      <Link
        to={`/live-cs/security${query}`}
        onClick={handleGateClick}
        className="font-medium text-cyan-300 hover:text-cyan-200 hover:underline underline-offset-2"
      >
        Keamanan Sistem
      </Link>{' '}
      kami.
    </p>
  );
}
