import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../../context/useAuth';
import { useMaintenance } from '../../context/useMaintenance';
import SEO from '../../components/SEO';
import AuthLegalLinks from '../../components/auth/AuthLegalLinks';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const { login } = useAuth();
  const { config: maintenanceConfig } = useMaintenance();
  const navigate = useNavigate();
  const location = useLocation();
  const isLoginDisabled = Boolean(maintenanceConfig?.readOnlyControls?.authLoginDisabled);

  const from = location.state?.from || '/';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isLoginDisabled) {
      setError('Layanan login pengguna umum sedang dinonaktifkan sementara oleh admin.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await login({ email, password });
      if (res?.error) {
        setError(res.error.message || 'Email atau password tidak valid');
        return;
      }
      if (!res?.data?.user) {
        setError('Gagal memverifikasi sesi login.');
        return;
      }
      navigate(from, { replace: true });
    } catch (err) {
      setError(err?.body?.message || err.message || 'Login gagal');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto my-16 p-6 sm:p-8 bg-slate-900/80 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl text-white">
      <SEO title="Masuk Akun" noindex={true} />
      <h2 className="text-2xl font-bold mb-4 bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent">Masuk</h2>
      {isLoginDisabled && (
        <div className="mb-4 text-xs p-3 rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-200">
          Login pengguna umum sedang ditutup sementara selama pemeliharaan sistem.
        </div>
      )}
      {error && <div className="mb-4 text-xs p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block mb-1 text-xs text-gray-300 font-medium">Email</label>
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" required className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white placeholder-gray-400 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-500/30 transition-all text-sm" />
        </div>
        <div>
          <label className="block mb-1 text-xs text-gray-300 font-medium">Password</label>
          <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" autoComplete="current-password" required className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white placeholder-gray-400 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-500/30 transition-all text-sm" />
        </div>
        <div className="flex items-center justify-between pt-2">
          <button disabled={submitting || isLoginDisabled} className="px-6 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 disabled:opacity-50 text-white rounded-xl font-semibold shadow-lg hover:shadow-cyan-500/25 transition-all text-sm">
            {submitting ? 'Memproses...' : 'Masuk'}
          </button>
          <Link to="/register" className="text-sm text-cyan-400 hover:text-cyan-300 transition-colors">Daftar baru</Link>
        </div>
      </form>
      <AuthLegalLinks context="general" action="login" className="mt-5 text-center text-gray-400" />
    </div>
  );
};

export default Login;
