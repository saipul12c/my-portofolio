import { supabase, isSupabaseConfigured } from '../lib/supabaseClient.js';

const QUEUE_KEY = 'saipul_remote_queue';
const MAX_QUEUE = 100;

function readQueue() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeQueue(items) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(QUEUE_KEY, JSON.stringify((items || []).slice(-MAX_QUEUE)));
  } catch {
    // privacy mode / quota / node: abaikan
  }
}

function enqueue(kind, row) {
  try {
    const queue = readQueue();
    queue.push({ kind, row, queuedAt: new Date().toISOString() });
    writeQueue(queue.slice(-MAX_QUEUE));
  } catch {
    // abaikan
  }
}

export function getQueueSize() {
  return readQueue().length;
}

function mapAttachmentsMeta(attachments) {
  if (!Array.isArray(attachments)) return [];
  return attachments.map((a) => {
    if (!a || typeof a !== 'object') return { name: String(a || ''), size: 0, type: '' };
    // Hanya metadata nama/ukuran/tipe — JANGAN pernah mengirim File mentah/base64.
    return {
      name: a.name || a.file?.name || '',
      size: a.size || a.file?.size || 0,
      type: a.type || a.file?.type || '',
    };
  });
}

async function insertRow(kind, row) {
  const table =
    kind === 'report' ? 'saipul_chat_reports' : kind === 'feedback' ? 'saipul_feedback' : 'saipul_analytics_events';
  const { error } = await supabase.from(table).insert(row);
  if (error) throw error;
}

let flushAttempted = false;

/**
 * Kirim satu laporan ke Supabase bila dikonfigurasi; bila gagal/tidak
 * dikonfigurasi, antrekan ke localStorage. TIDAK PERNAH throw.
 */
export async function syncReport(report = {}) {
  const safeReport = report && typeof report === 'object' ? report : {};
  const row = {
    message_text: safeReport.messageText || safeReport.messageSnippet || safeReport.message_text || '',
    reason: safeReport.reason || '',
    category: safeReport.category || null,
    severity: safeReport.severity || null,
    contains_pii: Boolean(safeReport.containsPii ?? safeReport.containsPersonalData ?? safeReport.contains_pii),
    reporter_contact: safeReport.reporterContact || safeReport.contactInfo || null,
    remote_id: safeReport.remoteId || safeReport.messageId || null,
    status: 'new',
    metadata: {
      messageText: safeReport.messageText || safeReport.messageSnippet || '',
      reason: safeReport.reason || '',
      category: safeReport.category || null,
      severity: safeReport.severity || null,
      containsPii: Boolean(safeReport.containsPii ?? safeReport.containsPersonalData),
      details: Array.isArray(safeReport.details) ? safeReport.details : [],
      attachments: mapAttachmentsMeta(safeReport.attachments),
      appVersion: safeReport.appVersion || safeReport.version || null,
      messageId: safeReport.messageId || null,
      conversationId: safeReport.conversationId || null,
      messageTimestamp: safeReport.messageTimestamp || null,
      timestamp: safeReport.timestamp || null,
    },
  };

  if (!flushAttempted && typeof window !== 'undefined') {
    flushAttempted = true;
    // Best-effort: replay antrean lama tanpa memblokir laporan ini bila gagal.
    flushQueue().catch(() => {});
  }

  if (!isSupabaseConfigured || !supabase) {
    enqueue('report', row);
    return { delivered: false, queued: true };
  }
  try {
    await insertRow('report', row);
    return { delivered: true, queued: false };
  } catch (err) {
    enqueue('report', row);
    return { delivered: false, queued: true, error: err?.message || String(err) };
  }
}

/**
 * Kirim feedback thumbs ke Supabase bila dikonfigurasi; bila gagal,
 * antrekan lokal. TIDAK PERNAH throw.
 */
export async function syncFeedback({ rating, messageText, replyText, metadata } = {}) {
  const normalizedRating = rating === 'down' ? 'down' : rating === 'up' ? 'up' : null;
  if (!normalizedRating) {
    return { delivered: false, queued: false, error: 'rating tidak valid (harus up/down)' };
  }
  const row = {
    rating: normalizedRating,
    message_text: messageText || '',
    reply_text: replyText || '',
    metadata: metadata && typeof metadata === 'object' ? metadata : {},
  };

  if (!flushAttempted && typeof window !== 'undefined') {
    flushAttempted = true;
    flushQueue().catch(() => {});
  }

  if (!isSupabaseConfigured || !supabase) {
    enqueue('feedback', row);
    return { delivered: false, queued: true };
  }
  try {
    await insertRow('feedback', row);
    return { delivered: true, queued: false };
  } catch (err) {
    enqueue('feedback', row);
    return { delivered: false, queued: true, error: err?.message || String(err) };
  }
}

/**
 * Analytics bersifat opt-in (pemanggil wajib men-gate). Fire-and-forget;
 * kegagalan ditelan (droppable, tidak diantrekan). Mengembalikan boolean.
 */
export async function syncAnalyticsEvent(eventType, payload) {
  if (!isSupabaseConfigured || !supabase || !eventType) return false;
  try {
    await insertRow('analytics', {
      event_type: String(eventType),
      payload: payload && typeof payload === 'object' ? payload : {},
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Replay antrean localStorage ke Supabase. Item yang berhasil dikirim
 * dihapus dari antrean; yang gagal tetap tertinggal untuk percobaan berikut.
 */
export async function flushQueue() {
  const result = { delivered: 0, remaining: 0, skipped: false };
  if (!isSupabaseConfigured || !supabase) {
    result.remaining = getQueueSize();
    result.skipped = true;
    return result;
  }
  const queue = readQueue();
  if (queue.length === 0) return result;

  const remainingItems = [];
  for (const item of queue) {
    if (!item || (item.kind !== 'report' && item.kind !== 'feedback') || !item.row) continue;
    try {
      await insertRow(item.kind, item.row);
      result.delivered += 1;
    } catch {
      remainingItems.push(item);
    }
  }
  writeQueue(remainingItems);
  result.remaining = remainingItems.length;
  return result;
}
