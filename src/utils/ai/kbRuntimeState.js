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
  if (Array.isArray(messages)) {
    runtimeDiscussionMessages = messages;
  }
};

export const getRuntimeDiscussionMessages = () => runtimeDiscussionMessages;
