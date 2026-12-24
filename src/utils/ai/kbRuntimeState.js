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

function loadInitialDiscussion() {
  const saved = storageGet(STORAGE_KEYS.discussion);
  return Array.isArray(saved) ? saved.slice(-MAX_DISCUSSION_MESSAGES) : [];
}

let runtimeBlogs = loadInitialBlogs();
let runtimeMaintenanceStatus = loadInitialMaintenance();
let runtimeDiscussionMessages = loadInitialDiscussion();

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

export const setDiscussionRoomData = (messages = []) => {
  if (!Array.isArray(messages)) return;
  // Redaksi PII dari teks room sebelum masuk indeks AI: isi room adalah data
  // pengguna lain yang tidak boleh bocor melalui jawaban AI.
  // Cap ukuran teks (pesan terakhir saja) agar tidak membengkak di localStorage.
  const capped = messages.slice(-MAX_DISCUSSION_MESSAGES);
  runtimeDiscussionMessages = capped.map(m => {
    if (!m || typeof m !== 'object') return m;
    const content = typeof m.content === 'string' ? m.content.slice(0, MAX_DISCUSSION_CONTENT_CHARS) : '';
    if (!content) return m;
    let redacted = content
      .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[REDACTED_EMAIL]')
      .replace(/\b(?:\+62|62|0)8\d{7,12}\b/g, '[REDACTED_PHONE]')
      .replace(/\b\d{13,19}\b/g, '[REDACTED_NUMBER]');
    return redacted === content ? m : { ...m, content: redacted };
  });
  storageSet(STORAGE_KEYS.discussion, runtimeDiscussionMessages);
};

export const getRuntimeDiscussionMessages = () => runtimeDiscussionMessages;
