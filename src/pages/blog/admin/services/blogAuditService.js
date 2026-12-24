/**
 * 🧾 blogAuditService.js
 * Jejak audit aktivitas admin blog: siapa melakukan apa dan kapan.
 * Tersimpan lokal (maksimal 300 entri) + sinkron best-effort ke tabel Supabase
 * `blog_audit_logs` bila sesi admin Supabase aktif.
 */

import { supabase, isSupabaseConfigured } from '../../../../lib/supabaseClient';
import { getAdminSession } from './blogAdminAuth';

const AUDIT_STORAGE_KEY = 'blog_audit_log';
const AUDIT_MAX_ENTRIES = 300;

const readLogs = () => {
  try {
    const raw = localStorage.getItem(AUDIT_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeLogs = (logs) => {
  try {
    localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(logs.slice(0, AUDIT_MAX_ENTRIES)));
  } catch {
    // ignore quota errors
  }
};

/**
 * Catat satu aktivitas admin. Aman dipanggil tanpa await (fire-and-forget).
 * @param {{ action: string, targetType?: string, targetId?: string, label?: string, details?: string }} event
 */
export const logAuditEvent = (event = {}) => {
  try {
    const session = getAdminSession();
    const entry = {
      id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      action: event.action || 'unknown',
      targetType: event.targetType || '',
      targetId: String(event.targetId || ''),
      label: event.label || '',
      details: event.details || '',
      actor: session?.displayName || session?.email || 'Anonim',
      actorRole: session?.roleKey || session?.role || '',
      authMode: session?.authMode || '',
      createdAt: new Date().toISOString()
    };

    writeLogs([entry, ...readLogs()]);

    if (isSupabaseConfigured && supabase && session?.authMode === 'supabase') {
      supabase
        .from('blog_audit_logs')
        .insert({
          action: entry.action,
          target_type: entry.targetType,
          target_id: entry.targetId,
          label: entry.label,
          details: entry.details,
          actor: entry.actor,
          actor_role: entry.actorRole,
          created_at: entry.createdAt
        })
        .then(() => {})
        .catch(() => {});
    }

    return entry;
  } catch {
    return null;
  }
};

export const getAuditLogs = () => readLogs();

/**
 * Ambil jejak audit dari server (blog_audit_logs). Mengembalikan [] bila
 * sesi bukan Supabase / tabel belum ada — pemanggil bisa fallback ke lokal.
 * Log server adalah yang ditampilkan di UI agar tidak bisa dibersihkan
 * dari satu browser.
 */
export const fetchServerAuditLogs = async (limit = 100) => {
  if (!isSupabaseConfigured || !supabase) return [];
  const session = getAdminSession();
  if (session?.authMode !== 'supabase') return [];
  try {
    const { data, error } = await supabase
      .from('blog_audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error || !Array.isArray(data)) return [];
    return data.map((row) => ({
      id: `srv-${row.id}`,
      action: row.action || 'unknown',
      targetType: row.target_type || '',
      targetId: row.target_id || '',
      label: row.label || '',
      details: row.details || '',
      actor: row.actor || '',
      actorRole: row.actor_role || '',
      source: 'server',
      createdAt: row.created_at,
    }));
  } catch {
    return [];
  }
};

export const clearAuditLogs = () => {
  writeLogs([]);
  return true;
};

export const exportAuditLogsCsv = (logs = readLogs()) => {
  const header = ['waktu', 'aktor', 'role', 'aksi', 'target', 'label', 'detail'];
  const rows = logs.map(l => [
    l.createdAt,
    l.actor,
    l.actorRole,
    l.action,
    `${l.targetType}:${l.targetId}`,
    l.label,
    l.details
  ]);
  const csv = [header, ...rows]
    .map(cols => cols.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');

  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `audit-log-blog-${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  return true;
};
