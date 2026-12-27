/**
 * Lightweight runtime state store for Universal Knowledge Base dynamic overrides.
 * Separated from knowledgeBase.js so entry-bundle consumers (e.g. MaintenanceContext)
 * do not statically pull in all JSON datasets and NLP modules.
 *
 * Overrides persist to localStorage when available (browser only; no-op in Node):
 * keys saipul_runtime_blogs / saipul_runtime_discussion / saipul_runtime_maintenance.
 */

const STORAGE_KEYS = {
  blogs: 'saipul_runtime_blogs',
  discussion: 'saipul_runtime_discussion',
  discussionByChannel: 'saipul_runtime_discussion_by_channel',
  maintenance: 'saipul_runtime_maintenance'
};

const MAX_DISCUSSION_MESSAGES = 200;
const MAX_DISCUSSION_CONTENT_CHARS = 5000;

function storageGet(key) {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function storageSet(key, value) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, JSON.stringify(value));
  } catch { /* storage full/unavailable: persistence is best-effort */ }
}

function loadInitialBlogs() {
  const saved = storageGet(STORAGE_KEYS.blogs);
  return Array.isArray(saved) ? saved : [];
}

function loadInitialMaintenance() {
  const saved = storageGet(STORAGE_KEYS.maintenance);
  return saved && typeof saved === 'object' ? saved : null;
}

function loadInitialDiscussionByChannel() {
  const saved = storageGet(STORAGE_KEYS.discussionByChannel);
  if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
    const map = {};
    Object.entries(saved).forEach(([channel, rows]) => {
      if (Array.isArray(rows)) map[channel] = rows.slice(-MAX_DISCUSSION_MESSAGES);
    });
    return map;
  }
  // Migrasi data format lama (satu bucket campuran): jangan dikaitkan ke
  // channel tertentu — simpan sebagai bucket legacy agar tidak bocor konteks
  // ke room yang salah; bucket legacy hanya dibaca pemanggil tanpa channel.
  const legacy = storageGet(STORAGE_KEYS.discussion);
  if (Array.isArray(legacy) && legacy.length > 0) {
    return { __legacy: legacy.slice(-MAX_DISCUSSION_MESSAGES) };
  }
  return {};
}

let runtimeBlogs = loadInitialBlogs();
let runtimeMaintenanceStatus = loadInitialMaintenance();
let runtimeDiscussionByChannel = loadInitialDiscussionByChannel();

export const setKnowledgeBaseBlogs = (blogs = []) => {
  if (Array.isArray(blogs)) {
    runtimeBlogs = blogs;
    storageSet(STORAGE_KEYS.blogs, runtimeBlogs);
  }
};

export const getKnowledgeBaseBlogs = () => runtimeBlogs;

export const setMaintenanceStatusData = (snapshot = null) => {
  if (snapshot && typeof snapshot === 'object') {
    runtimeMaintenanceStatus = snapshot;
    storageSet(STORAGE_KEYS.maintenance, runtimeMaintenanceStatus);
  }
};

export const getMaintenanceStatusSnapshot = () => runtimeMaintenanceStatus;

const redactRoomMessage = (m) => {
  if (!m || typeof m !== 'object') return m;
  const content = typeof m.content === 'string' ? m.content.slice(0, MAX_DISCUSSION_CONTENT_CHARS) : '';
  if (!content) return m;
  const redacted = content
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[REDACTED_EMAIL]')
    .replace(/\b(?:\+62|62|0)8\d{7,12}\b/g, '[REDACTED_PHONE]')
    .replace(/\b\d{13,19}\b/g, '[REDACTED_NUMBER]');
  return redacted === content ? m : { ...m, content: redacted };
};

export const setDiscussionRoomData = (messages = []) => {
  if (!Array.isArray(messages)) return;
  // Data room disimpan TERPISAH per channel: jawaban AI di satu room tidak
  // boleh terbawa konteks room lain, dan bucket lama jangan tercampur.
  // Redaksi PII dari teks room sebelum masuk indeks AI: isi room adalah data
  // pengguna lain yang tidak boleh bocor melalui jawaban AI.
  const grouped = {};
  messages.forEach((m) => {
    if (!m || typeof m !== 'object') return;
    const channel = (typeof m.channel === 'string' && m.channel) || 'umum';
    if (!grouped[channel]) grouped[channel] = [];
    grouped[channel].push(redactRoomMessage(m));
  });
  Object.entries(grouped).forEach(([channel, rows]) => {
    runtimeDiscussionByChannel[channel] = rows.slice(-MAX_DISCUSSION_MESSAGES);
  });
  storageSet(STORAGE_KEYS.discussionByChannel, runtimeDiscussionByChannel);
  try { localStorage.removeItem(STORAGE_KEYS.discussion); } catch { /* abaikan */ }
};

export const getRuntimeDiscussionMessages = (channel = null) => {
  if (channel) {
    return Array.isArray(runtimeDiscussionByChannel[channel])
      ? runtimeDiscussionByChannel[channel]
      : [];
  }
  // Tanpa channel (pemanggil lama di luar room): gabungan semua bucket.
  return Object.values(runtimeDiscussionByChannel).flat();
};

// Kosongkan seluruh simpanan data room dari memori + localStorage.
// Dipanggil saat logout agar sesi akun berikutnya di browser yang sama
// tidak mewarisi konteks diskusi akun sebelumnya.
export const clearDiscussionRoomData = () => {
  runtimeDiscussionByChannel = {};
  try {
    localStorage.removeItem(STORAGE_KEYS.discussionByChannel);
    localStorage.removeItem(STORAGE_KEYS.discussion);
  } catch { /* abaikan */ }
};
