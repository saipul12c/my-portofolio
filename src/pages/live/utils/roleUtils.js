// Utilities untuk Role Features di Live Discussion
// Nilai di bawah adalah fallback bila key system_config 'role_permissions'
// belum ada/diisi admin. Sumber kebenaran operasional adalah system_config
// (dapat diubah Super Admin dari dashboard), fungsi getRolePermissions
// menggabungkan keduanya.

export const ROLE_PERMISSION_DEFAULTS = {
  USER: {
    slowmodeSeconds: 10,
    maxTags: 3,
    canCreatePoll: false,
    canInitiateDm: false,
    voiceMaxSeconds: 60,
    maxUploadMB: { image: 15, video: 10, doc: 5 },
  },
  VERIFIED: {
    slowmodeSeconds: 5,
    maxTags: 5,
    canCreatePoll: true,
    canInitiateDm: true,
    voiceMaxSeconds: 60,
    maxUploadMB: { image: 15, video: 25, doc: 10 },
  },
  PREMIUM: {
    slowmodeSeconds: 2,
    maxTags: 10,
    canCreatePoll: true,
    canInitiateDm: true,
    voiceMaxSeconds: 120,
    maxUploadMB: { image: 25, video: 50, doc: 25 },
  },
  MODERATOR: {
    slowmodeSeconds: 0,
    maxTags: 25,
    canCreatePoll: true,
    canInitiateDm: true,
    voiceMaxSeconds: 120,
    maxUploadMB: { image: 25, video: 50, doc: 25 },
  },
  ADMIN: {
    slowmodeSeconds: 0,
    maxTags: 50,
    canCreatePoll: true,
    canInitiateDm: true,
    voiceMaxSeconds: 120,
    maxUploadMB: { image: 25, video: 50, doc: 25 },
  },
  SUPER_ADMIN: {
    slowmodeSeconds: 0,
    maxTags: 999,
    canCreatePoll: true,
    canInitiateDm: true,
    voiceMaxSeconds: 120,
    maxUploadMB: { image: 25, video: 50, doc: 25 },
  },
};

export const getRolePermissions = (rolePermissionsConfig, role) => {
  const normalizedRole = String(role || 'USER').toUpperCase();
  const defaults = ROLE_PERMISSION_DEFAULTS[normalizedRole] || ROLE_PERMISSION_DEFAULTS.USER;
  const override = rolePermissionsConfig && typeof rolePermissionsConfig === 'object'
    ? rolePermissionsConfig[normalizedRole]
    : null;
  if (!override || typeof override !== 'object') return defaults;
  return {
    ...defaults,
    ...override,
    maxUploadMB: { ...defaults.maxUploadMB, ...(override.maxUploadMB || {}) },
  };
};

export const ROLE_FEATURES = {
  SUPER_ADMIN: {
    features: ['system_stats', 'ban_system', 'role_assign', 'server_config', 'user_logs'],
    description: 'Full control atas sistem',
    messageLimit: 9999,
    permissions: ['ban', 'warn', 'assign_role', 'grant_achievement', 'access_logs', 'config_system']
  },
  ADMIN: {
    features: ['mod_tools', 'community_config', 'user_reports', 'content_review'],
    description: 'Kelola komunitas',
    messageLimit: 500,
    permissions: ['ban', 'warn', 'assign_moderator', 'grant_achievement', 'moderate_content']
  },
  MODERATOR: {
    features: ['warn_users', 'message_delete', 'user_support'],
    description: 'Bantu menjaga komunitas',
    messageLimit: 100,
    permissions: ['warn', 'delete_message', 'help_user']
  },
  PREMIUM: {
    features: ['priority_support', 'custom_badge', 'extended_messages', 'reactions'],
    description: 'Fitur premium eksklusif',
    messageLimit: 50,
    permissions: ['priority', 'custom_display', 'reactions']
  },
  VERIFIED: {
    features: ['verified_badge', 'more_messages'],
    description: 'Akun terverifikasi',
    messageLimit: 25,
    permissions: ['verified']
  },
  USER: {
    features: ['basic_chat', 'personal_tags', 'mention'],
    description: 'User biasa',
    messageLimit: 5,
    permissions: ['chat', 'mention']
  }
};

export const NAME_STYLE_PRESETS = [
  { id: '', label: 'Normal' },
  { id: 'gold', label: 'Emas' },
  { id: 'fire', label: 'Api' },
  { id: 'ocean', label: 'Samudra' },
  { id: 'violet', label: 'Violet' },
];

export const NAME_STYLE_CSS = {
  gold: { backgroundImage: 'linear-gradient(90deg,#f59e0b,#fde68a,#d97706)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' },
  fire: { backgroundImage: 'linear-gradient(90deg,#ef4444,#f97316,#facc15)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' },
  ocean: { backgroundImage: 'linear-gradient(90deg,#06b6d4,#3b82f6,#8b5cf6)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' },
  violet: { backgroundImage: 'linear-gradient(90deg,#8b5cf6,#ec4899,#f43f5e)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' },
};

export const getAvailableFeatures = (userRole) => {
  const roleConfig = ROLE_FEATURES[userRole] || ROLE_FEATURES.USER;
  return roleConfig.features;
};

export const hasPermission = (userRole, permission) => {
  const roleConfig = ROLE_FEATURES[userRole] || ROLE_FEATURES.USER;
  return roleConfig.permissions.includes(permission);
};

export const getMessageLimit = (userRole) => {
  const roleConfig = ROLE_FEATURES[userRole] || ROLE_FEATURES.USER;
  return roleConfig.messageLimit;
};

export const getRoleDisplay = (role) => {
  const roleData = {
    SUPER_ADMIN: { name: 'Super Admin', badge: '👑', color: '#6b21a8' },
    ADMIN: { name: 'Admin', badge: '🛡️', color: '#dc2626' },
    MODERATOR: { name: 'Moderator', badge: '⭐', color: '#0369a1' },
    PREMIUM: { name: 'Premium', badge: '💎', color: '#059669' },
    VERIFIED: { name: 'Verified', badge: '✅', color: '#ca8a04' },
    USER: { name: 'User', badge: '👤', color: '#4b5563' }
  };
  return roleData[role] || roleData.USER;
};

export const canEditProfile = (currentUserRole, currentUserEmail, targetUserEmail) => {
  if (currentUserEmail === targetUserEmail) return true;
  if (currentUserRole === 'SUPER_ADMIN' || currentUserRole === 'ADMIN') return true;
  return false;
};

export const canViewProfile = () => {
  return true;
};

export const calculateLevel = (messageCount) => {
  return Math.floor(messageCount / 10) || 1;
};

export const getNextLevelProgress = (messageCount) => {
  const count = Math.max(0, parseInt(messageCount, 10) || 0);
  const currentLevel = calculateLevel(count);
  // Level 1 membentang 0–19 pesan pada skema calculateLevel (floor(count/10)||1),
  // level berikutnya selebar 10 pesan. Exp dihitung dari awal level (tidak negatif).
  const levelStart = currentLevel <= 1 ? 0 : currentLevel * 10;
  const expNeeded = (currentLevel <= 1 ? 20 : 10);
  const currentExp = Math.min(expNeeded, Math.max(0, count - levelStart));
  return {
    currentLevel,
    currentExp,
    expNeeded,
    progress: (currentExp / expNeeded) * 100
  };
};
