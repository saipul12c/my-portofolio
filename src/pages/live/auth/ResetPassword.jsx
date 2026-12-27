import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Lock, AlertCircle, CheckCircle2, ArrowLeft } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../../lib/supabaseClient';
import SEO from '../../../components/SEO';
import AuthLegalLinks from '../../../components/auth/AuthLegalLinks';

const ResetPassword = () => {
  const navigate = useNavigate();
  const [canReset, setCanReset] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return undefined;
    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setCanReset(true);
    });
    supabase.auth.getSession().then(({ data }) => {
      if (data?.session) setCanReset(true);
    }).catch(() => {});
    return () => listener?.subscription?.unsubscribe();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password.length < 8) {
      setMessage({ type: 'error', text: 'Password minimal 8 karakter.' });
      return;
    }
    if (password !== confirm) {
      setMessage({ type: 'error', text: 'Konfirmasi password tidak cocok.' });
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setMessage({ type: 'success', text: 'Password berhasil diubah. Silakan masuk kembali.' });
      try {
        const { data: userData } = await supabase.auth.getUser();
        if (userData?.user?.id) {
          await supabase.from('users').update({ force_password_reset: false }).eq('id', userData.user.id);
        }
      } catch { /* abaikan — flag dibersihkan saat login berikutnya gagal dibaca */ }
      await supabase.auth.signOut();
      setTimeout(() => navigate('/Live-Discussion/login', { replace: true }), 1200);
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'Gagal mengubah password. Tautan mungkin sudah kedaluwarsa — minta tautan baru dari halaman login.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--theme-bg)] text-[var(--theme-text)] flex items-center justify-center p-4">
      <SEO title="Atur Ulang Password Live Discussion" noindex={true} />
      <main className="w-full max-w-md bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-3xl p-6 sm:p-8 shadow-xl">
        <Link to="/Live-Discussion/login" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-text-muted)] hover:text-[var(--theme-accent-text)]">
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" /> Kembali ke login
        </Link>
        <h1 className="text-xl font-bold mt-4">Atur ulang password</h1>
        <p className="text-sm text-[var(--theme-text-muted)] mt-1">Masukkan password baru untuk akun Live Discussion Anda.</p>

        {message.text && (
          <div className={`mt-5 flex items-start gap-2 rounded-xl border px-3.5 py-3 text-sm ${message.type === 'error' ? 'border-red-500/30 bg-red-500/10 text-[var(--theme-danger)]' : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-500'}`} role="alert">
            {message.type === 'error' ? <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" /> : <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />}
            <span>{message.text}</span>
          </div>
        )}

        {canReset ? (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="newPassword" className="block text-xs font-bold uppercase tracking-wider mb-2">Password baru</label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--theme-text-muted)]" aria-hidden="true" />
                <input id="newPassword" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} placeholder="Minimal 8 karakter" className="w-full min-h-[46px] pl-10 pr-3 py-2.5 bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] rounded-xl text-sm focus:outline-none focus:border-[var(--theme-accent)]" />
              </div>
            </div>
            <div>
              <label htmlFor="confirmPassword" className="block text-xs font-bold uppercase tracking-wider mb-2">Konfirmasi password</label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--theme-text-muted)]" aria-hidden="true" />
                <input id="confirmPassword" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={8} placeholder="Ulangi password baru" className="w-full min-h-[46px] pl-10 pr-3 py-2.5 bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] rounded-xl text-sm focus:outline-none focus:border-[var(--theme-accent)]" />
              </div>
            </div>
            <button type="submit" disabled={loading} className="w-full min-h-[46px] rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-white font-semibold text-sm disabled:opacity-60">
              {loading ? 'Menyimpan…' : 'Simpan password baru'}
            </button>
          </form>
        ) : (
          <p className="mt-6 text-sm text-[var(--theme-text-muted)]">
            Tautan reset tidak ditemukan atau sudah kedaluwarsa. Buka kembali tautan dari email terbaru, atau minta tautan baru lewat tombol “Lupa password?” di halaman login.
          </p>
        )}

        <AuthLegalLinks context="live-discussion" action="reset" className="mt-6 text-center text-[var(--theme-text-muted)]" />
      </main>
    </div>
  );
};

export default ResetPassword;
