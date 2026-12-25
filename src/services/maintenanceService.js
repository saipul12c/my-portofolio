import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import maintenanceData from '../data/maintenance/maintenanceData.json';
import {
  DEFAULT_COMING_SOON_REDIRECTS,
  auditMaintenanceRouteCatalog,
  normalizeRoutePath,
} from '../config/maintenanceRoutes';
import { syncClientErrorToServer } from './maintenanceEnterpriseService';

export const SITE_MAINTENANCE_KEY = 'site_maintenance';
export const LIVE_MAINTENANCE_KEY = 'maintenance_mode';
export const CACHE_STORAGE_KEY = 'saipul_site_maintenance_cache_v1';
export const BYPASS_SESSION_KEY = 'saipul_maintenance_bypass_token_v1';
export const CLIENT_ERRORS_STORAGE_KEY = 'saipul_client_runtime_errors_v1';
export const MAINTENANCE_METRICS_STORAGE_KEY = 'saipul_maintenance_metrics_v1';
export const EMERGENCY_BROADCAST_CHANNEL = 'public:maintenance:broadcast';
export const PRIVATE_WEBHOOK_KEY = 'webhook_config';
const LOCAL_WEBHOOK_STORAGE_KEY = 'saipul_m_private_webhook_v1';
const ADMIN_ROLES = new Set(['ADMIN', 'SUPER_ADMIN']);

const FALLBACK_MESSAGES = Array.isArray(maintenanceData?.messages) && maintenanceData.messages.length > 0
  ? maintenanceData.messages
  : [
      'Memeriksa koneksi jaringan...',
      'Mengatur ulang pengaturan sistem...',
      'Memastikan data tetap aman...',
      'Hampir selesai, tinggal sentuhan akhir... ✨',
    ];

export const DEFAULT_MAINTENANCE_CONFIG = {
  globalEnabled: false,
  pageOverrides: {},
  pageNotes: {},
  pageConfigs: {},
  customPaths: [],
  bypassPaths: [],
  comingSoonRedirects: DEFAULT_COMING_SOON_REDIRECTS.map((r) => ({ ...r })),
  customPlaybooks: [],
  showCustomPathsOnStatus: true,
  autoLockMinutes: 15,
  broadcastHistory: [],
  cannedReplies: [],
  currentIncidentReason: '',
  incidentHistory: [],
  helpButtonMaintenance: false,
  chatbotEnabled: true,
  roomDiscussionEnabled: true,
  allowAdminBypass: true,
  bypassRoles: ['ADMIN', 'SUPER_ADMIN'],
  bypassTokens: [],
  requireApprovalForCritical: false,
  rbacPermissions: {
    SUPER_ADMIN: ['overview', 'pages', 'schedule', 'access', 'appearance', 'contacts', 'preview', 'database', 'security', 'analytics', 'cms', 'ads'],
    ADMIN: ['overview', 'pages', 'schedule', 'access', 'appearance', 'contacts', 'preview', 'database', 'security', 'analytics', 'cms', 'ads'],
    OPERATOR: ['overview', 'pages', 'schedule', 'preview', 'analytics'],
    MODERATOR: ['contacts', 'cms', 'preview'],
  },
  readOnlyControls: {
    contactFormDisabled: false,
    blogCommentsDisabled: false,
    authRegistrationDisabled: false,
    authLoginDisabled: false,
    testimonialsDisabled: false,
    communityDisabled: false,
    streamingDisabled: false,
  },
  updateNotificationEnabled: true,
  forceVersionCheckAt: '',
  launchGuardConfig: {
    enabled: false,
    launchDate: '',
    allowBypassForAdmin: true,
  },
  autoSchedule: {
    autoActivate: false,
    autoExpire: false,
    preWarningMinutes: 30,
  },
  scheduledWindows: [],
  announcements: [],
  announcement: {
    enabled: false,
    type: 'info',
    title: '',
    titleEn: '',
    message: '',
    messageEn: '',
    targetTime: '',
    startAt: '',
    endAt: '',
    autoExpire: true,
    targetRoutes: [],
    ctaLabel: '',
    ctaLabelEn: '',
    ctaUrl: '',
    dismissible: true,
    dismissScope: 'session',
  },
  recoveryMessage: 'Semua halaman dan layanan telah selesai perawatan dan kembali normal.',
  statusPageEnabled: true,
  theme: 'teal',
  iconName: 'Wrench',
  showBadge: true,
  showAnimatedBg: true,
  progressSteps: [],
  ctaLinks: [],
  configVersion: 1,
  title: 'Situs Sedang Dalam Perawatan',
  titleEn: 'Site Under Maintenance',
  description:
    'Kami sedang memperbarui sistem agar lebih cepat, aman, dan nyaman untuk semua pengunjung 🌍 Terima kasih sudah menunggu dengan sabar 🙏',
  descriptionEn:
    'We are upgrading our system to be faster, safer, and more comfortable for everyone. Thank you for your patience.',
  startedAt: '',
  targetTime: '',
  footerNote: 'Kami berusaha agar semuanya siap sebelum kamu sempat refill kopi ☕',
  footerNoteEn: 'We are working hard to get everything back online shortly.',
  languageMode: 'id',
  contactEmail: '',
  showHomeButton: true,
  showProgressBar: true,
  showCountdown: true,
  messages: [...FALLBACK_MESSAGES],
  messagesEn: [
    'Checking network connections...',
    'Updating system configurations...',
    'Ensuring all data remains safe...',
    'Almost done, applying final touches...',
  ],
  updatedAt: '',
  updatedBy: '',
};

function normalizeProgressSteps(rawSteps) {
  if (!Array.isArray(rawSteps)) return [];
  const validStatuses = new Set(['done', 'active', 'pending']);
  return rawSteps
    .filter((s) => s && typeof s === 'object' && String(s.label || '').trim())
    .map((s, idx) => ({
      id: String(s.id || `step-${idx + 1}`),
      label: String(s.label).trim(),
      status: validStatuses.has(s.status) ? s.status : 'pending',
    }));
}

function normalizeCtaLinks(rawLinks) {
  if (!Array.isArray(rawLinks)) return [];
  return rawLinks
    .filter((l) => l && typeof l === 'object' && String(l.label || '').trim() && String(l.url || '').trim())
    .map((l, idx) => ({
      id: String(l.id || `cta-${idx + 1}`),
      label: String(l.label).trim(),
      url: String(l.url).trim(),
      style: l.style === 'accent' ? 'accent' : 'secondary',
    }));
}

function normalizeBypassTokens(rawTokens) {
  if (!Array.isArray(rawTokens)) return [];
  return rawTokens
    .filter((t) => t && typeof t === 'object' && typeof t.tokenHash === 'string' && t.tokenHash)
    .map((t) => ({
      id: String(t.id || `tok-${Date.now()}`),
      label: String(t.label || 'Token Penguji').trim(),
      tokenPrefix: String(t.tokenPrefix || '***'),
      tokenHash: String(t.tokenHash),
      expiresAt: typeof t.expiresAt === 'string' ? t.expiresAt : '',
      createdAt: typeof t.createdAt === 'string' ? t.createdAt : '',
      createdBy: typeof t.createdBy === 'string' ? t.createdBy : '',
      enabled: t.enabled !== false,
      allowedRoutes: Array.isArray(t.allowedRoutes)
        ? Array.from(new Set(t.allowedRoutes.map((r) => String(r || '').trim()).filter(Boolean)))
        : [],
      usageCount: Math.max(0, Number(t.usageCount) || 0),
      maxUses: t.maxUses && Number(t.maxUses) > 0 ? Number(t.maxUses) : null,
      lastUsedAt: typeof t.lastUsedAt === 'string' ? t.lastUsedAt : '',
    }));
}

const VALID_ANNOUNCEMENT_TYPES = new Set(['info', 'warning', 'success', 'danger']);

export function createDefaultAnnouncement(overrides = {}) {
  return {
    id: `ann-${Date.now()}`,
    enabled: true,
    type: 'info',
    title: '',
    titleEn: '',
    message: '',
    messageEn: '',
    targetTime: '',
    startAt: '',
    endAt: '',
    autoExpire: true,
    targetRoutes: [],
    ctaLabel: '',
    ctaLabelEn: '',
    ctaUrl: '',
    dismissible: true,
    dismissScope: 'session',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function normalizeAnnouncementItem(raw, idx = 0) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const targetRoutes = Array.isArray(src.targetRoutes)
    ? Array.from(new Set(src.targetRoutes.map((r) => String(r || '').trim()).filter(Boolean)))
    : [];
  return {
    id: String(src.id || `ann-${idx + 1}`),
    enabled: Boolean(src.enabled),
    type: VALID_ANNOUNCEMENT_TYPES.has(src.type) ? src.type : 'info',
    title: typeof src.title === 'string' ? src.title : '',
    titleEn: typeof src.titleEn === 'string' ? src.titleEn : '',
    message: typeof src.message === 'string' ? src.message : '',
    messageEn: typeof src.messageEn === 'string' ? src.messageEn : '',
    targetTime: typeof src.targetTime === 'string' ? src.targetTime : '',
    startAt: typeof src.startAt === 'string' ? src.startAt : '',
    endAt: typeof src.endAt === 'string' ? src.endAt : '',
    autoExpire: src.autoExpire !== false,
    targetRoutes,
    ctaLabel: typeof src.ctaLabel === 'string' ? src.ctaLabel : '',
    ctaLabelEn: typeof src.ctaLabelEn === 'string' ? src.ctaLabelEn : '',
    ctaUrl: typeof src.ctaUrl === 'string' ? src.ctaUrl : '',
    dismissible: src.dismissible !== false,
    dismissScope: src.dismissScope === 'local' ? 'local' : 'session',
    createdAt: typeof src.createdAt === 'string' ? src.createdAt : '',
    updatedAt: typeof src.updatedAt === 'string' ? src.updatedAt : '',
  };
}

function normalizeAnnouncements(rawList, legacyAnn) {
  if (Array.isArray(rawList) && rawList.length > 0) {
    return rawList
      .filter((item) => item && typeof item === 'object')
      .slice(0, 20)
      .map((item, idx) => normalizeAnnouncementItem(item, idx));
  }
  const hasLegacyContent = Boolean(
    legacyAnn &&
      typeof legacyAnn === 'object' &&
      (legacyAnn.enabled || String(legacyAnn.title || '').trim() || String(legacyAnn.message || '').trim())
  );
  if (hasLegacyContent) {
    return [normalizeAnnouncementItem({ id: 'ann-legacy', ...legacyAnn }, 0)];
  }
  return [];
}

function normalizeScheduledWindows(rawWindows) {
  if (!Array.isArray(rawWindows)) return [];
  const validStatuses = new Set(['scheduled', 'active', 'completed', 'cancelled']);
  const validRecurrences = new Set(['none', 'daily', 'weekly', 'monthly']);
  return rawWindows
    .filter((w) => w && typeof w === 'object' && String(w.title || '').trim())
    .map((w, idx) => ({
      id: String(w.id || `win-${idx + 1}`),
      title: String(w.title).trim(),
      scope: w.scope === 'pages' ? 'pages' : 'global',
      pageKeys: Array.isArray(w.pageKeys) ? w.pageKeys.map(String).filter(Boolean) : [],
      startAt: typeof w.startAt === 'string' ? w.startAt : '',
      endAt: typeof w.endAt === 'string' ? w.endAt : '',
      recurrence: validRecurrences.has(w.recurrence) ? w.recurrence : 'none',
      badge: typeof w.badge === 'string' ? w.badge : '',
      description: typeof w.description === 'string' ? w.description : '',
      status: validStatuses.has(w.status) ? w.status : 'scheduled',
      notifyBeforeMinutes: Math.max(5, Number(w.notifyBeforeMinutes) || 30),
      createdAt: typeof w.createdAt === 'string' ? w.createdAt : '',
      createdBy: typeof w.createdBy === 'string' ? w.createdBy : '',
    }));
}

function normalizePageConfigs(rawPageConfigs) {
  if (!rawPageConfigs || typeof rawPageConfigs !== 'object' || Array.isArray(rawPageConfigs)) {
    return {};
  }
  const normalized = {};
  for (const [key, val] of Object.entries(rawPageConfigs)) {
    if (!val || typeof val !== 'object') continue;
    const customMessages = Array.isArray(val.messages)
      ? val.messages.map((m) => String(m || '').trim()).filter(Boolean)
      : [];
    normalized[key] = {
      badge: typeof val.badge === 'string' ? val.badge : '',
      title: typeof val.title === 'string' ? val.title : '',
      description: typeof val.description === 'string' ? val.description : '',
      footerNote: typeof val.footerNote === 'string' ? val.footerNote : '',
      contactEmail: typeof val.contactEmail === 'string' ? val.contactEmail : '',
      theme: typeof val.theme === 'string' ? val.theme : '',
      iconName: typeof val.iconName === 'string' ? val.iconName : '',
      startedAt: typeof val.startedAt === 'string' ? val.startedAt : '',
      targetTime: typeof val.targetTime === 'string' ? val.targetTime : '',
      messages: customMessages,
      progressSteps: normalizeProgressSteps(val.progressSteps),
      ctaLinks: normalizeCtaLinks(val.ctaLinks),
    };
  }
  return normalized;
}

function normalizeComingSoonRedirects(rawRedirects) {
  if (!Array.isArray(rawRedirects)) {
    return DEFAULT_COMING_SOON_REDIRECTS.map((r) => ({ ...r }));
  }
  return rawRedirects
    .filter((item) => item && typeof item === 'object' && String(item.path || '').trim())
    .slice(0, 50)
    .map((item, idx) => {
      const normalizedPath = normalizeRoutePath(item.path);
      const rawTarget = String(item.target || '').trim();
      const target = rawTarget.startsWith('/') ? rawTarget : rawTarget ? `/${rawTarget}` : '/coming-soon';
      return {
        id: String(item.id || `cs-custom-${idx + 1}`),
        path: normalizedPath,
        target,
        label: String(item.label || normalizedPath).trim(),
        enabled: item.enabled !== false,
        allowRoleBypass: item.allowRoleBypass !== false,
        allowTokenBypass: item.allowTokenBypass !== false,
      };
    })
    .filter((item) => item.path && item.path !== '/');
}

function normalizeCustomPlaybooks(rawPlaybooks) {
  if (!Array.isArray(rawPlaybooks)) return [];
  const validSeverities = new Set(['info', 'warning', 'danger', 'success']);
  return rawPlaybooks
    .filter((pb) => pb && typeof pb === 'object' && String(pb.label || '').trim())
    .slice(0, 20)
    .map((pb, idx) => ({
      id: String(pb.id || `custom-pb-${idx + 1}`),
      label: String(pb.label).trim(),
      description: typeof pb.description === 'string' ? pb.description.trim() : '',
      badge: typeof pb.badge === 'string' && pb.badge.trim() ? pb.badge.trim() : 'Kustom',
      severity: validSeverities.has(pb.severity) ? pb.severity : 'info',
      requiresConfirm: pb.requiresConfirm !== false,
      liveChatMaintenance:
        typeof pb.liveChatMaintenance === 'boolean' ? pb.liveChatMaintenance : false,
      patch: pb.patch && typeof pb.patch === 'object' ? pb.patch : {},
      createdAt: typeof pb.createdAt === 'string' ? pb.createdAt : '',
      createdBy: typeof pb.createdBy === 'string' ? pb.createdBy : '',
    }));
}

function normalizeIncidentHistory(rawHistory) {
  if (!Array.isArray(rawHistory)) return [];
  return rawHistory
    .filter((item) => item && typeof item === 'object' && String(item.title || item.reason || '').trim())
    .slice(0, 30)
    .map((item, idx) => ({
      id: String(item.id || `inc-${idx + 1}`),
      title: String(item.title || 'Insiden Pemeliharaan').trim(),
      reason: String(item.reason || '').trim(),
      scope: String(item.scope || 'global'),
      startedAt: typeof item.startedAt === 'string' ? item.startedAt : '',
      resolvedAt: typeof item.resolvedAt === 'string' ? item.resolvedAt : '',
      actor: typeof item.actor === 'string' ? item.actor : '',
    }));
}

export function normalizeMaintenanceConfig(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const messages = Array.isArray(source.messages)
    ? source.messages.map((m) => String(m || '').trim()).filter(Boolean)
    : [];

  const rawRoles = Array.isArray(source.bypassRoles)
    ? source.bypassRoles.map((r) => String(r || '').toUpperCase()).filter(Boolean)
    : ['ADMIN', 'SUPER_ADMIN'];
  const bypassRoles = Array.from(new Set(['ADMIN', 'SUPER_ADMIN', ...rawRoles]));

  const readOnlySrc =
    source.readOnlyControls && typeof source.readOnlyControls === 'object'
      ? source.readOnlyControls
      : {};
  const launchSrc =
    source.launchGuardConfig && typeof source.launchGuardConfig === 'object'
      ? source.launchGuardConfig
      : {};
  const autoSchedSrc =
    source.autoSchedule && typeof source.autoSchedule === 'object' ? source.autoSchedule : {};
  const annSrc =
    source.announcement && typeof source.announcement === 'object' ? source.announcement : {};
  const normalizedAnnouncements = normalizeAnnouncements(source.announcements, annSrc);
  const primaryActiveAnnouncement =
    normalizedAnnouncements.find((item) => item.enabled) ||
    normalizedAnnouncements[0] ||
    normalizeAnnouncementItem(annSrc, 0);

  return {
    ...DEFAULT_MAINTENANCE_CONFIG,
    ...source,
    globalEnabled: Boolean(source.globalEnabled),
    helpButtonMaintenance: Boolean(source.helpButtonMaintenance),
    chatbotEnabled: source.chatbotEnabled !== false,
    roomDiscussionEnabled: source.roomDiscussionEnabled !== false,
    allowAdminBypass: source.allowAdminBypass !== false,
    bypassRoles,
    bypassTokens: normalizeBypassTokens(source.bypassTokens),
    readOnlyControls: {
      contactFormDisabled: Boolean(readOnlySrc.contactFormDisabled),
      blogCommentsDisabled: Boolean(readOnlySrc.blogCommentsDisabled),
      authRegistrationDisabled: Boolean(readOnlySrc.authRegistrationDisabled),
      authLoginDisabled: Boolean(readOnlySrc.authLoginDisabled),
      testimonialsDisabled: Boolean(readOnlySrc.testimonialsDisabled),
      communityDisabled: Boolean(readOnlySrc.communityDisabled),
      streamingDisabled: Boolean(readOnlySrc.streamingDisabled),
    },
    updateNotificationEnabled: source.updateNotificationEnabled !== false,
    forceVersionCheckAt: typeof source.forceVersionCheckAt === 'string' ? source.forceVersionCheckAt : '',
    launchGuardConfig: {
      enabled: Boolean(launchSrc.enabled),
      launchDate: typeof launchSrc.launchDate === 'string' ? launchSrc.launchDate : '',
      allowBypassForAdmin: launchSrc.allowBypassForAdmin !== false,
    },
    autoSchedule: {
      autoActivate: Boolean(autoSchedSrc.autoActivate),
      autoExpire: Boolean(autoSchedSrc.autoExpire),
      preWarningMinutes: Math.max(5, Number(autoSchedSrc.preWarningMinutes) || 30),
    },
    scheduledWindows: normalizeScheduledWindows(source.scheduledWindows),
    announcements: normalizedAnnouncements,
    announcement: {
      enabled: Boolean(primaryActiveAnnouncement.enabled),
      type: primaryActiveAnnouncement.type,
      title: primaryActiveAnnouncement.title,
      titleEn: primaryActiveAnnouncement.titleEn,
      message: primaryActiveAnnouncement.message,
      messageEn: primaryActiveAnnouncement.messageEn,
      targetTime: primaryActiveAnnouncement.targetTime,
      startAt: primaryActiveAnnouncement.startAt,
      endAt: primaryActiveAnnouncement.endAt,
      autoExpire: primaryActiveAnnouncement.autoExpire,
      targetRoutes: primaryActiveAnnouncement.targetRoutes,
      ctaLabel: primaryActiveAnnouncement.ctaLabel,
      ctaLabelEn: primaryActiveAnnouncement.ctaLabelEn,
      ctaUrl: primaryActiveAnnouncement.ctaUrl,
      dismissible: primaryActiveAnnouncement.dismissible,
      dismissScope: primaryActiveAnnouncement.dismissScope,
    },
    recoveryMessage:
      typeof source.recoveryMessage === 'string' && source.recoveryMessage.trim()
        ? source.recoveryMessage
        : DEFAULT_MAINTENANCE_CONFIG.recoveryMessage,
    statusPageEnabled: source.statusPageEnabled !== false,
    theme: typeof source.theme === 'string' && source.theme ? source.theme : 'teal',
    iconName: typeof source.iconName === 'string' && source.iconName ? source.iconName : 'Wrench',
    showBadge: source.showBadge !== false,
    showAnimatedBg: source.showAnimatedBg !== false,
    progressSteps: normalizeProgressSteps(source.progressSteps),
    ctaLinks: normalizeCtaLinks(source.ctaLinks),
    configVersion: Math.max(1, Number(source.configVersion) || 1),
    showHomeButton: source.showHomeButton !== false,
    showProgressBar: source.showProgressBar !== false,
    showCountdown: source.showCountdown !== false,
    pageOverrides:
      source.pageOverrides && typeof source.pageOverrides === 'object' && !Array.isArray(source.pageOverrides)
        ? { ...source.pageOverrides }
        : {},
    pageNotes:
      source.pageNotes && typeof source.pageNotes === 'object' && !Array.isArray(source.pageNotes)
        ? { ...source.pageNotes }
        : {},
    pageConfigs: normalizePageConfigs(source.pageConfigs),
    customPaths: Array.isArray(source.customPaths)
      ? Array.from(new Set(source.customPaths.map((p) => String(p || '').trim()).filter(Boolean)))
      : [],
    bypassPaths: Array.isArray(source.bypassPaths)
      ? Array.from(new Set(source.bypassPaths.map((p) => String(p || '').trim()).filter(Boolean)))
      : [],
    comingSoonRedirects: normalizeComingSoonRedirects(source.comingSoonRedirects),
    customPlaybooks: normalizeCustomPlaybooks(source.customPlaybooks),
    showCustomPathsOnStatus: source.showCustomPathsOnStatus !== false,
    autoLockMinutes:
      typeof source.autoLockMinutes === 'number' && source.autoLockMinutes >= 0
        ? source.autoLockMinutes
        : 15,
    broadcastHistory: Array.isArray(source.broadcastHistory)
      ? source.broadcastHistory.filter((b) => b && typeof b === 'object' && b.message).slice(0, 20)
      : [],
    cannedReplies: Array.isArray(source.cannedReplies)
      ? source.cannedReplies.filter((c) => c && typeof c === 'object' && c.title && c.body).slice(0, 20)
      : [],
    currentIncidentReason:
      typeof source.currentIncidentReason === 'string' ? source.currentIncidentReason : '',
    incidentHistory: normalizeIncidentHistory(source.incidentHistory),
    title: typeof source.title === 'string' && source.title.trim() ? source.title : DEFAULT_MAINTENANCE_CONFIG.title,
    titleEn: typeof source.titleEn === 'string' && source.titleEn.trim() ? source.titleEn : DEFAULT_MAINTENANCE_CONFIG.titleEn,
    description:
      typeof source.description === 'string' && source.description.trim()
        ? source.description
        : DEFAULT_MAINTENANCE_CONFIG.description,
    descriptionEn:
      typeof source.descriptionEn === 'string' && source.descriptionEn.trim()
        ? source.descriptionEn
        : DEFAULT_MAINTENANCE_CONFIG.descriptionEn,
    startedAt: typeof source.startedAt === 'string' ? source.startedAt : '',
    targetTime: typeof source.targetTime === 'string' ? source.targetTime : '',
    footerNote:
      typeof source.footerNote === 'string'
        ? source.footerNote
        : DEFAULT_MAINTENANCE_CONFIG.footerNote,
    footerNoteEn:
      typeof source.footerNoteEn === 'string'
        ? source.footerNoteEn
        : DEFAULT_MAINTENANCE_CONFIG.footerNoteEn,
    languageMode: ['id', 'en', 'auto'].includes(source.languageMode) ? source.languageMode : 'id',
    contactEmail: typeof source.contactEmail === 'string' ? source.contactEmail : '',
    messages: messages.length > 0 ? messages : [...FALLBACK_MESSAGES],
    messagesEn:
      Array.isArray(source.messagesEn) && source.messagesEn.map((m) => String(m || '').trim()).filter(Boolean).length > 0
        ? source.messagesEn.map((m) => String(m || '').trim()).filter(Boolean)
        : [...DEFAULT_MAINTENANCE_CONFIG.messagesEn],
    updatedAt: typeof source.updatedAt === 'string' ? source.updatedAt : '',
    updatedBy: typeof source.updatedBy === 'string' ? source.updatedBy : '',
  };
}

/**
 * Menghasilkan hash SHA-256 (atau fallback FNV-1a ganda jika crypto.subtle tidak tersedia)
 * sehingga secret token bypass tidak pernah disimpan plaintext di public.system_config.
 */
export async function hashBypassToken(rawToken) {
  const input = String(rawToken || '').trim();
  if (!input) return '';
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    try {
      const encoded = new TextEncoder().encode(input);
      const digest = await window.crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch {
      // Lanjut ke fallback deterministik
    }
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i += 1) {
    const c = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b);
  }
  return `fb-${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export async function generateBypassTokenEntry({
  label,
  expiresInHours = 24,
  createdBy = 'Admin',
  allowedRoutes = [],
}) {
  const randomPart =
    typeof window !== 'undefined' && window.crypto?.randomUUID
      ? window.crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  const rawToken = `qa_${randomPart}`;
  const tokenHash = await hashBypassToken(rawToken);
  const now = new Date();
  const expiresAt =
    expiresInHours > 0
      ? new Date(now.getTime() + expiresInHours * 3600 * 1000).toISOString()
      : '';

  return {
    rawToken,
    entry: {
      id: `tok-${Date.now()}`,
      label: String(label || 'QA / Preview Link').trim(),
      tokenPrefix: `${rawToken.slice(0, 7)}•••${rawToken.slice(-3)}`,
      tokenHash,
      expiresAt,
      createdAt: now.toISOString(),
      createdBy,
      enabled: true,
      allowedRoutes: Array.isArray(allowedRoutes)
        ? Array.from(new Set(allowedRoutes.map((r) => String(r || '').trim()).filter(Boolean)))
        : [],
      usageCount: 0,
      lastUsedAt: '',
    },
  };
}

export async function verifyBypassTokenAgainstConfig(rawToken, config, currentPath = '') {
  const clean = String(rawToken || '').trim();
  if (!clean) return { valid: false, tokenEntry: null };
  const tokens = Array.isArray(config?.bypassTokens) ? config.bypassTokens : [];
  if (tokens.length === 0) return { valid: false, tokenEntry: null };

  const hash = await hashBypassToken(clean);
  const nowMs = Date.now();
  const matched = tokens.find((t) => {
    if (!t?.enabled || t.tokenHash !== hash) return false;
    if (t.expiresAt) {
      const expMs = new Date(t.expiresAt).getTime();
      if (!Number.isNaN(expMs) && nowMs > expMs) return false;
    }
    if (currentPath && Array.isArray(t.allowedRoutes) && t.allowedRoutes.length > 0) {
      const allowed = t.allowedRoutes.some((r) =>
        r === '/' ? currentPath === '/' : currentPath === r || currentPath.startsWith(`${r}/`)
      );
      if (!allowed) return false;
    }
    return true;
  });

  if (matched && matched.maxUses && Number(matched.maxUses) > 0) {
    // Token yang sudah terkonfirmasi pada sesi browser ini tidak dikonsumsi ulang
    // dan tidak diblokir oleh hitungannya sendiri.
    let alreadyConsumedThisSession = false;
    try {
      alreadyConsumedThisSession = sessionStorage.getItem(BYPASS_SESSION_KEY) === clean;
    } catch { /* ignore */ }
    if (!alreadyConsumedThisSession) {
      let used = Number(matched.usageCount) || 0;
      try {
        const serverMap = await fetchBypassTokenUsageMap();
        used = Math.max(used, Number(serverMap[matched.id]?.usageCount) || 0);
      } catch { /* abaikan, lanjut ke peta lokal */ }
      try {
        const localMap = readBypassTokenUsageMap();
        used = Math.max(used, Number(localMap[matched.id]?.usageCount) || 0);
      } catch { /* abaikan */ }
      if (used >= Number(matched.maxUses)) {
        return { valid: false, tokenEntry: null, quotaExceeded: true };
      }
    }
  }

  return { valid: Boolean(matched), tokenEntry: matched || null };
}

export function readCachedMaintenanceState() {
  if (typeof window === 'undefined') {
    return { config: DEFAULT_MAINTENANCE_CONFIG, liveChatMaintenance: false };
  }
  try {
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return { config: DEFAULT_MAINTENANCE_CONFIG, liveChatMaintenance: false };
    const parsed = JSON.parse(raw);
    return {
      config: normalizeMaintenanceConfig(parsed?.config),
      liveChatMaintenance: Boolean(parsed?.liveChatMaintenance),
    };
  } catch {
    return { config: DEFAULT_MAINTENANCE_CONFIG, liveChatMaintenance: false };
  }
}

export function writeCachedMaintenanceState(config, liveChatMaintenance) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      CACHE_STORAGE_KEY,
      JSON.stringify({
        config: normalizeMaintenanceConfig(config),
        liveChatMaintenance: Boolean(liveChatMaintenance),
        cachedAt: new Date().toISOString(),
      })
    );
  } catch {
    // Abaikan error kuota localStorage
  }
}

export function clearCachedMaintenanceState() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(CACHE_STORAGE_KEY);
  } catch {
    // Abaikan error storage
  }
}

export async function verifyMaintenanceAdminAccess() {
  if (!isSupabaseConfigured || !supabase) {
    return {
      authorized: false,
      user: null,
      reason: 'Konfigurasi Supabase belum aktif.',
    };
  }

  try {
    const { data: authData, error: authError } = await supabase.auth.getUser();
    const authUser = authData?.user;
    if (authError || !authUser) {
      return {
        authorized: false,
        user: null,
        reason: 'Sesi login tidak ditemukan. Silakan masuk terlebih dahulu.',
      };
    }

    const { data: profileRow, error: profileErr } = await supabase
      .from('users')
      .select('id, nama, email, role, status')
      .eq('id', authUser.id)
      .maybeSingle();

    const jwtRole = String(authUser.app_metadata?.role || '').toUpperCase();
    const dbRole = String(profileRow?.role || '').toUpperCase();
    const effectiveRole = dbRole || jwtRole || 'USER';
    const status = String(profileRow?.status || 'aktif').toLowerCase();

    if (status === 'banned' || status === 'nonaktif') {
      return {
        authorized: false,
        user: null,
        reason: 'Akun Anda sedang dinonaktifkan atau diblokir.',
      };
    }

    if (!ADMIN_ROLES.has(effectiveRole)) {
      return {
        authorized: false,
        user: {
          id: authUser.id,
          email: authUser.email,
          nama: profileRow?.nama || authUser.email?.split('@')[0],
          role: effectiveRole,
        },
        reason: profileErr
          ? `Role akun (${effectiveRole}) tidak memiliki izin Admin Maintenance.`
          : `Akun ber-role "${effectiveRole}" tidak diizinkan. Hanya ADMIN atau SUPER_ADMIN yang dapat mengelola Maintenance.`,
      };
    }

    // Wajibkan penyelesaian MFA (aal2) bila akun memiliki faktor TOTP terverifikasi.
    // Tanpa cek ini, sesi aal1 (password saja) bisa langsung membuka dashboard
    // dan melewati challenge OTP di halaman login.
    if (supabase.auth.mfa) {
      try {
        const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (aal?.nextLevel === 'aal2' && aal?.currentLevel !== 'aal2') {
          return {
            authorized: false,
            mfaRequired: true,
            user: {
              id: authUser.id,
              email: profileRow?.email || authUser.email,
              nama: profileRow?.nama || authUser.user_metadata?.nama || authUser.email?.split('@')[0] || 'Admin',
              role: effectiveRole,
            },
            reason: 'MFA_REQUIRED',
          };
        }
      } catch {
        // API MFA tidak tersedia di project ini — jangan kunci admin keluar.
      }
    }

    return {
      authorized: true,
      user: {
        id: authUser.id,
        email: profileRow?.email || authUser.email,
        nama: profileRow?.nama || authUser.user_metadata?.nama || authUser.email?.split('@')[0] || 'Admin',
        role: effectiveRole,
      },
      reason: '',
    };
  } catch (err) {
    return {
      authorized: false,
      user: null,
      reason: err?.message || 'Gagal memverifikasi akses admin.',
    };
  }
}

export async function fetchMaintenanceState() {
  const cached = readCachedMaintenanceState();

  if (!isSupabaseConfigured || !supabase) {
    return {
      config: cached.config,
      liveChatMaintenance: cached.liveChatMaintenance,
      source: 'default',
      error: 'Supabase belum dikonfigurasi.',
    };
  }

  try {
    const { data, error } = await supabase
      .from('system_config')
      .select('key, value, updated_at')
      .in('key', [SITE_MAINTENANCE_KEY, LIVE_MAINTENANCE_KEY]);

    if (error) throw error;

    const siteRow = (data || []).find((row) => row.key === SITE_MAINTENANCE_KEY);
    const liveRow = (data || []).find((row) => row.key === LIVE_MAINTENANCE_KEY);

    const config = siteRow
      ? normalizeMaintenanceConfig({
          ...siteRow.value,
          updatedAt: siteRow.value?.updatedAt || siteRow.updated_at || '',
        })
      : DEFAULT_MAINTENANCE_CONFIG;

    const liveChatMaintenance = Boolean(liveRow?.value);
    writeCachedMaintenanceState(config, liveChatMaintenance);

    return {
      config,
      liveChatMaintenance,
      hasDbSeed: Boolean(siteRow),
      source: 'supabase',
      error: null,
    };
  } catch (err) {
    console.warn('[MaintenanceService] Gagal membaca config dari Supabase, memakai cache lokal:', err?.message || err);
    return {
      config: cached.config,
      liveChatMaintenance: cached.liveChatMaintenance,
      hasDbSeed: false,
      source: 'cache',
      error: err?.message || 'Gagal mengambil konfigurasi.',
    };
  }
}

async function appendMaintenanceLog({ admin, action, scope, details }) {
  if (!isSupabaseConfigured || !supabase || !admin?.id) return { ok: false, tableMissing: false };
  try {
    const { error } = await supabase.from('maintenance_logs').insert({
      admin_id: admin.id,
      admin_name: admin.nama || admin.email || 'Admin',
      action,
      scope,
      details: details || {},
    });
    if (error) {
      const code = String(error.code || '');
      if (code === '42P01' || code === 'PGRST205') {
        return { ok: false, tableMissing: true };
      }
      console.warn('[MaintenanceService] Gagal mencatat log maintenance:', error.message);
      return { ok: false, tableMissing: false };
    }
    return { ok: true, tableMissing: false };
  } catch {
    return { ok: false, tableMissing: false };
  }
}

function buildCompactSnapshot(normalized) {
  return {
    globalEnabled: normalized.globalEnabled,
    pageOverrides: normalized.pageOverrides,
    pageConfigs: normalized.pageConfigs,
    customPaths: normalized.customPaths,
    bypassPaths: normalized.bypassPaths,
    customPlaybooks: normalized.customPlaybooks,
    showCustomPathsOnStatus: normalized.showCustomPathsOnStatus,
    currentIncidentReason: normalized.currentIncidentReason,
    helpButtonMaintenance: normalized.helpButtonMaintenance,
    chatbotEnabled: normalized.chatbotEnabled,
    roomDiscussionEnabled: normalized.roomDiscussionEnabled,
    allowAdminBypass: normalized.allowAdminBypass,
    bypassRoles: normalized.bypassRoles,
    readOnlyControls: normalized.readOnlyControls,
    launchGuardConfig: normalized.launchGuardConfig,
    autoSchedule: normalized.autoSchedule,
    scheduledWindows: normalized.scheduledWindows,
    announcements: normalized.announcements,
    announcement: normalized.announcement,
    recoveryMessage: normalized.recoveryMessage,
    statusPageEnabled: normalized.statusPageEnabled,
    theme: normalized.theme,
    iconName: normalized.iconName,
    showBadge: normalized.showBadge,
    showAnimatedBg: normalized.showAnimatedBg,
    progressSteps: normalized.progressSteps,
    ctaLinks: normalized.ctaLinks,
    title: normalized.title,
    description: normalized.description,
    startedAt: normalized.startedAt,
    targetTime: normalized.targetTime,
    footerNote: normalized.footerNote,
    contactEmail: normalized.contactEmail,
    showHomeButton: normalized.showHomeButton,
    showProgressBar: normalized.showProgressBar,
    showCountdown: normalized.showCountdown,
    messages: normalized.messages,
  };
}

export async function saveMaintenanceConfig(nextConfig, meta = {}) {
  const access = await verifyMaintenanceAdminAccess();
  if (!access.authorized) {
    throw new Error(access.reason || 'Akses ditolak. Hanya ADMIN/SUPER_ADMIN yang diizinkan.');
  }

  const now = new Date().toISOString();
  const normalized = normalizeMaintenanceConfig({
    ...nextConfig,
    configVersion: Math.max(1, Number(nextConfig?.configVersion || 1)) + (meta.bumpVersion ? 1 : 0),
    updatedAt: now,
    updatedBy: access.user.nama || access.user.email,
  });

  const { error } = await supabase
    .from('system_config')
    .upsert(
      {
        key: SITE_MAINTENANCE_KEY,
        value: normalized,
        updated_at: now,
      },
      { onConflict: 'key' }
    );

  if (error) {
    throw new Error(error.message || 'Gagal menyimpan konfigurasi maintenance ke database.');
  }

  const cached = readCachedMaintenanceState();
  writeCachedMaintenanceState(normalized, cached.liveChatMaintenance);

  await appendMaintenanceLog({
    admin: access.user,
    action: meta.action || (normalized.globalEnabled ? 'ENABLE_GLOBAL' : 'UPDATE_CONFIG'),
    scope: meta.scope || (normalized.globalEnabled ? 'global' : 'site'),
    details: {
      globalEnabled: normalized.globalEnabled,
      activePages: Object.entries(normalized.pageOverrides)
        .filter(([, active]) => active)
        .map(([path]) => path),
      helpButtonMaintenance: normalized.helpButtonMaintenance,
      ...(meta.details || {}),
      ...(meta.skipSnapshot ? {} : { snapshot: buildCompactSnapshot(normalized) }),
    },
  });

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('saipul_maintenance_updated', { detail: { config: normalized } }));
  }

  return normalized;
}

export async function saveLiveChatMaintenance(enabled) {
  const access = await verifyMaintenanceAdminAccess();
  if (!access.authorized) {
    throw new Error(access.reason || 'Akses ditolak.');
  }

  const now = new Date().toISOString();
  const value = Boolean(enabled);

  const { error } = await supabase
    .from('system_config')
    .upsert(
      {
        key: LIVE_MAINTENANCE_KEY,
        value,
        updated_at: now,
      },
      { onConflict: 'key' }
    );

  if (error) {
    throw new Error(error.message || 'Gagal memperbarui mode maintenance Live Discussion.');
  }

  const cached = readCachedMaintenanceState();
  writeCachedMaintenanceState(cached.config, value);

  await appendMaintenanceLog({
    admin: access.user,
    action: value ? 'ENABLE_LIVE_CHAT_LOCKDOWN' : 'DISABLE_LIVE_CHAT_LOCKDOWN',
    scope: 'live_chat',
    details: { maintenance_mode: value },
  });

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('saipul_maintenance_updated', { detail: { liveChatMaintenance: value } })
    );
  }

  return value;
}

export async function rollbackMaintenanceFromSnapshot(snapshot, currentConfig, sourceLog = null) {
  if (!snapshot || typeof snapshot !== 'object') {
    throw new Error('Snapshot konfigurasi tidak tersedia untuk rollback.');
  }
  const merged = normalizeMaintenanceConfig({
    ...currentConfig,
    ...snapshot,
    // Pertahankan bypassTokens agar hash token QA aktif tidak ikut hilang secara tak terduga
    bypassTokens: currentConfig?.bypassTokens || [],
  });
  return saveMaintenanceConfig(merged, {
    action: 'ROLLBACK_CONFIG',
    scope: 'rollback',
    bumpVersion: true,
    details: {
      rolledBackFromLogId: sourceLog?.id || null,
      rolledBackFromAction: sourceLog?.action || null,
      rolledBackFromAt: sourceLog?.created_at || null,
    },
  });
}

export async function fetchMaintenanceLogs(limit = 50, offset = 0, filters = {}) {
  if (!isSupabaseConfigured || !supabase) {
    return { logs: [], tableMissing: false, hasMore: false, error: 'Supabase belum aktif.' };
  }

  try {
    const safeLimit = Math.min(200, Math.max(1, limit));
    let query = supabase
      .from('maintenance_logs')
      .select('id, admin_id, admin_name, action, scope, details, created_at')
      .order('created_at', { ascending: false });

    if (filters?.action && filters.action !== 'ALL') {
      query = query.eq('action', filters.action);
    }
    if (filters?.adminName && filters.adminName !== 'ALL') {
      query = query.eq('admin_name', filters.adminName);
    }
    if (filters?.dateFrom) {
      query = query.gte('created_at', new Date(`${filters.dateFrom}T00:00:00`).toISOString());
    }
    if (filters?.dateTo) {
      query = query.lte('created_at', new Date(`${filters.dateTo}T23:59:59.999`).toISOString());
    }
    if (filters?.search && String(filters.search).trim()) {
      const q = String(filters.search).trim().replace(/[%_]/g, '');
      if (q) {
        query = query.or(`action.ilike.%${q}%,scope.ilike.%${q}%,admin_name.ilike.%${q}%`);
      }
    }

    const { data, error } = await query.range(offset, offset + safeLimit);

    if (error) {
      const code = String(error.code || '');
      if (code === '42P01' || code === 'PGRST205') {
        return { logs: [], tableMissing: true, hasMore: false, error: null };
      }
      throw error;
    }

    const rows = data || [];
    const hasMore = rows.length > safeLimit;
    return {
      logs: hasMore ? rows.slice(0, safeLimit) : rows,
      tableMissing: false,
      hasMore,
      error: null,
    };
  } catch (err) {
    return {
      logs: [],
      tableMissing: false,
      hasMore: false,
      error: err?.message || 'Gagal memuat riwayat maintenance.',
    };
  }
}

export async function recordAdminGateLogin(adminUser) {
  if (!adminUser?.id) return { ok: false };
  return appendMaintenanceLog({
    admin: adminUser,
    action: 'ADMIN_LOGIN_SUCCESS',
    scope: 'auth_gate',
    details: {
      email: adminUser.email || '',
      role: adminUser.role || 'ADMIN',
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 120) : '',
    },
  });
}

export async function fetchBypassPrivilegeUsers(bypassRoles = ['ADMIN', 'SUPER_ADMIN']) {
  if (!isSupabaseConfigured || !supabase) {
    return { users: [], error: 'Supabase belum aktif.' };
  }
  const normalizedRoles = Array.from(
    new Set(
      (Array.isArray(bypassRoles) ? bypassRoles : ['ADMIN', 'SUPER_ADMIN'])
        .map((r) => String(r || '').trim().toUpperCase())
        .filter(Boolean)
    )
  );
  if (normalizedRoles.length === 0) {
    return { users: [], error: null };
  }

  try {
    const { data, error } = await supabase
      .from('users')
      .select('id, nama, email, role, status, updated_at')
      .in('role', normalizedRoles)
      .order('role', { ascending: false })
      .order('nama', { ascending: true })
      .limit(100);

    if (error) throw error;
    return { users: data || [], error: null };
  } catch (err) {
    return { users: [], error: err?.message || 'Gagal memuat daftar akun bypass.' };
  }
}

export async function pruneMaintenanceLogs(daysToKeep = 30) {
  const access = await verifyMaintenanceAdminAccess();
  if (!access.authorized) {
    throw new Error(access.reason || 'Akses ditolak.');
  }

  const safeDays = Math.max(1, Number(daysToKeep) || 30);
  const cutoffDate = new Date(Date.now() - safeDays * 24 * 3600 * 1000);
  const cutoffIso = cutoffDate.toISOString();

  const { data: deletedRows, error } = await supabase
    .from('maintenance_logs')
    .delete()
    .lt('created_at', cutoffIso)
    .select('id');

  if (error) {
    const msg = error.message || '';
    if (error.code === '42501' || msg.toLowerCase().includes('policy')) {
      throw new Error(
        'Izin DELETE pada public.maintenance_logs belum aktif. Jalankan ulang database_supa/supabase-maintenance.sql di Supabase SQL Editor.'
      );
    }
    throw new Error(msg || 'Gagal membersihkan log lama.');
  }

  const deletedCount = Array.isArray(deletedRows) ? deletedRows.length : 0;
  await appendMaintenanceLog({
    admin: access.user,
    action: 'PRUNE_MAINTENANCE_LOGS',
    scope: 'logs',
    details: { daysToKeep: safeDays, cutoffIso, deletedCount },
  });

  return { deletedCount, cutoffIso };
}

export const DEFAULT_WEBHOOK_CONFIG = {
  enabled: false,
  provider: 'discord',
  url: '',
  mentionText: '',
  telegramBotToken: '',
  telegramChatId: '',
  emailApiUrl: '',
  emailTo: '',
  emailApiKey: '',
  notifyOnGlobal: true,
  notifyOnPanic: true,
  notifyOnSchedule: true,
  notifyOnRecovery: true,
  lastSentAt: '',
  lastStatus: '',
  customHeaders: '',
  secretToken: '',
  deliveryHistory: [],
};

export function normalizeWebhookConfig(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const validProviders = new Set(['discord', 'telegram', 'email', 'custom']);
  return {
    ...DEFAULT_WEBHOOK_CONFIG,
    enabled: Boolean(src.enabled),
    provider: validProviders.has(src.provider) ? src.provider : 'discord',
    url: typeof src.url === 'string' ? src.url.trim() : '',
    mentionText: typeof src.mentionText === 'string' ? src.mentionText.trim() : '',
    telegramBotToken: typeof src.telegramBotToken === 'string' ? src.telegramBotToken.trim() : '',
    telegramChatId: typeof src.telegramChatId === 'string' ? src.telegramChatId.trim() : '',
    emailApiUrl: typeof src.emailApiUrl === 'string' ? src.emailApiUrl.trim() : '',
    emailTo: typeof src.emailTo === 'string' ? src.emailTo.trim() : '',
    emailApiKey: typeof src.emailApiKey === 'string' ? src.emailApiKey.trim() : '',
    notifyOnGlobal: src.notifyOnGlobal !== false,
    notifyOnPanic: src.notifyOnPanic !== false,
    notifyOnSchedule: src.notifyOnSchedule !== false,
    notifyOnRecovery: src.notifyOnRecovery !== false,
    lastSentAt: typeof src.lastSentAt === 'string' ? src.lastSentAt : '',
    lastStatus: typeof src.lastStatus === 'string' ? src.lastStatus : '',
    customHeaders: typeof src.customHeaders === 'string' ? src.customHeaders : '',
    secretToken: typeof src.secretToken === 'string' ? src.secretToken : '',
    deliveryHistory: Array.isArray(src.deliveryHistory)
      ? src.deliveryHistory.filter((d) => d && typeof d === 'object').slice(0, 15)
      : [],
  };
}

function readLocalWebhookConfig() {
  if (typeof window === 'undefined') return DEFAULT_WEBHOOK_CONFIG;
  try {
    const raw = localStorage.getItem(LOCAL_WEBHOOK_STORAGE_KEY);
    return raw ? normalizeWebhookConfig(JSON.parse(raw)) : DEFAULT_WEBHOOK_CONFIG;
  } catch {
    return DEFAULT_WEBHOOK_CONFIG;
  }
}

function writeLocalWebhookConfig(cfg) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_WEBHOOK_STORAGE_KEY, JSON.stringify(normalizeWebhookConfig(cfg)));
  } catch {
    // Abaikan error storage
  }
}

export async function fetchMaintenanceWebhookConfig() {
  const localFallback = readLocalWebhookConfig();
  if (!isSupabaseConfigured || !supabase) {
    return { config: localFallback, source: 'local', tableMissing: true };
  }

  try {
    const { data, error } = await supabase
      .from('maintenance_private_config')
      .select('value, updated_at')
      .eq('key', PRIVATE_WEBHOOK_KEY)
      .maybeSingle();

    if (error) {
      const code = String(error.code || '');
      if (code === '42P01' || code === 'PGRST205') {
        return { config: localFallback, source: 'local', tableMissing: true };
      }
      throw error;
    }

    const cfg = data?.value ? normalizeWebhookConfig(data.value) : localFallback;
    writeLocalWebhookConfig(cfg);
    return { config: cfg, source: 'supabase', tableMissing: false };
  } catch {
    return { config: localFallback, source: 'local', tableMissing: false };
  }
}

export async function saveMaintenanceWebhookConfig(rawCfg) {
  const access = await verifyMaintenanceAdminAccess();
  if (!access.authorized) {
    throw new Error(access.reason || 'Akses ditolak.');
  }

  const normalized = normalizeWebhookConfig(rawCfg);
  if (normalized.url && !/^https?:\/\/.+/i.test(normalized.url)) {
    throw new Error('URL Webhook harus diawali dengan http:// atau https://');
  }

  writeLocalWebhookConfig(normalized);

  if (!isSupabaseConfigured || !supabase) {
    return { config: normalized, source: 'local', tableMissing: true };
  }

  const now = new Date().toISOString();
  const { error } = await supabase
    .from('maintenance_private_config')
    .upsert(
      {
        key: PRIVATE_WEBHOOK_KEY,
        value: normalized,
        updated_by: access.user.nama || access.user.email || 'Admin',
        updated_at: now,
      },
      { onConflict: 'key' }
    );

  if (error) {
    const code = String(error.code || '');
    if (code === '42P01' || code === 'PGRST205') {
      return { config: normalized, source: 'local', tableMissing: true };
    }
    throw new Error(error.message || 'Gagal menyimpan pengaturan webhook.');
  }

  await appendMaintenanceLog({
    admin: access.user,
    action: 'UPDATE_WEBHOOK_CONFIG',
    scope: 'webhook',
    details: {
      enabled: normalized.enabled,
      provider: normalized.provider,
      hasUrl: Boolean(normalized.url),
    },
  });

  return { config: normalized, source: 'supabase', tableMissing: false };
}

export async function sendMaintenanceWebhookNotification(rawWebhookCfg, eventPayload = {}) {
  const cfg = normalizeWebhookConfig(rawWebhookCfg);
  if (!cfg.enabled) {
    return { sent: false, skipped: true, reason: 'Webhook nonaktif.' };
  }

  const title = eventPayload.title || 'Pembaruan Status Maintenance';
  const description = eventPayload.description || 'Konfigurasi maintenance telah diperbarui.';

  if (cfg.provider === 'telegram') {
    if (!cfg.telegramBotToken || !cfg.telegramChatId) {
      return { sent: false, skipped: true, reason: 'Bot Token atau Chat ID Telegram belum diisi.' };
    }
    try {
      const resp = await fetch(
        `https://api.telegram.org/bot${cfg.telegramBotToken}/sendMessage`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: cfg.telegramChatId,
            text: `${cfg.mentionText ? `${cfg.mentionText} ` : ''}*${title}*\n${description}\nAdmin: ${eventPayload.admin || 'Admin'}`,
            parse_mode: 'Markdown',
          }),
        }
      );
      return resp.ok
        ? { sent: true, status: resp.status, error: null }
        : { sent: false, status: resp.status, error: `Telegram HTTP ${resp.status}` };
    } catch (err) {
      return { sent: false, status: 0, error: err?.message || 'Gagal mengirim ke Telegram Bot API.' };
    }
  }

  if (cfg.provider === 'email') {
    if (!cfg.emailApiUrl || !cfg.emailTo) {
      return { sent: false, skipped: true, reason: 'Endpoint API Email atau Email Tujuan belum diisi.' };
    }
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (cfg.emailApiKey) headers.Authorization = `Bearer ${cfg.emailApiKey}`;
      const resp = await fetch(cfg.emailApiUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          to: cfg.emailTo,
          subject: `${cfg.mentionText ? `${cfg.mentionText} ` : ''}${title}`,
          text: `${description}\nScope: ${eventPayload.scope || 'global'}\nAdmin: ${eventPayload.admin || 'Admin'}`,
        }),
      });
      return resp.ok
        ? { sent: true, status: resp.status, error: null }
        : { sent: false, status: resp.status, error: `Email API HTTP ${resp.status}` };
    } catch (err) {
      return { sent: false, status: 0, error: err?.message || 'Gagal mengirim alert email.' };
    }
  }

  if (!cfg.url) {
    return { sent: false, skipped: true, reason: 'URL webhook kosong.' };
  }

  const isDiscord =
    cfg.provider === 'discord' ||
    /discord(?:app)?\.com\/api\/webhooks\//i.test(cfg.url);
  const severityColor =
    eventPayload.severity === 'danger'
      ? 0xf43f5e
      : eventPayload.severity === 'warning'
        ? 0xf59e0b
        : eventPayload.severity === 'success'
          ? 0x10b981
          : 0x14b8a6;

  const fields = [
    { name: 'Aksi', value: String(eventPayload.action || 'UPDATE'), inline: true },
    { name: 'Scope', value: String(eventPayload.scope || 'global'), inline: true },
    { name: 'Admin', value: String(eventPayload.admin || 'Admin'), inline: true },
  ];
  if (eventPayload.reason) {
    fields.push({ name: 'Alasan / Catatan Insiden', value: String(eventPayload.reason).slice(0, 500), inline: false });
  }
  if (Array.isArray(eventPayload.activePages) && eventPayload.activePages.length > 0) {
    fields.push({
      name: `Halaman Terdampak (${eventPayload.activePages.length})`,
      value: eventPayload.activePages.slice(0, 10).join(', '),
      inline: false,
    });
  }

  const body = isDiscord
    ? {
        content: cfg.mentionText || undefined,
        embeds: [
          {
            title,
            description,
            color: severityColor,
            fields,
            timestamp: new Date().toISOString(),
            footer: { text: 'My-Porto Maintenance Console' },
          },
        ],
      }
    : {
        event: eventPayload.action || 'MAINTENANCE_UPDATE',
        title,
        description,
        scope: eventPayload.scope || 'global',
        admin: eventPayload.admin || 'Admin',
        reason: eventPayload.reason || '',
        activePages: eventPayload.activePages || [],
        siteUrl: typeof window !== 'undefined' ? window.location.origin : '',
        timestamp: new Date().toISOString(),
      };

  try {
    const headers = { 'Content-Type': 'application/json' };
    if (!isDiscord && cfg.secretToken) {
      headers['X-Webhook-Secret'] = cfg.secretToken;
    }
    if (!isDiscord && cfg.customHeaders) {
      try {
        const parsedHeaders = JSON.parse(cfg.customHeaders);
        if (parsedHeaders && typeof parsedHeaders === 'object' && !Array.isArray(parsedHeaders)) {
          for (const [k, v] of Object.entries(parsedHeaders)) {
            if (k && v !== undefined && v !== null) headers[String(k)] = String(v);
          }
        }
      } catch {
        // Abaikan JSON header tidak valid
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const resp = await fetch(cfg.url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!resp.ok) {
      return { sent: false, status: resp.status, error: `HTTP ${resp.status}` };
    }
    return { sent: true, status: resp.status, error: null };
  } catch (err) {
    return {
      sent: false,
      status: 0,
      error: err?.message || 'Gagal mengirim permintaan webhook (periksa CORS/URL).',
    };
  }
}

function stableDiffSerialize(val) {
  if (val === null || val === undefined) return JSON.stringify(val);
  if (typeof val !== 'object') return JSON.stringify(val);
  if (Array.isArray(val)) return `[${val.map(stableDiffSerialize).join(',')}]`;
  const keys = Object.keys(val).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableDiffSerialize(val[k])}`).join(',')}}`;
}

function formatDiffPreview(field, val) {
  if (typeof val === 'boolean') return val ? 'Aktif (true)' : 'Nonaktif (false)';
  if (field === 'pageOverrides' && val && typeof val === 'object') {
    const active = Object.entries(val)
      .filter(([, enabled]) => enabled === true)
      .map(([k]) => k);
    return active.length > 0 ? `${active.length} halaman (${active.join(', ')})` : '0 halaman (Semua online)';
  }
  if (Array.isArray(val)) {
    if (val.length === 0) return '0 item';
    if (typeof val[0] === 'string') return `${val.length} item (${val.slice(0, 4).join(', ')}${val.length > 4 ? '...' : ''})`;
    return `${val.length} item`;
  }
  if (val && typeof val === 'object') {
    if (field === 'pageConfigs') return `${Object.keys(val).length} halaman dikustomisasi`;
    return JSON.stringify(val);
  }
  const str = String(val ?? '').trim();
  return str || '(kosong)';
}

export function computeConfigDiff(currentConfig, snapshotConfig) {
  const cur = normalizeMaintenanceConfig(currentConfig);
  const snap = normalizeMaintenanceConfig(snapshotConfig);

  const fields = [
    { key: 'globalEnabled', label: 'Maintenance Global' },
    { key: 'pageOverrides', label: 'Halaman Maintenance Selektif' },
    { key: 'helpButtonMaintenance', label: 'Tombol Bantuan (HelpButton)' },
    { key: 'chatbotEnabled', label: 'Chatbot SaipulAI' },
    { key: 'roomDiscussionEnabled', label: 'Menu Room Diskusi (HelpMenu)' },
    { key: 'allowAdminBypass', label: 'Admin Bypass Otomatis' },
    { key: 'bypassRoles', label: 'Role Diizinkan Bypass' },
    { key: 'bypassPaths', label: 'Whitelist Rute Bypass' },
    { key: 'readOnlyControls', label: 'Mode Read-Only Interaksi' },
    { key: 'launchGuardConfig', label: 'LaunchGuard Pre-Launch' },
    { key: 'autoSchedule', label: 'Otomatisasi Jadwal Global' },
    { key: 'scheduledWindows', label: 'Kalender Agenda Maintenance' },
    { key: 'announcement', label: 'Banner Pengumuman Global' },
    { key: 'statusPageEnabled', label: 'Halaman Status Publik (/status)' },
    { key: 'showCustomPathsOnStatus', label: 'Rute Kustom di /status' },
    { key: 'theme', label: 'Tema Visual' },
    { key: 'iconName', label: 'Ikon Utama' },
    { key: 'title', label: 'Judul Utama' },
    { key: 'description', label: 'Deskripsi Utama' },
    { key: 'footerNote', label: 'Catatan Footer' },
    { key: 'contactEmail', label: 'Email Kontak Darurat' },
    { key: 'startedAt', label: 'Waktu Mulai' },
    { key: 'targetTime', label: 'Target Estimasi Selesai' },
    { key: 'progressSteps', label: 'Checklist Tahapan Pengerjaan' },
    { key: 'ctaLinks', label: 'Tombol CTA Alternatif' },
    { key: 'messages', label: 'Pesan Status Berputar' },
    { key: 'recoveryMessage', label: 'Pesan Pemulihan' },
    { key: 'currentIncidentReason', label: 'Alasan Insiden' },
    { key: 'customPaths', label: 'Rute Kustom' },
    { key: 'pageConfigs', label: 'Kustomisasi Per Halaman' },
    { key: 'customPlaybooks', label: 'Playbook Kustom' },
  ];

  const diffs = [];
  for (const f of fields) {
    const curVal = cur[f.key];
    const snapVal = snap[f.key];
    if (stableDiffSerialize(curVal) !== stableDiffSerialize(snapVal)) {
      diffs.push({
        field: f.key,
        label: f.label,
        currentPreview: formatDiffPreview(f.key, curVal),
        snapshotPreview: formatDiffPreview(f.key, snapVal),
      });
    }
  }
  return diffs;
}

/**
 * Menjalankan pemeriksaan kesehatan infrastruktur & integritas rute secara langsung.
 */
export async function runMaintenanceDiagnostics({ customPaths = [], realtimeStatus = 'idle' } = {}) {
  const checks = [];
  const startedAt = new Date().toISOString();

  // 1. Supabase system_config latency
  if (!isSupabaseConfigured || !supabase) {
    checks.push({
      id: 'supabase_config',
      name: 'Supabase public.system_config',
      status: 'warn',
      latencyMs: null,
      detail: 'Konfigurasi Supabase belum aktif di .env',
    });
  } else {
    const t0 = performance.now();
    try {
      const { error } = await supabase
        .from('system_config')
        .select('key')
        .eq('key', SITE_MAINTENANCE_KEY)
        .maybeSingle();
      const latencyMs = Math.round(performance.now() - t0);
      if (error) throw error;
      checks.push({
        id: 'supabase_config',
        name: 'Supabase public.system_config',
        status: latencyMs > 1200 ? 'warn' : 'ok',
        latencyMs,
        detail: `Query berhasil (${latencyMs} ms)`,
      });
    } catch (err) {
      checks.push({
        id: 'supabase_config',
        name: 'Supabase public.system_config',
        status: 'error',
        latencyMs: Math.round(performance.now() - t0),
        detail: err?.message || 'Gagal query system_config',
      });
    }

    // 2. Supabase maintenance_logs & users table check
    const t1 = performance.now();
    try {
      const { error } = await supabase.from('maintenance_logs').select('id').limit(1);
      const latencyMs = Math.round(performance.now() - t1);
      if (error) throw error;
      checks.push({
        id: 'supabase_logs',
        name: 'Audit Trail (public.maintenance_logs)',
        status: 'ok',
        latencyMs,
        detail: `Tabel log aktif & dapat dibaca (${latencyMs} ms)`,
      });
    } catch (err) {
      checks.push({
        id: 'supabase_logs',
        name: 'Audit Trail (public.maintenance_logs)',
        status: 'warn',
        latencyMs: Math.round(performance.now() - t1),
        detail: err?.message || 'Tabel maintenance_logs belum tersedia',
      });
    }

    // 2b. Supabase maintenance_private_config table check
    const t2 = performance.now();
    try {
      const { error } = await supabase.from('maintenance_private_config').select('key').limit(1);
      const latencyMs = Math.round(performance.now() - t2);
      if (error) throw error;
      checks.push({
        id: 'supabase_private_cfg',
        name: 'Konfigurasi Privat (maintenance_private_config)',
        status: 'ok',
        latencyMs,
        detail: `Tabel privat webhook aman & aktif (${latencyMs} ms)`,
      });
    } catch (err) {
      checks.push({
        id: 'supabase_private_cfg',
        name: 'Konfigurasi Privat (maintenance_private_config)',
        status: 'warn',
        latencyMs: Math.round(performance.now() - t2),
        detail: err?.message || 'Belum tersedia (webhook disimpan lokal; jalankan supabase-maintenance.sql)',
      });
    }

    // 2c. Lintas Modul: users, live_discussion, blogs/comments
    const crossTables = [
      { id: 'tbl_users', table: 'users', label: 'Modul Akun & Role (public.users)' },
      { id: 'tbl_live', table: 'messages', label: 'Modul Live Discussion (public.messages)' },
      { id: 'tbl_blogs', table: 'blogs', label: 'Modul Blog & Artikel (public.blogs)' },
    ];
    for (const item of crossTables) {
      const tx = performance.now();
      try {
        const { error } = await supabase.from(item.table).select('id').limit(1);
        const latencyMs = Math.round(performance.now() - tx);
        if (error) throw error;
        checks.push({
          id: item.id,
          name: item.label,
          status: latencyMs > 1500 ? 'warn' : 'ok',
          latencyMs,
          detail: `Terhubung & responsif (${latencyMs} ms)`,
        });
      } catch (err) {
        checks.push({
          id: item.id,
          name: item.label,
          status: 'warn',
          latencyMs: Math.round(performance.now() - tx),
          detail: err?.message || `Tabel ${item.table} tidak dapat diakses / belum dibuat`,
        });
      }
    }
  }

  // 3. Realtime subscription check
  checks.push({
    id: 'realtime_ws',
    name: 'Supabase Realtime WebSocket',
    status: realtimeStatus === 'SUBSCRIBED' ? 'ok' : 'warn',
    latencyMs: null,
    detail:
      realtimeStatus === 'SUBSCRIBED'
        ? 'Terhubung & mendengarkan pembaruan live'
        : `Status saat ini: ${realtimeStatus || 'idle'} (fallback polling 60s aktif)`,
  });

  // 4. LocalStorage cache size check
  let cacheBytes = 0;
  let cachedAt = null;
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(CACHE_STORAGE_KEY) || '';
      cacheBytes = new Blob([raw]).size;
      cachedAt = raw ? JSON.parse(raw)?.cachedAt || null : null;
    } catch {
      cacheBytes = 0;
    }
  }
  checks.push({
    id: 'local_cache',
    name: 'Cache Lokal Browser (localStorage)',
    status: cacheBytes > 0 ? 'ok' : 'warn',
    latencyMs: null,
    detail:
      cacheBytes > 0
        ? `${(cacheBytes / 1024).toFixed(2)} KB tersimpan${cachedAt ? ` • ${new Date(cachedAt).toLocaleTimeString('id-ID')}` : ''}`
        : 'Cache kosong',
  });

  // 5. SaipulAI API health ping
  if (typeof fetch === 'function') {
    const tApi = performance.now();
    try {
      const resp = await fetch('/api/saipul', { method: 'GET' });
      const latencyMs = Math.round(performance.now() - tApi);
      checks.push({
        id: 'saipul_api',
        name: 'Endpoint SaipulAI (/api/saipul)',
        status: resp.ok || resp.status < 500 ? 'ok' : 'warn',
        latencyMs,
        detail: `HTTP ${resp.status} (${latencyMs} ms)`,
      });
    } catch (err) {
      checks.push({
        id: 'saipul_api',
        name: 'Endpoint SaipulAI (/api/saipul)',
        status: 'warn',
        latencyMs: Math.round(performance.now() - tApi),
        detail: err?.message || 'Endpoint tidak merespons (mode lokal/static)',
      });
    }
  }

  // 6. Audit Integritas Katalog Rute App.jsx
  const routeAudit = auditMaintenanceRouteCatalog(customPaths);
  checks.push({
    id: 'route_catalog',
    name: 'Integritas Katalog Rute App.jsx',
    status: routeAudit.uncoveredRoutes.length === 0 ? 'ok' : 'warn',
    latencyMs: null,
    detail:
      routeAudit.uncoveredRoutes.length === 0
        ? `${routeAudit.coveredCount}/${routeAudit.totalKnownRoutes} rute App.jsx tercakup`
        : `${routeAudit.uncoveredRoutes.length} rute belum terdaftar: ${routeAudit.uncoveredRoutes.join(', ')}`,
  });

  return {
    checkedAt: startedAt,
    checks,
    routeAudit,
    cacheBytes,
  };
}

export function validateImportedMaintenanceJson(rawText) {
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('File JSON tidak valid atau rusak.');
  }
  const source = parsed?.config && typeof parsed.config === 'object' ? parsed.config : parsed;
  if (!source || typeof source !== 'object' || Array.isArray(source)) {
    throw new Error('Struktur JSON konfigurasi maintenance tidak dikenali.');
  }
  if (!('globalEnabled' in source) && !('pageOverrides' in source) && !('title' in source)) {
    throw new Error('File JSON tidak memiliki properti konfigurasi Maintenance yang valid.');
  }
  return normalizeMaintenanceConfig(source);
}

/**
 * Mencatat error runtime klien dari GlobalErrorBoundary agar bisa dipantau dari Dashboard.
 */
export function recordClientRuntimeError({ message, stack = '', path = '', source = 'GlobalErrorBoundary' } = {}) {
  if (typeof window === 'undefined' || !message) return;
  try {
    const current = readClientRuntimeErrors();
    const entry = {
      id: `err-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      message: String(message).slice(0, 300),
      stack: String(stack || '').slice(0, 600),
      path: path || window.location.pathname || '/',
      source,
      timestamp: new Date().toISOString(),
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 120) : '',
    };
    const next = [entry, ...current].slice(0, 30);
    localStorage.setItem(CLIENT_ERRORS_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('saipul_client_error_logged', { detail: entry }));
    // Sinkron ke server lewat helper enterprise (satu jalur insert).
    syncClientErrorToServer({
      message: entry.message,
      stack: entry.stack,
      path: entry.path,
      source: entry.source,
      userAgent: entry.userAgent,
    }).catch(() => {});
  } catch {
    // Abaikan error storage
  }
}

export function readClientRuntimeErrors() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CLIENT_ERRORS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function clearClientRuntimeErrors() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(CLIENT_ERRORS_STORAGE_KEY);
    window.dispatchEvent(new CustomEvent('saipul_client_error_logged'));
  } catch {
    // Abaikan error storage
  }
}

/**
 * Mencatat statistik hit maintenance (layar blokir vs bypass token/admin).
 */
export function recordMaintenanceMetric(type = 'blocked', path = '/') {
  if (typeof window === 'undefined') return;
  try {
    const current = readMaintenanceMetrics();
    const key = type === 'bypass' ? 'bypassHits' : type === 'adminBypass' ? 'adminBypassHits' : 'blockedHits';
    const next = {
      ...current,
      [key]: (current[key] || 0) + 1,
      lastHitAt: new Date().toISOString(),
      byPath: {
        ...(current.byPath || {}),
        [path || '/']: ((current.byPath || {})[path || '/'] || 0) + 1,
      },
    };
    localStorage.setItem(MAINTENANCE_METRICS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Abaikan error storage
  }
  // Sinkron best-effort ke analitik server (tabel maintenance_analytics_daily).
  if (isSupabaseConfigured && supabase) {
    const kind = type === 'bypass' || type === 'adminBypass' ? type : 'blocked';
    supabase.rpc('increment_maintenance_analytics', { p_path: String(path || '/').slice(0, 200), p_kind: kind }).catch(() => {});
  }
}

export function readMaintenanceMetrics() {
  const empty = { blockedHits: 0, bypassHits: 0, adminBypassHits: 0, lastHitAt: null, byPath: {} };
  if (typeof window === 'undefined') return empty;
  try {
    const raw = localStorage.getItem(MAINTENANCE_METRICS_STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? { ...empty, ...parsed } : empty;
  } catch {
    return empty;
  }
}

export function resetMaintenanceMetrics() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(MAINTENANCE_METRICS_STORAGE_KEY);
  } catch {
    // Abaikan error storage
  }
}

const BYPASS_TOKEN_USAGE_KEY = 'saipul_bypass_token_usage_v1';

export function readBypassTokenUsageMap() {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(BYPASS_TOKEN_USAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

/**
 * Mengambil agregat pemakaian token dari server (lintas perangkat/admin).
 * Best-effort: mengembalikan {} jika Supabase/fungsi belum tersedia.
 */
export async function fetchBypassTokenUsageMap() {
  if (!isSupabaseConfigured || !supabase) return {};
  try {
    const { data, error } = await supabase.rpc('get_bypass_token_usage');
    if (error) return {};
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

export function recordBypassTokenUsage(tokenId) {
  if (typeof window === 'undefined' || !tokenId) return;
  const nowIso = new Date().toISOString();
  try {
    const current = readBypassTokenUsageMap();
    const prev = current[tokenId] || { usageCount: 0, lastUsedAt: '' };
    current[tokenId] = {
      usageCount: (Number(prev.usageCount) || 0) + 1,
      lastUsedAt: nowIso,
    };
    localStorage.setItem(BYPASS_TOKEN_USAGE_KEY, JSON.stringify(current));
  } catch {
    // Abaikan error storage
  }
  if (isSupabaseConfigured && supabase) {
    supabase.rpc('increment_bypass_token_usage', { token_id: tokenId }).catch(() => {});
  }
}

/**
 * Mengirim siaran toast darurat real-time ke seluruh pengunjung aktif via Supabase Realtime Broadcast.
 */
export async function broadcastEmergencyToast({
  title,
  message,
  severity = 'warning',
  durationSec = 12,
  targetRoute = '',
  sender = 'Admin',
} = {}) {
  const payload = {
    id: `bc-${Date.now()}`,
    title: String(title || 'Pemberitahuan Sistem').trim(),
    message: String(message || '').trim(),
    severity: ['info', 'warning', 'danger', 'success'].includes(severity) ? severity : 'warning',
    durationSec: Math.max(5, Math.min(60, Number(durationSec) || 12)),
    targetRoute: String(targetRoute || '').trim(),
    sender,
    sentAt: new Date().toISOString(),
  };

  if (!payload.message) {
    throw new Error('Pesan siaran darurat tidak boleh kosong.');
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('saipul_emergency_broadcast', { detail: payload }));
  }

  if (!isSupabaseConfigured || !supabase) {
    return { sent: true, mode: 'local', payload };
  }

  const channel = supabase.channel(EMERGENCY_BROADCAST_CHANNEL);
  try {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Timeout koneksi saluran broadcast.')), 5000);
      channel.subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          clearTimeout(timeout);
          resolve();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          clearTimeout(timeout);
          reject(new Error(`Gagal terhubung ke saluran broadcast (${status}).`));
        }
      });
    });

    const resp = await channel.send({
      type: 'broadcast',
      event: 'emergency_toast',
      payload,
    });
    return { sent: resp === 'ok', mode: 'supabase', payload };
  } finally {
    supabase.removeChannel(channel).catch(() => {});
  }
}
