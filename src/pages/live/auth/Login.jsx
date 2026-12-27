import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  Mail,
  Lock,
  AlertCircle,
  CheckCircle2,
  LogIn,
  ArrowLeft,
  MessageSquare,
  Hash,
  BarChart2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase, isSupabaseConfigured } from '../../../lib/supabaseClient';
import SEO from '../../../components/SEO';
import AuthLegalLinks from '../../../components/auth/AuthLegalLinks';

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTimerRef = useRef(null);
  const [theme] = useState(() => localStorage.getItem('saipul_theme') || 'default');

  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [errors, setErrors] = useState({});
  const [rememberMe, setRememberMe] = useState(false);
  const [showResendVerify, setShowResendVerify] = useState(false);
  const [authActionLoading, setAuthActionLoading] = useState(false);
  const [showMfaForm, setShowMfaForm] = useState(false);
  const [mfaFactorId, setMfaFactorId] = useState('');
  const [mfaCode, setMfaCode] = useState('');

  // Auto-redirect jika pengguna sudah memiliki sesi login aktif yang sah
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    let isMounted = true;

    const checkActiveSession = async () => {
      try {
        const searchParams = new URLSearchParams(location.search);
        const isExplicitLogout = searchParams.get('logout') === 'true';

        if (isExplicitLogout) {
          try {
            await supabase.auth.signOut();
          } catch { /* ignore */ }
          localStorage.removeItem('local_user');
          return;
        }

        const authRes = await supabase.auth.getUser().catch(() => null);
        const authUser = authRes?.data?.user;
        if (!authUser) return;

        const localUserRaw = localStorage.getItem('local_user');

        if (!localUserRaw && searchParams.get('mfa') !== 'true') {
          try {
            await supabase.auth.signOut();
          } catch { /* ignore */ }
          return;
        }

        const { data: dbUser } = await supabase
          .from('users')
          .select('id, role, status')
          .eq('id', authUser.id)
          .maybeSingle();

        if (!isMounted) return;

        if (dbUser?.status === 'banned' || dbUser?.status === 'nonaktif') {
          await supabase.auth.signOut();
          localStorage.removeItem('local_user');
          setMessage({
            type: 'error',
            text: 'Akun Anda dinonaktifkan atau diblokir. Hubungi administrator.'
          });
          return;
        }

        // Sesi aal1 (password saja) tidak boleh auto-redirect bila akun punya 2FA.
        if (supabase.auth.mfa) {
          try {
            const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
            if (aal?.nextLevel === 'aal2' && aal?.currentLevel !== 'aal2') {
              const { data: factors } = await supabase.auth.mfa.listFactors();
              const totp = (factors?.totp || []).find((f) => f.status === 'verified');
              if (totp?.id && isMounted) {
                setMfaFactorId(totp.id);
                setShowMfaForm(true);
                setMessage({ type: 'success', text: 'Sesi Anda memerlukan verifikasi 2FA untuk melanjutkan.' });
              }
              return;
            }
          } catch { /* ignore */ }
        }

        let verifiedRole = dbUser?.role;
        if (!verifiedRole && localUserRaw) {
          try {
            verifiedRole = JSON.parse(localUserRaw)?.role;
          } catch { /* ignore */ }
        }
        verifiedRole = (verifiedRole || authUser.app_metadata?.role || 'USER').toUpperCase();

        if (['SUPER_ADMIN', 'ADMIN', 'MODERATOR'].includes(verifiedRole)) {
          navigate('/Live-Discussion/dashboard', { replace: true });
        } else {
          navigate('/Live-Discussion', { replace: true });
        }
      } catch (err) {
        console.warn('Session check failed', err);
      }
    };

    checkActiveSession();

    const { data: authListener } = supabase.auth.onAuthStateChange((event) => {
      if (!isMounted) return;
      if (event === 'SIGNED_OUT') {
        localStorage.removeItem('local_user');
      }
    });

    return () => {
      isMounted = false;
      if (authListener?.subscription) {
        authListener.subscription.unsubscribe();
      }
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, [navigate, location.search]);

  useEffect(() => {
    const savedEmail = localStorage.getItem('rememberedEmail');
    if (savedEmail) {
      setFormData((prev) => ({ ...prev, email: savedEmail }));
      setRememberMe(true);
    }
  }, []);

  const validateForm = () => {
    const newErrors = {};

    const cleanEmail = formData.email.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!cleanEmail) {
      newErrors.email = 'Email wajib diisi';
    } else if (!emailRegex.test(cleanEmail)) {
      newErrors.email = 'Format email tidak valid';
    }

    if (!formData.password) {
      newErrors.password = 'Password wajib diisi';
    }

    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) {
      setMessage({ type: 'error', text: newErrors.email || newErrors.password });
      return false;
    }
    return true;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value
    }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handleVerifyMfa = async (e) => {
    e.preventDefault();
    if (!mfaFactorId || mfaCode.trim().length < 6) return;
    setLoading(true);
    setMessage({ type: '', text: '' });
    try {
      const { data: challenge, error: chErr } = await supabase.auth.mfa.challenge({ factorId: mfaFactorId });
      if (chErr) throw chErr;
      const { error: verErr } = await supabase.auth.mfa.verify({
        factorId: mfaFactorId,
        challengeId: challenge.id,
        code: mfaCode.trim(),
      });
      if (verErr) throw verErr;

      const { data: authData } = await supabase.auth.getUser();
      const authUser = authData?.user;
      let role = 'USER';
      if (authUser) {
        const { data: dbUser } = await supabase.from('users').select('nama, role, message_count, last_reset, tanggal_daftar, mute_until, is_shadowbanned, ban_reason, mute_reason').eq('id', authUser.id).maybeSingle();
        role = (dbUser?.role || authUser.app_metadata?.role || 'USER').toUpperCase();
        const roleNames = { SUPER_ADMIN: 'Super Admin', ADMIN: 'Admin', MODERATOR: 'Moderator', PREMIUM: 'Premium', VERIFIED: 'Verified', USER: 'User' };
        localStorage.setItem('local_user', JSON.stringify({
          id: authUser.id,
          username: dbUser?.nama || authUser.user_metadata?.nama || authUser.user_metadata?.full_name || (authUser.email || '').split('@')[0],
          email: authUser.email,
          role,
          roleName: roleNames[role] || 'User',
          messageCount: parseInt(dbUser?.message_count) || 0,
          lastReset: dbUser?.last_reset || new Date().toISOString().split('T')[0],
          joinDate: dbUser?.tanggal_daftar || authUser.created_at || new Date().toISOString(),
          muteUntil: dbUser?.mute_until || null,
          isShadowbanned: dbUser?.is_shadowbanned || false,
          banReason: dbUser?.ban_reason || null,
          muteReason: dbUser?.mute_reason || null,
          loginTime: new Date().toISOString(),
        }));
      }
      if (rememberMe) localStorage.setItem('rememberedEmail', formData.email.trim().toLowerCase());
      setMessage({ type: 'success', text: 'Verifikasi 2FA berhasil. Mengalihkan…' });
      redirectTimerRef.current = setTimeout(() => {
        if (['SUPER_ADMIN', 'ADMIN', 'MODERATOR'].includes(role)) navigate('/Live-Discussion/dashboard', { replace: true });
        else navigate('/Live-Discussion', { replace: true });
      }, 400);
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'Kode 2FA tidak valid.' });
      setLoading(false);
    }
  };

  const handleOAuthGoogle = async () => {
    setMessage({ type: '', text: '' });
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/Live-Discussion` },
    });
    if (error) {
      setMessage({ type: 'error', text: 'Login Google belum aktif di konfigurasi Supabase Auth.' });
    }
  };

  const validEmailOnly = () => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim());

  const handleForgotPassword = async () => {
    if (!validEmailOnly()) {
      setMessage({ type: 'error', text: 'Isi email Anda terlebih dahulu untuk menerima tautan reset password.' });
      return;
    }
    setAuthActionLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(formData.email.trim().toLowerCase(), {
        redirectTo: `${window.location.origin}/Live-Discussion/reset-password`
      });
      if (error) throw error;
      setMessage({ type: 'success', text: 'Tautan reset password dikirim. Periksa inbox/spam Anda.' });
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'Gagal mengirim tautan reset password.' });
    } finally {
      setAuthActionLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!validEmailOnly()) {
      setMessage({ type: 'error', text: 'Isi email Anda terlebih dahulu.' });
      return;
    }
    setAuthActionLoading(true);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: formData.email.trim().toLowerCase(),
        options: { emailRedirectTo: `${window.location.origin}/Live-Discussion/login` }
      });
      if (error) throw error;
      setMessage({ type: 'success', text: 'Email verifikasi dikirim ulang. Periksa inbox/spam Anda.' });
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'Gagal mengirim ulang verifikasi.' });
    } finally {
      setAuthActionLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    if (!isSupabaseConfigured) {
      setMessage({
        type: 'error',
        text: 'Konfigurasi database Supabase belum terpasang atau tidak aktif.'
      });
      return;
    }

    setLoading(true);
    setMessage({ type: '', text: '' });

    try {
      const cleanEmail = formData.email.trim().toLowerCase();

      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: formData.password
      });

      if (authError) {
        console.error('Supabase Auth signIn error:', authError);
        const errLower = authError.message?.toLowerCase() || '';

        if (errLower.includes('email not confirmed')) {
          setShowResendVerify(true);
          throw new Error(
            'Email belum diverifikasi. Periksa inbox atau folder spam Anda untuk konfirmasi.'
          );
        } else if (
          errLower.includes('invalid login credentials') ||
          errLower.includes('invalid credentials')
        ) {
          throw new Error('Email atau password salah. Pastikan akun sudah terdaftar.');
        } else if (errLower.includes('too many requests') || errLower.includes('rate limit')) {
          throw new Error(
            'Terlalu banyak percobaan gagal. Tunggu beberapa saat sebelum mencoba lagi.'
          );
        } else {
          throw new Error(authError.message || 'Koneksi gagal. Periksa koneksi internet Anda.');
        }
      }

      if (!authData?.user) {
        throw new Error('Gagal mendapatkan data sesi pengguna.');
      }

      let user = null;
      let retries = 3;

      while (retries > 0 && !user) {
        const { data: userData, error: userFetchError } = await supabase
          .from('users')
          .select('*')
          .eq('id', authData.user.id)
          .maybeSingle();

        if (userData) {
          user = userData;
        } else if (userFetchError) {
          console.warn('Profile fetch warning:', userFetchError.message);
          retries--;
          if (retries > 0) await new Promise((res) => setTimeout(res, 500));
        } else {
          retries--;
          if (retries > 0) await new Promise((res) => setTimeout(res, 500));
        }
      }

      if (!user) {
        const fallbackNama = authData.user.user_metadata?.nama || cleanEmail.split('@')[0];
        try {
          const { data: healedUser, error: healError } = await supabase
            .from('users')
            .insert({
              id: authData.user.id,
              email: cleanEmail,
              nama: fallbackNama,
              role: 'USER',
              status: 'aktif',
              is_shadowbanned: false
            })
            .select()
            .maybeSingle();

          if (!healError && healedUser) {
            user = healedUser;
          } else if (healError) {
            console.warn('Self-healing insert note:', healError.message);
          }
        } catch (healErr) {
          console.warn('Self-healing insert skipped or failed:', healErr);
        }

        if (!user) {
          const { data: retryUser } = await supabase
            .from('users')
            .select('*')
            .eq('id', authData.user.id)
            .maybeSingle();
          if (retryUser) user = retryUser;
        }
      }

      const userStatus = user?.status?.toLowerCase();
      if (userStatus === 'nonaktif' || userStatus === 'banned') {
        await supabase.auth.signOut();
        localStorage.removeItem('local_user');
        throw new Error('Akun Anda tidak aktif atau diblokir. Hubungi administrator.');
      }

      const userRole = (user?.role || authData.user.app_metadata?.role || 'USER').toUpperCase();
      const roleConfig = {
        SUPER_ADMIN: { level: 10, name: 'Super Admin', badge: '👑', color: 'from-purple-600 to-pink-600' },
        ADMIN: { level: 8, name: 'Admin', badge: '🛡️', color: 'from-red-500 to-orange-500' },
        MODERATOR: { level: 5, name: 'Moderator', badge: '⭐', color: 'from-blue-500 to-cyan-500' },
        PREMIUM: { level: 3, name: 'Premium', badge: '💎', color: 'from-green-500 to-emerald-500' },
        VERIFIED: { level: 2, name: 'Verified', badge: '✅', color: 'from-yellow-500 to-amber-500' },
        USER: { level: 1, name: 'User', badge: '👤', color: 'from-gray-500 to-gray-700' }
      };

      const config = roleConfig[userRole] || roleConfig.USER;

      const localUser = {
        id: authData.user.id,
        username: user?.nama || authData.user.user_metadata?.nama || cleanEmail.split('@')[0],
        email: user?.email || authData.user.email,
        role: userRole,
        roleName: config.name,
        roleLevel: config.level,
        roleBadge: config.badge,
        roleColor: config.color,
        messageCount: parseInt(user?.message_count) || 0,
        lastReset: user?.last_reset || new Date().toISOString().split('T')[0],
        joinDate: user?.tanggal_daftar || authData.user.created_at || new Date().toISOString(),
        muteUntil: user?.mute_until || null,
        isShadowbanned: user?.is_shadowbanned || false,
        banReason: user?.ban_reason || null,
        muteReason: user?.mute_reason || null,
        loginTime: new Date().toISOString()
      };

      // Gerbang 2FA: bila akun punya faktor TOTP terverifikasi, login belum
      // selesai sampai OTP benar — jangan simpan sesi lokal / navigasi dulu.
      if (supabase.auth.mfa) {
        try {
          const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
          if (aal?.nextLevel === 'aal2' && aal?.currentLevel !== 'aal2') {
            const { data: factors } = await supabase.auth.mfa.listFactors();
            const totp = (factors?.totp || []).find((f) => f.status === 'verified');
            if (totp?.id) {
              setMfaFactorId(totp.id);
              setShowMfaForm(true);
              setMessage({ type: 'success', text: 'Password benar. Masukkan kode 2FA dari aplikasi authenticator Anda.' });
              setLoading(false);
              return;
            }
          }
        } catch { /* MFA tidak dikonfigurasi pada project — lanjut seperti biasa */ }
      }

      localStorage.setItem('local_user', JSON.stringify(localUser));
      if (rememberMe) localStorage.setItem('rememberedEmail', cleanEmail);
      else localStorage.removeItem('rememberedEmail');

      setMessage({ type: 'success', text: 'Berhasil masuk! Mengalihkan ke ruang diskusi...' });

      redirectTimerRef.current = setTimeout(() => {
        if (['SUPER_ADMIN', 'ADMIN', 'MODERATOR'].includes(userRole)) {
          navigate('/Live-Discussion/dashboard', { replace: true });
        } else {
          navigate('/Live-Discussion', { replace: true });
        }
      }, 500);
    } catch (error) {
      console.error('Login error:', error);
      setMessage({ type: 'error', text: error.message || 'Koneksi gagal.' });
      setLoading(false);
    }
  };

  return (
    <div
      className={`live-shell theme-${theme} min-h-[100dvh] bg-[var(--theme-bg)] text-[var(--theme-text)] flex flex-col`}
    >
      <SEO title="Masuk Live Discussion" noindex={true} />

      {/* Top minimal bar */}
      <header className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-2 flex items-center justify-between">
        <Link
          to="/Live-Discussion"
          className="inline-flex items-center gap-2 min-h-[44px] px-3.5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] text-sm font-medium text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:border-[var(--theme-border-strong)] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Kembali ke Diskusi</span>
        </Link>

        <Link
          to="/Live-Discussion/daftar"
          className="text-sm font-semibold text-[var(--theme-accent-text)] hover:underline underline-offset-4 px-2 py-2"
        >
          Buat akun
        </Link>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Desktop context column */}
          <section className="hidden lg:block lg:col-span-6 space-y-8 pr-4">
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[var(--theme-accent)] text-white flex items-center justify-center">
                <MessageSquare className="w-6 h-6" aria-hidden="true" />
              </div>
              <h2 className="text-3xl font-bold tracking-tight text-[var(--theme-text)] leading-tight">
                Ruang diskusi real-time untuk berbagi kode, ide, dan pertanyaan.
              </h2>
              <p className="text-base text-[var(--theme-text-muted)] leading-relaxed">
                Masuk untuk ikut mengirim pesan, memberi reaksi, membuat polling, dan berdiskusi bersama komunitas secara langsung.
              </p>
            </div>

            <ul className="space-y-4 pt-2 border-t border-[var(--theme-border)]">
              <li className="flex items-start gap-3.5">
                <div className="w-9 h-9 rounded-xl bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] flex items-center justify-center shrink-0 mt-0.5">
                  <Hash className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[var(--theme-text)]">Channel terorganisir</p>
                  <p className="text-sm text-[var(--theme-text-muted)]">
                    Pisahkan obrolan umum, tanya coding, showcase projek, dan santai.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3.5">
                <div className="w-9 h-9 rounded-xl bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] flex items-center justify-center shrink-0 mt-0.5">
                  <BarChart2 className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[var(--theme-text)]">Polling & interaksi cepat</p>
                  <p className="text-sm text-[var(--theme-text-muted)]">
                    Balas pesan, tambahkan reaksi, format blok kode, dan mention @Saipul AI.
                  </p>
                </div>
              </li>
            </ul>
          </section>

          {/* Form column */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="lg:col-span-6 w-full max-w-md mx-auto lg:max-w-none"
          >
            <div className="bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-2xl p-6 sm:p-8 shadow-sm">
              <div className="mb-6">
                <h1 className="text-2xl font-bold tracking-tight text-[var(--theme-text)]">
                  Masuk ke Live Discussion
                </h1>
                <p className="text-sm text-[var(--theme-text-muted)] mt-1.5">
                  Gunakan email dan password akun Anda untuk melanjutkan.
                </p>
              </div>

              <AnimatePresence mode="wait">
                {message.text && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    role="alert"
                    className={`mb-5 px-4 py-3 rounded-xl flex items-start gap-2.5 text-sm border ${
                      message.type === 'success'
                        ? 'bg-[var(--theme-success-soft)] text-[var(--theme-success)] border-emerald-500/25'
                        : 'bg-[var(--theme-danger-soft)] text-[var(--theme-danger)] border-red-500/25'
                    }`}
                  >
                    {message.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    )}
                    <span className="font-medium leading-snug">{message.text}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              {showMfaForm && (
                <form onSubmit={handleVerifyMfa} className="space-y-3 mb-5 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface-elevated)] p-4">
                  <p className="text-sm font-semibold">Verifikasi 2FA</p>
                  <p className="text-xs text-[var(--theme-text-muted)]">Masukkan kode 6 digit dari aplikasi authenticator Anda.</p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      value={mfaCode}
                      onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="6 digit OTP"
                      aria-label="Kode verifikasi 6 digit"
                      className="flex-1 min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] text-sm focus:outline-none focus:border-[var(--theme-accent)]"
                    />
                    <button
                      type="submit"
                      disabled={loading || mfaCode.trim().length < 6}
                      className="px-4 min-h-[46px] rounded-xl bg-[var(--theme-accent)] text-white font-semibold text-sm disabled:opacity-60"
                    >
                      {loading ? 'Memeriksa…' : 'Verifikasi'}
                    </button>
                  </div>
                </form>
              )}

              <form onSubmit={handleLogin} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <label
                    htmlFor="email"
                    className="block text-sm font-medium text-[var(--theme-text)]"
                  >
                    Email
                  </label>
                  <div className="relative">
                    <Mail
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--theme-text-muted)] pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="email"
                      type="email"
                      name="email"
                      autoComplete="email"
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="nama@email.com"
                      className={`w-full min-h-[46px] pl-10 pr-4 py-2.5 bg-[var(--theme-surface-elevated)] border rounded-xl text-sm text-[var(--theme-text)] placeholder:text-[var(--theme-text-muted)]/60 focus:outline-none focus:border-[var(--theme-accent)] focus:ring-2 focus:ring-[var(--theme-accent)]/20 transition-colors ${
                        errors.email
                          ? 'border-red-500/60'
                          : 'border-[var(--theme-border)] hover:border-[var(--theme-border-strong)]'
                      }`}
                    />
                  </div>
                  {errors.email && (
                    <p className="text-xs font-medium text-[var(--theme-danger)]">{errors.email}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="password"
                    className="block text-sm font-medium text-[var(--theme-text)]"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--theme-text-muted)] pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      autoComplete="current-password"
                      value={formData.password}
                      onChange={handleChange}
                      placeholder="Masukkan password Anda"
                      className={`w-full min-h-[46px] pl-10 pr-12 py-2.5 bg-[var(--theme-surface-elevated)] border rounded-xl text-sm text-[var(--theme-text)] placeholder:text-[var(--theme-text-muted)]/60 focus:outline-none focus:border-[var(--theme-accent)] focus:ring-2 focus:ring-[var(--theme-accent)]/20 transition-colors ${
                        errors.password
                          ? 'border-red-500/60'
                          : 'border-[var(--theme-border)] hover:border-[var(--theme-border-strong)]'
                      }`}
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-lg text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] transition-colors"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="text-xs font-medium text-[var(--theme-danger)]">
                      {errors.password}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-1">
                  <label
                    htmlFor="rememberMe"
                    className="inline-flex items-center gap-2.5 text-sm text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] select-none min-h-[36px]"
                  >
                    <input
                      type="checkbox"
                      id="rememberMe"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded border-[var(--theme-border-strong)] accent-[var(--theme-accent)]"
                    />
                    <span>Ingat email saya</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Memeriksa akun...</span>
                    </>
                  ) : (
                    <>
                      <LogIn className="w-4 h-4" aria-hidden="true" />
                      <span>Masuk</span>
                    </>
                  )}
                </button>
                <div className="pt-2">
                  <div className="flex items-center gap-3 text-[11px] uppercase tracking-wider text-[var(--theme-text-muted)]">
                    <span className="flex-1 border-t border-[var(--theme-border)]" />
                    <span>atau</span>
                    <span className="flex-1 border-t border-[var(--theme-border)]" />
                  </div>
                  <button
                    type="button"
                    onClick={handleOAuthGoogle}
                    className="mt-3 w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-white text-slate-800 font-semibold text-sm flex items-center justify-center gap-2.5 hover:bg-slate-100 transition-colors"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"/></svg>
                    Masuk dengan Google
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 pt-3">
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    disabled={authActionLoading}
                    className="text-sm text-[var(--theme-text-muted)] hover:text-[var(--theme-accent-text)] hover:underline underline-offset-4 disabled:opacity-60"
                  >
                    Lupa password?
                  </button>
                  {showResendVerify && (
                    <button
                      type="button"
                      onClick={handleResendVerification}
                      disabled={authActionLoading}
                      className="text-sm font-semibold text-[var(--theme-accent-text)] hover:underline underline-offset-4 disabled:opacity-60"
                    >
                      Kirim ulang email verifikasi
                    </button>
                  )}
                </div>
              </form>

              <AuthLegalLinks context="live-discussion" action="login" className="mt-5 text-center text-[var(--theme-text-muted)]" />

              <p className="text-center text-sm text-[var(--theme-text-muted)] mt-6 pt-5 border-t border-[var(--theme-border)]">
                Belum punya akun?{' '}
                <Link
                  to="/Live-Discussion/daftar"
                  className="font-semibold text-[var(--theme-accent-text)] hover:underline underline-offset-4"
                >
                  Daftar sekarang
                </Link>
              </p>
            </div>
          </motion.section>
        </div>
      </main>

      <footer className="w-full max-w-5xl mx-auto px-4 sm:px-6 py-5 text-center text-xs text-[var(--theme-text-muted)]">
        © {new Date().getFullYear()} Live Discussion
      </footer>
    </div>
  );
};

export default Login;
