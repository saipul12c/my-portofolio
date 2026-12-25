// Local storage helpers for streaming preferences and library lists
export const storage = {
  get: (key) => {
    try {
      const item = localStorage.getItem(key);
      return item ? JSON.parse(item) : null;
    } catch {
      return null;
    }
  },
  set: (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },
  remove: (key) => {
    try {
      localStorage.removeItem(key);
      return true;
    } catch {
      return false;
    }
  }
};

const upsertItem = (key, item, extra = {}, max = 100) => {
  if (!item || item.id == null) return [];
  const list = storage.get(key) || [];
  const filtered = list.filter((entry) => String(entry.id) !== String(item.id));
  const next = [{ ...item, ...extra }, ...filtered].slice(0, max);
  storage.set(key, next);
  return next;
};

const toggleItem = (key, item, extra = {}) => {
  if (!item || item.id == null) return false;
  const list = storage.get(key) || [];
  const exists = list.some((entry) => String(entry.id) === String(item.id));
  if (exists) {
    storage.set(key, list.filter((entry) => String(entry.id) !== String(item.id)));
    return false;
  }
  storage.set(key, [{ ...item, ...extra }, ...list].slice(0, 200));
  return true;
};

const hasItem = (key, id) => {
  if (id == null) return false;
  const list = storage.get(key) || [];
  return list.some((entry) => String(entry.id) === String(id));
};

export const videoHistory = {
  add: (video) => upsertItem('watchHistory', video, { watchedAt: new Date().toISOString() }, 100),
  get: () => storage.get('watchHistory') || [],
  remove: (videoId) => {
    const next = (storage.get('watchHistory') || []).filter((item) => String(item.id) !== String(videoId));
    storage.set('watchHistory', next);
    return next;
  },
  clear: () => storage.remove('watchHistory')
};

export const likedVideos = {
  toggle: (video) => toggleItem('likedVideos', video, { likedAt: new Date().toISOString() }),
  isLiked: (videoId) => hasItem('likedVideos', videoId),
  get: () => storage.get('likedVideos') || []
};

export const watchLater = {
  toggle: (video) => toggleItem('watchLaterVideos', video, { savedAt: new Date().toISOString() }),
  isSaved: (videoId) => hasItem('watchLaterVideos', videoId),
  get: () => storage.get('watchLaterVideos') || [],
  remove: (videoId) => {
    const next = (storage.get('watchLaterVideos') || []).filter((item) => String(item.id) !== String(videoId));
    storage.set('watchLaterVideos', next);
    return next;
  },
  clear: () => storage.remove('watchLaterVideos')
};

export const likedShorts = {
  toggle: (short) => toggleItem('likedShorts', short, { likedAt: new Date().toISOString() }),
  isLiked: (shortId) => hasItem('likedShorts', shortId),
  get: () => storage.get('likedShorts') || []
};

export const savedShorts = {
  toggle: (short) => toggleItem('savedShorts', short, { savedAt: new Date().toISOString() }),
  isSaved: (shortId) => hasItem('savedShorts', shortId),
  get: () => storage.get('savedShorts') || []
};

export const subscriptions = {
  toggle: (channelName) => {
    if (!channelName) return false;
    const list = storage.get('subscribedChannels') || [];
    const exists = list.includes(channelName);
    const next = exists ? list.filter((name) => name !== channelName) : [channelName, ...list];
    storage.set('subscribedChannels', next);
    return !exists;
  },
  isSubscribed: (channelName) => {
    if (!channelName) return false;
    return (storage.get('subscribedChannels') || []).includes(channelName);
  },
  get: () => storage.get('subscribedChannels') || []
};

export const userSettings = {
  get: () => {
    const defaultSettings = {
      autoplay: true,
      quality: '1080p',
      captions: false,
      darkMode: true,
      playbackSpeed: 1,
      volume: 80,
      keyboardShortcuts: true
    };
    const savedSettings = storage.get('userSettings');
    return { ...defaultSettings, ...(savedSettings && typeof savedSettings === 'object' ? savedSettings : {}) };
  },
  update: (newSettings) => {
    const updated = { ...userSettings.get(), ...newSettings };
    storage.set('userSettings', updated);
    return updated;
  }
};

export const isSpeechRecognitionSupported = () => {
  return typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);
};

export const getSpeechRecognition = () => {
  if (isSpeechRecognitionSupported()) {
    return window.SpeechRecognition || window.webkitSpeechRecognition;
  }
  return null;
};
