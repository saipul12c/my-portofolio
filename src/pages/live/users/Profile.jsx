import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  User as UserIcon,
  Mail,
  Calendar,
  Award,
  MessageSquare,
  Shield,
  Star,
  Trophy,
  TrendingUp,
  Edit,
  CheckCircle,
  XCircle,
  ArrowLeft,
  AlertCircle,
  Save,
  Zap,
  Globe,
  Settings,
  LogOut,
  ChevronRight,
  ShieldCheck,
  Hash,
  Activity,
  Share2,
  Flag,
  Copy,
  Check,
  Download,
  Trash2,
  KeyRound,
  Bell,
  Eye,
  EyeOff,
  Clock,
  MapPin,
  Github,
  Link2,
  ExternalLink,
  Pin,
  Sparkles,
  Lock,
  Ban
} from 'lucide-react';
import { supabase, isSupabaseConfigured, subscribeOnlinePresence } from '../../../lib/supabaseClient';
import { useAchievements, ACHIEVEMENTS } from '../hooks/useAchievements';
import SEO from '../../../components/SEO';
import { compressImageToWebP } from '../utils/imageCompressor';
import { PersonalTagsManager } from '../components/NotificationCenter';
import { getRolePermissions, calculateLevel, getNextLevelProgress, NAME_STYLE_PRESETS, ROLE_FEATURES } from '../utils/roleUtils';
import { DirectMessageModal } from '../components/DirectMessageModal';
import { setSoundEnabled } from '../utils/soundEffects';
import { LIVE_CHANNELS } from '../components/channels';
import { useAuth } from '../../../context/useAuth';
import { clearDiscussionRoomData } from '../../../utils/ai/kbRuntimeState';

const AI_STYLE_OPTIONS = [
  { id: 'friendly', label: 'Ramah' },
  { id: 'concise', label: 'Ringkas' },
  { id: 'elaborate', label: 'Detail' },
  { id: 'formal', label: 'Formal' },
  { id: 'technical', label: 'Teknis' },
  { id: 'step-by-step', label: 'Langkah demi langkah' },
];

const REPORT_CATEGORIES = [
  { id: 'SPAM', label: 'Spam / iklan' },
  { id: 'PROFANITY', label: 'Kata kasar' },
  { id: 'THREAT', label: 'Ancaman' },
  { id: 'HARASSMENT', label: 'Pelecehan / perundungan' },
  { id: 'HATE', label: 'Ujaran kebencian' },
  { id: 'MISINFORMATION', label: 'Informasi menyesatkan' },
  { id: 'PRIVACY', label: 'Data pribadi bocor' },
  { id: 'OTHER', label: 'Lainnya' },
];

const DEFAULT_PRIVACY = { showOnline: true, showActivity: true, dmPolicy: 'members' };
const DEFAULT_NOTIFICATIONS = { mentions: true, dms: true, sound: true };

const parseJsonObject = (value, fallback) => {
  if (!value) return { ...fallback };
  if (typeof value === 'object') return { ...fallback, ...value };
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' ? { ...fallback, ...parsed } : { ...fallback };
  } catch {
    return { ...fallback };
  }
};

const formatRelative = (value) => {
  if (!value) return 'belum pernah';
  const diffMs = Date.now() - new Date(value).getTime();
  if (Number.isNaN(diffMs) || diffMs < 0) return new Date(value).toLocaleDateString('id-ID');
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'baru saja';
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} hari lalu`;
  return new Date(value).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
};

// Pastikan URL eksternal aman diawali http(s); kembalikan null bila tidak valid.
const safeExternalUrl = (value) => {
  const raw = String(value || '').trim();
  if (!raw) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
};

const Profile = () => {
  const navigate = useNavigate();
  const { identifier: rawIdentifier } = useParams();
  const { updateProfile: updateAuthProfile } = useAuth() || {};
  const [profileUser, setProfileUser] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const { userAchievements: achievements, totalPoints, loadAchievements } = useAchievements();
  const [saving, setSaving] = useState(false);
  const [showDm, setShowDm] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [rolePermsConfig, setRolePermsConfig] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({ nama: '', bio: '', customStatus: '' });
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [coverFile, setCoverFile] = useState(null);
  const [coverPreview, setCoverPreview] = useState('');
  const [tags, setTags] = useState([]);
  // Tab & data lanjutan
  const [activeTab, setActiveTab] = useState('activity');
  const [recentMessages, setRecentMessages] = useState([]);
  const [channelStats, setChannelStats] = useState([]);
  const [bestAnswerCount, setBestAnswerCount] = useState(0);
  const [pinnedCount, setPinnedCount] = useState(0);
  const [activityHidden, setActivityHidden] = useState(false);
  const [isOnlinePresence, setIsOnlinePresence] = useState(false);
  const [presenceSeenStatus, setPresenceSeenStatus] = useState('');
  const [settingsForm, setSettingsForm] = useState({
    pronouns: '', location: '', websiteUrl: '', githubUrl: '', favoriteChannel: 'umum',
    presenceStatus: 'online', aiStyle: 'friendly',
    privacy: { ...DEFAULT_PRIVACY }, notifications: { ...DEFAULT_NOTIFICATIONS },
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [warnings, setWarnings] = useState([]);
  const [appeals, setAppeals] = useState([]);
  const [appealReason, setAppealReason] = useState('');
  const [submittingAppeal, setSubmittingAppeal] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportCategory, setReportCategory] = useState('OTHER');
  const [myReports, setMyReports] = useState([]);
  const [showReportForm, setShowReportForm] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [securityBusy, setSecurityBusy] = useState(false);
  const [sessionInfo, setSessionInfo] = useState(null);
  const [accountsBusy, setAccountsBusy] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [mfaFactors, setMfaFactors] = useState([]);
  const [mfaEnrollData, setMfaEnrollData] = useState(null);
  const [mfaVerifyCode, setMfaVerifyCode] = useState('');
  const [mfaBusy, setMfaBusy] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    const loadUserData = async () => {
      if (!isSupabaseConfigured || !supabase) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        let identifier = null;
        try { identifier = rawIdentifier ? decodeURIComponent(rawIdentifier) : null; } catch { identifier = rawIdentifier || null; }
        const authRes = await supabase.auth.getUser().catch(() => null);
        const authUser = authRes?.data?.user;
        let localUser = null;
        try { localUser = JSON.parse(localStorage.getItem('local_user') || 'null'); } catch { localUser = null; }
        const currentEmail = authUser?.email || localUser?.email || null;
        // Viewer (bisa dari sesi Supabase atau fallback local_user ala Live)
        if (authUser?.id || localUser?.id || currentEmail) {
          setCurrentUser({
            id: authUser?.id || localUser?.id || null,
            email: currentEmail,
            role: String(localUser?.role || authUser?.app_metadata?.role || 'USER').toUpperCase(),
          });
        }

        if (!currentEmail && !identifier) {
          navigate('/Live-Discussion/login');
          return;
        }

        const target = identifier || currentEmail;
        if (target) {
          const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(target);
          let u = null;
          if (isUuid) {
            const { data } = await supabase.from('users').select('*').eq('id', target).maybeSingle();
            u = data;
            if (!u) {
              const { data: pubRows } = await supabase.rpc('get_public_profiles').eq('id', target);
              u = Array.isArray(pubRows) ? pubRows[0] || null : null;
            }
          } else if (target.includes('@')) {
            const { data } = await supabase.from('users').select('*').eq('email', target).maybeSingle();
            u = data;
          } else {
            // Identifier lama berupa nama: cocokkan persis di klien, tanpa
            // interpolasi filter PostgREST (.or/ilike rawan rusak oleh spasi/koma).
            const { data: pubRows } = await supabase.rpc('get_public_profiles');
            u = Array.isArray(pubRows)
              ? pubRows.find((p) => String(p.nama || '').toLowerCase() === target.toLowerCase()) || null
              : null;
          }

          if (u) {
            const role = u.role?.toUpperCase() || 'USER';
            const profile = {
              id: u.id,
              nama: u.nama,
              email: u.email || 'Privasi Dilindungi',
              role,
              roleName: role.replace('_', ' '),
              messageCount: parseInt(u.message_count) || 0,
              joinDate: u.tanggal_daftar || u.created_at || 'N/A',
              status: u.status || 'aktif',
              bio: u.bio || 'Enter a sophisticated status update...',
              avatarUrl: u.avatar_url || null,
              coverUrl: u.cover_url || null,
              pronouns: u.pronouns || '',
              location: u.location || '',
              websiteUrl: u.website_url || '',
              githubUrl: u.github_url || '',
              favoriteChannel: u.favorite_channel || 'umum',
              presenceStatus: ['online', 'busy', 'invisible'].includes(u.presence_status) ? u.presence_status : 'online',
              customStatus: u.custom_status || '',
              nameStyle: u.name_style || '',
              aiDisabled: Boolean(u.ai_disabled),
              aiStyle: AI_STYLE_OPTIONS.some((o) => o.id === u.ai_style) ? u.ai_style : 'friendly',
              privacy: parseJsonObject(u.privacy_settings, DEFAULT_PRIVACY),
              notifications: parseJsonObject(u.notification_settings, DEFAULT_NOTIFICATIONS),
              lastMessageAt: u.last_message_at || null,
              muteUntil: u.mute_until || null,
              muteReason: u.mute_reason || '',
              banReason: u.ban_reason || '',
              isShadowbanned: Boolean(u.is_shadowbanned)
            };
            setProfileUser(profile);
            setEditForm({ nama: profile.nama, bio: profile.bio, customStatus: profile.customStatus, nameStyle: profile.nameStyle || '' });
            setSettingsForm({
              pronouns: profile.pronouns, location: profile.location, websiteUrl: profile.websiteUrl,
              githubUrl: profile.githubUrl, favoriteChannel: profile.favoriteChannel,
              presenceStatus: profile.presenceStatus, aiStyle: profile.aiStyle,
              privacy: { ...profile.privacy }, notifications: { ...profile.notifications },
            });
            const { data: tagRows } = await supabase.from('tags').select('*').eq('user_id', u.id).order('created_at', { ascending: true });
            if (Array.isArray(tagRows)) setTags(tagRows);
            const viewerId = authUser?.id || localUser?.id;
            if (viewerId && String(viewerId) !== String(u.id)) {
              const { data: blockRows } = await supabase.from('user_blocks').select('blocked_id')
                .eq('blocker_id', viewerId).eq('blocked_id', u.id);
              setBlocked(Array.isArray(blockRows) && blockRows.length > 0);
            }
            const { data: permRow } = await supabase.from('system_config').select('value')
              .eq('key', 'role_permissions').maybeSingle();
            if (permRow?.value) setRolePermsConfig(permRow.value);
            await loadAchievements(u.id);

            const isSelf = Boolean(viewerId && String(viewerId) === String(u.id));
            const viewerRole = String(localUser?.role || authUser?.app_metadata?.role || 'USER').toUpperCase();
            const isStaffViewer = ['SUPER_ADMIN', 'ADMIN', 'MODERATOR'].includes(viewerRole);
            const activityVisible = isSelf || isStaffViewer || profile.privacy.showActivity !== false;
            setActivityHidden(!activityVisible);

            // Aktivitas: pesan terbaru + agregat per channel (maks 1000 baris ringan).
            if (activityVisible) {
              const [{ data: recentRows }, { data: aggRows }] = await Promise.all([
                supabase.from('messages')
                  .select('id, content, channel, created_at, is_best_answer, is_pinned, media_url, poll_data')
                  .eq('user_id', u.id).order('created_at', { ascending: false }).limit(30),
                supabase.from('messages')
                  .select('channel, is_best_answer, is_pinned')
                  .eq('user_id', u.id).order('created_at', { ascending: false }).limit(1000),
              ]);
              if (Array.isArray(recentRows)) setRecentMessages(recentRows);
              if (Array.isArray(aggRows)) {
                const counts = {};
                let best = 0;
                let pinned = 0;
                aggRows.forEach((m) => {
                  const ch = m.channel || 'umum';
                  counts[ch] = (counts[ch] || 0) + 1;
                  if (m.is_best_answer) best += 1;
                  if (m.is_pinned) pinned += 1;
                });
                setBestAnswerCount(best);
                setPinnedCount(pinned);
                setChannelStats(
                  Object.entries(counts)
                    .map(([id, count]) => ({
                      id,
                      count,
                      name: LIVE_CHANNELS.find((c) => c.id === id)?.name || id,
                    }))
                    .sort((a, b) => b.count - a.count),
                );
              }
            }

            // Moderasi & banding hanya untuk pemilik profil / staff.
            if (isSelf || isStaffViewer) {
              const [{ data: warnRows }, { data: appealRows }] = await Promise.all([
                supabase.from('moderation_warnings').select('*').eq('target_id', u.id).order('created_at', { ascending: false }).limit(20),
                supabase.from('appeals').select('*').eq('user_id', u.id).order('created_at', { ascending: false }).limit(10),
              ]);
              if (Array.isArray(warnRows)) setWarnings(warnRows);
              if (Array.isArray(appealRows)) setAppeals(appealRows);
            }

            // Daftar pengguna yang diblokir viewer (hanya di profil sendiri).
            if (isSelf) {
              const { data: blockList } = await supabase.from('user_blocks').select('blocked_id, created_at').eq('blocker_id', u.id);
              if (Array.isArray(blockList) && blockList.length > 0) {
                const { data: pubRows } = await supabase.rpc('get_public_profiles');
                const byId = new Map((pubRows || []).map((p) => [String(p.id), p]));
                setBlockedUsers(blockList.map((b) => ({
                  id: byId.get(String(b.blocked_id))?.id || b.blocked_id,
                  nama: byId.get(String(b.blocked_id))?.nama || 'Pengguna',
                  created_at: b.created_at,
                })));
              } else {
                setBlockedUsers([]);
              }
              // Laporan yang pernah dibuat akun ini (RLS: hanya milik sendiri).
              try {
                const { data: myReportRows } = await supabase.from('reports')
                  .select('id, category, reason, status, reported_from, snapshot_username, snapshot_channel, created_at')
                  .eq('reporter_id', u.id)
                  .order('created_at', { ascending: false })
                  .limit(20);
                if (Array.isArray(myReportRows)) setMyReports(myReportRows);
              } catch { /* tabel laporan belum tersedia */ }
              try {
                const { data: sessionData } = await supabase.auth.getSession();
                if (sessionData?.session) {
                  setSessionInfo({
                    expiresAt: sessionData.session.expires_at ? new Date(sessionData.session.expires_at * 1000) : null,
                    provider: authUser?.app_metadata?.provider || 'email',
                    lastSignIn: authUser?.last_sign_in_at || null,
                  });
                }
              } catch { /* abaikan */ }
            }
          }
        }
      } catch (err) {
        console.error('Profile Load Err:', err);
      } finally {
        setLoading(false);
      }
    };
    loadUserData();
  }, [rawIdentifier, loadAchievements, navigate]);

  const flashMessage = (type, text) => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: '', text: '' }), 3000);
  };

  const cancelEditing = () => {
    if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    if (coverPreview) URL.revokeObjectURL(coverPreview);
    setAvatarFile(null);
    setAvatarPreview('');
    setCoverFile(null);
    setCoverPreview('');
    setEditForm({ nama: profileUser?.nama || '', bio: profileUser?.bio || '', customStatus: profileUser?.customStatus || '', nameStyle: profileUser?.nameStyle || '' });
    setIsEditing(false);
  };

  const saveProfile = async () => {
    if (saving) return;
    try {
      const nama = editForm.nama?.trim();
      if (!nama || nama.length < 3 || nama.length > 50) return flashMessage('error', 'Nama wajib diisi (3–50 karakter).');
      if ((editForm.bio || '').length > 500) return flashMessage('error', 'Bio maksimal 500 karakter.');
      if ((editForm.customStatus || '').length > 100) return flashMessage('error', 'Status kustom maksimal 100 karakter.');
      setSaving(true);
      let avatarUrl = profileUser.avatarUrl || null;
      if (avatarFile) {
        const compressed = await compressImageToWebP(avatarFile, 256, 256, 0.82);
        const ext = (compressed.name.split('.').pop() || 'webp').toLowerCase().replace(/[^a-z0-9]/g, '') || 'webp';
        const avatarPath = `${profileUser.id}/avatar-${Date.now()}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from('live_discussion_media')
          .upload(avatarPath, compressed, { contentType: compressed.type || 'image/webp', upsert: true });
        if (uploadError) throw uploadError;
        avatarUrl = supabase.storage.from('live_discussion_media').getPublicUrl(avatarPath).data.publicUrl;
      }

      const canStyle = ['PREMIUM', 'MODERATOR', 'ADMIN', 'SUPER_ADMIN'].includes(profileUser.role);
      const nameStyle = canStyle ? (editForm.nameStyle || '') : (profileUser.nameStyle || '');

      let coverUrl = profileUser.coverUrl || null;
      if (coverFile) {
        const compressedCover = await compressImageToWebP(coverFile, 1400, 500, 0.8);
        const coverExt = (compressedCover.name.split('.').pop() || 'webp').toLowerCase().replace(/[^a-z0-9]/g, '') || 'webp';
        const coverPath = `${profileUser.id}/cover-${Date.now()}.${coverExt}`;
        const { error: coverUploadError } = await supabase.storage
          .from('live_discussion_media')
          .upload(coverPath, compressedCover, { contentType: compressedCover.type || 'image/webp', upsert: true });
        if (coverUploadError) throw coverUploadError;
        coverUrl = supabase.storage.from('live_discussion_media').getPublicUrl(coverPath).data.publicUrl;
      }

      const basePayload = {
        nama,
        bio: editForm.bio,
        custom_status: editForm.customStatus || '',
        name_style: nameStyle,
        avatar_url: avatarUrl
      };
      let { error } = await supabase.from('users')
        .update(coverFile ? { ...basePayload, cover_url: coverUrl } : basePayload)
        .eq('id', profileUser.id);
      // Migrasi kolom cover (SQL seksi 21) belum dijalankan: simpan tanpa cover.
      if (error && coverFile && /cover_url|schema cache|42703/i.test(error.message || '')) {
        ({ error } = await supabase.from('users').update(basePayload).eq('id', profileUser.id));
        if (!error) coverUrl = profileUser.coverUrl || null;
      }

      if (error) {
        flashMessage('error', `Gagal menyimpan profil: ${error.message}`);
        return;
      }
      setProfileUser(p => ({ ...p, nama, bio: editForm.bio, customStatus: editForm.customStatus || '', nameStyle, avatarUrl, coverUrl }));
      if (coverPreview) URL.revokeObjectURL(coverPreview);
      setCoverFile(null);
      setCoverPreview('');
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
      setAvatarFile(null);
      setAvatarPreview('');
      // Sinkronkan fallback sesi Live & AuthContext global (/profile).
      try {
        const raw = JSON.parse(localStorage.getItem('local_user') || 'null');
        if (raw && String(raw.id) === String(profileUser.id)) {
          localStorage.setItem('local_user', JSON.stringify({ ...raw, username: nama, nama, bio: editForm.bio, customStatus: editForm.customStatus || '', nameStyle, avatarUrl }));
        }
      } catch { /* ignore */ }
      updateAuthProfile?.({ nama, bio: editForm.bio, avatar_url: avatarUrl }).catch(() => {});
      flashMessage('success', 'Profil berhasil diperbarui.');
      setIsEditing(false);
    } catch (err) {
      flashMessage('error', `Gagal menyimpan profil: ${err?.message || 'Sync Failure'}`);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleBlock = async () => {
    const viewerId = currentUser?.id;
    if (!viewerId || !profileUser?.id || isOwnProfile) return;
    if (!blocked && !window.confirm(`Blokir ${profileUser.nama}? Pesan mereka disembunyikan dari ruang diskusi Anda.`)) return;
    const { error } = blocked
      ? await supabase.from('user_blocks').delete().eq('blocker_id', viewerId).eq('blocked_id', profileUser.id)
      : await supabase.from('user_blocks').insert({ blocker_id: viewerId, blocked_id: profileUser.id });
    if (error) return flashMessage('error', `Gagal ${blocked ? 'membuka blokir' : 'memblokir'} pengguna: ${error.message}`);
    setBlocked(!blocked);
    flashMessage('success', blocked ? 'Blokir dibuka.' : `${profileUser.nama} diblokir.`);
  };

  const getRoleColor = (role) => {
    const colors = {
      SUPER_ADMIN: 'from-purple-500 to-pink-500',
      ADMIN: 'from-red-500 to-orange-500',
      MODERATOR: 'from-blue-500 to-cyan-500',
      PREMIUM: 'from-green-500 to-emerald-500',
      VERIFIED: 'from-yellow-500 to-amber-500'
    };
    return colors[role] || 'from-gray-500 to-gray-400';
  };

  const handleAddTag = async (rawTag) => {
    const tagName = rawTag.replace(/^#/, '').trim().slice(0, 30);
    if (!tagName || !profileUser?.id) return false;
    const tagCap = getRolePermissions(rolePermsConfig, profileUser.role).maxTags ?? 3;
    if (tags.length >= tagCap) {
      setMessage({ type: 'error', text: `Batas tag personal tercapai (${tagCap} untuk role ${profileUser.role}).` });
      return false;
    }
    const isDuplicate = tags.some((t) => String(t.tag_name || t.name || '').toLowerCase() === tagName.toLowerCase());
    if (isDuplicate) {
      setMessage({ type: 'error', text: 'Tag tersebut sudah ada.' });
      return false;
    }
    const { data, error } = await supabase.from('tags').insert({ user_id: profileUser.id, tag_name: tagName }).select().maybeSingle();
    if (error) {
      setMessage({ type: 'error', text: 'Gagal menambah tag: ' + error.message });
      return false;
    }
    if (data) setTags(prev => [...prev, data]);
    return true;
  };

  const handleRemoveTag = async (idx) => {
    const tag = tags[idx];
    if (!tag?.id) return;
    const { error } = await supabase.from('tags').delete().eq('id', tag.id);
    if (error) {
      setMessage({ type: 'error', text: 'Gagal menghapus tag: ' + error.message });
      return;
    }
    setTags(prev => prev.filter((_, i) => i !== idx));
  };

  const loadMfaFactors = async () => {
    if (!supabase?.auth?.mfa) return;
    try {
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (!error && data?.totp) setMfaFactors(data.totp);
    } catch { /* abaikan */ }
  };

  useEffect(() => {
    if (currentUser?.id && profileUser?.id && String(currentUser.id) === String(profileUser.id)) {
      loadMfaFactors();
    }
  }, [currentUser?.id, profileUser?.id]);

  // Kehadiran real-time: dengarkan channel presence bersama yang dipakai Live.jsx.
  useEffect(() => {
    if (!profileUser?.id || !isSupabaseConfigured || !supabase) return undefined;
    const targetId = String(profileUser.id);
    const unsubscribe = subscribeOnlinePresence({
      onSync: (state) => {
        let found = null;
        Object.values(state || {}).forEach((entries) => {
          const first = Array.isArray(entries) ? entries[0] : entries;
          if (first && String(first.id) === targetId) found = first;
        });
        setIsOnlinePresence(Boolean(found));
        setPresenceSeenStatus(found?.presenceStatus || found?.presence_status || '');
      },
    });
    return unsubscribe;
  }, [profileUser?.id]);

  const handleEnrollMfa = async () => {
    if (!supabase?.auth?.mfa) return;
    setMfaBusy(true);
    try {
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: `Live Discussion ${currentUser?.email || profileUser?.email || ''}`,
      });
      if (error) throw error;
      setMfaEnrollData(data);
    } catch (err) {
      setMessage({ type: 'error', text: err?.message || 'Gagal memulai pendaftaran 2FA.' });
    } finally {
      setMfaBusy(false);
    }
  };

  const handleVerifyEnrollMfa = async (e) => {
    e.preventDefault();
    if (!mfaEnrollData?.id || mfaVerifyCode.trim().length < 6) return;
    setMfaBusy(true);
    try {
      const { data: challenge, error: chErr } = await supabase.auth.mfa.challenge({ factorId: mfaEnrollData.id });
      if (chErr) throw chErr;
      const { error: verErr } = await supabase.auth.mfa.verify({
        factorId: mfaEnrollData.id,
        challengeId: challenge.id,
        code: mfaVerifyCode.trim(),
      });
      if (verErr) throw verErr;
      setMfaEnrollData(null);
      setMfaVerifyCode('');
      await loadMfaFactors();
      setMessage({ type: 'success', text: '2FA berhasil diaktifkan pada akun Anda.' });
    } catch (err) {
      setMessage({ type: 'error', text: err?.message || 'Kode OTP tidak valid.' });
    } finally {
      setMfaBusy(false);
    }
  };

  const handleUnenrollMfa = async (factorId) => {
    if (!supabase?.auth?.mfa) return;
    setMfaBusy(true);
    try {
      const { error } = await supabase.auth.mfa.unenroll({ factorId });
      if (error) throw error;
      await loadMfaFactors();
      setMessage({ type: 'success', text: 'Faktor 2FA dihapus.' });
    } catch (err) {
      setMessage({ type: 'error', text: err?.message || 'Gagal menghapus 2FA.' });
    } finally {
      setMfaBusy(false);
    }
  };

  const handleToggleAiDisabled = async () => {
    const next = !profileUser.aiDisabled;
    const { error } = await supabase.from('users').update({ ai_disabled: next }).eq('id', profileUser.id);
    if (error) {
      setMessage({ type: 'error', text: 'Gagal mengubah pengaturan AI: ' + error.message });
      return;
    }
    setProfileUser((p) => ({ ...p, aiDisabled: next }));
    setMessage({ type: 'success', text: next ? 'AI dinonaktifkan untuk akun Anda.' : 'AI diaktifkan kembali untuk akun Anda.' });
  };

  const metaColumnsMissing = (err) => /cover_url|pronouns|location|website_url|github_url|favorite_channel|presence_status|privacy_settings|notification_settings|ai_style|schema cache|42703/i.test(err?.message || '');

  const savePublicSettings = async () => {
    if (savingSettings || !profileUser?.id) return;
    const website = settingsForm.websiteUrl.trim();
    const github = settingsForm.githubUrl.trim();
    if (website && !safeExternalUrl(website)) return flashMessage('error', 'URL website tidak valid.');
    if (github && !safeExternalUrl(github)) return flashMessage('error', 'URL GitHub tidak valid.');
    if ((settingsForm.location || '').length > 80) return flashMessage('error', 'Lokasi maksimal 80 karakter.');
    if ((settingsForm.pronouns || '').length > 30) return flashMessage('error', 'Pronoun maksimal 30 karakter.');
    setSavingSettings(true);
    try {
      const payload = {
        pronouns: settingsForm.pronouns.trim(),
        location: settingsForm.location.trim(),
        website_url: website,
        github_url: github,
        favorite_channel: settingsForm.favoriteChannel || 'umum',
        presence_status: settingsForm.presenceStatus,
        ai_style: settingsForm.aiStyle,
        privacy_settings: settingsForm.privacy,
        notification_settings: settingsForm.notifications,
      };
      const { error } = await supabase.from('users').update(payload).eq('id', profileUser.id);
      if (error) {
        if (metaColumnsMissing(error)) {
          flashMessage('error', 'Kolom profil baru belum tersedia. Jalankan SQL Live Discussion seksi 21 di Supabase SQL Editor.');
        } else {
          flashMessage('error', `Gagal menyimpan pengaturan: ${error.message}`);
        }
        return;
      }
      setProfileUser((p) => ({
        ...p,
        pronouns: payload.pronouns, location: payload.location, websiteUrl: payload.website_url,
        githubUrl: payload.github_url, favoriteChannel: payload.favorite_channel,
        presenceStatus: payload.presence_status, aiStyle: payload.ai_style,
        privacy: { ...payload.privacy_settings }, notifications: { ...payload.notification_settings },
      }));
      // Sinkronkan preferensi lokal yang dipakai room Live secara instan.
      try { localStorage.setItem('live_ai_style', payload.ai_style); } catch { /* ignore */ }
      setSoundEnabled(Boolean(payload.notification_settings.sound));
      flashMessage('success', 'Pengaturan profil berhasil disimpan.');
    } catch (err) {
      flashMessage('error', `Gagal menyimpan pengaturan: ${err?.message || 'tidak diketahui'}`);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCopyProfileLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      flashMessage('error', 'Gagal menyalin tautan profil.');
    }
  };

  const handleShareProfile = async () => {
    const shareData = {
      title: `Profil ${profileUser.nama} — Live Discussion`,
      text: profileUser.customStatus || profileUser.bio || 'Lihat profil saya di Live Discussion.',
      url: window.location.href,
    };
    if (navigator.share) {
      try { await navigator.share(shareData); } catch { /* pengguna membatalkan */ }
      return;
    }
    handleCopyProfileLink();
  };

  const handleReportProfile = async () => {
    if (!currentUser?.id || !profileUser?.id || reporting) return;
    const reason = reportReason.trim();
    if (reason.length < 10) return flashMessage('error', 'Jelaskan alasan laporan minimal 10 karakter.');
    setReporting(true);
    try {
      const snapshotText = `${profileUser.bio || ''}${profileUser.customStatus ? ` — “${profileUser.customStatus}”` : ''}`.trim();
      let { error } = await supabase.from('reports').insert({
        message_id: null,
        reported_user_id: profileUser.id,
        reported_from: 'profile',
        reporter_id: currentUser.id,
        category: reportCategory,
        reason: `PROFILE_REPORT: ${reason.slice(0, 500)}`,
        snapshot_content: snapshotText.slice(0, 1000) || null,
        snapshot_username: profileUser.nama || null,
        snapshot_channel: profileUser.favoriteChannel || null,
      });
      if (error && /category|snapshot/i.test(error.message || '')) {
        // DB belum menjalankan SQL seksi 24: ulangi tanpa kolom baru.
        ({ error } = await supabase.from('reports').insert({
          message_id: null,
          reported_user_id: profileUser.id,
          reported_from: 'profile',
          reporter_id: currentUser.id,
          reason: `PROFILE_REPORT: ${reason.slice(0, 500)}`,
        }));
      }
      if (error) {
        if (error.code === '23505' || /unique|duplicate/i.test(error.message || '')) {
          flashMessage('error', 'Profil ini sudah pernah Anda laporkan dan masih menunggu tinjauan moderator.');
        } else if (/tidak dapat melaporkan|terlalu banyak laporan/i.test(error.message || '')) {
          flashMessage('error', error.message);
        } else if (/reported_user_id|reported_from|schema cache|42703/i.test(error.message || '')) {
          flashMessage('error', 'Fitur laporan profil belum aktif. Jalankan SQL Live Discussion seksi 21 di Supabase.');
        } else {
          flashMessage('error', `Gagal melaporkan profil: ${error.message}`);
        }
        return;
      }
      setShowReportForm(false);
      setReportReason('');
      flashMessage('success', 'Profil telah dilaporkan ke moderator.');
    } catch (err) {
      flashMessage('error', `Gagal melaporkan profil: ${err?.message || 'tidak diketahui'}`);
    } finally {
      setReporting(false);
    }
  };

  const handleSubmitAppeal = async () => {
    if (!appealReason.trim() || !currentUser?.id || submittingAppeal) return;
    setSubmittingAppeal(true);
    try {
      const { data, error } = await supabase.from('appeals')
        .insert({ user_id: profileUser.id, reason: appealReason.trim().slice(0, 1000) })
        .select('*').maybeSingle();
      if (error) throw error;
      if (data) setAppeals((prev) => [data, ...prev]);
      setAppealReason('');
      flashMessage('success', 'Banding berhasil dikirim. Mohon tunggu evaluasi moderator.');
    } catch (err) {
      flashMessage('error', `Gagal mengirim banding: ${err?.message || 'tidak diketahui'}`);
    } finally {
      setSubmittingAppeal(false);
    }
  };

  const handleUnblockFromList = async (blockedId) => {
    if (!currentUser?.id || accountsBusy) return;
    setAccountsBusy(true);
    try {
      const { error } = await supabase.from('user_blocks').delete()
        .eq('blocker_id', currentUser.id).eq('blocked_id', blockedId);
      if (error) throw error;
      setBlockedUsers((prev) => prev.filter((u) => String(u.id) !== String(blockedId)));
      if (String(blockedId) === String(profileUser?.id)) setBlocked(false);
      flashMessage('success', 'Blokir dibuka.');
    } catch (err) {
      flashMessage('error', `Gagal membuka blokir: ${err?.message || 'tidak diketahui'}`);
    } finally {
      setAccountsBusy(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (securityBusy) return;
    if (newPassword.length < 6) return flashMessage('error', 'Password baru minimal 6 karakter.');
    if (newPassword !== confirmPassword) return flashMessage('error', 'Konfirmasi password tidak cocok.');
    setSecurityBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword('');
      setConfirmPassword('');
      flashMessage('success', 'Password berhasil diubah.');
    } catch (err) {
      flashMessage('error', `Gagal mengubah password: ${err?.message || 'tidak diketahui'}`);
    } finally {
      setSecurityBusy(false);
    }
  };

  const handleChangeEmail = async (e) => {
    e.preventDefault();
    if (securityBusy) return;
    const target = newEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) return flashMessage('error', 'Format email baru tidak valid.');
    setSecurityBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ email: target });
      if (error) throw error;
      setNewEmail('');
      flashMessage('success', 'Permintaan ganti email terkirim. Konfirmasi lewat email lama & baru sebelum berlaku penuh.');
    } catch (err) {
      flashMessage('error', `Gagal mengubah email: ${err?.message || 'tidak diketahui'}`);
    } finally {
      setSecurityBusy(false);
    }
  };

  const handleSignOutAllDevices = async () => {
    if (accountsBusy) return;
    if (!window.confirm('Keluar dari semua perangkat? Sesi lain juga akan diputus.')) return;
    setAccountsBusy(true);
    try {
      await supabase.auth.signOut({ scope: 'global' });
    } catch { /* lanjut bersihkan sesi lokal */ }
    localStorage.removeItem('local_user');
    clearDiscussionRoomData();
    navigate('/Live-Discussion/login?logout=true', { replace: true });
  };

  const handleExportMyData = async () => {
    if (accountsBusy || !profileUser?.id) return;
    setAccountsBusy(true);
    try {
      const uid = profileUser.id;
      const [usersRes, tagsRes, achievementsRes, messagesRes, blocksRes, savedRes, appealsRes, warningsRes] = await Promise.all([
        supabase.from('users').select('*').eq('id', uid).maybeSingle(),
        supabase.from('tags').select('*').eq('user_id', uid),
        supabase.from('achievements').select('*').eq('user_id', uid),
        supabase.from('messages').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(1000),
        supabase.from('user_blocks').select('*').eq('blocker_id', uid),
        supabase.from('saved_messages').select('*').eq('user_id', uid),
        supabase.from('appeals').select('*').eq('user_id', uid),
        supabase.from('moderation_warnings').select('*').eq('target_id', uid),
      ]);
      const payload = {
        exportedAt: new Date().toISOString(),
        profile: usersRes.data || profileUser,
        tags: tagsRes.data || [],
        achievements: achievementsRes.data || [],
        messages: messagesRes.data || [],
        blocks: blocksRes.data || [],
        savedMessages: savedRes.data || [],
        appeals: appealsRes.data || [],
        warnings: warningsRes.data || [],
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `live-discussion-data-${String(profileUser.nama || 'user').replace(/[^\w-]+/g, '_')}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      flashMessage('success', 'Data akun berhasil diunduh (JSON).');
    } catch (err) {
      flashMessage('error', `Gagal mengekspor data: ${err?.message || 'tidak diketahui'}`);
    } finally {
      setAccountsBusy(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (accountsBusy || !profileUser?.id) return;
    setAccountsBusy(true);
    try {
      const { error } = await supabase.from('users').delete().eq('id', profileUser.id);
      if (error) throw error;
      try { await supabase.auth.signOut({ scope: 'global' }); } catch { /* abaikan */ }
      localStorage.removeItem('local_user');
      navigate('/Live-Discussion/daftar', { replace: true });
    } catch (err) {
      flashMessage('error', `Gagal menghapus akun: ${err?.message || 'tidak diketahui'}`);
    } finally {
      setAccountsBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.warn('SignOut error:', err);
    }
    localStorage.removeItem('local_user');
    clearDiscussionRoomData();
    navigate('/Live-Discussion/login?logout=true', { replace: true });
  };

  const isOwnProfile = Boolean(
    currentUser?.id && profileUser?.id && String(currentUser.id) === String(profileUser.id)
  );

  const isStaffViewer = ['SUPER_ADMIN', 'ADMIN', 'MODERATOR'].includes(currentUser?.role);
  const canViewModeration = Boolean(profileUser && (isOwnProfile || isStaffViewer));
  const levelProgress = profileUser ? getNextLevelProgress(profileUser.messageCount) : null;
  const profileRolePerms = profileUser ? getRolePermissions(rolePermsConfig, profileUser.role) : null;
  const unlockedAchievementIds = new Set(achievements.map((a) => a.achievement_id));
  const lockedAchievements = Object.values(ACHIEVEMENTS).filter((a) => !unlockedAchievementIds.has(a.id));
  const favoriteChannelName = LIVE_CHANNELS.find((c) => c.id === profileUser?.favoriteChannel)?.name || profileUser?.favoriteChannel || 'umum';

  // Status kehadiran yang boleh dilihat viewer ini.
  const displayPresence = (() => {
    if (!profileUser) return { key: 'offline', label: 'Offline', dotClass: 'bg-gray-500' };
    if (profileUser.presenceStatus === 'invisible' && !isOwnProfile && !isStaffViewer) {
      return { key: 'offline', label: 'Offline', dotClass: 'bg-gray-500' };
    }
    if (isOwnProfile) {
      if (profileUser.presenceStatus === 'invisible') return { key: 'invisible', label: 'Tak terlihat', dotClass: 'bg-gray-500' };
      if (profileUser.presenceStatus === 'busy') return { key: 'busy', label: 'Sibuk', dotClass: 'bg-amber-400' };
      return { key: 'online', label: 'Online (Anda)', dotClass: 'bg-emerald-400' };
    }
    if (isStaffViewer && profileUser.presenceStatus === 'invisible') {
      return { key: 'invisible', label: 'Tak terlihat', dotClass: 'bg-gray-500' };
    }
    const busy = presenceSeenStatus === 'busy' || profileUser.presenceStatus === 'busy';
    if (isOnlinePresence) {
      return busy
        ? { key: 'busy', label: 'Sibuk', dotClass: 'bg-amber-400' }
        : { key: 'online', label: 'Online', dotClass: 'bg-emerald-400' };
    }
    return { key: 'offline', label: 'Offline', dotClass: 'bg-gray-500' };
  })();

  // Kebijakan DM milik pemilik profil terhadap viewer (didukung trigger DB juga).
  const dmGate = (() => {
    if (!profileUser || isOwnProfile || !currentUser?.id) return { allowed: false, reason: '' };
    const policy = profileUser.privacy?.dmPolicy || 'members';
    const viewerRole = currentUser.role || 'USER';
    if (policy === 'nobody') return { allowed: false, reason: 'Pengguna ini tidak menerima DM baru.' };
    if (policy === 'staff' && !['SUPER_ADMIN', 'ADMIN', 'MODERATOR'].includes(viewerRole)) {
      return { allowed: false, reason: 'Pengguna ini hanya menerima DM dari moderator/staff.' };
    }
    if (policy === 'verified' && !['VERIFIED', 'PREMIUM', 'MODERATOR', 'ADMIN', 'SUPER_ADMIN'].includes(viewerRole)) {
      return { allowed: false, reason: 'Pengguna ini hanya menerima DM dari anggota terverifikasi ke atas.' };
    }
    const allowed = getRolePermissions(rolePermsConfig, viewerRole).canInitiateDm;
    return { allowed, reason: allowed ? '' : 'Akun Anda belum bisa memulai DM ke pengguna baru. Balas lewat room bila mereka mengirim pesan lebih dulu.' };
  })();

  const websiteHref = safeExternalUrl(profileUser?.websiteUrl);
  const githubHref = safeExternalUrl(profileUser?.githubUrl);
  const mutedNow = Boolean(profileUser?.muteUntil && new Date(profileUser.muteUntil).getTime() > Date.now());

  const settingsInputCls = 'w-full px-4 py-3 bg-black/25 border border-white/10 rounded-xl text-sm text-white/85 outline-none focus:border-cyan-400/50 placeholder:text-white/25';
  const SettingsToggle = ({ label, desc, checked, onChange }) => (
    <div className="flex items-center justify-between gap-4 py-2">
      <div className="min-w-0">
        <p className="text-sm font-bold text-white/80">{label}</p>
        {desc && <p className="text-[11px] text-white/35 mt-0.5">{desc}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={Boolean(checked)}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative shrink-0 w-12 h-7 rounded-full transition-colors cursor-pointer ${checked ? 'bg-cyan-500' : 'bg-white/10 border border-white/15'}`}
      >
        <span className={`absolute top-1 w-5 h-5 rounded-full bg-white transition-all ${checked ? 'left-6' : 'left-1'}`} aria-hidden="true" />
      </button>
    </div>
  );
  const SettingsCard = ({ title, icon: Icon, children }) => (
    <div className="bg-white/[0.02] backdrop-blur-2xl border border-white/5 p-8 rounded-[2.5rem] space-y-4">
      <h4 className="flex items-center gap-2.5 text-base font-black text-white italic uppercase tracking-tighter">
        {Icon && <Icon className="w-5 h-5 text-cyan-400" aria-hidden="true" />}
        {title}
      </h4>
      {children}
    </div>
  );

  if (loading) return (
    <div className="min-h-screen bg-[var(--color-gray-900)] flex items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-white/70">
        <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: 'linear' }} className="w-10 h-10 border-2 border-cyan-500/30 border-t-cyan-400 rounded-full" />
        <p className="text-sm font-medium">Memuat profil...</p>
      </div>
    </div>
  );

  if (!profileUser) return (
    <div className="min-h-screen bg-[var(--color-gray-900)] flex items-center justify-center p-6 text-center">
      <div className="max-w-md space-y-5">
        <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Profil Tidak Ditemukan</h2>
        <p className="text-sm text-white/60">Akun yang Anda cari tidak tersedia atau tidak memiliki akses publik.</p>
        <button
          type="button"
          onClick={() => navigate('/Live-Discussion')}
          className="px-6 py-3 min-h-[44px] bg-cyan-500 hover:bg-cyan-400 text-white rounded-xl font-semibold text-sm transition-colors cursor-pointer"
        >
          Kembali ke Live Discussion
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--color-gray-900)] text-white selection:bg-cyan-500/30 font-sans antialiased overflow-x-clip selection:text-cyan-200">
      <SEO title="Profil Pengguna Live Discussion" noindex={true} />
      {/* Immersive Decor */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-[-20%] left-[-10%] w-[60%] h-[60%] bg-cyan-600/10 rounded-full blur-[120px] animate-pulse" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-purple-600/10 rounded-full blur-[120px]" style={{ animationDelay: '2s' }} />
        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 contrast-150 brightness-150" />
      </div>

      {/* Floating Header */}
      <nav className="sticky top-0 z-50 bg-[var(--color-gray-900)]/80 backdrop-blur-2xl border-b border-white/5 px-6 md:px-12 py-6 flex justify-between items-center">
        <button
          type="button"
          onClick={() => navigate('/Live-Discussion')}
          className="flex items-center gap-2.5 group min-h-[44px] cursor-pointer"
          aria-label="Kembali ke Live Discussion"
        >
          <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 group-hover:bg-cyan-500/20 group-hover:border-cyan-500/30 transition-colors">
            <ArrowLeft className="w-4 h-4 text-cyan-400" aria-hidden="true" />
          </div>
          <span className="text-xs font-semibold text-white/70 group-hover:text-cyan-400 transition-colors">Kembali ke Diskusi</span>
        </button>

        <h1 className="text-sm font-semibold text-white/60 truncate max-w-[160px] md:max-w-none">
          Profil: <span className="text-white">{profileUser.nama}</span>
        </h1>

        <div className="flex items-center gap-3">
          {profileUser.status === 'aktif' ? (
            <div className="flex items-center gap-2 px-3.5 py-1.5 bg-green-500/10 border border-green-500/25 rounded-full">
              <div className="w-1.5 h-1.5 rounded-full bg-green-400" aria-hidden="true" />
              <span className="text-xs font-medium text-green-300">Aktif</span>
            </div>
          ) : (
            <div className="px-3.5 py-1.5 bg-red-500/10 border border-red-500/25 rounded-full">
              <span className="text-xs font-medium text-red-300">Nonaktif</span>
            </div>
          )}
        </div>
      </nav>

      <main className="relative z-10 max-w-7xl mx-auto px-6 md:px-12 py-12 flex flex-col gap-12">
        {/* Profile Hero section */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-12">
          {/* Main Identity */}
          <div className="lg:col-span-2 space-y-12">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="relative p-12 bg-white/[0.02] backdrop-blur-3xl border border-white/5 rounded-[4rem] group overflow-hidden"
            >
              {(coverPreview || profileUser.coverUrl) && (
                <div className="relative -mx-12 -mt-12 mb-10 h-40 sm:h-48 overflow-hidden">
                  <img
                    src={coverPreview || profileUser.coverUrl}
                    alt={`Banner profil ${profileUser.nama || ''}`}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#0b1120]/90" aria-hidden="true" />
                </div>
              )}
              <div className="relative z-10 flex flex-col md:flex-row gap-12 items-center md:items-start text-center md:text-left">
                <div className="relative">
                  <div className={`w-40 h-40 rounded-[3rem] bg-gradient-to-br ${getRoleColor(profileUser.role)} p-1 shadow-2xl rotate-3`}>
                    <div className="w-full h-full rounded-[2.8rem] bg-[#020617] flex items-center justify-center text-4xl font-black italic text-white -rotate-3 overflow-hidden group-hover:scale-105 transition-transform">
                      {(avatarPreview || profileUser.avatarUrl) ? (
                        <img src={avatarPreview || profileUser.avatarUrl} alt={profileUser.nama || ''} className="w-full h-full object-cover" />
                      ) : (
                        profileUser.nama?.[0] || 'U'
                      )}
                    </div>
                  </div>
                  <div className="absolute -bottom-4 -right-4 p-4 rounded-2xl bg-cyan-500 text-white shadow-xl rotate-12">
                    <Zap className="w-6 h-6" />
                  </div>
                  <span
                    className={`absolute bottom-1 left-1 w-7 h-7 rounded-full border-4 border-[#020617] ${displayPresence.dotClass}`}
                    title={displayPresence.label}
                    aria-label={`Status kehadiran: ${displayPresence.label}`}
                  />
                </div>

                <div className="flex-1 space-y-6 pt-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-center md:justify-start gap-4">
                      {isEditing ? (
                        <input
                          autoFocus
                          value={editForm.nama}
                          onChange={e => setEditForm({ ...editForm, nama: e.target.value })}
                          className="text-4xl font-black text-white italic uppercase tracking-tighter bg-transparent border-b border-cyan-500 focus:outline-none"
                        />
                      ) : (
                        <h2 className="text-5xl font-black text-white italic uppercase tracking-tighter leading-none">{profileUser.nama}</h2>
                      )}
                      <div className={`px-4 py-1.5 rounded-xl bg-gradient-to-r ${getRoleColor(profileUser.role)} text-white font-black text-[10px] uppercase tracking-widest shadow-lg shadow-cyan-500/20`}>
                        {profileUser.roleName}
                      </div>
                    </div>
                    <p className="text-[11px] font-bold text-white/30 uppercase tracking-[0.3em]">Joined: {new Date(profileUser.joinDate).toLocaleDateString()}</p>
                      <p className="flex flex-wrap items-center justify-center md:justify-start gap-x-3 gap-y-1 text-xs text-white/45">
                        <span className="inline-flex items-center gap-1.5">
                          <span className={`w-2 h-2 rounded-full ${displayPresence.dotClass}`} aria-hidden="true" />
                          {displayPresence.label}
                        </span>
                        {profileUser.pronouns && <span>· {profileUser.pronouns}</span>}
                        {profileUser.location && (
                          <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" aria-hidden="true" />{profileUser.location}</span>
                        )}
                        <span className="inline-flex items-center gap-1"><Hash className="w-3.5 h-3.5" aria-hidden="true" />{favoriteChannelName}</span>
                        <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" aria-hidden="true" />Aktif {formatRelative(profileUser.lastMessageAt)}</span>
                      </p>
                      {(websiteHref || githubHref) && (
                        <p className="flex flex-wrap items-center justify-center md:justify-start gap-2 pt-1">
                          {websiteHref && (
                            <a href={websiteHref} target="_blank" rel="noopener noreferrer sponsored nofollow" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-[11px] font-bold text-cyan-300 hover:bg-cyan-500/15 transition-colors">
                              <Link2 className="w-3.5 h-3.5" aria-hidden="true" /> Website <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            </a>
                          )}
                          {githubHref && (
                            <a href={githubHref} target="_blank" rel="noopener noreferrer sponsored nofollow" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-[11px] font-bold text-white/80 hover:bg-white/10 transition-colors">
                              <Github className="w-3.5 h-3.5" aria-hidden="true" /> GitHub <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            </a>
                          )}
                        </p>
                      )}
                      {profileUser.customStatus && (
                        <p className="text-sm text-white/50 italic">“{profileUser.customStatus}”</p>
                      )}
                  </div>

                  <div className="max-w-xl">
                    {isEditing ? (
                      <>
                        <textarea
                          value={editForm.bio}
                          onChange={e => setEditForm({ ...editForm, bio: e.target.value })}
                          className="w-full h-24 p-4 bg-black/20 border border-white/5 rounded-2xl text-white/70 font-medium text-sm focus:border-cyan-500/30 outline-none resize-none"
                          placeholder="Define your existence..."
                        />
                        <input
                          value={editForm.customStatus || ''}
                          onChange={(e) => setEditForm(f => ({ ...f, customStatus: e.target.value }))}
                          maxLength={100}
                          placeholder="Status kustom (opsional)"
                          className="w-full mt-3 px-4 py-3 bg-black/20 border border-white/5 rounded-2xl text-white/70 font-medium text-sm focus:border-cyan-500/30 outline-none"
                        />
                        {['PREMIUM', 'MODERATOR', 'ADMIN', 'SUPER_ADMIN'].includes(profileUser.role) && (
                          <select
                            value={editForm.nameStyle || ''}
                            onChange={(e) => setEditForm(f => ({ ...f, nameStyle: e.target.value }))}
                            aria-label="Gaya nama (Premium+)"
                            className="w-full mt-3 px-4 py-3 bg-black/20 border border-white/5 rounded-2xl text-white/70 font-medium text-sm focus:border-cyan-500/30 outline-none"
                          >
                            {NAME_STYLE_PRESETS.map((preset) => (
                              <option key={preset.id || 'none'} value={preset.id}>{preset.label}</option>
                            ))}
                          </select>
                        )}
                        <label className="block mt-3 text-xs text-white/40">
                          Foto profil baru
                          <input
                            type="file"
                            accept="image/*"
                            className="block mt-1.5 text-xs text-white/50 file:mr-3 file:px-3 file:py-1.5 file:rounded-lg file:border-0 file:bg-cyan-500/15 file:text-cyan-300 file:font-bold"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (!f) return;
                              setAvatarFile(f);
                              setAvatarPreview(URL.createObjectURL(f));
                            }}
                          />
                        </label>
                        <label className="block mt-3 text-xs text-white/40">
                          Foto sampul baru (banner)
                          <input
                            type="file"
                            accept="image/*"
                            className="block mt-1.5 text-xs text-white/50 file:mr-3 file:px-3 file:py-1.5 file:rounded-lg file:border-0 file:bg-cyan-500/15 file:text-cyan-300 file:font-bold"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (!f) return;
                              setCoverFile(f);
                              setCoverPreview(URL.createObjectURL(f));
                            }}
                          />
                        </label>
                      </>
                    ) : (
                      <p className="text-white/60 font-medium leading-relaxed italic">"{profileUser.bio}"</p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-3 pt-2">
                    {isOwnProfile && (
                      <button
                        type="button"
                        disabled={isEditing && saving}
                        onClick={() => isEditing ? saveProfile() : setIsEditing(true)}
                        className={`px-6 py-3 min-h-[44px] rounded-xl font-semibold text-xs flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60 ${isEditing ? 'bg-emerald-600 hover:bg-emerald-500 text-white' : 'bg-white/10 text-white hover:bg-white/15 border border-white/15'}`}
                      >
                        {isEditing ? <Save className="w-4 h-4" aria-hidden="true" /> : <Edit className="w-4 h-4" aria-hidden="true" />}
                        {isEditing ? (saving ? 'Menyimpan…' : 'Simpan Perubahan') : 'Edit Profil'}
                      </button>
                    )}
                    {!isOwnProfile && currentUser?.id && (
                      <>
                        <button
                          type="button"
                          onClick={() => setShowDm(true)}
                          disabled={['nobody', 'staff', 'verified'].includes(profileUser.privacy?.dmPolicy) && !dmGate.allowed}
                          title={dmGate.reason || undefined}
                          className="px-6 py-3 min-h-[44px] rounded-xl font-semibold text-xs bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/25 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          Kirim DM
                        </button>
                        <button
                          type="button"
                          onClick={handleToggleBlock}
                          className="px-6 py-3 min-h-[44px] rounded-xl font-semibold text-xs bg-red-500/10 text-red-300 border border-red-500/25 hover:bg-red-500/20 transition-colors cursor-pointer"
                        >
                          {blocked ? 'Buka Blokir' : 'Blokir'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowReportForm((v) => !v)}
                          className="px-6 py-3 min-h-[44px] rounded-xl font-semibold text-xs bg-amber-500/10 text-amber-300 border border-amber-500/25 hover:bg-amber-500/20 transition-colors cursor-pointer inline-flex items-center gap-2"
                        >
                          <Flag className="w-4 h-4" aria-hidden="true" /> Laporkan
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={handleShareProfile}
                      className="px-6 py-3 min-h-[44px] rounded-xl font-semibold text-xs bg-white/5 text-white/70 border border-white/10 hover:bg-white/10 transition-colors cursor-pointer inline-flex items-center gap-2"
                    >
                      <Share2 className="w-4 h-4" aria-hidden="true" /> Bagikan
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyProfileLink}
                      className="px-4 py-3 min-h-[44px] rounded-xl font-semibold text-xs bg-white/5 text-white/70 border border-white/10 hover:bg-white/10 transition-colors cursor-pointer inline-flex items-center gap-2"
                      aria-label="Salin tautan profil"
                    >
                      {copied ? <Check className="w-4 h-4 text-emerald-400" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
                      {copied ? 'Tersalin' : 'Salin Tautan'}
                    </button>
                    {isEditing && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={cancelEditing}
                        className="px-6 py-3 min-h-[44px] bg-red-500/10 hover:bg-red-500/20 text-red-300 rounded-xl font-semibold text-xs border border-red-500/25 transition-colors cursor-pointer"
                      >
                        Batal
                      </button>
                    )}
                  </div>
                  {!isOwnProfile && dmGate.reason && (
                    <p className="text-[11px] text-amber-300/80 max-w-xl">{dmGate.reason}</p>
                  )}
                  {!isOwnProfile && showReportForm && (
                    <div className="max-w-xl space-y-3 rounded-2xl border border-amber-500/25 bg-amber-500/5 p-4 text-left">
                      <p className="text-xs font-bold text-amber-200">Laporkan profil {profileUser.nama}</p>
                      <select
                        value={reportCategory}
                        onChange={(e) => setReportCategory(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl bg-black/30 border border-amber-500/20 text-sm text-white/85 outline-none focus:border-amber-400/50"
                        aria-label="Kategori laporan profil"
                      >
                        {REPORT_CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>{c.label}</option>
                        ))}
                      </select>
                      <textarea
                        value={reportReason}
                        onChange={(e) => setReportReason(e.target.value)}
                        rows={3}
                        maxLength={500}
                        placeholder="Jelaskan alasan laporan (minimal 10 karakter)..."
                        className="w-full p-3 bg-black/30 border border-amber-500/20 rounded-xl text-sm text-white/80 outline-none resize-none focus:border-amber-400/50"
                        aria-label="Alasan melaporkan profil"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handleReportProfile}
                          disabled={reporting || reportReason.trim().length < 10}
                          className="px-4 py-2.5 min-h-[44px] rounded-xl bg-amber-500 text-black text-xs font-bold disabled:opacity-40 cursor-pointer"
                        >
                          {reporting ? 'Mengirim…' : 'Kirim Laporan'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowReportForm(false)}
                          className="px-4 py-2.5 min-h-[44px] rounded-xl bg-white/5 text-white/70 text-xs font-bold cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Stats Overlay Bottom */}
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-cyan-500/30 to-transparent" />
            </motion.div>

            {/* Stats Bento Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              {[
                { label: 'Signals Sent', val: profileUser.messageCount, icon: MessageSquare, iconColor: 'text-cyan-400' },
                { label: 'Badge Level', val: achievements.length, icon: Trophy, iconColor: 'text-amber-400' },
                { label: 'Level', val: calculateLevel(profileUser.messageCount), icon: ShieldCheck, iconColor: 'text-blue-400' },
                { label: 'Poin Achievement', val: `${totalPoints} pts`, icon: TrendingUp, iconColor: 'text-purple-400' },
              ].map((s, i) => (
                <motion.div 
                  key={s.label}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 + (i * 0.05) }}
                  className="p-8 bg-white/[0.02] backdrop-blur-2xl border border-white/5 rounded-[2.5rem] group hover:bg-white/[0.04] transition-all text-center md:text-left"
                >
                  <s.icon className={`w-6 h-6 ${s.iconColor} mb-4 mx-auto md:mx-0 group-hover:scale-125 transition-all`} />
                  <p className="text-3xl font-black text-white italic tracking-tighter">{s.val}</p>
                  <p className="text-[10px] font-black text-white/30 uppercase tracking-widest mt-1">{s.label}</p>
                </motion.div>
              ))}
            </div>

            {/* Progress menuju level berikutnya */}
            {levelProgress && (
              <div className="p-8 bg-white/[0.02] backdrop-blur-2xl border border-white/5 rounded-[2.5rem]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[10px] font-black text-white/40 uppercase tracking-[0.25em]">
                    Level {levelProgress.currentLevel} → {levelProgress.currentLevel + 1}
                  </p>
                  <p className="text-xs font-bold text-cyan-300">
                    {levelProgress.currentExp}/{levelProgress.expNeeded} pesan · {Math.round(levelProgress.progress)}%
                  </p>
                </div>
                <div
                  className="mt-4 h-3 rounded-full bg-white/5 overflow-hidden"
                  role="progressbar"
                  aria-valuenow={Math.round(levelProgress.progress)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`Progress ke level ${levelProgress.currentLevel + 1}`}
                >
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-purple-500"
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(100, Math.max(0, levelProgress.progress))}%` }}
                    transition={{ duration: 0.8, ease: 'easeOut' }}
                  />
                </div>
                <p className="mt-3 text-[11px] text-white/35">
                  Kirim {Math.max(0, levelProgress.expNeeded - levelProgress.currentExp)} pesan lagi untuk naik ke Level {levelProgress.currentLevel + 1}.
                </p>
              </div>
            )}
          </div>

          {/* Side Module: System Control / Info */}
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-8"
          >
            <div className="bg-white/[0.02] backdrop-blur-2xl border border-white/5 p-10 rounded-[3rem] space-y-8">
              <h3 className="text-xl font-black text-white italic uppercase tracking-tighter">Node Protocol</h3>
              <div className="space-y-6">
                {isOwnProfile && (
                <div className="flex items-center gap-4 group">
                  <div className="p-3 rounded-[1.2rem] bg-cyan-500/10 border border-cyan-500/20 text-cyan-400"><Mail className="w-5 h-5" /></div>
                  <div className="flex-1 overflow-hidden">
                    <p className="text-[9px] font-black text-white/30 uppercase tracking-[0.2em] mb-1">Secure Email</p>
                    <p className="text-xs font-bold text-white/70 truncate">{profileUser.email}</p>
                  </div>
                </div>
                )}
                <div className="flex items-center gap-4">
                  <div className="p-3 rounded-[1.2rem] bg-purple-500/10 border border-purple-500/20 text-purple-400"><Globe className="w-5 h-5" /></div>
                  <div className="flex-1">
                    <p className="text-[9px] font-black text-white/30 uppercase tracking-[0.2em] mb-1">Status</p>
                    <p className="text-xs font-bold text-white/70 tracking-widest">{profileUser.status === 'aktif' ? 'AKTIF' : String(profileUser.status || '').toUpperCase()}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="p-3 rounded-[1.2rem] bg-emerald-500/10 border border-emerald-500/20 text-emerald-400"><Activity className="w-5 h-5" /></div>
                  <div className="flex-1">
                    <p className="text-[9px] font-black text-white/30 uppercase tracking-[0.2em] mb-1">Kehadiran</p>
                    <p className="text-xs font-bold text-white/70 tracking-widest inline-flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${displayPresence.dotClass}`} aria-hidden="true" />
                      {displayPresence.label.toUpperCase()}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="p-3 rounded-[1.2rem] bg-cyan-500/10 border border-cyan-500/20 text-cyan-400"><Clock className="w-5 h-5" /></div>
                  <div className="flex-1">
                    <p className="text-[9px] font-black text-white/30 uppercase tracking-[0.2em] mb-1">Terakhir Aktif</p>
                    <p className="text-xs font-bold text-white/70">{formatRelative(profileUser.lastMessageAt)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="p-3 rounded-[1.2rem] bg-amber-500/10 border border-amber-500/20 text-amber-400"><Hash className="w-5 h-5" /></div>
                  <div className="flex-1">
                    <p className="text-[9px] font-black text-white/30 uppercase tracking-[0.2em] mb-1">Channel Favorit</p>
                    <p className="text-xs font-bold text-white/70">#{favoriteChannelName}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Hak akses sesuai role (bisa dibandingkan antar role) */}
            {profileRolePerms && (
              <div className="bg-white/[0.02] backdrop-blur-2xl border border-white/5 p-10 rounded-[3rem] space-y-5">
                <h3 className="text-xl font-black text-white italic uppercase tracking-tighter">Hak Akses Role</h3>
                <p className="text-xs text-white/40">{ROLE_FEATURES[profileUser.role]?.description || 'Pengguna komunitas'}</p>
                <dl className="space-y-3 text-xs">
                  {[
                    ['Jeda kirim (slowmode)', profileRolePerms.slowmodeSeconds > 0 ? `${profileRolePerms.slowmodeSeconds} dtk/pesan` : 'Tanpa jeda'],
                    ['Batas tag personal', `${tags.length}/${profileRolePerms.maxTags ?? 3}`],
                    ['Dapat membuat polling', profileRolePerms.canCreatePoll ? 'Ya' : 'Tidak'],
                    ['Dapat memulai DM', profileRolePerms.canInitiateDm ? 'Ya' : 'Tidak'],
                    ['Batas voice note', `${profileRolePerms.voiceMaxSeconds ?? 60} dtk`],
                    ['Upload gambar / video / dokumen', `${profileRolePerms.maxUploadMB?.image ?? 15} MB / ${profileRolePerms.maxUploadMB?.video ?? 10} MB / ${profileRolePerms.maxUploadMB?.doc ?? 5} MB`],
                  ].map(([label, value]) => (
                    <div key={label} className="flex items-center justify-between gap-3 border-b border-white/5 pb-2">
                      <dt className="text-white/40">{label}</dt>
                      <dd className="font-bold text-white/80 text-right">{value}</dd>
                    </div>
                  ))}
                </dl>
                <div className="flex flex-wrap gap-1.5">
                  {(ROLE_FEATURES[profileUser.role]?.features || []).map((f) => (
                    <span key={f} className="px-2.5 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-300 text-[10px] font-bold">{f}</span>
                  ))}
                </div>
              </div>
            )}

            {currentUser?.id && profileUser?.id && String(currentUser.id) === String(profileUser.id) && (
              <div className="bg-white/[0.02] backdrop-blur-2xl border border-white/5 p-10 rounded-[3rem] space-y-5">
                <h3 className="text-xl font-black text-white italic uppercase tracking-tighter">Keamanan 2FA</h3>
                {mfaFactors.length > 0 ? (
                  <div className="space-y-2">
                    {mfaFactors.map((f) => (
                      <div key={f.id} className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-xs">
                        <div>
                          <p className="font-semibold text-white">{f.friendly_name || 'Authenticator TOTP'}</p>
                          <p className="text-emerald-300 text-[11px]">Status: {f.status}</p>
                        </div>
                        <button type="button" disabled={mfaBusy} onClick={() => handleUnenrollMfa(f.id)} className="px-3 py-1.5 rounded-lg bg-red-500/15 text-red-300 font-semibold hover:bg-red-500/25 disabled:opacity-50">
                          Hapus
                        </button>
                      </div>
                    ))}
                    <p className="text-[11px] text-white/40">Login berikutnya wajib memasukkan kode dari aplikasi authenticator.</p>
                  </div>
                ) : mfaEnrollData ? (
                  <form onSubmit={handleVerifyEnrollMfa} className="space-y-3">
                    <p className="text-xs text-white/50">Pindai QR pada aplikasi authenticator, lalu masukkan 6 digit kode.</p>
                    {mfaEnrollData.totp?.qr_code && (
                      <img src={mfaEnrollData.totp.qr_code} alt="QR pendaftaran 2FA" width={168} height={168} className="bg-white p-2 rounded-xl mx-auto" />
                    )}
                    <div className="flex gap-2">
                      <input type="text" inputMode="numeric" maxLength={6} value={mfaVerifyCode} onChange={(e) => setMfaVerifyCode(e.target.value.replace(/\D/g, ''))} placeholder="6 digit OTP" aria-label="Kode OTP pendaftaran 2FA" className="flex-1 px-3 py-2.5 rounded-xl bg-black/20 border border-white/10 text-sm text-white focus:outline-none focus:border-cyan-500/40" />
                      <button type="submit" disabled={mfaBusy || mfaVerifyCode.trim().length < 6} className="px-4 py-2.5 rounded-xl bg-cyan-500 text-white text-xs font-bold disabled:opacity-50">Verifikasi</button>
                    </div>
                    <button type="button" onClick={() => { setMfaEnrollData(null); setMfaVerifyCode(''); }} className="text-xs text-white/40 hover:text-white">Batalkan pendaftaran</button>
                  </form>
                ) : (
                  <div className="space-y-3">
                    <p className="text-xs text-white/50">Aktifkan verifikasi dua faktor (TOTP) agar login akun Anda memerlukan kode authenticator selain password.</p>
                    <button type="button" disabled={mfaBusy} onClick={handleEnrollMfa} className="px-5 py-3 rounded-2xl bg-cyan-500 text-white text-[11px] font-black uppercase tracking-widest hover:bg-cyan-400 disabled:opacity-50">
                      Aktifkan 2FA
                    </button>
                  </div>
                )}
              </div>
            )}

            {currentUser?.id && profileUser?.id && String(currentUser.id) === String(profileUser.id) && (
              <div className="bg-white/[0.02] backdrop-blur-2xl border border-white/5 p-10 rounded-[3rem] space-y-3">
                <h3 className="text-xl font-black text-white italic uppercase tracking-tighter">Asisten AI</h3>
                <p className="text-xs text-white/50">
                  {profileUser.aiDisabled
                    ? 'Saipul AI tidak akan merespons mention @saipul dari akun Anda.'
                    : 'Saipul AI aktif: mention @saipul/@ai dari akun Anda akan dijawab di room.'}
                </p>
                <button
                  type="button"
                  onClick={handleToggleAiDisabled}
                  className={`px-5 py-3 rounded-2xl text-[11px] font-black uppercase tracking-widest transition-colors ${profileUser.aiDisabled ? 'bg-cyan-500 text-white hover:bg-cyan-400' : 'bg-red-500/15 text-red-300 border border-red-500/30 hover:bg-red-500/25'}`}
                >
                  {profileUser.aiDisabled ? 'Aktifkan AI untuk Akun Saya' : 'Nonaktifkan AI untuk Akun Saya'}
                </button>
              </div>
            )}

            {/* Status moderasi: hanya pemilik profil & staff */}
            {canViewModeration && (
              <div className="bg-white/[0.02] backdrop-blur-2xl border border-red-500/15 p-10 rounded-[3rem] space-y-4">
                <h3 className="text-xl font-black text-white italic uppercase tracking-tighter">Status Moderasi</h3>
                {mutedNow ? (
                  <div className="rounded-2xl bg-red-500/10 border border-red-500/25 p-4 text-xs space-y-1">
                    <p className="font-bold text-red-200">Sedang dibisukan hingga {new Date(profileUser.muteUntil).toLocaleString('id-ID')}</p>
                    {profileUser.muteReason && <p className="text-red-300/70">Alasan: {profileUser.muteReason}</p>}
                  </div>
                ) : <p className="text-xs text-white/50">Tidak ada sanksi bisu aktif.</p>}
                {profileUser.banReason && (
                  <div className="rounded-2xl bg-red-500/10 border border-red-500/25 p-4 text-xs">
                    <p className="font-bold text-red-200">Alasan penonaktifan/ban</p>
                    <p className="text-red-300/70 mt-1">{profileUser.banReason}</p>
                  </div>
                )}
                {profileUser.isShadowbanned && (
                  <p className="text-xs font-bold text-red-300">Akun dalam status shadowban.</p>
                )}
                {warnings.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-widest text-white/35">Peringatan ({warnings.length})</p>
                    {warnings.slice(0, 5).map((w) => (
                      <div key={w.id} className="rounded-xl bg-white/[0.03] border border-white/5 p-3 text-xs">
                        <p className="text-white/70">{w.reason || 'Peringatan moderator'}</p>
                        <p className="text-white/30 mt-1">{new Date(w.created_at).toLocaleDateString('id-ID')}</p>
                      </div>
                    ))}
                  </div>
                )}
                {appeals.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-widest text-white/35">Riwayat Banding</p>
                    {appeals.slice(0, 5).map((a) => (
                      <div key={a.id} className="rounded-xl bg-white/[0.03] border border-white/5 p-3 text-xs space-y-1">
                        <p className="font-bold text-white/80 capitalize">Status: {a.status}</p>
                        <p className="text-white/50 line-clamp-2">{a.reason}</p>
                        {a.admin_response && <p className="text-cyan-300/80">Respons admin: {a.admin_response}</p>}
                        <p className="text-white/30">{new Date(a.created_at).toLocaleDateString('id-ID')}</p>
                      </div>
                    ))}
                  </div>
                )}
                {isOwnProfile && (mutedNow || profileUser.status !== 'aktif' || profileUser.banReason) && (
                  <div className="space-y-2 pt-1">
                    <textarea
                      value={appealReason}
                      onChange={(e) => setAppealReason(e.target.value)}
                      rows={3}
                      maxLength={1000}
                      placeholder="Ajukan banding: ceritakan alasan restriksi Anda harus dicabut..."
                      className="w-full p-3 bg-black/30 border border-white/10 rounded-xl text-sm text-white/80 outline-none resize-none focus:border-cyan-400/50"
                      aria-label="Alasan banding"
                    />
                    <button
                      type="button"
                      onClick={handleSubmitAppeal}
                      disabled={submittingAppeal || appealReason.trim().length < 10}
                      className="px-5 py-3 min-h-[44px] rounded-2xl bg-cyan-500 text-white text-[11px] font-black uppercase tracking-widest disabled:opacity-40 cursor-pointer"
                    >
                      {submittingAppeal ? 'Mengirim…' : 'Kirim Banding'}
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="bg-white/[0.02] backdrop-blur-2xl border border-white/5 p-10 rounded-[3rem] space-y-6">
              <h3 className="text-xl font-black text-white italic uppercase tracking-tighter">Operations</h3>
              {/* Personal tags: tampil untuk semua, bisa diedit pemilik profil */}
              <div className="mt-6 -mx-2">
                {isOwnProfile ? (
                  <PersonalTagsManager tags={tags} onAddTag={handleAddTag} onRemoveTag={handleRemoveTag} />
                ) : tags.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {tags.map((t) => (
                      <span key={t.id} className="px-3 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-300 text-xs font-bold">#{t.tag_name || t.name}</span>
                    ))}
                  </div>
                ) : null}
              </div>
              <div className="grid gap-3">
                {isOwnProfile && (
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center justify-between px-5 py-4 min-h-[44px] bg-red-500/10 hover:bg-red-500 text-red-300 hover:text-white border border-red-500/25 rounded-xl transition-colors group cursor-pointer"
                  >
                    <span className="text-xs font-semibold">Keluar dari Akun</span>
                    <LogOut className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
                  </button>
                )}
                {isOwnProfile && ['SUPER_ADMIN', 'ADMIN'].includes(currentUser?.role) && (
                  <button
                    type="button"
                    onClick={() => navigate('/Live-Discussion/dashboard')}
                    className="w-full flex items-center justify-between px-5 py-4 min-h-[44px] bg-cyan-500/10 hover:bg-cyan-500 text-cyan-300 hover:text-white border border-cyan-500/25 rounded-xl transition-colors group cursor-pointer"
                  >
                    <span className="text-xs font-semibold">Dashboard Admin</span>
                    <Settings className="w-4 h-4 group-hover:rotate-45 transition-transform" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        </section>

        {/* Tab bar: Aktivitas / Achievement / Pengaturan */}
        <nav className="flex flex-wrap gap-2" aria-label="Bagian profil">
          {[
            { id: 'activity', label: 'Aktivitas', icon: Activity },
            { id: 'achievements', label: `Achievement (${achievements.length})`, icon: Award },
            ...(isOwnProfile ? [{ id: 'settings', label: 'Pengaturan', icon: Settings }] : []),
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-pressed={activeTab === tab.id}
              className={`inline-flex items-center gap-2 px-5 py-3 min-h-[44px] rounded-2xl text-xs font-black uppercase tracking-widest transition-colors cursor-pointer ${activeTab === tab.id ? 'bg-cyan-500 text-white' : 'bg-white/[0.03] border border-white/10 text-white/60 hover:bg-white/[0.06]'}`}
            >
              <tab.icon className="w-4 h-4" aria-hidden="true" />
              {tab.label}
            </button>
          ))}
        </nav>

        {/* Aktivitas */}
        {activeTab === 'activity' && (
          <section className="space-y-8" aria-label="Aktivitas pengguna">
            {activityHidden ? (
              <div className="py-16 px-6 text-center bg-white/[0.02] border border-white/5 border-dashed rounded-[3rem]">
                <EyeOff className="w-10 h-10 text-white/25 mx-auto mb-4" aria-hidden="true" />
                <p className="text-lg font-black text-white italic uppercase tracking-tighter">Aktivitas Disembunyikan</p>
                <p className="text-xs text-white/40 mt-2">Pengguna ini menyembunyikan riwayat aktivitasnya dari publik.</p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { label: 'Total Pesan', val: profileUser.messageCount, icon: MessageSquare },
                    { label: 'Best Answer', val: bestAnswerCount, icon: CheckCircle },
                    { label: 'Pesan Tersemat', val: pinnedCount, icon: Pin },
                    { label: 'Terakhir Aktif', val: formatRelative(profileUser.lastMessageAt), icon: Clock },
                  ].map((s) => (
                    <div key={s.label} className="p-6 bg-white/[0.02] border border-white/5 rounded-[2rem]">
                      <s.icon className="w-5 h-5 text-cyan-400 mb-3" aria-hidden="true" />
                      <p className="text-2xl font-black text-white italic tracking-tighter truncate">{s.val}</p>
                      <p className="text-[10px] font-black text-white/30 uppercase tracking-widest mt-1">{s.label}</p>
                    </div>
                  ))}
                </div>

                {channelStats.length > 0 && (
                  <div className="bg-white/[0.02] border border-white/5 rounded-[2.5rem] p-8 space-y-4">
                    <h4 className="text-sm font-black text-white uppercase tracking-widest">Kontribusi per Channel</h4>
                    <div className="flex flex-wrap gap-2">
                      {channelStats.map((c) => (
                        <span key={c.id} className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-200 text-xs font-bold">
                          <Hash className="w-3.5 h-3.5" aria-hidden="true" />{c.name} · {c.count}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="bg-white/[0.02] border border-white/5 rounded-[2.5rem] p-8 space-y-4">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <h4 className="text-sm font-black text-white uppercase tracking-widest">Pesan Terbaru</h4>
                    <button
                      type="button"
                      onClick={() => navigate('/Live-Discussion')}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-cyan-300 hover:text-cyan-200 cursor-pointer"
                    >
                      Buka Live Discussion <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                  {recentMessages.length === 0 ? (
                    <p className="text-sm text-white/40 py-6 text-center">Belum ada pesan yang tercatat.</p>
                  ) : (
                    <ul className="divide-y divide-white/5">
                      {recentMessages.map((msg) => (
                        <li key={msg.id} className="py-4 flex gap-3">
                          <MessageSquare className="w-4 h-4 text-white/25 mt-1 shrink-0" aria-hidden="true" />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm text-white/75 leading-relaxed break-words line-clamp-3">{msg.poll_data ? `📊 ${msg.content}` : msg.content}</p>
                            <p className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-white/35">
                              <span className="inline-flex items-center gap-1 font-bold text-cyan-300/80"><Hash className="w-3 h-3" aria-hidden="true" />{msg.channel || 'umum'}</span>
                              <span>{new Date(msg.created_at).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                              {msg.is_best_answer && <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 font-bold"><CheckCircle className="w-3 h-3" aria-hidden="true" />Best Answer</span>}
                              {msg.is_pinned && <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/25 text-amber-300 font-bold"><Pin className="w-3 h-3" aria-hidden="true" />Tersemat</span>}
                              {msg.media_url && <span className="font-bold">media terlampir</span>}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            )}
          </section>
        )}

        {/* Pengaturan (hanya pemilik profil) */}
        {activeTab === 'settings' && isOwnProfile && (
          <section className="space-y-8" aria-label="Pengaturan profil">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              <SettingsCard title="Profil Publik" icon={UserIcon}>
                <label className="block text-xs font-bold text-white/50">Pronoun
                  <input value={settingsForm.pronouns} onChange={(e) => setSettingsForm((f) => ({ ...f, pronouns: e.target.value }))} maxLength={30} placeholder="mis. dia/dia" className={`${settingsInputCls} mt-1.5`} />
                </label>
                <label className="block text-xs font-bold text-white/50">Lokasi
                  <input value={settingsForm.location} onChange={(e) => setSettingsForm((f) => ({ ...f, location: e.target.value }))} maxLength={80} placeholder="Kota, Negara" className={`${settingsInputCls} mt-1.5`} />
                </label>
                <label className="block text-xs font-bold text-white/50">Website
                  <input value={settingsForm.websiteUrl} onChange={(e) => setSettingsForm((f) => ({ ...f, websiteUrl: e.target.value }))} placeholder="https://…" inputMode="url" className={`${settingsInputCls} mt-1.5`} />
                </label>
                <label className="block text-xs font-bold text-white/50">GitHub
                  <input value={settingsForm.githubUrl} onChange={(e) => setSettingsForm((f) => ({ ...f, githubUrl: e.target.value }))} placeholder="https://github.com/…" inputMode="url" className={`${settingsInputCls} mt-1.5`} />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-xs font-bold text-white/50">Channel favorit
                    <select value={settingsForm.favoriteChannel} onChange={(e) => setSettingsForm((f) => ({ ...f, favoriteChannel: e.target.value }))} className={`${settingsInputCls} mt-1.5`} aria-label="Channel favorit">
                      {LIVE_CHANNELS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      {!LIVE_CHANNELS.some((c) => c.id === settingsForm.favoriteChannel) && settingsForm.favoriteChannel && (
                        <option value={settingsForm.favoriteChannel}>{settingsForm.favoriteChannel}</option>
                      )}
                    </select>
                  </label>
                  <label className="block text-xs font-bold text-white/50">Status kehadiran
                    <select value={settingsForm.presenceStatus} onChange={(e) => setSettingsForm((f) => ({ ...f, presenceStatus: e.target.value }))} className={`${settingsInputCls} mt-1.5`} aria-label="Status kehadiran">
                      <option value="online">Online — terlihat</option>
                      <option value="busy">Sibuk — terlihat sibuk</option>
                      <option value="invisible">Tak terlihat (invisible)</option>
                    </select>
                  </label>
                </div>
              </SettingsCard>

              <SettingsCard title="Privasi" icon={Eye}>
                <SettingsToggle label="Tampilkan status online" desc="Orang lain melihat Anda online/sibuk atau selalu offline." checked={settingsForm.privacy.showOnline !== false} onChange={(v) => setSettingsForm((f) => ({ ...f, privacy: { ...f.privacy, showOnline: v } }))} />
                <SettingsToggle label="Tampilkan aktivitas" desc="Riwayat pesan & statistik per channel tampil di tab Aktivitas profil Anda." checked={settingsForm.privacy.showActivity !== false} onChange={(v) => setSettingsForm((f) => ({ ...f, privacy: { ...f.privacy, showActivity: v } }))} />
                <label className="block text-xs font-bold text-white/50 pt-1">Siapa yang boleh memulai DM
                  <select value={settingsForm.privacy.dmPolicy || 'members'} onChange={(e) => setSettingsForm((f) => ({ ...f, privacy: { ...f.privacy, dmPolicy: e.target.value } }))} className={`${settingsInputCls} mt-1.5`} aria-label="Kebijakan DM">
                    <option value="members">Semua anggota (sesuai izin role)</option>
                    <option value="verified">Terverifikasi ke atas</option>
                    <option value="staff">Moderator/staff saja</option>
                    <option value="nobody">Tidak ada yang boleh memulai DM baru</option>
                  </select>
                </label>
                <p className="text-[11px] text-white/35">Balasan atas DM yang sudah masuk tetap diperbolehkan meskipun kebijakan diubah.</p>
              </SettingsCard>

              <SettingsCard title="Notifikasi & AI" icon={Bell}>
                <SettingsToggle label="Notifikasi mention" desc="Bunyi & penanda mention @ di room." checked={settingsForm.notifications.mentions !== false} onChange={(v) => setSettingsForm((f) => ({ ...f, notifications: { ...f.notifications, mentions: v } }))} />
                <SettingsToggle label="Notifikasi DM" desc="Penanda pesan langsung masuk." checked={settingsForm.notifications.dms !== false} onChange={(v) => setSettingsForm((f) => ({ ...f, notifications: { ...f.notifications, dms: v } }))} />
                <SettingsToggle label="Suara room" desc="Suara pesan masuk/mention (sama dengan sakelar di room)." checked={settingsForm.notifications.sound !== false} onChange={(v) => setSettingsForm((f) => ({ ...f, notifications: { ...f.notifications, sound: v } }))} />
                <label className="block text-xs font-bold text-white/50 pt-1">Gaya Saipul AI
                  <select value={settingsForm.aiStyle} onChange={(e) => setSettingsForm((f) => ({ ...f, aiStyle: e.target.value }))} className={`${settingsInputCls} mt-1.5`} aria-label="Gaya AI">
                    {AI_STYLE_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                  </select>
                </label>
              </SettingsCard>

              <SettingsCard title="Keamanan Akun" icon={KeyRound}>
                <form onSubmit={handleChangePassword} className="space-y-3">
                  <p className="text-xs font-bold text-white/60">Ganti password</p>
                  <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Password baru (min. 6 karakter)" autoComplete="new-password" className={settingsInputCls} aria-label="Password baru" />
                  <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Konfirmasi password baru" autoComplete="new-password" className={settingsInputCls} aria-label="Konfirmasi password baru" />
                  <button type="submit" disabled={securityBusy || !newPassword || newPassword !== confirmPassword} className="px-5 py-3 min-h-[44px] rounded-xl bg-cyan-500 text-white text-xs font-bold disabled:opacity-40 cursor-pointer">Simpan Password</button>
                </form>
                <form onSubmit={handleChangeEmail} className="space-y-3 pt-2 border-t border-white/5">
                  <p className="text-xs font-bold text-white/60">Ganti email</p>
                  <input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="Email baru" autoComplete="email" className={settingsInputCls} aria-label="Email baru" />
                  <button type="submit" disabled={securityBusy || !newEmail.trim()} className="px-5 py-3 min-h-[44px] rounded-xl bg-white/10 border border-white/15 text-white text-xs font-bold disabled:opacity-40 cursor-pointer">Kirim Permintaan Ganti Email</button>
                </form>
                <div className="pt-2 border-t border-white/5 space-y-2 text-xs text-white/50">
                  <p className="text-xs font-bold text-white/60">Sesi saat ini</p>
                  {sessionInfo ? (
                    <>
                      <p>Login lewat: <span className="text-white/80 font-bold">{sessionInfo.provider}</span></p>
                      <p>Terakhir masuk: <span className="text-white/80 font-bold">{sessionInfo.lastSignIn ? new Date(sessionInfo.lastSignIn).toLocaleString('id-ID') : '-'}</span></p>
                      <p>Sesi berakhir: <span className="text-white/80 font-bold">{sessionInfo.expiresAt ? sessionInfo.expiresAt.toLocaleString('id-ID') : '-'}</span></p>
                    </>
                  ) : <p>Informasi sesi tidak tersedia (sesi lokal).</p>}
                  <button type="button" onClick={handleSignOutAllDevices} disabled={accountsBusy} className="mt-1 inline-flex items-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs font-bold hover:bg-red-500/20 disabled:opacity-40 cursor-pointer">
                    <LogOut className="w-4 h-4" aria-hidden="true" /> Keluar dari Semua Perangkat
                  </button>
                </div>
              </SettingsCard>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={savePublicSettings} disabled={savingSettings} className="px-7 py-3.5 min-h-[44px] rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-white text-xs font-black uppercase tracking-widest disabled:opacity-50 cursor-pointer inline-flex items-center gap-2">
                <Save className="w-4 h-4" aria-hidden="true" /> {savingSettings ? 'Menyimpan…' : 'Simpan Pengaturan Profil'}
              </button>
              <p className="text-[11px] text-white/35 max-w-md">Berlaku untuk Profil Publik, Privasi, dan Notifikasi &amp; AI. Pengaturan 2FA dan AI tetap di panel samping.</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              <SettingsCard title="Pengguna Terblokir" icon={Ban}>
                {blockedUsers.length === 0 ? (
                  <p className="text-xs text-white/40">Tidak ada pengguna yang diblokir.</p>
                ) : (
                  <ul className="space-y-2">
                    {blockedUsers.map((u) => (
                      <li key={u.id} className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-white/[0.03] border border-white/5">
                        <button type="button" onClick={() => navigate(`/Live-Discussion/profile/${encodeURIComponent(u.id)}`)} className="text-sm font-bold text-white/85 hover:text-cyan-300 cursor-pointer text-left truncate">
                          {u.nama}
                        </button>
                        <button type="button" onClick={() => handleUnblockFromList(u.id)} disabled={accountsBusy} className="shrink-0 px-3.5 py-2 min-h-[36px] rounded-lg bg-red-500/10 border border-red-500/25 text-red-300 text-[11px] font-bold disabled:opacity-40 cursor-pointer">
                          Buka Blokir
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </SettingsCard>

              <SettingsCard title="Laporan Saya" icon={Flag}>
                {myReports.length === 0 ? (
                  <p className="text-xs text-white/40">Anda belum pernah membuat laporan. Laporan yang Anda buat akan muncul di sini beserta status tinjauannya.</p>
                ) : (
                  <ul className="space-y-2">
                    {myReports.map((r) => (
                      <li key={r.id} className="px-4 py-3 rounded-2xl bg-white/[0.03] border border-white/5 text-xs space-y-1">
                        <p className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-white/85">
                            {REPORT_CATEGORIES.find((c) => c.id === r.category)?.label || r.category || 'Lainnya'}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full font-bold capitalize ${
                            r.status === 'pending' ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                              : r.status === 'reviewing' ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                              : r.status === 'resolved' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                              : 'bg-white/5 text-white/50 border border-white/10'
                          }`}>
                            {r.status === 'pending' ? 'Menunggu' : r.status === 'reviewing' ? 'Sedang ditinjau' : r.status === 'resolved' ? 'Selesai' : 'Ditutup'}
                          </span>
                        </p>
                        <p className="text-white/50">
                          {r.reported_from === 'profile' ? 'Profil' : 'Pesan'} · @{r.snapshot_username || 'pengguna'}
                          {r.snapshot_channel ? ` · #${r.snapshot_channel}` : ''} · {new Date(r.created_at).toLocaleDateString('id-ID')}
                        </p>
                        {r.reason && r.reason !== 'MANUAL_REPORT' && (
                          <p className="text-white/40 line-clamp-2">{String(r.reason).replace(/^PROFILE_REPORT:\s*/, '')}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </SettingsCard>

              <SettingsCard title="Data Akun" icon={Download}>
                <p className="text-xs text-white/40 leading-relaxed">Unduh salinan data komunitas Anda (profil, pesan hingga 1000 terakhir, tags, achievement, blokir, pesan tersimpan, banding, peringatan) dalam format JSON.</p>
                <button type="button" onClick={handleExportMyData} disabled={accountsBusy} className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-white/10 border border-white/15 text-white text-xs font-bold disabled:opacity-40 cursor-pointer">
                  <Download className="w-4 h-4" aria-hidden="true" /> Ekspor Data Saya (JSON)
                </button>
                <div className="pt-3 border-t border-red-500/15 space-y-3">
                  <p className="flex items-center gap-2 text-xs font-bold text-red-300"><Trash2 className="w-4 h-4" aria-hidden="true" /> Zona bahaya — hapus akun</p>
                  <p className="text-[11px] text-white/40 leading-relaxed">Profil publik dan data komunitas Anda dihapus permanen dari Live Discussion dan Anda dikeluarkan dari semua perangkat. Ketik <span className="font-black text-red-300">HAPUS</span> untuk konfirmasi.</p>
                  {!showDeleteConfirm ? (
                    <button type="button" onClick={() => setShowDeleteConfirm(true)} className="px-5 py-3 min-h-[44px] rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs font-bold cursor-pointer">Hapus Akun Saya</button>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <input value={deleteConfirmText} onChange={(e) => setDeleteConfirmText(e.target.value)} placeholder="Ketik HAPUS" aria-label="Konfirmasi hapus akun" className={`${settingsInputCls} !w-auto flex-1 min-w-[160px] !border-red-500/30`} />
                      <button type="button" onClick={handleDeleteAccount} disabled={accountsBusy || deleteConfirmText.trim().toUpperCase() !== 'HAPUS'} className="px-5 py-3 min-h-[44px] rounded-xl bg-red-600 text-white text-xs font-black uppercase tracking-widest disabled:opacity-40 cursor-pointer">
                        {accountsBusy ? 'Menghapus…' : 'Ya, Hapus Permanen'}
                      </button>
                      <button type="button" onClick={() => { setShowDeleteConfirm(false); setDeleteConfirmText(''); }} className="px-4 py-3 min-h-[44px] rounded-xl bg-white/5 text-white/70 text-xs font-bold cursor-pointer">Batal</button>
                    </div>
                  )}
                </div>
              </SettingsCard>
            </div>
          </section>
        )}

        {/* Achievement Matrix */}
        {activeTab === 'achievements' && (
        <section className="space-y-12">
          <div className="flex items-center gap-6">
            <div className="h-[2px] flex-1 bg-gradient-to-r from-transparent to-white/5" />
            <h3 className="text-3xl font-black text-white italic uppercase tracking-tighter">Achievement Matrix</h3>
            <div className="h-[2px] flex-1 bg-gradient-to-l from-transparent to-white/5" />
          </div>

          {achievements.length === 0 ? (
            <div className="py-24 text-center bg-white/[0.02] border border-white/5 border-dashed rounded-[3rem]">
              <div className="p-8 rounded-full bg-white/5 w-fit mx-auto mb-8 border border-white/5">
                <Award className="w-12 h-12 text-white/20" />
              </div>
              <p className="text-xl font-black text-white italic uppercase tracking-tighter">Zero Signals Captured</p>
              <p className="text-[10px] font-bold text-white/30 uppercase tracking-widest mt-2">Engage in discussions to synchronize badges</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {achievements.map((ach, i) => (
                <motion.div
                  key={ach.id || i}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  whileHover={{ y: -10 }}
                  transition={{ delay: i * 0.1 }}
                  className="p-10 bg-white/[0.02] backdrop-blur-3xl border border-white/5 rounded-[3rem] hover:bg-white/[0.05] transition-all relative group overflow-hidden"
                >
                  <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:opacity-20 transition-all">
                    <Award className="w-24 h-24 rotate-12" />
                  </div>
                  
                  <div className="relative z-10 space-y-6">
                    <div className="p-5 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 w-fit group-hover:scale-110 group-hover:rotate-6 transition-all" aria-hidden="true">
                      <span className="text-3xl leading-none">
                        {ach.icon || Object.values(ACHIEVEMENTS).find((a) => a.id === ach.achievement_id)?.icon || '🏆'}
                      </span>
                    </div>
                    <div>
                      <h4 className="text-xl font-black text-white italic uppercase tracking-tighter leading-tight">{ach.name}</h4>
                      <p className="text-[10px] font-bold text-white/30 uppercase tracking-[0.2em] mt-2 leading-relaxed">
                        {ach.description || Object.values(ACHIEVEMENTS).find(a => a.id === ach.achievement_id)?.description || 'Sinyal pencapaian terverifikasi'}
                      </p>
                    </div>
                    <div className="pt-4 border-t border-white/5 mt-4 flex items-center justify-between">
                      <span className="text-[9px] font-black text-cyan-400 uppercase tracking-widest tracking-tighter">Synced</span>
                      <span className="text-[9px] font-bold text-white/10 uppercase tracking-widest">{new Date(ach.date_unlocked || ach.date_earned || ach.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}

          {lockedAchievements.length > 0 && (
            <div className="space-y-6">
              <h4 className="text-sm font-black text-white/50 uppercase tracking-[0.25em]">
                Belum Terkunci ({lockedAchievements.length})
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {lockedAchievements.map((ach) => (
                  <div key={ach.id} className="p-10 bg-white/[0.01] border border-dashed border-white/10 rounded-[3rem] relative overflow-hidden opacity-70">
                    <div className="relative z-10 space-y-6">
                      <div className="p-5 rounded-2xl bg-white/5 border border-white/5 w-fit grayscale" aria-hidden="true">
                        <span className="text-3xl leading-none">{ach.icon || '🔒'}</span>
                      </div>
                      <div>
                        <h4 className="text-xl font-black text-white/60 italic uppercase tracking-tighter leading-tight">{ach.name}</h4>
                        <p className="text-[10px] font-bold text-white/30 uppercase tracking-[0.2em] mt-2 leading-relaxed">{ach.description}</p>
                      </div>
                      <div className="pt-4 border-t border-white/5 flex items-center justify-between">
                        <span className="text-[9px] font-black text-white/30 uppercase tracking-widest">Terkunci</span>
                        <span className="text-[9px] font-bold text-amber-300/80 uppercase tracking-widest">+{ach.points} pts</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
        )}
      </main>

      {showDm && currentUser?.id && (
        <DirectMessageModal
          currentUser={currentUser}
          targetUser={profileUser}
          canInitiateDm={dmGate.allowed}
          onClose={() => setShowDm(false)}
        />
      )}

      {/* Global Message Toast */}
      <AnimatePresence>
        {message.text && (
          <motion.div 
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className={`fixed bottom-12 left-1/2 -translate-x-1/2 z-[100] px-10 py-5 rounded-[2rem] backdrop-blur-3xl border ${message.type === 'error' ? 'bg-red-500/10 border-red-500/30 text-red-400' : 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400'} shadow-2xl flex items-center gap-4`}
          >
            {message.type === 'error' ? <AlertCircle className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
            <span className="text-[10px] font-black uppercase tracking-widest">{message.text}</span>
            <button onClick={() => setMessage({ type: '', text: '' })} className="ml-4 p-2 hover:bg-white/10 rounded-xl"><XCircle className="w-4 h-4 opacity-50" /></button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Profile;