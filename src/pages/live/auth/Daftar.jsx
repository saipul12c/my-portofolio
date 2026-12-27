import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  Mail,
  Lock,
  User,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  MessageSquare,
  Check,
  ShieldCheck
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase, isSupabaseConfigured } from '../../../lib/supabaseClient';
import SEO from '../../../components/SEO';
import AuthLegalLinks from '../../../components/auth/AuthLegalLinks';

const Daftar = () => {
  const navigate = useNavigate();
  const [theme] = useState(() => localStorage.getItem('saipul_theme') || 'default');
  const [formData, setFormData] = useState({
    nama: '',
    email: '',
    password: '',
    konfirmasiPassword: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showPasswordReqs, setShowPasswordReqs] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [errors, setErrors] = useState({});

  // Auto-redirect jika pengguna sudah memiliki sesi login aktif yang sah
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    const checkActiveSession = async () => {
      try {
        const authRes = await supabase.auth.getUser().catch(() => null);
        if (authRes?.data?.user) {
          navigate('/Live-Discussion', { replace: true });
        }
      } catch (err) {
        console.warn('Session check failed', err);
      }
    };
    checkActiveSession();
  }, [navigate]);

  const validateForm = () => {
    const newErrors = {};

    if (!formData.nama.trim()) {
      newErrors.nama = 'Nama lengkap wajib diisi';
    } else if (formData.nama.trim().length < 3) {
      newErrors.nama = 'Nama minimal 3 karakter';
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const cleanEmail = formData.email.trim();
    if (!cleanEmail) {
      newErrors.email = 'Email wajib diisi';
    } else if (!emailRegex.test(cleanEmail)) {
      newErrors.email = 'Format email tidak valid';
    }

    if (!formData.password) {
      newErrors.password = 'Password wajib diisi';
    } else if (formData.password.length < 8) {
      newErrors.password = 'Password minimal 8 karakter';
    } else if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(formData.password)) {
      newErrors.password = 'Gunakan kombinasi huruf besar, huruf kecil, dan angka';
    }

    if (formData.password !== formData.konfirmasiPassword) {
      newErrors.konfirmasiPassword = 'Konfirmasi password tidak cocok';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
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

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setLoading(true);
    setMessage({ type: '', text: '' });

    try {
      if (!isSupabaseConfigured || !supabase) {
        throw new Error('Koneksi Supabase belum dikonfigurasi.');
      }

      const cleanEmail = formData.email.trim().toLowerCase();
      const cleanNama = formData.nama.trim();

      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: formData.password,
        options: {
          data: {
            nama: cleanNama
          }
        }
      });

      if (error) {
        console.error('Supabase Auth Error:', error);

        if (error.status === 400 || error.message.toLowerCase().includes('invalid')) {
          throw new Error(
            'Email tidak diterima. Gunakan alamat email yang valid (misalnya @gmail.com).'
          );
        }

        if (error.message.includes('User already registered')) {
          throw new Error('Email sudah terdaftar. Silakan masuk.');
        }
        throw new Error(error.message);
      }

      if (data.user) {
        if (data.user.identities && data.user.identities.length === 0) {
          throw new Error('Email ini sudah terdaftar. Silakan langsung masuk di halaman Login.');
        }

        const isEmailConfirmationRequired = !data.session;

        setMessage({
          type: 'success',
          text: isEmailConfirmationRequired
            ? 'Pendaftaran berhasil! Periksa email Anda untuk verifikasi sebelum masuk.'
            : 'Pendaftaran berhasil! Mengalihkan ke halaman masuk...'
        });

        localStorage.setItem('rememberedEmail', cleanEmail);

        setFormData({
          nama: '',
          email: '',
          password: '',
          konfirmasiPassword: ''
        });

        setTimeout(() => {
          navigate('/Live-Discussion/login');
        }, isEmailConfirmationRequired ? 2600 : 1800);
      } else {
        throw new Error('Gagal membuat akun');
      }
    } catch (error) {
      console.error('Error:', error);
      setMessage({
        type: 'error',
        text: error.message || 'Koneksi gagal. Periksa koneksi internet Anda.'
      });
    } finally {
      setLoading(false);
    }
  };

  const passwordChecks = [
    { label: 'Minimal 8 karakter', met: formData.password.length >= 8 },
    { label: 'Huruf kecil (a-z)', met: /[a-z]/.test(formData.password) },
    { label: 'Huruf besar (A-Z)', met: /[A-Z]/.test(formData.password) },
    { label: 'Angka (0-9)', met: /\d/.test(formData.password) }
  ];

  return (
    <div
      className={`live-shell theme-${theme} min-h-[100dvh] bg-[var(--theme-bg)] text-[var(--theme-text)] flex flex-col`}
    >
      <SEO title="Daftar Live Discussion" noindex={true} />

      <header className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-2 flex items-center justify-between">
        <Link
          to="/Live-Discussion"
          className="inline-flex items-center gap-2 min-h-[44px] px-3.5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] text-sm font-medium text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:border-[var(--theme-border-strong)] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Kembali ke Diskusi</span>
        </Link>

        <Link
          to="/Live-Discussion/login"
          className="text-sm font-semibold text-[var(--theme-accent-text)] hover:underline underline-offset-4 px-2 py-2"
        >
          Masuk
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
                Buat akun gratis dan mulai bergabung dalam percakapan.
              </h2>
              <p className="text-base text-[var(--theme-text-muted)] leading-relaxed">
                Satu akun untuk mengakses semua channel diskusi, mengirim gambar atau potongan kode, serta mengikuti polling komunitas.
              </p>
            </div>

            <div className="pt-4 border-t border-[var(--theme-border)] flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[var(--theme-success-soft)] text-[var(--theme-success)] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[var(--theme-text)]">Privasi email terjaga</p>
                <p className="text-sm text-[var(--theme-text-muted)]">
                  Hanya nama panggilan yang ditampilkan kepada anggota lain di ruang diskusi.
                </p>
              </div>
            </div>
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
                  Daftar Akun Baru
                </h1>
                <p className="text-sm text-[var(--theme-text-muted)] mt-1.5">
                  Lengkapi data berikut untuk mulai berdiskusi.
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

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <label
                    htmlFor="nama"
                    className="block text-sm font-medium text-[var(--theme-text)]"
                  >
                    Nama lengkap
                  </label>
                  <div className="relative">
                    <User
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--theme-text-muted)] pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="nama"
                      type="text"
                      name="nama"
                      autoComplete="name"
                      value={formData.nama}
                      onChange={handleChange}
                      placeholder="Nama yang akan ditampilkan"
                      className={`w-full min-h-[46px] pl-10 pr-4 py-2.5 bg-[var(--theme-surface-elevated)] border rounded-xl text-sm text-[var(--theme-text)] placeholder:text-[var(--theme-text-muted)]/60 focus:outline-none focus:border-[var(--theme-accent)] focus:ring-2 focus:ring-[var(--theme-accent)]/20 transition-colors ${
                        errors.nama
                          ? 'border-red-500/60'
                          : 'border-[var(--theme-border)] hover:border-[var(--theme-border-strong)]'
                      }`}
                    />
                  </div>
                  {errors.nama && (
                    <p className="text-xs font-medium text-[var(--theme-danger)]">{errors.nama}</p>
                  )}
                </div>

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
                      autoComplete="new-password"
                      value={formData.password}
                      onChange={handleChange}
                      onFocus={() => setShowPasswordReqs(true)}
                      placeholder="Minimal 8 karakter"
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

                  <AnimatePresence>
                    {(showPasswordReqs || formData.password.length > 0) && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="mt-2 p-3 rounded-xl bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {passwordChecks.map((req) => (
                            <div
                              key={req.label}
                              className={`flex items-center gap-2 text-xs ${
                                req.met
                                  ? 'text-[var(--theme-success)] font-medium'
                                  : 'text-[var(--theme-text-muted)]'
                              }`}
                            >
                              <span
                                className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 border ${
                                  req.met
                                    ? 'bg-emerald-500/15 border-emerald-500/40'
                                    : 'border-[var(--theme-border-strong)]'
                                }`}
                              >
                                {req.met && <Check className="w-2.5 h-2.5" aria-hidden="true" />}
                              </span>
                              <span>{req.label}</span>
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="konfirmasiPassword"
                    className="block text-sm font-medium text-[var(--theme-text)]"
                  >
                    Konfirmasi password
                  </label>
                  <div className="relative">
                    <Lock
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--theme-text-muted)] pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="konfirmasiPassword"
                      type={showConfirmPassword ? 'text' : 'password'}
                      name="konfirmasiPassword"
                      autoComplete="new-password"
                      value={formData.konfirmasiPassword}
                      onChange={handleChange}
                      placeholder="Ulangi password Anda"
                      className={`w-full min-h-[46px] pl-10 pr-12 py-2.5 bg-[var(--theme-surface-elevated)] border rounded-xl text-sm text-[var(--theme-text)] placeholder:text-[var(--theme-text-muted)]/60 focus:outline-none focus:border-[var(--theme-accent)] focus:ring-2 focus:ring-[var(--theme-accent)]/20 transition-colors ${
                        errors.konfirmasiPassword
                          ? 'border-red-500/60'
                          : 'border-[var(--theme-border)] hover:border-[var(--theme-border-strong)]'
                      }`}
                    />
                    <button
                      type="button"
                      aria-label={
                        showConfirmPassword ? 'Sembunyikan konfirmasi password' : 'Lihat konfirmasi password'
                      }
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-lg text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] transition-colors"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {errors.konfirmasiPassword && (
                    <p className="text-xs font-medium text-[var(--theme-danger)]">
                      {errors.konfirmasiPassword}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60 mt-2"
                >
                  {loading ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Mendaftarkan akun...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      <span>Daftar Akun</span>
                    </>
                  )}
                </button>
              </form>

              <AuthLegalLinks context="live-discussion" action="register" className="mt-5 text-center text-[var(--theme-text-muted)]" />

              <p className="text-center text-sm text-[var(--theme-text-muted)] mt-6 pt-5 border-t border-[var(--theme-border)]">
                Sudah punya akun?{' '}
                <Link
                  to="/Live-Discussion/login"
                  className="font-semibold text-[var(--theme-accent-text)] hover:underline underline-offset-4"
                >
                  Masuk di sini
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

export default Daftar;
