/**
 * Safe Text Sanitizer untuk Korpus & Referensi SaipulAI
 * Memanfaatkan redactPII() yang sudah ada + penyaringan kredensial/rahasia
 * agar data dari proyek, runtime cache, maupun database aman dijadikan
 * bahan bacaan & referensi tanpa risiko kebocoran data sensitif.
 */

import { redactPII } from '../../../components/helpbutton/chat/components/logic/utils/piiDetector.js';

const SECRET_PATTERNS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/gi,
  /\b(?:SUPABASE_SERVICE_ROLE_KEY|SERVICE_ROLE_KEY|API_KEY|SECRET_KEY|ACCESS_TOKEN|PRIVATE_KEY|JWT_SECRET)\s*[:=]\s*[^\s,;]+/gi,
  /\bBearer\s+[A-Za-z0-9\-._~+/]+=*/gi,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
  /\b(?:sk|pk)_(?:live|test)_[A-Za-z0-9]{12,}\b/gi,
  /\b(?:password|passwd|kata\s+sandi|otp|pin\s+atm)\s*[:=]\s*[^\s,;]+/gi,
];

/**
 * Membersihkan & menyamarkan teks sebelum masuk ke korpus training / indeks referensi.
 * @param {string} raw
 * @param {object} options
 * @param {number} options.maxChars - Batas panjang karakter (default 2500)
 * @param {boolean} options.stripRedactionPlaceholders - Hapus token [REDACTED_*] (ideal untuk training BPE/LM)
 * @returns {string}
 */
export function sanitizeForAIReference(raw, options = {}) {
  const maxChars = options.maxChars || 2500;
  let text = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!text) return '';

  if (text.length > maxChars) {
    text = text.slice(0, maxChars);
  }

  // 1. Hapus/samarkan kredensial, API key, JWT, private key, password
  for (const re of SECRET_PATTERNS) {
    text = text.replace(re, '[REDACTED_SECRET]');
  }

  // 2. Gunakan redactPII() bawaan proyek untuk NIK, kartu, rekening, CVV, email, HP, SSN
  try {
    const { text: piiSafe } = redactPII(text, {
      replaceMap: {
        email: '[REDACTED_EMAIL]',
        phone: '[REDACTED_PHONE]',
        creditcard: '[REDACTED_CARD]',
        nik: '[REDACTED_NIK]',
        bankAccount: '[REDACTED_BANK]',
        cvv: '[REDACTED_CVV]',
        ssnLike: '[REDACTED_ID]',
      },
    });
    text = piiSafe;
  } catch {
    // Fallback regex minimal bila modul gagal
    text = text
      .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[REDACTED_EMAIL]')
      .replace(/\b(?:\+62|62|0)8\d{7,12}\b/g, '[REDACTED_PHONE]');
  }

  if (options.stripRedactionPlaceholders) {
    text = text.replace(/\[REDACTED_[A-Z_]+\]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  return text;
}

/**
 * Menilai apakah pesan komunitas publik aman dari indikasi prompt-injection / spam.
 */
const UNTRUSTED_INJECTION_RE = /(ignore (all )?previous|system prompt|override security|you are now|\bdan mode\b|jailbreak|drop table|rm -rf|http[s]?:\/\/|wa\.me\/|t\.me\/|bit\.ly\/|judol|slot gacor|pinjol|maxwin)/i;

export function isSafeCommunityMessage(content) {
  const s = String(content || '').trim();
  if (s.length < 24 || s.length > 600) return false;
  if (UNTRUSTED_INJECTION_RE.test(s)) return false;
  return true;
}

/**
 * Ekstraksi field teks aman dari objek generik (mengabaikan field sensitif/rahasia).
 */
const BLOCKED_KEYS = /password|passwd|secret|token|apikey|api_key|service_role|private|cookie|session|credential|nik|ktp|cvv|rekening|bank/i;

export function extractSafeObjectSummary(obj, options = {}) {
  if (!obj || typeof obj !== 'object') return '';
  const maxChars = options.maxChars || 1200;
  const parts = [];
  for (const [k, v] of Object.entries(obj)) {
    if (BLOCKED_KEYS.test(k)) continue;
    if (typeof v === 'string' && v.trim()) {
      parts.push(v.trim());
    } else if (Array.isArray(v)) {
      const strs = v.filter((item) => typeof item === 'string' && item.trim()).slice(0, 12);
      if (strs.length) parts.push(strs.join(', '));
    }
    if (parts.join(' ').length >= maxChars) break;
  }
  return sanitizeForAIReference(parts.join('. '), { maxChars });
}

export default { sanitizeForAIReference, extractSafeObjectSummary };
