/**
 * Lightweight runtime state store for Universal Knowledge Base dynamic overrides.
 * Separated from knowledgeBase.js so entry-bundle consumers (e.g. MaintenanceContext)
 * do not statically pull in all JSON datasets and NLP modules.
 */

let runtimeBlogs = [];
let runtimeMaintenanceStatus = null;
let runtimeDiscussionMessages = [];

export const setKnowledgeBaseBlogs = (blogs = []) => {
  if (Array.isArray(blogs)) {
    runtimeBlogs = blogs;
  }
};

export const getKnowledgeBaseBlogs = () => runtimeBlogs;

export const setMaintenanceStatusData = (snapshot = null) => {
  if (snapshot && typeof snapshot === 'object') {
    runtimeMaintenanceStatus = snapshot;
  }
};

export const getMaintenanceStatusSnapshot = () => runtimeMaintenanceStatus;

export const setDiscussionRoomData = (messages = []) => {
  if (!Array.isArray(messages)) return;
  // Redaksi PII dari teks room sebelum masuk indeks AI: isi room adalah data
  // pengguna lain yang tidak boleh bocor melalui jawaban AI.
  runtimeDiscussionMessages = messages.map(m => {
    if (!m || typeof m !== 'object') return m;
    const content = typeof m.content === 'string' ? m.content : '';
    if (!content) return m;
    let redacted = content
      .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[REDACTED_EMAIL]')
      .replace(/\b(?:\+62|62|0)8\d{7,12}\b/g, '[REDACTED_PHONE]')
      .replace(/\b\d{13,19}\b/g, '[REDACTED_NUMBER]');
    return redacted === content ? m : { ...m, content: redacted };
  });
};

export const getRuntimeDiscussionMessages = () => runtimeDiscussionMessages;
