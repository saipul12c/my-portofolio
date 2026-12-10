/**
 * codeRunner.js — Eksekusi latihan kode JS terisolasi di Web Worker (Fase 5).
 *
 * Kode pengguna dijalankan di worker terpisah dengan timeout; pola berbahaya
 * (jaringan, impor dinamis, akses DOM) ditolak sebelum eksekusi. Di lingkungan
 * tanpa Worker (Node/test) fungsi mengembalikan unavailable secara jujur —
 * tidak ada eksekusi `eval`/`Function` di thread utama.
 */

const BLOCKED_PATTERNS = [
  /\bfetch\s*\(/,
  /XMLHttpRequest/,
  /WebSocket/,
  /importScripts\s*\(/,
  /\bimport\s*\(/,
  /\brequire\s*\(/,
  /\beval\s*\(/,
  /\bFunction\s*\(/,
  /\bdocument\b/,
  /\bwindow\b/,
  /\blocalStorage\b/,
  /\bsessionStorage\b/,
  /\bindexedDB\b/
];

export function validateRunnableCode(code = '') {
  if (typeof code !== 'string' || !code.trim()) return { ok: false, reason: 'Kode kosong.' };
  if (code.length > 8000) return { ok: false, reason: 'Kode terlalu panjang (maks 8000 karakter).' };
  for (const pattern of BLOCKED_PATTERNS) {
    if (pattern.test(code)) return { ok: false, reason: `Pola terlarang terdeteksi: ${pattern.source}. Untuk alasan keamanan, hanya kode komputasi murni yang boleh dijalankan.` };
  }
  return { ok: true };
}

export function extractRunnableCodeBlock(text = '') {
  const match = String(text || '').match(/```(?:js|javascript)?\s*\n([\s\S]*?)```/i);
  return match ? match[1] : null;
}

export async function runIsolatedJavaScript(code, { timeoutMs = 2000 } = {}) {
  const validation = validateRunnableCode(code);
  if (!validation.ok) return { ok: false, error: validation.reason };
  if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return { ok: false, error: 'Eksekusi kode hanya tersedia di browser (lingkungan ini tidak memiliki Web Worker).' };
  }
  const workerSource = `
    const logs = [];
    const fmt = (v) => { try { return typeof v === 'string' ? v : JSON.stringify(v); } catch { return String(v); } };
    console.log = (...a) => logs.push(a.map(fmt).join(' '));
    console.warn = console.log;
    console.error = console.log;
    self.onmessage = (e) => {
      let result;
      try {
        const code = e.data;
        result = eval(code);
      } catch (err) {
        self.postMessage({ ok: false, logs, error: String(err && err.message ? err.message : err) });
        return;
      }
      self.postMessage({ ok: true, logs, result: (() => { try { return JSON.stringify(result); } catch { return String(result); } })() });
    };
  `;
  const blob = new Blob([workerSource], { type: 'text/javascript' });
  const url = URL.createObjectURL(blob);
  return new Promise((resolve) => {
    let worker;
    try {
      worker = new Worker(url);
    } catch (err) {
      URL.revokeObjectURL(url);
      resolve({ ok: false, error: `Worker tidak dapat dibuat: ${err.message}` });
      return;
    }
    const timer = setTimeout(() => {
      try { worker.terminate(); } catch { /* ignore */ }
      URL.revokeObjectURL(url);
      resolve({ ok: false, error: `Timeout setelah ${timeoutMs}ms — kode dihentikan.` });
    }, timeoutMs);
    worker.onmessage = (e) => {
      clearTimeout(timer);
      try { worker.terminate(); } catch { /* ignore */ }
      URL.revokeObjectURL(url);
      const data = e.data || {};
      resolve(data.ok
        ? { ok: true, logs: data.logs || [], result: data.result }
        : { ok: false, logs: data.logs || [], error: data.error || 'Error saat menjalankan kode.' });
    };
    worker.onerror = (err) => {
      clearTimeout(timer);
      try { worker.terminate(); } catch { /* ignore */ }
      URL.revokeObjectURL(url);
      resolve({ ok: false, error: err.message || 'Error pada worker.' });
    };
    worker.postMessage(code);
  });
}
