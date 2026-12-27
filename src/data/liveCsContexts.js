/**
 * Konteks halaman login/daftar untuk halaman transparansi
 * /live-cs/privacy dan /live-cs/security.
 *
 * Setiap halaman auth memproses data yang berbeda, jadi tautan dari halaman
 * auth membawa parameter ?from=<konteks>&action=<aksi>. Kedua halaman
 * transparansi membaca konteks itu untuk menampilkan banner penjelasan yang
 * relevan, menyetel filter kategori yang sesuai, dan menandai kartu yang
 * relevan dengan halaman asal pengunjung.
 */

export const LIVE_CS_CONTEXTS = {
  'live-discussion': {
    id: 'live-discussion',
    label: 'Live Discussion',
    loginPath: '/Live-Discussion/login',
    registerPath: '/Live-Discussion/daftar',
    shortNote:
      'Akun Live Discussion memakai email dan nama tampilan lewat Supabase Auth. Pesan, reaksi, polling, dan media yang Anda kirim tersimpan di server dan tampil publik di ruang diskusi.',
    privacyIntro:
      'Konteks halaman ini: akun Live Discussion. Email Anda tersembunyi dari anggota reguler oleh view public.profiles, tetapi pesan dan media yang dikirim tampil publik di room. Kategori filter di bawah disetel ke "Akun & Komunitas" dan kartu yang relevan ditandai.',
    securityIntro:
      'Konteks halaman ini: akun Live Discussion. Login memakai Supabase Auth (PKCE & JWT) dengan Row Level Security PostgreSQL, dan komunikasi ruang diskusi berjalan lewat Supabase Realtime terenkripsi. Kartu yang relevan untuk halaman asal Anda ditandai di bawah.',
    privacyCategory: 'Akun & Komunitas',
    securityCategory: 'Akun & Database',
    privacyCardIds: ['live_discussion_accounts', 'live_discussion_realtime', 'live_voice_dm_ai'],
    securityCardIds: ['auth_jwt_system', 'supabase_rls', 'live_discussion_security'],
  },
  general: {
    id: 'general',
    label: 'Akun Umum',
    loginPath: '/login',
    registerPath: '/register',
    shortNote:
      'Sesi akun umum disimpan sebagai token login di perangkat ini (localStorage). Jangan masuk dari perangkat bersama bila Anda tidak mempercayainya.',
    privacyIntro:
      'Konteks halaman ini: akun umum (/login & /register). Sesi login berupa token yang tersimpan di localStorage perangkat, dan situs ini tidak memakai cookie pelacak sendiri. Kartu yang relevan untuk halaman asal Anda ditandai di bawah.',
    securityIntro:
      'Konteks halaman ini: akun umum. Kata sandi di-hash Supabase Auth di sisi server dan sesi berjalan sebagai JWT yang tersimpan di perangkat Anda — siapa pun yang memegang perangkat dapat membaca token itu, jadi gunakan tombol purge di halaman Keamanan bila perlu. Kartu yang relevan ditandai di bawah.',
    privacyCategory: 'Penyimpanan & Pihak Ketiga',
    securityCategory: 'Akun & Database',
    privacyCardIds: ['browser_storage_cookies', 'third_party_processors'],
    securityCardIds: ['auth_jwt_system', 'admin_route_protection'],
  },
  'blog-admin': {
    id: 'blog-admin',
    label: 'Dashboard Blog (admin)',
    loginPath: '', // alamat login blog admin ada di dalam payload terenkripsi
    registerPath: null,
    shortNote: 'Halaman khusus pengelola blog.',
    privacyIntro: '',
    securityIntro: '',
    privacyCategory: 'Blog & Mini-Apps',
    securityCategory: 'Akun & Database',
    privacyCardIds: ['blog_and_interactions', 'blog_analytics_newsletter'],
    securityCardIds: ['admin_route_protection', 'supabase_rls'],
  },
  'maintenance-admin': {
    id: 'maintenance-admin',
    label: 'Console Maintenance (admin)',
    loginPath: '', // alamat login maintenance ada di dalam payload terenkripsi di bawah
    registerPath: null,
    shortNote: 'Akses khusus ADMIN/SUPER_ADMIN.',
    // Teks konteks maintenance TIDAK disimpan plaintext di sini — lihat
    // LIVE_CS_MAINTENANCE_PAYLOAD terenkripsi AES-GCM di bawah file ini.
    privacyIntro: '',
    securityIntro: '',
    privacyCategory: 'Penyimpanan & Pihak Ketiga',
    securityCategory: 'Akun & Database',
    privacyCardIds: ['maintenance_telemetry', 'data_retention_manual'],
    securityCardIds: ['maintenance_guard_system', 'admin_route_protection'],
  },
};

export function getLiveCsContext(id) {
  return LIVE_CS_CONTEXTS[id] || null;
}

export function getLiveCsContextBackPath(context, action) {
  if (!context) return '/';
  if (action === 'register' && context.registerPath) return context.registerPath;
  return context.loginPath;
}

/**
 * Gate khusus konteks tergate (maintenance-admin & blog-admin).
 *
 * Halaman login console maintenance adalah halaman tersembunyi, jadi konteks
 * maintenance TIDAK boleh bisa dibuka publik hanya dengan mengetik URL
 * /live-cs/privacy?from=maintenance-admin. Konteks ini hanya aktif bila
 * flag sesi (sessionStorage, berlaku 15 menit) ditandai saat pengguna
 * benar-benar mengklik tautan dari halaman login maintenance itu sendiri.
 * Tanpa flag itu, kedua halaman transparansi berperilaku seperti kunjungan
 * publik biasa.
 *
 * Catatan kejujuran teknis: ini gate tampilan berbasis sesi, bukan
 * enkripsi — teks konteks tetap berada di bundle JS. Karena itu teks
 * konteks maintenance sengaja dibuat setara dengan informasi yang sudah
 * terpublikasi di halaman transparansi; tidak ada kredensial/secret di sini.
 */
export const MAINTENANCE_CONTEXT_ID = 'maintenance-admin';
export const BLOG_ADMIN_CONTEXT_ID = 'blog-admin';

/** Konteks yang tergate sesi + terenkripsi (tidak bisa dibuka lewat URL). */
export const LIVE_CS_GATED_CONTEXT_IDS = [MAINTENANCE_CONTEXT_ID, BLOG_ADMIN_CONTEXT_ID];

export function isGatedLiveCsContext(contextId) {
  return LIVE_CS_GATED_CONTEXT_IDS.includes(contextId);
}

const LIVE_CS_CONTEXT_ACCESS_KEY = 'saipul_livecs_ctx_access_v1';
const LIVE_CS_CONTEXT_ACCESS_TTL_MS = 15 * 60 * 1000;

export function markLiveCsContextAccess(contextId, action = '') {
  if (!isGatedLiveCsContext(contextId)) return;
  try {
    sessionStorage.setItem(
      LIVE_CS_CONTEXT_ACCESS_KEY,
      JSON.stringify({ id: contextId, action: action || '', ts: Date.now() })
    );
  } catch {
    // Abaikan bila sessionStorage tidak tersedia.
  }
}

export function hasLiveCsContextAccess(contextId) {
  if (!isGatedLiveCsContext(contextId)) return true;
  try {
    const raw = sessionStorage.getItem(LIVE_CS_CONTEXT_ACCESS_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return parsed?.id === contextId && Date.now() - Number(parsed?.ts || 0) < LIVE_CS_CONTEXT_ACCESS_TTL_MS;
  } catch {
    return false;
  }
}

/**
 * Payload konteks maintenance yang TERENKRIPSI AES-GCM-256.
 *
 * Ciphertext ini aman berada di bundle publik, di URL, atau di mana pun:
 * tanpa kunci yang tepat dekripsi akan gagal (tag autentikasi GCM ikut
 * terenkripsi di `data`). Kuncinya HANYA ada di modul
 * src/pages/admin/maintenance/liveCsMaintenanceKey.js, yang hanya diimpor
 * oleh halaman login maintenance — bukan oleh halaman transparansi, bukan
 * oleh bundle publik lain. Kunci berpindah ke halaman transparansi hanya
 * melalui sessionStorage saat tautan diklik dari halaman login maintenance.
 */
export const LIVE_CS_MAINTENANCE_PAYLOAD = {
  iv: 'kPZ0GYnn0e6YYXJz',
  data: 'dOktggYIwun0CyubDbW7+2R4KuxvSZ1LwOuhDOjKI+Lf9GwviEWvle0OdDt41YzwPzzQYCLYSfSra84QLM9unp0PNeYT0PiYv9BsO6UEmKqMXRxP4aof9qqt7f+Ys0JKQXkJq932d0o75v20HKIlQB1bOHmJO0bkWwqnt56K1ib2AWzoc5n/aMBACyg9/VkU0cwBU5eD8Jh3qiFTuymzk8OLrPoR8hf2L3rcvoRHZ/HPFivZiQFV/5sVSdUc4Gr3J9z8WK4/dosNK+iMuVKVuPQ1EnFHXPox9GFvLS9Uc6I3F+mCGdLXPYZ61+ds41KFC0rCW6iNJcmFt83W7V4hSKbSdq0HWq/ye3jqSsJq/UEvBcEz6jwsH0zwgH3PQkOhbgpG0QQeqXKj9LKmLdezzMDSbz0OEOuoI2hX6bFvOTG2BQHbmq7hgj9pnXW5TCkg2Lc6yVYa2LGiw8W6lCgDb+SjHI8YPMJvwWbrt3flq5ppFy7mPQS+yVs++cHpt4of7kkvXimIL6gAgYwY13hkIiO/sVQzhGFCI5faBcyCbKpsTld4xXk25eokIj2h/qxZsrLPSt8ocvMIyE2wjPQ4g+lmNk4qWal8lKHbzm4tsLxgnx4qFoWd29ycPue73ieT6udRjzpJ8EJKZ6BpUn6H+DSyHBTBibFXPgoLedjjhcoh0Oe9BE8AIiyFHwKnb5svyCz0YX5qflQKh+7WQkY7Glpf1eJ055lKa73LCa1r+cEhmbxdtzBR6d2Qx9YT9JJkXF8dZ/U1mZ+OGY8UWlcYbn81DbaDDRJOS5LT4gEZHVHYf6vJJJcaHhPNWlXtNgCW5hzGsIKP+/ImK6pPm/s=',
};

/**
 * Payload konteks blog-admin yang TERENKRIPSI AES-GCM-256, setara dengan
 * payload maintenance di atas. Kuncinya hanya ada di modul
 * src/pages/blog/admin/liveCsBlogAdminKey.js (diimpor BlogAdminLogin dan
 * tab dashboard admin), tidak pernah di bundle publik lain.
 */
export const LIVE_CS_BLOG_ADMIN_PAYLOAD = {
  iv: 'dAPK6mJRi0TGVrsT',
  data: 'ZPo5Ot+rF2KvscG4NFeeXHLZ5zCQzkpVtzMlK9IBM9wt1+eKhuyTdQ5iPtTwiv10s4/WtJLro+VhzK+kmKXCWRpc3DTb4ZeH9edh5CChppWmKY0e6QTRS84tb2maXblI7wS+aFsU1YgniSpB3eEHO/0D+nKv38DkZksDGW7sGgTqnI93jyZMxO9Uxv5JdIHrCqwqU9hHUo3ZIwg9iKaKQqut5yjyd+bDBO4Zwc03y245+6e1wePcGrYYZTpTwfkPFjmfe4ibZWtmLKpjLlTSsattVfKCQ1a6YbhSB6zXL6Rjs1rTwSIcgUlFfwD77hVPsfr3+m/nt6mF1yVt+oPH0e9IqhNltKBF0Y/roQJI/nM/B67mFHyf9cazYx7xhSY0viYa/u+3rkcQ+y88eSY7XL28tHzzNx9+Z4xdCx9pG1eP52y9/hKBg6NMyXtkW0yiFsL+ye2EpWgSF+etpCUr+y+aVyGofFI5IkcL0+3wWNPk4c8iAS02Qek9ij9yjDRygEV+OuazfzaAmEXdsRAxiYjcpi11KZx/tFwQWPFcmBSiGyimoEkQBIu+putIMVFOOOuYzKQDaUzUpwt/KwN3TDjiwscArrPaI59j1HcPj8zmOVvgf8I2FZNxmICzvDRcg8v4PxMyz5BzDpYumHIHHUAg4XxgBRG6g/QpM3ETHoaBlgDJwztLD+92ceOqBYkCp+gVB6nuXZYR5P4Sr4cxkxAfiIj27Q595l/3nxE4Q3l5juyOL9HlwWuVXeH9XaEVIwvnEMPVSfgIcsqQK9ctalCM3mylatKWUgde5SscuWoa0WImDtESYJ9N05YJ3OhkDpAs2amg2sj5rdp4lZfFopdhw4PmA+R9+mkhAlvF6Yif6Wg+6GJsn4s=',
};

const LIVE_CS_CONTEXT_KEY_STORAGE = 'saipul_livecs_key_v1';

export function storeLiveCsContextKey(keyB64) {
  try {
    if (keyB64) sessionStorage.setItem(LIVE_CS_CONTEXT_KEY_STORAGE, String(keyB64));
  } catch {
    // Abaikan bila sessionStorage tidak tersedia.
  }
}

export function getStoredLiveCsContextKey() {
  try {
    return sessionStorage.getItem(LIVE_CS_CONTEXT_KEY_STORAGE);
  } catch {
    return null;
  }
}

function base64ToBytes(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function bytesToBase64(bytes) {
  let bin = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
  }
  return btoa(bin);
}

/**
 * Enkripsi payload konteks maintenance (dipakai dashboard admin saat
 * menyimpan). Mengembalikan { iv, data } base64 untuk disimpan sebagai
 * ciphertext di database — plaintext tidak pernah ditulis ke DB.
 */
export async function encryptLiveCsPayload(keyB64, plainObject) {
  if (!keyB64) throw new Error('Kunci konteks maintenance tidak tersedia.');
  const key = await crypto.subtle.importKey('raw', base64ToBytes(keyB64), { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipherBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(JSON.stringify(plainObject || {}))
  );
  return { iv: bytesToBase64(iv), data: bytesToBase64(new Uint8Array(cipherBuffer)) };
}

/**
 * Dekripsi payload konteks maintenance dengan kunci base64 dari
 * halaman login maintenance. Melempar error bila kunci tidak ada/salah —
 * itulah penentu "terbuka atau tidak", bukan lagi parameter URL.
 */
export async function decryptLiveCsPayload(keyB64, payload) {
  if (!keyB64) throw new Error('Kunci konteks maintenance tidak tersedia.');
  if (!payload?.iv || !payload?.data) throw new Error('Payload terenkripsi maintenance tidak tersedia.');
  const key = await crypto.subtle.importKey('raw', base64ToBytes(keyB64), { name: 'AES-GCM' }, false, ['decrypt']);
  const plainBuffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: base64ToBytes(payload.iv) },
    key,
    base64ToBytes(payload.data)
  );
  return JSON.parse(new TextDecoder().decode(plainBuffer));
}

export async function decryptLiveCsMaintenancePayload(keyB64) {
  return decryptLiveCsPayload(keyB64, LIVE_CS_MAINTENANCE_PAYLOAD);
}
