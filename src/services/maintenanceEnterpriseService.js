import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';

const STORAGE_KEYS = {
  contactTags: 'saipul_contact_local_tags_v1',
  incidentNotes: 'saipul_maint_incident_notes_v1',
  approvals: 'saipul_maint_approvals_v1',
  sessions: 'saipul_maint_sessions_v1',
  uptime: 'saipul_maint_uptime_history_v1',
  ipRules: 'saipul_maint_ip_rules_v1',
  sessionId: 'saipul_maint_current_session_id_v1',
  clientErrors: 'saipul_client_runtime_errors_v1',
};

function readLocal(key, fallback) {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal(key, value) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function getDeviceLabel() {
  if (typeof navigator === 'undefined') return 'Browser';
  const ua = navigator.userAgent || '';
  const os = ua.includes('Windows')
    ? 'Windows'
    : ua.includes('Mac')
      ? 'macOS'
      : ua.includes('Android')
        ? 'Android'
        : ua.includes('iPhone') || ua.includes('iPad')
          ? 'iOS'
          : ua.includes('Linux')
            ? 'Linux'
            : 'Device';
  const browser = ua.includes('Edg')
    ? 'Edge'
    : ua.includes('Chrome')
      ? 'Chrome'
      : ua.includes('Firefox')
        ? 'Firefox'
        : ua.includes('Safari')
          ? 'Safari'
          : 'Browser';
  return `${browser} · ${os}`;
}

export function isTableMissingError(err) {
  const msg = String(err?.message || err?.code || '').toLowerCase();
  return (
    err?.code === '42P01' ||
    err?.code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table') ||
    msg.includes('not found')
  );
}

// ---------------------------------------------------------------------------
// 1. RBAC GRANULAR PER TAB
// ---------------------------------------------------------------------------
export const ALL_CONSOLE_TABS = [
  'overview',
  'pages',
  'schedule',
  'access',
  'appearance',
  'contacts',
  'preview',
  'database',
  'security',
  'analytics',
  'cms',
  'ads',
  'social',
  'livecs',
];

export const AVAILABLE_CONSOLE_ROLES = ['SUPER_ADMIN', 'ADMIN', 'MODERATOR', 'OPERATOR'];

export const DEFAULT_RBAC_PERMISSIONS = {
  SUPER_ADMIN: [...ALL_CONSOLE_TABS],
  ADMIN: [...ALL_CONSOLE_TABS],
  OPERATOR: ['overview', 'pages', 'schedule', 'preview', 'analytics'],
  MODERATOR: ['contacts', 'cms', 'preview'],
};

export function canAccessConsoleTab(role, tabId, rbacConfig) {
  const normalizedRole = String(role || '').toUpperCase();
  if (normalizedRole === 'SUPER_ADMIN') return true;
  const map = rbacConfig && typeof rbacConfig === 'object' ? rbacConfig : DEFAULT_RBAC_PERMISSIONS;
  // Role tak dikenal/kosong: fail-closed (tidak ada tab). Sebelumnya fallback-nya
  // semua tab, sehingga typo role justru mendapat akses penuh di UI.
  const allowed = Array.isArray(map[normalizedRole])
    ? map[normalizedRole]
    : DEFAULT_RBAC_PERMISSIONS[normalizedRole] || [];
  return allowed.includes(tabId);
}

// ---------------------------------------------------------------------------
// 2. CONTACT TAGS SYNC (Supabase + localStorage fallback)
// ---------------------------------------------------------------------------
export async function fetchContactTags() {
  const local = readLocal(STORAGE_KEYS.contactTags, {});
  if (!isSupabaseConfigured || !supabase) {
    return { tags: local, source: 'local', tableMissing: true };
  }
  try {
    const { data, error } = await supabase
      .from('maintenance_contact_tags')
      .select('contact_key, tags, status, internal_note, updated_by, updated_at');
    if (error) throw error;
    const map = {};
    (data || []).forEach((row) => {
      if (row?.contact_key) {
        map[row.contact_key] = Array.isArray(row.tags) ? row.tags : [];
      }
    });
    const merged = { ...local, ...map };
    writeLocal(STORAGE_KEYS.contactTags, merged);
    return { tags: merged, source: 'supabase', tableMissing: false };
  } catch (err) {
    return { tags: local, source: 'local', tableMissing: isTableMissingError(err) };
  }
}

export async function saveContactTag(contactKey, tagsArray, adminName = 'Admin') {
  const cleanTags = Array.from(new Set((Array.isArray(tagsArray) ? tagsArray : []).filter(Boolean)));
  const current = readLocal(STORAGE_KEYS.contactTags, {});
  const next = { ...current, [contactKey]: cleanTags };
  if (cleanTags.length === 0) delete next[contactKey];
  writeLocal(STORAGE_KEYS.contactTags, next);

  if (!isSupabaseConfigured || !supabase) {
    return { synced: false, source: 'local' };
  }
  try {
    if (cleanTags.length === 0) {
      await supabase.from('maintenance_contact_tags').delete().eq('contact_key', contactKey);
    } else {
      const { error } = await supabase.from('maintenance_contact_tags').upsert({
        contact_key: contactKey,
        tags: cleanTags,
        updated_by: adminName,
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
    }
    return { synced: true, source: 'supabase' };
  } catch {
    return { synced: false, source: 'local' };
  }
}

// ---------------------------------------------------------------------------
// 3. SERVER-SIDE CLIENT ERROR LOGS
// ---------------------------------------------------------------------------
export async function syncClientErrorToServer({ message, stack = '', path = '/', source = 'GlobalErrorBoundary', userAgent = '' }) {
  if (!isSupabaseConfigured || !supabase || !message) return false;
  try {
    const { error } = await supabase.from('maintenance_client_errors').insert({
      message: String(message).slice(0, 900),
      stack: String(stack).slice(0, 2000),
      path: String(path).slice(0, 200),
      source: String(source).slice(0, 80),
      user_agent: String(userAgent).slice(0, 200),
    });
    return !error;
  } catch {
    return false;
  }
}

export async function fetchServerClientErrors(limit = 50) {
  const local = readLocal(STORAGE_KEYS.clientErrors, []);
  if (!isSupabaseConfigured || !supabase) {
    return { errors: local, source: 'local', tableMissing: true };
  }
  try {
    const { data, error } = await supabase
      .from('maintenance_client_errors')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    const normalized = (data || []).map((row) => ({
      id: row.id,
      message: row.message,
      stack: row.stack,
      path: row.path,
      source: row.source,
      timestamp: row.created_at,
      userAgent: row.user_agent,
      resolved: Boolean(row.resolved),
    }));
    return { errors: normalized, source: 'supabase', tableMissing: false };
  } catch (err) {
    return { errors: local, source: 'local', tableMissing: isTableMissingError(err) };
  }
}

export async function toggleServerClientErrorResolved(id, resolved) {
  if (!isSupabaseConfigured || !supabase || !id) return false;
  try {
    const { error } = await supabase
      .from('maintenance_client_errors')
      .update({ resolved: Boolean(resolved) })
      .eq('id', id);
    return !error;
  } catch {
    return false;
  }
}

export async function clearServerClientErrors() {
  writeLocal(STORAGE_KEYS.clientErrors, []);
  if (!isSupabaseConfigured || !supabase) return false;
  try {
    const { error } = await supabase
      .from('maintenance_client_errors')
      .delete()
      .not('id', 'is', null);
    return !error;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// 4. UPTIME & LATENCY HISTORY
// ---------------------------------------------------------------------------
export async function recordUptimeChecks(checks = []) {
  const rows = checks
    .filter((c) => c && c.id)
    .map((c) => ({
      target_id: c.id,
      target_name: c.name || c.id,
      status: c.status || 'ok',
      latency_ms: typeof c.latencyMs === 'number' ? Math.round(c.latencyMs) : null,
      detail: String(c.detail || '').slice(0, 300),
      checked_at: new Date().toISOString(),
    }));

  if (rows.length === 0) return { source: 'local' };

  const local = readLocal(STORAGE_KEYS.uptime, []);
  writeLocal(STORAGE_KEYS.uptime, [...rows, ...local].slice(0, 120));

  if (!isSupabaseConfigured || !supabase) return { source: 'local' };
  try {
    const { error } = await supabase.from('maintenance_uptime_checks').insert(rows);
    if (error) throw error;
    return { source: 'supabase' };
  } catch {
    return { source: 'local' };
  }
}

export async function fetchUptimeHistory(limit = 80) {
  const local = readLocal(STORAGE_KEYS.uptime, []);
  if (!isSupabaseConfigured || !supabase) {
    return { checks: local, source: 'local', tableMissing: true };
  }
  try {
    const { data, error } = await supabase
      .from('maintenance_uptime_checks')
      .select('*')
      .order('checked_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return { checks: data || [], source: 'supabase', tableMissing: false };
  } catch (err) {
    return { checks: local, source: 'local', tableMissing: isTableMissingError(err) };
  }
}

export function computeUptimeSummary(checks = []) {
  if (!Array.isArray(checks) || checks.length === 0) {
    return { uptimePct: null, avgLatencyMs: null, totalChecks: 0 };
  }
  const okCount = checks.filter((c) => c.status === 'ok').length;
  const latencies = checks
    .map((c) => c.latency_ms)
    .filter((v) => typeof v === 'number' && v >= 0);
  const avgLatencyMs =
    latencies.length > 0
      ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
      : null;
  return {
    uptimePct: Number(((okCount / checks.length) * 100).toFixed(1)),
    avgLatencyMs,
    totalChecks: checks.length,
  };
}

// ---------------------------------------------------------------------------
// 5. ANALYTICS DAILY (Supabase RPC + select)
// ---------------------------------------------------------------------------
export async function recordAnalyticsEvent(path = '/', kind = 'view') {
  if (!isSupabaseConfigured || !supabase) return;
  try {
    await supabase.rpc('increment_maintenance_analytics', {
      p_path: String(path || '/').slice(0, 200),
      p_kind: kind,
    });
  } catch {
    // Non-critical telemetry
  }
}

export async function fetchAnalyticsDaily(days = 14) {
  if (!isSupabaseConfigured || !supabase) {
    return { rows: [], source: 'local', tableMissing: true };
  }
  try {
    const since = new Date(Date.now() - days * 86400 * 1000).toISOString().slice(0, 10);
    const { data, error } = await supabase
      .from('maintenance_analytics_daily')
      .select('*')
      .gte('day', since)
      .order('day', { ascending: true });
    if (error) throw error;
    return { rows: data || [], source: 'supabase', tableMissing: false };
  } catch (err) {
    return { rows: [], source: 'local', tableMissing: isTableMissingError(err) };
  }
}

// ---------------------------------------------------------------------------
// 6. INCIDENT NOTES / INTERNAL HANDOFF COMMENTS
// ---------------------------------------------------------------------------
export async function fetchIncidentNotes(limit = 40) {
  const local = readLocal(STORAGE_KEYS.incidentNotes, []);
  if (!isSupabaseConfigured || !supabase) {
    return { notes: local, source: 'local', tableMissing: true };
  }
  try {
    const { data, error } = await supabase
      .from('maintenance_incident_notes')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return { notes: data || [], source: 'supabase', tableMissing: false };
  } catch (err) {
    return { notes: local, source: 'local', tableMissing: isTableMissingError(err) };
  }
}

export async function addIncidentNote({ refType = 'handoff', refId = 'active', note, authorName = 'Admin', authorId = null }) {
  const cleanNote = String(note || '').trim();
  if (!cleanNote) throw new Error('Catatan tidak boleh kosong.');
  const localItem = {
    id: `note-${Date.now()}`,
    ref_type: refType,
    ref_id: refId,
    author_name: authorName,
    author_id: authorId,
    note: cleanNote,
    created_at: new Date().toISOString(),
  };

  if (!isSupabaseConfigured || !supabase) {
    const next = [localItem, ...readLocal(STORAGE_KEYS.incidentNotes, [])].slice(0, 60);
    writeLocal(STORAGE_KEYS.incidentNotes, next);
    return { item: localItem, source: 'local' };
  }
  try {
    const { data, error } = await supabase
      .from('maintenance_incident_notes')
      .insert({
        ref_type: refType,
        ref_id: refId,
        author_id: authorId,
        author_name: authorName,
        note: cleanNote,
      })
      .select()
      .single();
    if (error) throw error;
    return { item: data, source: 'supabase' };
  } catch {
    const next = [localItem, ...readLocal(STORAGE_KEYS.incidentNotes, [])].slice(0, 60);
    writeLocal(STORAGE_KEYS.incidentNotes, next);
    return { item: localItem, source: 'local' };
  }
}

export async function deleteIncidentNote(id) {
  const applyLocal = () => {
    writeLocal(STORAGE_KEYS.incidentNotes, readLocal(STORAGE_KEYS.incidentNotes, []).filter((n) => n.id !== id));
  };
  if (!isSupabaseConfigured || !supabase) {
    applyLocal();
    return true;
  }
  try {
    const { error } = await supabase.from('maintenance_incident_notes').delete().eq('id', id);
    if (error) throw error;
    applyLocal();
    return true;
  } catch (err) {
    if (isTableMissingError(err)) {
      applyLocal();
      return true;
    }
    return false;
  }
}

// ---------------------------------------------------------------------------
// 7. TWO-PERSON APPROVAL WORKFLOW
// ---------------------------------------------------------------------------
export async function fetchApprovalRequests(limit = 30) {
  const local = readLocal(STORAGE_KEYS.approvals, []);
  if (!isSupabaseConfigured || !supabase) {
    return { approvals: local, source: 'local', tableMissing: true };
  }
  try {
    const { data, error } = await supabase
      .from('maintenance_approvals')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return { approvals: data || [], source: 'supabase', tableMissing: false };
  } catch (err) {
    return { approvals: local, source: 'local', tableMissing: isTableMissingError(err) };
  }
}

export async function createApprovalRequest({ action, scope = 'global', title, reason = '', payload = {}, requestedByName = 'Admin', requestedById = null }) {
  const localItem = {
    id: `apr-${Date.now()}`,
    action,
    scope,
    title: String(title || action),
    reason: String(reason || ''),
    payload,
    status: 'pending',
    requested_by_id: requestedById,
    requested_by_name: requestedByName,
    reviewed_by_name: '',
    review_note: '',
    created_at: new Date().toISOString(),
    reviewed_at: null,
  };

  if (!isSupabaseConfigured || !supabase) {
    const next = [localItem, ...readLocal(STORAGE_KEYS.approvals, [])].slice(0, 40);
    writeLocal(STORAGE_KEYS.approvals, next);
    return { item: localItem, source: 'local' };
  }
  try {
    const { data, error } = await supabase
      .from('maintenance_approvals')
      .insert({
        action,
        scope,
        title: localItem.title,
        reason: localItem.reason,
        payload,
        requested_by_id: requestedById,
        requested_by_name: requestedByName,
      })
      .select()
      .single();
    if (error) throw error;
    return { item: data, source: 'supabase' };
  } catch {
    const next = [localItem, ...readLocal(STORAGE_KEYS.approvals, [])].slice(0, 40);
    writeLocal(STORAGE_KEYS.approvals, next);
    return { item: localItem, source: 'local' };
  }
}

export async function resolveApprovalRequest(id, status, reviewedByName = 'Admin', reviewedById = null, reviewNote = '') {
  const nowIso = new Date().toISOString();
  const applyLocal = () => {
    const local = readLocal(STORAGE_KEYS.approvals, []).map((item) =>
      item.id === id
        ? { ...item, status, reviewed_by_name: reviewedByName, reviewed_by_id: reviewedById, review_note: reviewNote, reviewed_at: nowIso }
        : item
    );
    writeLocal(STORAGE_KEYS.approvals, local);
  };
  const assertNotSelfReview = (requesterId) => {
    if (requesterId && reviewedById && String(requesterId) === String(reviewedById)) {
      throw new Error('Pengaju tidak dapat menyetujui/menolak permintaannya sendiri. Menunggu admin lain.');
    }
  };

  if (!isSupabaseConfigured || !supabase) {
    const localItem = readLocal(STORAGE_KEYS.approvals, []).find((i) => i.id === id);
    assertNotSelfReview(localItem?.requested_by_id);
    applyLocal();
    return { ok: true, source: 'local' };
  }

  try {
    const { data: row, error: fetchError } = await supabase
      .from('maintenance_approvals')
      .select('requested_by_id')
      .eq('id', id)
      .maybeSingle();
    if (fetchError) throw fetchError;
    assertNotSelfReview(row?.requested_by_id);

    const { error } = await supabase
      .from('maintenance_approvals')
      .update({
        status,
        reviewed_by_id: reviewedById,
        reviewed_by_name: reviewedByName,
        review_note: reviewNote,
        reviewed_at: nowIso,
      })
      .eq('id', id);
    if (error) throw error;
    applyLocal();
    return { ok: true, source: 'supabase' };
  } catch (err) {
    if (isTableMissingError(err)) {
      const localItem = readLocal(STORAGE_KEYS.approvals, []).find((i) => i.id === id);
      assertNotSelfReview(localItem?.requested_by_id);
      applyLocal();
      return { ok: true, source: 'local' };
    }
    // Error nyata (termasuk penolakan RLS self-approval): jangan pura-pura berhasil,
    // pemanggil tidak boleh mengeksekusi payload persetujuan.
    throw err instanceof Error ? err : new Error('Gagal memperbarui permintaan persetujuan.');
  }
}

// ---------------------------------------------------------------------------
// 8. ACTIVE CONSOLE SESSIONS & FORCE LOGOUT
// ---------------------------------------------------------------------------
export function getCurrentConsoleSessionId() {
  if (typeof window === 'undefined') return 'server';
  let id = sessionStorage.getItem(STORAGE_KEYS.sessionId);
  if (!id) {
    id = `sess-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    sessionStorage.setItem(STORAGE_KEYS.sessionId, id);
  }
  return id;
}

export async function registerAdminSession(adminUser) {
  const sessionId = getCurrentConsoleSessionId();
  const nowIso = new Date().toISOString();
  const entry = {
    session_id: sessionId,
    user_id: adminUser?.id || null,
    user_email: adminUser?.email || '',
    user_name: adminUser?.nama || adminUser?.email || 'Admin',
    user_role: adminUser?.role || 'ADMIN',
    device_label: getDeviceLabel(),
    revoked: false,
    revoked_by: '',
    last_seen_at: nowIso,
    created_at: nowIso,
  };

  const local = readLocal(STORAGE_KEYS.sessions, []);
  const others = local.filter((s) => s.session_id !== sessionId);
  writeLocal(STORAGE_KEYS.sessions, [entry, ...others].slice(0, 20));

  if (!isSupabaseConfigured || !supabase) return { sessionId, source: 'local' };
  try {
    const { error } = await supabase.from('maintenance_admin_sessions').upsert(entry, {
      onConflict: 'session_id',
    });
    if (error) throw error;
    return { sessionId, source: 'supabase' };
  } catch {
    return { sessionId, source: 'local' };
  }
}

export async function fetchAdminSessions() {
  const local = readLocal(STORAGE_KEYS.sessions, []);
  if (!isSupabaseConfigured || !supabase) {
    return { sessions: local, source: 'local', tableMissing: true };
  }
  try {
    const { data, error } = await supabase
      .from('maintenance_admin_sessions')
      .select('*')
      .order('last_seen_at', { ascending: false })
      .limit(30);
    if (error) throw error;
    return { sessions: data || [], source: 'supabase', tableMissing: false };
  } catch (err) {
    return { sessions: local, source: 'local', tableMissing: isTableMissingError(err) };
  }
}

export async function revokeAdminSession(sessionId, revokedBy = 'Admin') {
  const applyLocal = () => {
    const local = readLocal(STORAGE_KEYS.sessions, []).map((s) =>
      s.session_id === sessionId ? { ...s, revoked: true, revoked_by: revokedBy } : s
    );
    writeLocal(STORAGE_KEYS.sessions, local);
  };
  if (!isSupabaseConfigured || !supabase) {
    applyLocal();
    return true;
  }
  try {
    const { error } = await supabase
      .from('maintenance_admin_sessions')
      .update({ revoked: true, revoked_by: revokedBy })
      .eq('session_id', sessionId);
    if (error) throw error;
    applyLocal();
    return true;
  } catch (err) {
    if (isTableMissingError(err)) {
      applyLocal();
      return true;
    }
    return false;
  }
}

export async function checkCurrentSessionRevoked() {
  const sessionId = getCurrentConsoleSessionId();
  if (!isSupabaseConfigured || !supabase) return false;
  try {
    const { data, error } = await supabase
      .from('maintenance_admin_sessions')
      .select('revoked')
      .eq('session_id', sessionId)
      .maybeSingle();
    if (error || !data) return false;
    return Boolean(data.revoked);
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// 9. SERVER-SIDE LOGIN RATE LIMIT
// ---------------------------------------------------------------------------
export async function checkServerLoginRateLimit(identifier) {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data, error } = await supabase.rpc('check_admin_login_rate_limit', {
      p_identifier: String(identifier || 'unknown').toLowerCase(),
    });
    if (error || !data) return null;
    return data;
  } catch {
    return null;
  }
}

export async function recordServerLoginAttempt(identifier, success) {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data, error } = await supabase.rpc('record_admin_login_attempt', {
      p_identifier: String(identifier || 'unknown').toLowerCase(),
      p_success: Boolean(success),
    });
    if (error || !data) return null;
    return data;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// 10. IP ALLOWLIST / BLOCKLIST / GEO RULES
// ---------------------------------------------------------------------------
export async function fetchIpRules() {
  const local = readLocal(STORAGE_KEYS.ipRules, []);
  if (!isSupabaseConfigured || !supabase) {
    return { rules: local, source: 'local', tableMissing: true };
  }
  try {
    const { data, error } = await supabase
      .from('maintenance_ip_rules')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return { rules: data || [], source: 'supabase', tableMissing: false };
  } catch (err) {
    return { rules: local, source: 'local', tableMissing: isTableMissingError(err) };
  }
}

export async function addIpRule({ ruleType = 'allow', value, label = '', createdBy = 'Admin' }) {
  const cleanVal = String(value || '').trim();
  if (!cleanVal) throw new Error('Alamat IP / CIDR / Kode Negara wajib diisi.');
  const localItem = {
    id: `ip-${Date.now()}`,
    rule_type: ruleType,
    value: cleanVal,
    label: String(label || '').trim(),
    enabled: true,
    created_by: createdBy,
    created_at: new Date().toISOString(),
  };

  if (!isSupabaseConfigured || !supabase) {
    const next = [localItem, ...readLocal(STORAGE_KEYS.ipRules, [])];
    writeLocal(STORAGE_KEYS.ipRules, next);
    return { item: localItem, source: 'local' };
  }
  try {
    const { data, error } = await supabase
      .from('maintenance_ip_rules')
      .insert({
        rule_type: ruleType,
        value: cleanVal,
        label: localItem.label,
        enabled: true,
        created_by: createdBy,
      })
      .select()
      .single();
    if (error) throw error;
    return { item: data, source: 'supabase' };
  } catch {
    const next = [localItem, ...readLocal(STORAGE_KEYS.ipRules, [])];
    writeLocal(STORAGE_KEYS.ipRules, next);
    return { item: localItem, source: 'local' };
  }
}

export async function toggleIpRule(id, enabled) {
  const applyLocal = () => {
    const local = readLocal(STORAGE_KEYS.ipRules, []).map((r) =>
      r.id === id ? { ...r, enabled: Boolean(enabled) } : r
    );
    writeLocal(STORAGE_KEYS.ipRules, local);
  };
  if (!isSupabaseConfigured || !supabase) {
    applyLocal();
    return true;
  }
  try {
    const { error } = await supabase.from('maintenance_ip_rules').update({ enabled: Boolean(enabled) }).eq('id', id);
    if (error) throw error;
    applyLocal();
    return true;
  } catch (err) {
    if (isTableMissingError(err)) {
      applyLocal();
      return true;
    }
    return false;
  }
}

export async function deleteIpRule(id) {
  const applyLocal = () => {
    writeLocal(STORAGE_KEYS.ipRules, readLocal(STORAGE_KEYS.ipRules, []).filter((r) => r.id !== id));
  };
  if (!isSupabaseConfigured || !supabase) {
    applyLocal();
    return true;
  }
  try {
    const { error } = await supabase.from('maintenance_ip_rules').delete().eq('id', id);
    if (error) throw error;
    applyLocal();
    return true;
  } catch (err) {
    if (isTableMissingError(err)) {
      applyLocal();
      return true;
    }
    return false;
  }
}

// ---------------------------------------------------------------------------
// 11. BYPASS TOKEN MAX USES QUOTA CHECK
// ---------------------------------------------------------------------------
export async function tryConsumeBypassTokenServer(tokenId, maxUses = null) {
  const quota = maxUses && Number(maxUses) > 0 ? Number(maxUses) : null;
  if (!tokenId) return { allowed: false, reason: 'invalid_token' };
  if (!isSupabaseConfigured || !supabase) {
    // Tanpa server, kuota tidak bisa diverifikasi lintas perangkat: fail-closed
    // hanya bila token memang dibatasi kuotanya.
    return quota
      ? { allowed: false, reason: 'quota_unverifiable', source: 'local' }
      : { allowed: true, source: 'local' };
  }
  try {
    const { data, error } = await supabase.rpc('try_consume_bypass_token', {
      p_token_id: String(tokenId),
      p_max_uses: quota,
    });
    if (error || !data) {
      return quota
        ? { allowed: false, reason: 'quota_unverifiable', source: 'supabase' }
        : { allowed: true, source: 'local' };
    }
    return { ...data, source: 'supabase' };
  } catch {
    return quota
      ? { allowed: false, reason: 'quota_unverifiable', source: 'supabase' }
      : { allowed: true, source: 'local' };
  }
}

// ---------------------------------------------------------------------------
// 12. POST-MORTEM INCIDENT REPORT EXPORT (Markdown & Print-to-PDF)
// ---------------------------------------------------------------------------
export function buildPostMortemMarkdown({ incidentHistory = [], logs = [], uptimeSummary = {}, notes = [] }) {
  const lines = [
    '# Laporan Post-Mortem & Operasional Maintenance',
    '',
    `Tanggal Ekspor: ${new Date().toLocaleString('id-ID')}`,
    '',
    '## Ringkasan Uptime',
    `- Uptime Tercatat: ${uptimeSummary.uptimePct !== null ? `${uptimeSummary.uptimePct}%` : 'Belum ada data'}`,
    `- Rata-rata Latensi: ${uptimeSummary.avgLatencyMs !== null ? `${uptimeSummary.avgLatencyMs} ms` : 'Belum ada data'}`,
    `- Total Sampel Diagnostik: ${uptimeSummary.totalChecks || 0}`,
    '',
    `## Riwayat Insiden (${incidentHistory.length})`,
  ];

  if (incidentHistory.length === 0) {
    lines.push('_Belum ada insiden yang diarsipkan._');
  } else {
    incidentHistory.forEach((inc, i) => {
      lines.push(
        `### ${i + 1}. ${inc.title || 'Insiden Pemeliharaan'}`,
        `- Scope: ${inc.scope || 'global'}`,
        `- Mulai: ${inc.startedAt ? new Date(inc.startedAt).toLocaleString('id-ID') : '-'}`,
        `- Selesai: ${inc.resolvedAt ? new Date(inc.resolvedAt).toLocaleString('id-ID') : '-'}`,
        `- Penanggung Jawab: ${inc.actor || '-'}`,
        `- Catatan: ${inc.reason || '-'}`,
        ''
      );
    });
  }

  lines.push(`## Catatan Handoff Internal (${notes.length})`);
  if (notes.length === 0) {
    lines.push('_Belum ada catatan handoff._');
  } else {
    notes.slice(0, 20).forEach((n) => {
      lines.push(`- [${new Date(n.created_at).toLocaleString('id-ID')}] **${n.author_name}**: ${n.note}`);
    });
  }

  lines.push('', `## Aktivitas Log Terbaru (${Math.min(20, logs.length)})`);
  logs.slice(0, 20).forEach((l) => {
    lines.push(`- [${new Date(l.created_at).toLocaleString('id-ID')}] ${l.admin_name} · \`${l.action}\` (${l.scope})`);
  });

  return lines.join('\n');
}

export function openPrintablePostMortem(payload) {
  const md = buildPostMortemMarkdown(payload);
  const win = window.open('', '_blank', 'width=900,height=720');
  if (!win) return false;
  const escaped = md
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  win.document.write(`<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Laporan Post-Mortem Maintenance</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; padding: 32px; line-height: 1.55; max-width: 820px; margin: 0 auto; }
    pre { white-space: pre-wrap; font-family: inherit; font-size: 13px; }
    .toolbar { display: flex; justify-content: flex-end; margin-bottom: 16px; }
    button { padding: 8px 16px; border: 1px solid #cbd5e1; background: #0f172a; color: #fff; border-radius: 8px; cursor: pointer; font-weight: 600; }
    @media print { .toolbar { display: none; } body { padding: 0; } }
  </style>
</head>
<body>
  <div class="toolbar"><button onclick="window.print()">Cetak / Simpan PDF</button></div>
  <pre>${escaped}</pre>
</body>
</html>`);
  win.document.close();
  return true;
}

// ---------------------------------------------------------------------------
// 13. CMS SUMMARY COUNTS (Unified CMS quick overview)
// ---------------------------------------------------------------------------
export async function fetchUnifiedCmsCounts() {
  const result = {
    contacts: null,
    maintenanceLogs: null,
    users: null,
    blogPosts: null,
    source: 'local',
  };

  try {
    const resp = await fetch('/api/contact');
    if (resp.ok) {
      const data = await resp.json();
      const arr = Array.isArray(data) ? data : Array.isArray(data?.value) ? data.value : [];
      result.contacts = arr.length;
    }
  } catch {
    // ignore
  }

  if (isSupabaseConfigured && supabase) {
    result.source = 'supabase';
    try {
      const [{ count: logsCount }, { count: usersCount }] = await Promise.all([
        supabase.from('maintenance_logs').select('*', { count: 'exact', head: true }),
        supabase.from('users').select('*', { count: 'exact', head: true }),
      ]);
      result.maintenanceLogs = typeof logsCount === 'number' ? logsCount : null;
      result.users = typeof usersCount === 'number' ? usersCount : null;
    } catch {
      // ignore
    }
  }

  return result;
}
