/**
 * 🔐 blogAdminAuth.js
 * Sistem autentikasi untuk Blog Admin.
 * Mendukung verifikasi Supabase Auth (role ADMIN/SUPER_ADMIN untuk sinkronisasi cloud)
 * serta fallback lokal untuk mode demo/offline saat Supabase belum diautentikasi.
 */

import { supabase, isSupabaseConfigured } from '../../../../lib/supabaseClient';

const AUTH_STORAGE_KEY = 'blog_admin_session';
const CREDENTIALS_KEY = 'blog_admin_credentials';
const ATTEMPTS_KEY = 'blog_admin_login_attempts';
const ADMIN_ROLES = new Set(['ADMIN', 'SUPER_ADMIN']);
const isDevMode = Boolean(import.meta.env?.DEV);

// Kredensial fallback hanya aktif di mode pengembangan lokal (DEV)
const DEFAULT_CREDENTIALS = {
  username: isDevMode ? 'admin' : '',
  email: isDevMode ? 'admin@blog.id' : '',
  password: isDevMode ? 'admin123' : '',
  pin: isDevMode ? '2026' : '',
  displayName: 'Blog Administrator',
  avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
  role: 'Super Admin Blog'
};

/**
 * Dapatkan kredensial aktif yang tersimpan
 */
export const getAdminCredentials = () => {
  if (typeof window === 'undefined') return DEFAULT_CREDENTIALS;
  try {
    const stored = localStorage.getItem(CREDENTIALS_KEY);
    if (stored) {
      return { ...DEFAULT_CREDENTIALS, ...JSON.parse(stored) };
    }
  } catch (e) {
    console.warn('Error reading admin credentials:', e);
  }
  return DEFAULT_CREDENTIALS;
};

/**
 * Update kredensial admin (ganti password, nama, username)
 */
export const updateAdminCredentials = (newCredentials) => {
  try {
    const current = getAdminCredentials();
    const updated = { ...current, ...newCredentials };
    localStorage.setItem(CREDENTIALS_KEY, JSON.stringify(updated));

    // Jika sedang login, perbarui data profil di sesi aktif
    const session = getAdminSession();
    if (session) {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({
        ...session,
        displayName: updated.displayName,
        username: updated.username,
        email: updated.email,
        avatar: updated.avatar
      }));
    }
    return { success: true };
  } catch (e) {
    return { success: false, message: e.message };
  }
};

/**
 * Cek status sesi admin saat ini
 */
export const getAdminSession = () => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY) || sessionStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    
    // Cek kadaluarsa sesi (default 7 hari jika remember, atau validasi timestamp)
    if (session && session.expiresAt && Date.now() > session.expiresAt) {
      logoutAdmin();
      return null;
    }
    // Di production, hanya izinkan sesi yang terverifikasi Supabase Auth
    if (session && !isDevMode && session.authMode !== 'supabase') {
      logoutAdmin();
      return null;
    }
    return session;
  } catch {
    return null;
  }
};

export const isAdminAuthenticated = () => {
  return Boolean(getAdminSession());
};

/**
 * Cek pembatasan percobaan login (Rate Limiting)
 */
export const getRateLimitStatus = () => {
  if (typeof window === 'undefined') return { isLocked: false, remainingSeconds: 0 };
  try {
    const raw = localStorage.getItem(ATTEMPTS_KEY);
    if (!raw) return { isLocked: false, remainingSeconds: 0 };
    const { count, lockUntil } = JSON.parse(raw);
    if (lockUntil && Date.now() < lockUntil) {
      const remainingSeconds = Math.ceil((lockUntil - Date.now()) / 1000);
      return { isLocked: true, remainingSeconds };
    }
    return { isLocked: false, count: count || 0 };
  } catch {
    return { isLocked: false, remainingSeconds: 0 };
  }
};

/**
 * Catat kegagalan login untuk proteksi brute force
 */
const recordFailedAttempt = () => {
  try {
    const raw = localStorage.getItem(ATTEMPTS_KEY);
    let attempts = raw ? JSON.parse(raw) : { count: 0, lockUntil: null };
    attempts.count = (attempts.count || 0) + 1;

    if (attempts.count >= 5) {
      // Kunci selama 45 detik
      attempts.lockUntil = Date.now() + 45 * 1000;
    }
    localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(attempts));
    return attempts;
  } catch {
    return { count: 1 };
  }
};

const clearFailedAttempts = () => {
  try {
    localStorage.removeItem(ATTEMPTS_KEY);
  } catch {
    // ignore
  }
};

/**
 * Proses login khusus Blog Admin
 * Mendukung login via Email/Username + Password (prioritas Supabase Auth untuk sinkronisasi cloud)
 * serta fallback kredensial lokal / Secret PIN untuk mode lokal/demo.
 */
export const loginAdmin = async ({ identifier, password, pin, rememberMe = true }) => {
  // Cek rate limiting
  const rateLimit = getRateLimitStatus();
  if (rateLimit.isLocked) {
    throw new Error(`Terlalu banyak percobaan gagal. Silakan tunggu ${rateLimit.remainingSeconds} detik lagi.`);
  }

  const credentials = getAdminCredentials();
  let sessionData = null;
  let customAuthError = null;

  // Login via Secret PIN (hanya tersedia di mode DEV lokal)
  if (pin) {
    if (!isDevMode) {
      throw new Error('Mode login PIN dinonaktifkan di production. Gunakan akun Admin Supabase.');
    }
    if (pin.trim() === credentials.pin) {
      sessionData = {
        token: 'bat_' + Math.random().toString(36).substring(2) + Date.now().toString(36),
        username: credentials.username,
        email: credentials.email,
        displayName: credentials.displayName,
        avatar: credentials.avatar,
        role: credentials.role,
        roleKey: normalizeRoleKey(credentials.role),
        authMode: 'local',
        loggedInAt: new Date().toISOString(),
        expiresAt: rememberMe ? Date.now() + 14 * 24 * 60 * 60 * 1000 : Date.now() + 24 * 60 * 60 * 1000
      };
    }
  } else if (identifier && password) {
    const rawIdentifier = identifier.trim();
    const id = rawIdentifier.toLowerCase();

    if (!isDevMode && (!isSupabaseConfigured || !supabase)) {
      throw new Error('Autentikasi Supabase belum dikonfigurasi untuk mode production.');
    }

    // 1. Jika identifier berupa email & Supabase aktif, verifikasi via Supabase Auth terlebih dahulu
    if (rawIdentifier.includes('@') && isSupabaseConfigured && supabase) {
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: id,
        password
      });

      if (!authError && authData?.user) {
        const metaRole = String(authData.user.app_metadata?.role || '').toUpperCase();
        const { data: profileRow } = await supabase
          .from('users')
          .select('id, nama, email, role, status')
          .eq('id', authData.user.id)
          .maybeSingle();

        const effectiveRole = String(profileRow?.role || metaRole || 'USER').toUpperCase();
        const isBanned = ['nonaktif', 'banned'].includes(String(profileRow?.status || '').toLowerCase());

        if (!ADMIN_ROLES.has(effectiveRole) || isBanned) {
          await supabase.auth.signOut().catch(() => {});
          customAuthError = 'Akun Supabase ini tidak memiliki hak akses Admin Blog atau sedang nonaktif.';
        } else {
          // Role efektif: gabungkan role Supabase dengan daftar tim blog (jika email cocok).
          let roleKey = normalizeRoleKey(effectiveRole);
          try {
            const teamMembers = await getBlogTeamMembers();
            const matched = teamMembers.find(
              m => String(m.email || '').toLowerCase() === String(authData.user.email || '').toLowerCase()
            );
            if (matched?.role) roleKey = normalizeRoleKey(matched.role);
          } catch {
            // abaikan kegagalan lookup tim, gunakan role Supabase
          }

          sessionData = {
            token: 'bat_supa_' + authData.user.id,
            supabaseUserId: authData.user.id,
            username: profileRow?.nama || authData.user.email.split('@')[0],
            email: profileRow?.email || authData.user.email,
            displayName: profileRow?.nama || credentials.displayName,
            avatar: credentials.avatar,
            role: effectiveRole === 'SUPER_ADMIN' ? 'Super Admin Blog' : 'Admin Blog',
            roleKey,
            authMode: 'supabase',
            loggedInAt: new Date().toISOString(),
            expiresAt: rememberMe ? Date.now() + 14 * 24 * 60 * 60 * 1000 : Date.now() + 24 * 60 * 60 * 1000
          };
        }
      }
    }

    // 2. Fallback ke kredensial lokal (hanya untuk mode pengembangan DEV)
    if (isDevMode && !sessionData && !customAuthError) {
      const isUserMatch = id === credentials.username.toLowerCase() || id === credentials.email.toLowerCase();
      const isPassMatch = password === credentials.password;

      if (isUserMatch && isPassMatch) {
        sessionData = {
          token: 'bat_' + Math.random().toString(36).substring(2) + Date.now().toString(36),
          username: credentials.username,
          email: credentials.email,
          displayName: credentials.displayName,
          avatar: credentials.avatar,
          role: credentials.role,
          roleKey: normalizeRoleKey(credentials.role),
          authMode: 'local',
          loggedInAt: new Date().toISOString(),
          expiresAt: rememberMe ? Date.now() + 14 * 24 * 60 * 60 * 1000 : Date.now() + 24 * 60 * 60 * 1000
        };
      }
    }
  }

  if (!sessionData) {
    const att = recordFailedAttempt();
    if (customAuthError) {
      throw new Error(customAuthError);
    }
    const remainingTries = Math.max(0, 5 - att.count);
    if (remainingTries === 0) {
      throw new Error('5x Percobaan gagal berturut-turut. Akses dikunci selama 45 detik.');
    }
    throw new Error(`Kredensial tidak valid. Sisa percobaan: ${remainingTries}x.`);
  }

  // Berhasil login
  clearFailedAttempts();

  if (rememberMe) {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(sessionData));
  } else {
    sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(sessionData));
  }

  return sessionData;
};

export const isSupabaseBlogAdminActive = () => {
  return Boolean(isSupabaseConfigured && supabase && getAdminSession()?.authMode === 'supabase');
};

/**
 * Logout admin
 */
export const logoutAdmin = () => {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY) || sessionStorage.getItem(AUTH_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    localStorage.removeItem(AUTH_STORAGE_KEY);
    sessionStorage.removeItem(AUTH_STORAGE_KEY);

    if (parsed?.authMode === 'supabase' && isSupabaseConfigured && supabase) {
      supabase.auth.signOut().catch((err) => {
        console.warn('Supabase admin signOut warning:', err);
      });
    }
  } catch (e) {
    console.warn('Error during admin logout:', e);
  }
};

/**
 * 🛡️ Role-Based Access Control (RBAC) & Manajemen Tim Multi-User
 */
const TEAM_STORAGE_KEY = 'blog_admin_team_members';

export const BLOG_ROLES = {
  SUPER_ADMIN: {
    label: 'Super Admin',
    description: 'Akses penuh ke seluruh pengaturan, tim, data, dan konten.',
    permissions: ['*']
  },
  ADMIN: {
    label: 'Admin',
    description: 'Kelola artikel, komentar, kategori, media, dan anggota tim.',
    permissions: ['overview', 'posts', 'calendar', 'media', 'comments', 'categories', 'authors', 'analytics', 'newsletter', 'data', 'settings', 'manage_users']
  },
  EDITOR: {
    label: 'Editor',
    description: 'Sunting, jadwalkan, dan terbitkan artikel serta moderasi komentar.',
    permissions: ['overview', 'posts', 'calendar', 'media', 'comments', 'categories', 'authors', 'analytics', 'newsletter']
  },
  AUTHOR: {
    label: 'Author',
    description: 'Tulis dan kelola draf artikel, media, dan lihat ringkasan.',
    permissions: ['overview', 'posts', 'calendar', 'media']
  },
  MODERATOR: {
    label: 'Moderator',
    description: 'Fokus moderasi komentar dan tinjauan konten.',
    permissions: ['overview', 'comments', 'analytics']
  }
};

export const normalizeRoleKey = (roleStr = '') => {
  const upper = String(roleStr || '').toUpperCase().replace(/\s+/g, '_');
  if (upper.includes('SUPER')) return 'SUPER_ADMIN';
  if (BLOG_ROLES[upper]) return upper;
  if (upper.includes('ADMIN')) return 'ADMIN';
  if (upper.includes('EDITOR')) return 'EDITOR';
  if (upper.includes('MODERATOR')) return 'MODERATOR';
  if (upper.includes('AUTHOR') || upper.includes('PENULIS')) return 'AUTHOR';
  // Fail-closed: role tak dikenal mendapat hak paling minim, bukan akses penuh.
  return 'AUTHOR';
};

export const hasPermission = (session, permission) => {
  if (!session) return false;
  const roleKey = normalizeRoleKey(session.roleKey || session.role);
  const roleConfig = BLOG_ROLES[roleKey] || BLOG_ROLES.AUTHOR;
  if (roleConfig.permissions.includes('*')) return true;
  return roleConfig.permissions.includes(permission);
};

const DEFAULT_TEAM_MEMBERS = [
  {
    id: 'team_super_1',
    name: 'M. Syaiful Mukmin',
    email: 'admin@blog.id',
    role: 'SUPER_ADMIN',
    status: 'active',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    createdAt: '2026-01-01T00:00:00Z'
  }
];

export const getBlogTeamMembers = async () => {
  let localList = [];
  try {
    const raw = localStorage.getItem(TEAM_STORAGE_KEY);
    localList = raw ? JSON.parse(raw) : DEFAULT_TEAM_MEMBERS;
  } catch {
    localList = DEFAULT_TEAM_MEMBERS;
  }

  if (isSupabaseConfigured && supabase && getAdminSession()?.authMode === 'supabase') {
    try {
      const { data, error } = await supabase
        .from('blog_team_members')
        .select('*')
        .order('created_at', { ascending: true });
      if (!error && Array.isArray(data) && data.length > 0) {
        const mapped = data.map(m => ({
          id: m.id,
          name: m.name,
          email: m.email,
          role: m.role,
          status: m.status || 'active',
          avatar: m.avatar || '',
          createdAt: m.created_at
        }));
        localStorage.setItem(TEAM_STORAGE_KEY, JSON.stringify(mapped));
        return mapped;
      }
    } catch {
      // fallback ke lokal
    }
  }
  return localList;
};

export const saveBlogTeamMember = async (member) => {
  const list = await getBlogTeamMembers();
  const id = member.id || `team_${Date.now()}`;
  const normalized = {
    id,
    name: member.name?.trim() || 'Anggota Tim',
    email: member.email?.trim().toLowerCase() || '',
    role: normalizeRoleKey(member.role),
    status: member.status || 'active',
    avatar: member.avatar?.trim() || '',
    createdAt: member.createdAt || new Date().toISOString()
  };

  const exists = list.some(m => m.id === id);
  const updated = exists ? list.map(m => (m.id === id ? normalized : m)) : [...list, normalized];
  localStorage.setItem(TEAM_STORAGE_KEY, JSON.stringify(updated));

  if (isSupabaseConfigured && supabase && getAdminSession()?.authMode === 'supabase') {
    try {
      await supabase.from('blog_team_members').upsert({
        id: normalized.id,
        name: normalized.name,
        email: normalized.email,
        role: normalized.role,
        status: normalized.status,
        avatar: normalized.avatar
      });
    } catch (err) {
      console.warn('Supabase save team member warning:', err);
    }
  }
  return normalized;
};

export const deleteBlogTeamMember = async (memberId) => {
  const list = await getBlogTeamMembers();
  const filtered = list.filter(m => m.id !== memberId);
  localStorage.setItem(TEAM_STORAGE_KEY, JSON.stringify(filtered));

  if (isSupabaseConfigured && supabase && getAdminSession()?.authMode === 'supabase') {
    try {
      await supabase.from('blog_team_members').delete().eq('id', memberId);
    } catch (err) {
      console.warn('Supabase delete team member warning:', err);
    }
  }
  return true;
};
