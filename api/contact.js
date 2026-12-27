/**
 * Contact Form Server Proxy (/api/contact)
 * Melindungi URL SheetDB agar tidak terekspos ke bundle frontend (tanpa prefix VITE_).
 * Mendukung Vite Dev/Preview Middleware, Node.js HTTP, dan Netlify Functions.
 */

import fs from 'node:fs';
import path from 'node:path';

const MAX_PAYLOAD_BYTES = 16 * 1024; // 16 KB
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 menit
const MAX_REQUESTS_PER_WINDOW = 10;
const rateLimitMap = new Map();

const SECURITY_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin'
};

function readEnvFallback(key) {
  if (process.env[key]) return process.env[key].trim();
  for (const filename of ['.env.local', '.env']) {
    try {
      const filePath = path.resolve(process.cwd(), filename);
      if (!fs.existsSync(filePath)) continue;
      const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
      for (const raw of lines) {
        const line = raw.trim();
        if (!line || line.startsWith('#')) continue;
        const eqIdx = line.indexOf('=');
        if (eqIdx === -1) continue;
        if (line.slice(0, eqIdx).trim() === key) {
          let val = line.slice(eqIdx + 1).trim();
          if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
            val = val.slice(1, -1);
          }
          return val;
        }
      }
    } catch {
      // Abaikan error pembacaan file env lokal
    }
  }
  return '';
}

function isRateLimited(ip) {
  const clientIp = String(ip || '127.0.0.1').slice(0, 45);
  const now = Date.now();
  const timestamps = (rateLimitMap.get(clientIp) || []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (timestamps.length >= MAX_REQUESTS_PER_WINDOW) {
    rateLimitMap.set(clientIp, timestamps);
    return true;
  }
  timestamps.push(now);
  rateLimitMap.set(clientIp, timestamps);
  if (rateLimitMap.size > 2000) {
    const firstKey = rateLimitMap.keys().next().value;
    if (firstKey) rateLimitMap.delete(firstKey);
  }
  return false;
}

function parseNodeBody(req) {
  return new Promise((resolve, reject) => {
    if (req.body && typeof req.body === 'object') return resolve(req.body);
    if (typeof req.body === 'string') {
      if (Buffer.byteLength(req.body) > MAX_PAYLOAD_BYTES) return reject(new Error('PAYLOAD_TOO_LARGE'));
      try {
        return resolve(JSON.parse(req.body || '{}'));
      } catch (err) {
        return reject(err);
      }
    }
    let data = '';
    let bytes = 0;
    req.on('data', (chunk) => {
      bytes += chunk.length;
      if (bytes > MAX_PAYLOAD_BYTES) {
        req.destroy?.();
        return reject(new Error('PAYLOAD_TOO_LARGE'));
      }
      data += chunk;
    });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

async function handleContactFetch() {
  const sheetDbUrl = readEnvFallback('SHEETDB_URL');
  if (!sheetDbUrl) {
    return {
      statusCode: 503,
      payload: { success: false, error: 'Layanan penyimpanan kontak belum dikonfigurasi di server.' }
    };
  }

  try {
    const upstreamRes = await fetch(sheetDbUrl, { method: 'GET' });
    if (!upstreamRes.ok) {
      return {
        statusCode: 502,
        payload: { success: false, error: 'Gagal mengambil pesan dari layanan penyimpanan.' }
      };
    }

    const data = await upstreamRes.json();
    return {
      statusCode: 200,
      payload: data
    };
  } catch {
    return {
      statusCode: 502,
      payload: { success: false, error: 'Terjadi kesalahan saat menghubungi layanan penyimpanan.' }
    };
  }
}

function buildSheetDbMatchUrl(sheetDbUrl, matchColumn, matchValue) {
  const allowedColumns = ['id', 'timestamp', 'date', 'email', 'name'];
  const col = allowedColumns.includes(matchColumn) ? matchColumn : 'date';
  const val = String(matchValue || '').trim();
  if (!val) return null;
  const base = sheetDbUrl.replace(/\/+$/, '');
  return `${base}/${encodeURIComponent(col)}/${encodeURIComponent(val)}`;
}

async function handleContactUpdate(body) {
  const sheetDbUrl = readEnvFallback('SHEETDB_URL');
  if (!sheetDbUrl) {
    return {
      statusCode: 503,
      payload: { success: false, error: 'Layanan penyimpanan kontak belum dikonfigurasi di server.' }
    };
  }

  const targetUrl = buildSheetDbMatchUrl(sheetDbUrl, body?.matchColumn, body?.matchValue);
  if (!targetUrl) {
    return {
      statusCode: 400,
      payload: { success: false, error: 'Parameter pencarian pesan (matchColumn/matchValue) tidak valid.' }
    };
  }

  const adminReply = String(body?.admin_reply ?? '').trim().slice(0, 3000);
  const replyDate = String(body?.reply_date ?? '').trim().slice(0, 64);
  const adminName = String(body?.admin_name ?? 'Admin').trim().slice(0, 120) || 'Admin';

  try {
    const upstreamRes = await fetch(targetUrl, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        data: {
          admin_reply: adminReply,
          reply_date: replyDate,
          admin_name: adminName,
        }
      })
    });

    if (!upstreamRes.ok) {
      return {
        statusCode: 502,
        payload: { success: false, error: 'Gagal memperbarui balasan di SheetDB. Pastikan kolom admin_reply, reply_date, dan admin_name sudah ada di Google Sheet.' }
      };
    }

    const data = await upstreamRes.json().catch(() => ({}));
    return {
      statusCode: 200,
      payload: { success: true, message: 'Balasan admin berhasil disimpan.', data }
    };
  } catch {
    return {
      statusCode: 502,
      payload: { success: false, error: 'Terjadi kesalahan saat memperbarui data di SheetDB.' }
    };
  }
}

async function handleContactDelete(body) {
  const sheetDbUrl = readEnvFallback('SHEETDB_URL');
  if (!sheetDbUrl) {
    return {
      statusCode: 503,
      payload: { success: false, error: 'Layanan penyimpanan kontak belum dikonfigurasi di server.' }
    };
  }

  const targetUrl = buildSheetDbMatchUrl(sheetDbUrl, body?.matchColumn, body?.matchValue);
  if (!targetUrl) {
    return {
      statusCode: 400,
      payload: { success: false, error: 'Parameter pencarian pesan (matchColumn/matchValue) tidak valid.' }
    };
  }

  try {
    const upstreamRes = await fetch(targetUrl, { method: 'DELETE' });
    if (!upstreamRes.ok) {
      return {
        statusCode: 502,
        payload: { success: false, error: 'Gagal menghapus pesan di SheetDB.' }
      };
    }

    const data = await upstreamRes.json().catch(() => ({}));
    return {
      statusCode: 200,
      payload: { success: true, message: 'Pesan berhasil dihapus.', data }
    };
  } catch {
    return {
      statusCode: 502,
      payload: { success: false, error: 'Terjadi kesalahan saat menghapus data di SheetDB.' }
    };
  }
}

// Verifikasi token reCAPTCHA v3 di server (Google siteverify).
// Aktif hanya bila secret dikonfigurasi di server (RECAPTCHA_SECRET_KEY,
// fallback nama lama VITE_RECAPTCHA_SECRET_KEY). Tanpa secret, fungsi
// mengembalikan { skipped: true } agar perilaku lama tetap jalan.
async function verifyRecaptchaToken(token, clientIp) {
  const secret = readEnvFallback('RECAPTCHA_SECRET_KEY') || readEnvFallback('VITE_RECAPTCHA_SECRET_KEY');
  if (!secret) return { skipped: true };
  const cleanToken = String(token || '').trim();
  if (!cleanToken) return { ok: false, reason: 'Token verifikasi keamanan tidak ada.' };
  try {
    const params = new URLSearchParams({ secret, response: cleanToken });
    const ip = String(clientIp || '').trim();
    if (ip && ip !== '127.0.0.1') params.set('remoteip', ip.slice(0, 45));
    const res = await fetch('https://www.google.com/recaptcha/api/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    });
    const data = await res.json().catch(() => null);
    if (!data || data.success !== true) return { ok: false, reason: 'Verifikasi keamanan ditolak server.' };
    const minScore = Number(readEnvFallback('RECAPTCHA_MIN_SCORE')) || 0.5;
    if (typeof data.score === 'number' && data.score < minScore) {
      return { ok: false, reason: 'Skor keamanan terlalu rendah.' };
    }
    if (data.action && data.action !== 'submit_contact_form') {
      return { ok: false, reason: 'Aksi verifikasi tidak sesuai.' };
    }
    return { ok: true, score: data.score };
  } catch {
    return { ok: false, reason: 'Layanan verifikasi keamanan tidak terjangkau.' };
  }
}

async function handleContactSubmission(body, clientIp) {
  if (isRateLimited(clientIp)) {
    return {
      statusCode: 429,
      payload: { success: false, error: 'Terlalu banyak permintaan. Silakan coba lagi nanti.' }
    };
  }

  const recaptcha = await verifyRecaptchaToken(body?.recaptcha_token, clientIp);
  if (recaptcha.ok === false) {
    return {
      statusCode: 403,
      payload: { success: false, error: `Verifikasi keamanan gagal. ${recaptcha.reason}` }
    };
  }

  const sheetDbUrl = readEnvFallback('SHEETDB_URL');
  if (!sheetDbUrl) {
    return {
      statusCode: 503,
      payload: { success: false, error: 'Layanan penyimpanan kontak belum dikonfigurasi di server.' }
    };
  }

  const name = String(body?.name || '').trim().slice(0, 120);
  const email = String(body?.email || '').trim().slice(0, 160);
  const message = String(body?.message || '').trim().slice(0, 3000);
  const date = String(body?.date || '').trim().slice(0, 64);
  const timestamp = String(body?.timestamp || new Date().toISOString()).trim().slice(0, 64);
  const recaptchaToken = String(body?.recaptcha_token || '').trim().slice(0, 2048);

  if (!name || !email || !message) {
    return {
      statusCode: 400,
      payload: { success: false, error: 'Nama, email, dan pesan wajib diisi.' }
    };
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return {
      statusCode: 400,
      payload: { success: false, error: 'Format email tidak valid.' }
    };
  }

  const upstreamRes = await fetch(sheetDbUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      data: {
        name,
        email,
        message,
        date,
        timestamp,
        recaptcha_token: recaptchaToken
      }
    })
  });

  if (!upstreamRes.ok) {
    return {
      statusCode: 502,
      payload: { success: false, error: 'Gagal meneruskan pesan ke layanan penyimpanan.' }
    };
  }

  return {
    statusCode: 201,
    payload: { success: true, message: 'Pesan berhasil disimpan.' }
  };
}

/**
 * Adapter Netlify Functions / AWS Lambda: handler(event, context).
 * Dipakai lewat named export agar bundler Netlify tidak bergantung pada
 * interop default-import (`import_contact.default is not a function`).
 * Argumen kedua (context) sengaja diabaikan: deteksi Lambda tidak boleh
 * bergantung pada `context` kosong, karena Netlify selalu mengisinya.
 */
export async function handleContactEvent(event) {
  const method = (event?.httpMethod || event?.requestContext?.http?.method || 'GET').toUpperCase();
  if (method === 'OPTIONS') {
    return { statusCode: 204, headers: SECURITY_HEADERS, body: '' };
  }
  if (method === 'GET') {
    const result = await handleContactFetch();
    return {
      statusCode: result.statusCode,
      headers: SECURITY_HEADERS,
      body: JSON.stringify(result.payload)
    };
  }
  if (!['POST', 'PATCH', 'DELETE'].includes(method)) {
    return {
      statusCode: 405,
      headers: SECURITY_HEADERS,
      body: JSON.stringify({ success: false, error: 'Metode tidak diizinkan.' })
    };
  }

  try {
    const rawBody =
      event?.isBase64Encoded && typeof event.body === 'string'
        ? Buffer.from(event.body, 'base64').toString('utf8')
        : event?.body || '{}';
    if (Buffer.byteLength(rawBody) > MAX_PAYLOAD_BYTES) {
      return {
        statusCode: 413,
        headers: SECURITY_HEADERS,
        body: JSON.stringify({ success: false, error: 'Ukuran payload melebihi batas.' })
      };
    }
    const parsed = typeof rawBody === 'string' ? JSON.parse(rawBody) : rawBody;
    const clientIp = event.headers?.['x-nf-client-connection-ip'] || event.headers?.['x-forwarded-for']?.split(',')[0]?.trim() || '127.0.0.1';
    const result =
      method === 'PATCH'
        ? await handleContactUpdate(parsed)
        : method === 'DELETE'
          ? await handleContactDelete(parsed)
          : await handleContactSubmission(parsed, clientIp);
    return {
      statusCode: result.statusCode,
      headers: SECURITY_HEADERS,
      body: JSON.stringify(result.payload)
    };
  } catch {
    return {
      statusCode: 400,
      headers: SECURITY_HEADERS,
      body: JSON.stringify({ success: false, error: 'Format JSON tidak valid.' })
    };
  }
}

function isLambdaEvent(req, res) {
  return Boolean(
    req &&
      (req.httpMethod || req.rawUrl || req.requestContext?.http?.method) &&
      typeof res?.setHeader !== 'function'
  );
}

/**
 * Adapter Node.js / Vite Middleware: handler(req, res).
 * Dipakai vite.config.js lewat default export (tetap dipertahankan).
 */
export async function handleContactMiddleware(req, res) {
  Object.entries(SECURITY_HEADERS).forEach(([k, v]) => res.setHeader(k, v));

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }

  if (req.method === 'GET') {
    const result = await handleContactFetch();
    res.statusCode = result.statusCode;
    return res.end(JSON.stringify(result.payload));
  }

  if (!['POST', 'PATCH', 'DELETE'].includes(req.method)) {
    res.statusCode = 405;
    return res.end(JSON.stringify({ success: false, error: 'Metode tidak diizinkan.' }));
  }

  try {
    const body = await parseNodeBody(req);
    const forwarded = req.headers?.['x-forwarded-for'];
    const clientIp = (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : null) || req.socket?.remoteAddress || '127.0.0.1';
    const result =
      req.method === 'PATCH'
        ? await handleContactUpdate(body)
        : req.method === 'DELETE'
          ? await handleContactDelete(body)
          : await handleContactSubmission(body, clientIp);
    res.statusCode = result.statusCode;
    return res.end(JSON.stringify(result.payload));
  } catch (err) {
    res.statusCode = err?.message === 'PAYLOAD_TOO_LARGE' ? 413 : 400;
    return res.end(JSON.stringify({
      success: false,
      error: err?.message === 'PAYLOAD_TOO_LARGE' ? 'Ukuran payload melebihi batas.' : 'Format request tidak valid.'
    }));
  }
}

/**
 * Dispatcher kompatibilitas: Lambda bila argumen pertama berbentuk event
 * (walaupun context ikut diteruskan), selain itu mode Node/Vite.
 */
export async function handler(req, res) {
  if (isLambdaEvent(req, res)) return handleContactEvent(req);
  return handleContactMiddleware(req, res);
}

export default handler;
