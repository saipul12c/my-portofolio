import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Lock,
  AlertCircle,
  CheckCircle,
  Plus,
  MessageCircle,
  ArrowDown,
  X,
  Bell,
  Sparkles,
  Trophy,
  BarChart3,
  LayoutDashboard,
  Sun,
  Moon,
  Monitor,
  Volume2,
  VolumeX,
  LogOut,
  UserCircle,
  Pin,
  Bookmark,
  Megaphone
} from 'lucide-react';
import { getRolePermissions } from './utils/roleUtils';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase, isSupabaseConfigured, subscribeOnlinePresence } from '../../lib/supabaseClient';
import GuestCTA from './components/GuestCTA';
import AdSlot from '../../components/ads/AdSlot';
import { useAchievements } from './hooks/useAchievements';
import { ProfileEditor } from './components/ProfileEditor';
import { MentionNotifications } from './components/NotificationCenter';
import { MemberSidebar } from './components/MemberSidebar';
import { ChatHeader } from './components/ChatHeader';
import { ChatInputArea } from './components/ChatInputArea';
import { AppealModal } from './components/AppealModal';
import { ChannelBar } from './components/ChannelBar';
import { LIVE_CHANNELS, normalizeLiveChannels, serializeCustomChannels, slugifyChannelId } from './components/channels';
import { MessageSearchModal } from './components/MessageSearchModal';
import { AISummarizerModal } from './components/AISummarizerModal';
import { LeaderboardModal } from './components/LeaderboardModal';
import { PollModal } from './components/PollModal';
import { isAiMentioned, extractAiQuery, buildAiHistory, generateAiRoomReplyStream, createSerialQueue } from './utils/saipulRoomIntegration';
import { MessageItem } from './components/MessageItem';
import { ThreadModal } from './components/ThreadModal';
import { DirectMessageModal } from './components/DirectMessageModal';
import { MessageEditHistoryModal } from './components/MessageEditHistoryModal';
import { SavedMessagesModal } from './components/SavedMessagesModal';
import { ImageLightbox } from './components/ImageLightbox';
import { 
  playSendSound, 
  playReceiveSound, 
  playMentionSound, 
  isSoundEnabled, 
  setSoundEnabled 
} from './utils/soundEffects';
import { compressImageToWebP } from './utils/imageCompressor';
import { getCachedMessages, setCachedMessages } from './utils/cacheManager';
import { setDiscussionRoomData, clearDiscussionRoomData } from '../../utils/ai/kbRuntimeState';
import { containsProfanity } from './utils/profanityFilter';
import { useMaintenance } from '../../context/useMaintenance';
import SEO from '../../components/SEO';

const USER_ROLES = {
  SUPER_ADMIN: { level: 10, name: 'Super Admin', badge: '👑', color: 'from-purple-600 to-pink-600', canManage: true },
  ADMIN: { level: 8, name: 'Admin', badge: '🛡️', color: 'from-red-500 to-orange-500', canManage: true },
  MODERATOR: { level: 5, name: 'Moderator', badge: '⭐', color: 'from-blue-500 to-cyan-500', canManage: true },
  PREMIUM: { level: 3, name: 'Premium', badge: '💎', color: 'from-green-500 to-emerald-500', canManage: false },
  VERIFIED: { level: 2, name: 'Verified', badge: '✅', color: 'from-yellow-500 to-amber-500', canManage: false },
  USER: { level: 1, name: 'User', badge: '👤', color: 'from-gray-500 to-gray-700', canManage: false }
};

// System Config State (Fase Sinkronisasi & Security)
const INITIAL_CONFIG = {
  message_limits: {
    SUPER_ADMIN: 999999,
    ADMIN: 500,
    MODERATOR: 100,
    PREMIUM: 50,
    VERIFIED: 25,
    USER: 5
  },
  maintenance_mode: false
};

// Pure date label helper for date dividers (Zero re-creation overhead)
const getMessageDateLabel = (dateVal) => {
  if (!dateVal) return '';
  const date = new Date(typeof dateVal === 'string' && /^\d+$/.test(dateVal) ? Number(dateVal) : dateVal);
  if (isNaN(date.getTime())) return '';
  const now = new Date();
  
  const isToday = date.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday = date.toDateString() === yesterday.toDateString();
  
  if (isToday) return 'Hari Ini';
  if (isYesterday) return 'Kemarin';
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
};

function Live() {
  const [messages, setMessages] = useState(() => getCachedMessages('umum'));
  const [newMessage, setNewMessage] = useState('');
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [replyTo, setReplyTo] = useState(null);
  const [hasMore, setHasMore] = useState(true);
  const [fetchingMore, setFetchingMore] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState({});
  const [editingMessage, setEditingMessage] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState('connecting'); // 'connecting', 'online', 'offline'
  const connectionStatusRef = useRef('connecting');
  const messageChannelRef = useRef(null);
  const aiAbortRef = useRef(null);
  const aiQueueRef = useRef(null);
  if (!aiQueueRef.current) aiQueueRef.current = createSerialQueue(3);
  const aiLastBroadcastRef = useRef(0);
  const aiEpochRef = useRef(0);
  const [aiStyle, setAiStyle] = useState(() => localStorage.getItem('live_ai_style:umum') || localStorage.getItem('live_ai_style') || 'friendly');
  const [aiSuggestions, setAiSuggestions] = useState(null); // { forId, items } — hanya untuk pengirim

  useEffect(() => {
    // Gaya AI bersifat per-channel (override lokal), dengan gaya global
    // dari profil sebagai nilai awal/default tiap channel baru.
    try {
      localStorage.setItem(`live_ai_style:${activeChannel}`, aiStyle);
      localStorage.setItem('live_ai_style', aiStyle);
    } catch { /* abaikan */ }
  }, [aiStyle, activeChannel]);
  const [aiStream, setAiStream] = useState(null); // { sourceId, channel, text, phase } — bubble streaming lokal pengirim
  const [aiStatusByUser, setAiStatusByUser] = useState({}); // { userId: {username, channel, phase, ts} } — proses terlihat semua anggota
  const [aiFeedback, setAiFeedback] = useState({}); // { messageId: rating } milik user login

  useEffect(() => () => { aiAbortRef.current?.abort(); }, []);

  useEffect(() => {
    connectionStatusRef.current = connectionStatus;
  }, [connectionStatus]);

  // Hook Achievement Internal
  const { loadAchievements } = useAchievements();

  const [typingUsers, setTypingUsers] = useState({}); // { email: { username, timestamp } }
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);

  // New Integration States
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileData, setProfileData] = useState(null);
  const [editForm, setEditForm] = useState({ nama: '', bio: '' });
  const [mentions, setMentions] = useState([]);
  const [unreadMentions, setUnreadMentions] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [systemConfig, setSystemConfig] = useState(INITIAL_CONFIG);
  const [blockedUserIds, setBlockedUserIds] = useState([]);
  const [savedMessageIds, setSavedMessageIds] = useState([]);
  const [showSavedModal, setShowSavedModal] = useState(false);
  const rolePerms = getRolePermissions(systemConfig.role_permissions, user?.role);
  const roleLevel = USER_ROLES[user?.role]?.level || 0;
  const { liveChatMaintenance } = useMaintenance();

  useEffect(() => {
    setSystemConfig((prev) =>
      prev.maintenance_mode === liveChatMaintenance
        ? prev
        : { ...prev, maintenance_mode: liveChatMaintenance }
    );
  }, [liveChatMaintenance]);

  // Reaction & Media States
  const [reactions, setReactions] = useState({}); // { messageId: [ {emoji, user_id} ] }
  const [activeReactionPicker, setActiveReactionPicker] = useState(null); // messageId
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const fileInputRef = useRef(null);

  // Sidebar & Moderation States
  const [showMembers, setShowMembers] = useState(false);
  const [allProfiles, setAllProfiles] = useState([]);

  // Channel, Search, AI & Community Features States
  const [activeChannel, setActiveChannel] = useState('umum');
  // Gaya AI per channel: muat override lokal channel ini bila pernah diatur,
  // selain itu pakai gaya global (profil/terakhir dipakai).
  useEffect(() => {
    try {
      const perChannel = localStorage.getItem(`live_ai_style:${activeChannel}`);
      if (perChannel) setAiStyle(perChannel);
    } catch { /* abaikan */ }
  }, [activeChannel]);
  const [liveChannels, setLiveChannels] = useState(LIVE_CHANNELS);
  const visibleChannels = liveChannels.filter((ch) => {
    if (ch.visibility === 'staff') return roleLevel >= 5;
    if (ch.visibility === 'premium') return roleLevel >= 3;
    return true;
  });
  useEffect(() => {
    if (activeChannel && !visibleChannels.some((c) => c.id === activeChannel)) {
      setActiveChannel('umum');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleChannels.map((c) => c.id).join(','), activeChannel]);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [showSummarizerModal, setShowSummarizerModal] = useState(false);
  const [reportTarget, setReportTarget] = useState(null);
  const [reportCategory, setReportCategory] = useState('OTHER');
  const [reportDetail, setReportDetail] = useState('');
  const [reportBusy, setReportBusy] = useState(false);
  const [showLeaderboardModal, setShowLeaderboardModal] = useState(false);
  const [showPollModal, setShowPollModal] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [highlightedMessageId, setHighlightedMessageId] = useState(null);
  const [soundEnabled, setSoundState] = useState(() => isSoundEnabled());
  const [lightboxMedia, setLightboxMedia] = useState({ isOpen: false, url: '' });
  const [pinnedMessages, setPinnedMessages] = useState([]);
  const [threadParent, setThreadParent] = useState(null);
  const [editHistoryMessage, setEditHistoryMessage] = useState(null);
  const [dmTarget, setDmTarget] = useState(null);
  const [readCounts, setReadCounts] = useState({});
  const [readTick, setReadTick] = useState(0);

  // Pin diambil langsung dari DB per channel (bukan hanya dari jendela pesan termuat)
  const fetchPinnedMessages = useCallback(async (channelId) => {
    if (!isSupabaseConfigured || !supabase) return;
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .eq('channel', channelId)
      .eq('is_pinned', true)
      .order('timestamp', { ascending: false })
      .limit(5);
    if (!error) setPinnedMessages(data || []);
  }, []);

  useEffect(() => {
    fetchPinnedMessages(activeChannel);
  }, [activeChannel, fetchPinnedMessages]);

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundState(next);
    setSoundEnabled(next);
  };

  // Sync cache with current messages
  useEffect(() => {
    if (messages.length > 0) {
      setCachedMessages(activeChannel, messages);
      setDiscussionRoomData(messages);
    }
  }, [messages, activeChannel]);

  // Slowmode Cooldown Timer
  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = setInterval(() => {
      setCooldownSeconds(prev => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSeconds]);

  // Global Keyboard Shortcut: Ctrl+F / Ctrl+K for Search
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'f' || e.key === 'k')) {
        e.preventDefault();
        setShowSearchModal(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Hitungan balasan thread per pesan induk dari pesan yang termuat
  const replyCountsByParentId = React.useMemo(() => {
    const counts = {};
    messages.forEach(m => {
      const parentId = m.reply_to?.id;
      if (parentId) counts[String(parentId)] = (counts[String(parentId)] || 0) + 1;
    });
    return counts;
  }, [messages]);

  // Peta profil by id (sekali hitung, bukan find per pesan per render)
  const profilesById = React.useMemo(
    () => new Map(allProfiles.map(p => [String(p.id), p])),
    [allProfiles]
  );

  // Filter messages by channel & calculate counts
  const channelCounts = React.useMemo(() => {
    const counts = {};
    messages.forEach(m => {
      const ch = m.channel || 'umum';
      counts[ch] = (counts[ch] || 0) + 1;
    });
    return counts;
  }, [messages]);

  const filteredChannelMessages = React.useMemo(() => {
    return messages.filter(m => (m.channel || 'umum') === activeChannel && !blockedUserIds.includes(String(m.user_id)));
  }, [messages, activeChannel, blockedUserIds]);

  // Pre-calculate chronological order and date dividers once per message set
  const displayMessages = React.useMemo(() => {
    const list = [...filteredChannelMessages].reverse();
    return list.map((message, index) => {
      const currentDate = getMessageDateLabel(message.created_at || message.timestamp);
      const prevMsg = list[index - 1];
      const prevDate = prevMsg ? getMessageDateLabel(prevMsg.created_at || prevMsg.timestamp) : null;
      const showDateDivider = Boolean(currentDate && currentDate !== prevDate);
      return {
        message,
        index,
        currentDate,
        showDateDivider
      };
    });
  }, [filteredChannelMessages]);

  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const messageInputRef = useRef(null);
  const emojiPickerRef = useRef(null);
  const lastSentRef = useRef(0);
  const userRef = useRef(user);

  useEffect(() => {
    userRef.current = user;
  }, [user]);
  const [showAppealModal, setShowAppealModal] = useState(false);
  const [appealReason, setAppealReason] = useState('');
  const [isSubmittingAppeal, setIsSubmittingAppeal] = useState(false);
  const navigate = useNavigate();
  const pollingIntervalRef = useRef(null);
  const isPrependingOlderRef = useRef(false);
  const prevScrollHeightRef = useRef(0);
  const isInitialLoadRef = useRef(true);

  // Sync Live CS context with Chatbot settings
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('saipul_settings') || '{}');
      const originalContext = saved.settingsContext;
      
      // Set context to live-cs
      localStorage.setItem('saipul_settings', JSON.stringify({
        ...saved,
        settingsContext: 'live-cs'
      }));
      
      // Dispatch event to notify Chatbot components
      window.dispatchEvent(new CustomEvent('saipul_settings_updated', { 
        detail: { key: 'settingsContext', value: 'live-cs' } 
      }));

      return () => {
        // Restore original context on unmount
        const current = JSON.parse(localStorage.getItem('saipul_settings') || '{}');
        localStorage.setItem('saipul_settings', JSON.stringify({
          ...current,
          settingsContext: originalContext || null
        }));
        window.dispatchEvent(new CustomEvent('saipul_settings_updated', { 
          detail: { key: 'settingsContext', value: originalContext || null } 
        }));
      };
    } catch (e) {
      console.warn('Failed to sync Live CS context', e);
    }
  }, []);
  const [theme, setTheme] = useState(localStorage.getItem('saipul_theme') || 'default');

  // Sync theme
  useEffect(() => {
    localStorage.setItem('saipul_theme', theme);
  }, [theme]);

  // Check user status in Database (Security Enhanced)
  const checkUserStatus = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const authRes = await supabase.auth.getUser().catch(() => null);
      const authUser = authRes?.data?.user;
      
      if (!authUser) {
        setUser(null);
        return;
      }

      // Sesi aal1 tidak boleh masuk room bila akun memiliki 2FA terverifikasi.
      if (supabase.auth.mfa) {
        try {
          const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
          if (aal?.nextLevel === 'aal2' && aal?.currentLevel !== 'aal2') {
            setUser(null);
            navigate('/Live-Discussion/login?mfa=true', { replace: true });
            return;
          }
        } catch { /* ignore */ }
      }

      let { data } = await supabase
        .from('users')
        .select('*')
        .eq('id', authUser.id)
        .maybeSingle();

      // Self-Healing: Gunakan INSERT (bukan upsert) jika profil public.users belum dibuat trigger
      if (!data) {
        try {
          const { data: healed, error: healErr } = await supabase
            .from('users')
            .insert({
              id: authUser.id,
              email: authUser.email,
              nama: authUser.user_metadata?.nama || authUser.email.split('@')[0],
              role: 'USER',
              status: 'aktif',
              is_shadowbanned: false
            })
            .select()
            .maybeSingle();

          if (!healErr && healed) {
            data = healed;
          } else {
            const { data: retryData } = await supabase
              .from('users')
              .select('*')
              .eq('id', authUser.id)
              .maybeSingle();
            if (retryData) data = retryData;
          }
        } catch (healErr) {
          console.warn('Auto-healing profile in Live.jsx failed:', healErr);
        }
      }

      // Password wajib diganti (ditandai admin dari dashboard)
      if (data?.force_password_reset) {
        navigate('/Live-Discussion/reset-password', { replace: true });
        return;
      }

      // Handle banned or deactivated account (ONLY if profile data is available)
      if (data) {
        const userStatus = data.status?.toLowerCase();
        if (userStatus === 'nonaktif' || userStatus === 'banned') {
          setError('Akun Anda dinonaktifkan atau diblokir.');
          setTimeout(() => {
            supabase.auth.signOut();
            setUser(null);
          }, 3000);
          return;
        }
      }

      const userRole = (data?.role || 'USER').toUpperCase();
      const roleConfig = USER_ROLES[userRole] || USER_ROLES.USER;

      // Use Database Data IF available, else fallback to Auth User Metadata
      const userData = {
         id: authUser.id,
         username: data?.nama || authUser.user_metadata?.nama || authUser.email.split('@')[0],
         email: authUser.email, 
         role: userRole,
         roleName: roleConfig.name,
         roleLevel: roleConfig.level,
         roleBadge: roleConfig.badge,
         roleColor: roleConfig.color,
         messageCount: parseInt(data?.message_count) || 0,
         lastReset: data?.last_reset || new Date().toISOString().split('T')[0],
         joinDate: data?.tanggal_daftar || authUser.created_at,
         muteUntil: data?.mute_until,
         isShadowbanned: data?.is_shadowbanned || false,
         banReason: data?.ban_reason,
         muteReason: data?.mute_reason,
          avatarUrl: data?.avatar_url || null,
          customStatus: data?.custom_status || '',
          nameStyle: data?.name_style || '',
          aiDisabled: Boolean(data?.ai_disabled),
          coverUrl: data?.cover_url || null,
          presenceStatus: ['online', 'busy', 'invisible'].includes(data?.presence_status) ? data.presence_status : 'online',
          privacySettings: data?.privacy_settings || null,
          notificationSettings: data?.notification_settings || null,
          aiStyle: data?.ai_style || 'friendly'
      };

      setUser(prev => {
        if (
          prev &&
          prev.id === userData.id &&
          prev.role === userData.role &&
          prev.messageCount === userData.messageCount &&
          prev.username === userData.username &&
          prev.muteUntil === userData.muteUntil &&
          prev.isShadowbanned === userData.isShadowbanned &&
          prev.avatarUrl === userData.avatarUrl &&
          prev.customStatus === userData.customStatus &&
          prev.nameStyle === userData.nameStyle &&
          prev.aiDisabled === userData.aiDisabled &&
          prev.presenceStatus === userData.presenceStatus &&
          prev.coverUrl === userData.coverUrl &&
          prev.aiStyle === userData.aiStyle &&
          JSON.stringify(prev.notificationSettings || null) === JSON.stringify(userData.notificationSettings || null) &&
          prev.banReason === userData.banReason
        ) {
          return prev;
        }
        return userData;
      });
      localStorage.setItem('local_user', JSON.stringify(userData));

      // Sinkronkan preferensi profil (diatur dari /Live-Discussion/profile) ke room,
      // kecuali bila pengguna sudah punya override gaya khusus channel ini.
      if (data?.ai_style
        && !localStorage.getItem(`live_ai_style:${activeChannel}`)
        && localStorage.getItem('live_ai_style') !== data.ai_style) {
        setAiStyle(data.ai_style);
      }
      if (typeof data?.notification_settings?.sound === 'boolean'
        && localStorage.getItem('live_sound_enabled') !== String(data.notification_settings.sound)) {
        setSoundEnabled(data.notification_settings.sound);
      }
      
      if (data?.id) {
        await loadAchievements(data.id);
        await fetchMentions(data.id);
      }
    } catch (err) {
      console.error('Error checking user status:', err);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [loadAchievements]);


  // Fetch messages from Database
  const fetchMessagesFromDatabase = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return;
    try {
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .order('timestamp', { ascending: false })
        .limit(50); // Fetch 50 at a time for better performance

      if (error) throw error;

      if (data) {
        setMessages(data);
        setHasMore(data.length === 50);
        
        // Fetch reactions for these messages
        fetchReactionsForMessages(data.map(m => m.id));
        
        // Fetch all profiles for member sidebar
        fetchAllProfiles();
      } else {
        setMessages([]);
      }
    } catch (err) {
      console.error('Error fetching messages:', err);
      setError('Gagal memuat pesan. Silakan refresh halaman.');
    }
  }, []);

  // Load more messages (Cursor-based pagination with Tie-Breaker)
  const loadMoreMessages = useCallback(async () => {
    if (fetchingMore || !hasMore || messages.length === 0 || !isSupabaseConfigured || !supabase) return;

    setFetchingMore(true);
    try {
      const container = messagesContainerRef.current;
      if (container) {
        prevScrollHeightRef.current = container.scrollHeight;
        isPrependingOlderRef.current = true;
      }
      // Find oldest message with valid timestamp
      const oldestMessage = [...messages].reverse().find(m => m && m.timestamp);
      if (!oldestMessage) {
        setHasMore(false);
        isPrependingOlderRef.current = false;
        return;
      }

      let query = supabase.from('messages').select('*');

      if (oldestMessage.id && !String(oldestMessage.id).startsWith('temp-') && !isNaN(Number(oldestMessage.id))) {
        query = query.or(`timestamp.lt.${oldestMessage.timestamp},and(timestamp.eq.${oldestMessage.timestamp},id.lt.${oldestMessage.id})`);
      } else {
        query = query.lt('timestamp', oldestMessage.timestamp);
      }

      const { data, error } = await query
        .order('timestamp', { ascending: false })
        .order('id', { ascending: false }) // Secondary sort
        .limit(50);

      if (error) throw error;

      if (data && data.length > 0) {
        setMessages(prev => {
          const existingIds = new Set(prev.map(m => m.id).filter(Boolean));
          const newUnique = data.filter(m => !existingIds.has(m.id));
          return [...prev, ...newUnique];
        });
        setHasMore(data.length === 50);
        
        // Fetch reactions for new messages
        fetchReactionsForMessages(data.map(m => m.id));
      } else {
        setHasMore(false);
        isPrependingOlderRef.current = false;
      }
    } catch (err) {
      console.error('Error loading more messages:', err);
      isPrependingOlderRef.current = false;
    } finally {
      setFetchingMore(false);
    }
  }, [fetchingMore, hasMore, messages]);

  // Moderasi AI: picu pembuatan penjelasan sanksi (edge function) untuk
  // kasus pending di channel aktif. Server mengklaim kasus secara atomik
  // dan menulis penjelasan generatifnya, jadi aman dipicu klien mana pun.
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !user?.id) return undefined;
    let cancelled = false;

    const explainCase = async (caseId) => {
      if (!caseId) return;
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData?.session?.access_token;
        if (!token) return;
        await fetch(`${supabase.supabaseUrl}/functions/v1/live-ai-moderate`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            apikey: supabase.supabaseKey || '',
          },
          body: JSON.stringify({ caseId }),
        });
      } catch {
        /* edge belum ter-deploy / offline: kasus tetap pending untuk dicoba lagi */
      }
    };

    // Sapuan awal: kasus pending yang terjadi saat pengguna tidak sedang online.
    (async () => {
      try {
        const { data } = await supabase
          .from('ai_moderation_cases')
          .select('id, created_at')
          .eq('channel', activeChannel)
          .eq('status', 'pending')
          .order('created_at', { ascending: true })
          .limit(5);
        if (!cancelled && Array.isArray(data)) {
          data.forEach((c) => { explainCase(c.id); });
        }
      } catch { /* tabel belum ada (SQL seksi 22 belum dijalankan) */ }
    })();

    const caseChannel = supabase
      .channel(`ai-moderation-cases-${activeChannel}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'ai_moderation_cases', filter: `channel=eq.${activeChannel}` },
        (payload) => {
          if (payload.new?.status === 'pending') explainCase(payload.new.id);
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(caseChannel);
    };
  }, [activeChannel, user?.id]);

  // Setup Realtime Subscription and Presence
  const setupRealtime = useCallback(() => {
    if (!isSupabaseConfigured || !supabase) return () => {};
    // 1. Setup subscription for messages and reactions (Active for all users & guests)
    let messageSubscription = supabase
      .channel('public:messages')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, payload => {
        // Play receive sound if message is from someone else
        if (payload.new && payload.new.username !== userRef.current?.username) {
          playReceiveSound();
        }

        setMessages(prev => {
          const existingIndex = prev.findIndex(m => 
            (m.id === payload.new.id) || 
            (payload.new.correlation_id && m.correlation_id === payload.new.correlation_id)
          );

          if (existingIndex !== -1) {
            // Update pesan optimistik dengan data asli dari DB (terutama ID-nya)
            const updated = [...prev];
            updated[existingIndex] = payload.new;
            return updated;
          }
          return [payload.new, ...prev];
        });
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages' }, payload => {
        setMessages(prev => prev.map(m => (m.id === payload.new.id || (payload.new.correlation_id && m.correlation_id === payload.new.correlation_id) ? payload.new : m)));
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'messages' }, payload => {
        setMessages(prev => prev.filter(m => m.id !== payload.old.id));
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reactions' }, payload => {
        setReactions(prev => {
          const msgId = payload.new?.message_id || payload.old?.message_id;
          if (payload.eventType === 'INSERT' && payload.new) {
            const currentReactions = prev[payload.new.message_id] || [];
            if (currentReactions.some(r => r.id === payload.new.id)) return prev;
            return { ...prev, [payload.new.message_id]: [...currentReactions, payload.new] };
          }
          if (payload.eventType === 'DELETE' && payload.old) {
            if (msgId) {
              const currentReactions = prev[msgId] || [];
              return { ...prev, [msgId]: currentReactions.filter(r => r.id !== payload.old.id) };
            } else {
              // Fallback when replica identity only yields primary key id
              const next = { ...prev };
              let changed = false;
              for (const k in next) {
                if (next[k].some(r => r.id === payload.old.id)) {
                  next[k] = next[k].filter(r => r.id !== payload.old.id);
                  changed = true;
                  break;
                }
              }
              return changed ? next : prev;
            }
          }
          return prev;
        });
      })
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        if (!userRef.current || payload.id !== userRef.current.id) {
          setTypingUsers(prev => ({
            ...prev,
            [payload.id]: { username: payload.username, timestamp: Date.now() }
          }));
        }
      })
      .on('broadcast', { event: 'ai-status' }, ({ payload }) => {
        if (!payload?.id || payload.id === userRef.current?.id) return;
        setAiStatusByUser(prev => {
          if (payload.phase === 'done' || payload.phase === 'error') {
            const next = { ...prev };
            delete next[payload.id];
            return next;
          }
          return { ...prev, [payload.id]: payload };
        });
      });

    if (user?.id) {
      messageSubscription = messageSubscription.on('postgres_changes', { 
        event: 'INSERT', 
        schema: 'public', 
        table: 'mentions', 
        filter: `target_id=eq.${user.id}` 
      }, async (payload) => {
        // Fetch message content for notification
        const { data: msgData } = await supabase
          .from('messages')
          .select('content, username')
          .eq('id', payload.new.message_id)
          .single();

        if (msgData) {
          const newMention = {
            fromUser: msgData.username,
            messagePreview: msgData.content,
            time: new Date().toLocaleTimeString(),
            timestamp: Date.now()
          };
          setMentions(prev => [newMention, ...prev]);
          // Hormati preferensi notifikasi mention dari profil (default aktif).
          if (userRef.current?.notificationSettings?.mentions !== false) {
            setUnreadMentions(prev => prev + 1);
            playMentionSound();
          }
        }
      });
    }

    messageChannelRef.current = messageSubscription;
    messageSubscription.subscribe((status) => {
      if (status === 'SUBSCRIBED') setConnectionStatus('online');
      if (status === 'CLOSED') setConnectionStatus('offline');
      if (status === 'CHANNEL_ERROR') setConnectionStatus('offline');
    });

    // 2. Setup subscription for presence (Online Users) via shared coordinator
    const presenceTrackPayload = user?.id && userRef.current?.presenceStatus !== 'invisible'
      ? {
          id: userRef.current?.id || user.id,
          username: userRef.current?.username || 'Member',
          role: userRef.current?.role || 'USER',
          presenceStatus: userRef.current?.presenceStatus || 'online',
          onlineAt: new Date().toISOString(),
        }
      : null;

    const unsubscribePresence = subscribeOnlinePresence({
      trackPayload: presenceTrackPayload,
      onSync: (newState) => {
        const activeUsers = {};
        Object.keys(newState || {}).forEach(key => {
          if (newState[key] && newState[key][0]) {
            const userData = newState[key][0];
            activeUsers[userData.id || userData.username] = userData;
          }
        });
        setOnlineUsers(activeUsers);
      }
    });

    // 3. Setup subscription for current user profile changes (Instant Kick / Mute / Role Update)
    let userProfileSubscription = null;
    if (user?.id) {
      userProfileSubscription = supabase
        .channel(`public:user-profile-${user.id}`)
        .on('postgres_changes', { 
          event: 'UPDATE', 
          schema: 'public', 
          table: 'users', 
          filter: `id=eq.${user.id}` 
        }, (payload) => {
          const updated = payload.new;
          if (!updated) return;

          // Handle Banned / Nonaktif in Realtime
          if (['nonaktif', 'banned'].includes(updated.status?.toLowerCase())) {
            setError('Akun Anda dinonaktifkan atau diblokir.');
            setTimeout(() => {
              supabase.auth.signOut();
              setUser(null);
              localStorage.removeItem('local_user');
              navigate('/Live-Discussion/login');
            }, 2000);
            return;
          }

          const userRole = (updated.role || 'USER').toUpperCase();
          const roleConfig = USER_ROLES[userRole] || USER_ROLES.USER;

          setUser(prev => {
            if (!prev) return prev;
            const nextUser = {
              ...prev,
              username: updated.nama || prev.username,
              role: userRole,
              roleName: roleConfig.name,
              roleLevel: roleConfig.level,
              roleBadge: roleConfig.badge,
              roleColor: roleConfig.color,
              messageCount: parseInt(updated.message_count) || 0,
              muteUntil: updated.mute_until,
              muteReason: updated.mute_reason,
              banReason: updated.ban_reason,
              isShadowbanned: updated.is_shadowbanned || false,
              presenceStatus: ['online', 'busy', 'invisible'].includes(updated.presence_status) ? updated.presence_status : (prev.presenceStatus || 'online'),
              privacySettings: updated.privacy_settings ?? prev.privacySettings ?? null,
              notificationSettings: updated.notification_settings ?? prev.notificationSettings ?? null,
              aiStyle: updated.ai_style || prev.aiStyle || 'friendly'
            };
            localStorage.setItem('local_user', JSON.stringify(nextUser));
            return nextUser;
          });
        })
        .subscribe();
    }

    return () => {
      if (messageChannelRef.current === messageSubscription) {
        messageChannelRef.current = null;
      }
      supabase.removeChannel(messageSubscription);
      unsubscribePresence();
      if (userProfileSubscription) supabase.removeChannel(userProfileSubscription);
    };
  }, [user?.id, navigate]);

  // Load initial data
  useEffect(() => {
    let isMounted = true;
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      setConnectionStatus('offline');
      return () => {
        isMounted = false;
      };
    }

    const safetyTimeout = setTimeout(() => {
      if (isMounted) {
        setLoading(false);
        setConnectionStatus('offline'); // Mungkin koneksi lambat
      }
    }, 5000); // 5 detik safety timeout

    const initData = async () => {
      try {
        setLoading(true);
        await checkUserStatus();
        await fetchMessagesFromDatabase();
      } catch (err) {
        console.error('Error in initial load:', err);
      } finally {
        if (isMounted) {
          clearTimeout(safetyTimeout);
          setLoading(false);
        }
      }
    };
    initData();

    // Fallback polling: Fetch messages every 30 seconds only if connection is offline
    pollingIntervalRef.current = setInterval(() => {
      if (document.visibilityState === 'visible' && connectionStatusRef.current === 'offline') {
        fetchMessagesFromDatabase();
      }
    }, 30000);

    fetchSystemConfig();

    return () => {
      isMounted = false;
      clearTimeout(safetyTimeout);
      if (pollingIntervalRef.current) clearInterval(pollingIntervalRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch Dynamic System Config
  const fetchSystemConfig = async () => {
    if (!isSupabaseConfigured || !supabase) return;
    try {
      const { data, error } = await supabase.from('system_config').select('*');
      if (error) throw error;
      
      const configObj = { ...INITIAL_CONFIG };
      data.forEach(item => {
        configObj[item.key] = item.value;
      });
      setSystemConfig(configObj);
      if (Array.isArray(configObj.live_channels)) {
        setLiveChannels(normalizeLiveChannels(configObj.live_channels));
      }
    } catch {
      console.warn('System config fetch failed, using defaults');
    }
  };

  // Persist daftar channel kustom ke system_config (khusus ADMIN/SUPER_ADMIN via RLS)
  const persistLiveChannels = async (customList) => {
    const { error } = await supabase
      .from('system_config')
      .upsert({ key: 'live_channels', value: customList, updated_at: new Date().toISOString() }, { onConflict: 'key' });
    if (error) throw error;
    setLiveChannels(normalizeLiveChannels(customList));
  };

  const handleCreateChannel = async (rawName, visibility = 'public') => {
    const name = String(rawName || '').trim().slice(0, 40);
    const id = slugifyChannelId(name);
    if (!id) { setError('Nama channel tidak valid.'); return; }
    if (liveChannels.some(c => c.id === id)) { setError('Channel dengan nama itu sudah ada.'); return; }
    // Non-admin (Premium) hanya bisa membuat channel premium.
    const effectiveVisibility = isChannelAdmin
      ? (['premium', 'staff'].includes(visibility) ? visibility : 'public')
      : 'premium';
    try {
      const custom = serializeCustomChannels([...liveChannels, { id, name, desc: '', icon: 'Hash', visibility: effectiveVisibility }]);
      await persistLiveChannels(custom);
      setActiveChannel(id);
      setSuccess(`Channel #${name} dibuat.`);
      setTimeout(() => setSuccess(''), 2500);
    } catch (err) {
      console.error('Create channel failed:', err);
      setError('Gagal membuat channel (khusus Admin/Super Admin).');
    }
  };

  const handleDeleteChannel = async (channelId) => {
    if (LIVE_CHANNELS.some(c => c.id === channelId)) return;
    if (!window.confirm(`Hapus channel #${channelId}? Pesan di dalamnya tidak ikut terhapus dari database, hanya tidak bisa dibuka lagi.`)) return;
    try {
      const custom = serializeCustomChannels(liveChannels.filter(c => c.id !== channelId));
      await persistLiveChannels(custom);
      if (activeChannel === channelId) setActiveChannel('umum');
      setSuccess('Channel dihapus.');
      setTimeout(() => setSuccess(''), 2500);
    } catch (err) {
      console.error('Delete channel failed:', err);
      setError('Gagal menghapus channel.');
    }
  };

  const handleUpdateChannelSettings = async (channelId, patch) => {
    try {
      const updated = liveChannels.map(c => (c.id === channelId ? { ...c, ...patch } : c));
      await persistLiveChannels(serializeCustomChannels(updated));
      setSuccess('Pengaturan channel diperbarui.');
      setTimeout(() => setSuccess(''), 2500);
    } catch (err) {
      console.error('Update channel settings failed:', err);
      setError('Gagal memperbarui pengaturan channel (khusus Admin/Super Admin).');
    }
  };

  const handleToggleChannelLock = async () => {
    const current = liveChannels.find(c => c.id === activeChannel);
    await handleUpdateChannelSettings(activeChannel, { locked: !current?.locked });
  };

  const handleSetChannelSlowmode = async () => {
    const input = window.prompt('Slowmode channel aktif (detik, 0 = nonaktif):', String(liveChannels.find(c => c.id === activeChannel)?.slowmodeSeconds || 0));
    const seconds = parseInt(input, 10);
    if (Number.isNaN(seconds) || seconds < 0) return;
    await handleUpdateChannelSettings(activeChannel, { slowmodeSeconds: Math.min(seconds, 3600) });
  };

  const isChannelAdmin = Boolean(user && ['SUPER_ADMIN', 'ADMIN'].includes(user.role));
  const isActiveChannelCustom = !LIVE_CHANNELS.some(c => c.id === activeChannel);

  // Setup Realtime Subscription
  useEffect(() => {
    const cleanup = setupRealtime();
    return () => {
      cleanup();
    };
  }, [setupRealtime]);

  // Click outside emoji picker
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(event.target)) {
        setShowEmojiPicker(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Lock body and html scroll so only the chat container can scroll
  useEffect(() => {
    const originalBodyOverflow = document.body.style.overflow;
    const originalBodyHeight = document.body.style.height;
    const originalHtmlOverflow = document.documentElement.style.overflow;
    
    document.body.style.overflow = 'hidden';
    document.body.style.height = '100dvh';
    document.documentElement.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = originalBodyOverflow;
      document.body.style.height = originalBodyHeight;
      document.documentElement.style.overflow = originalHtmlOverflow;
    };
  }, []);

  // Scroll to bottom: only scroll messagesContainerRef directly, never scroll the page/window
  const scrollToBottom = useCallback((behavior = 'smooth') => {
    if (messagesContainerRef.current) {
      requestAnimationFrame(() => {
        if (messagesContainerRef.current) {
          messagesContainerRef.current.scrollTo({
            top: messagesContainerRef.current.scrollHeight,
            behavior
          });
        }
      });
    }
  }, []);

  // Auto scroll to latest message (preserve scroll if loading older)
  useEffect(() => {
    const container = messagesContainerRef.current;
    if (isPrependingOlderRef.current && container) {
      const heightDiff = container.scrollHeight - prevScrollHeightRef.current;
      container.scrollTop += heightDiff;
      isPrependingOlderRef.current = false;
      return;
    }

    if (isInitialLoadRef.current) {
      if (messages.length > 0) {
        scrollToBottom('auto');
        isInitialLoadRef.current = false;
      }
      return;
    }

    if (!showScrollToBottom) {
      scrollToBottom('smooth');
    }
  }, [messages, showScrollToBottom, scrollToBottom]);

  // Handle typing indicator broadcast (menggunakan instance channel aktif di messageChannelRef)
  const handleTyping = useCallback(() => {
    if (!user || !isSupabaseConfigured || !messageChannelRef.current) return;
    
    if (!isTyping) {
      setIsTyping(true);
      // Broadcast signal to others
      messageChannelRef.current.send({
        type: 'broadcast',
        event: 'typing',
        payload: { id: user.id, username: user.username }
      });
      
      setTimeout(() => setIsTyping(false), 2000);
    }
  }, [isTyping, user]);

  // Handle scroll detection for Scroll to Bottom FAB & Infinite Scroll
  const handleScroll = useCallback((e) => {
    const { scrollTop, scrollHeight, clientHeight } = e.target;
    
    // 1. Show "Scroll to Bottom" button if we are scrolled up
    const isUp = scrollHeight - scrollTop - clientHeight > 300;
    setShowScrollToBottom(prev => (prev !== isUp ? isUp : prev));

    // 2. Infinite Scroll: Fetch more when reaching the TOP (scrollTop near 0)
    // We use a small threshold like 100px
    if (scrollTop < 100 && !fetchingMore && hasMore) {
      loadMoreMessages();
    }
  }, [fetchingMore, hasMore, loadMoreMessages]);

  // Cleanup effect for stale typing indicators (Zero overhead when no one is typing)
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setTypingUsers(prev => {
        const keys = Object.keys(prev);
        if (keys.length === 0) return prev;
        const filtered = {};
        let changed = false;
        keys.forEach(id => {
          if (now - prev[id].timestamp < 3000) {
            filtered[id] = prev[id];
          } else {
            changed = true;
          }
        });
        return changed ? filtered : prev;
      });
    }, 1500);
    return () => clearInterval(interval);
  }, []);

  // Handle emoji click
  const handleEmojiClick = useCallback((emojiData) => {
    setNewMessage(prev => prev + emojiData.emoji);
    setShowEmojiPicker(false);
    messageInputRef.current?.focus();
  }, []);

  // Handle reply
  const handleReply = useCallback((message) => {
    setReplyTo(message);
    messageInputRef.current?.focus();
  }, []);

  // Cancel reply
  const cancelReply = useCallback(() => {
    setReplyTo(null);
  }, []);

  // Lightbox handler
  const handleOpenLightbox = useCallback((url) => {
    setLightboxMedia({ isOpen: true, url });
  }, []);

  // Send message to Database (Dengan Graceful Fallback jika kolom baru belum dimigrasi di Supabase)
  const sendMessageToDatabase = async (messageData) => {
    try {
      const { data, error } = await supabase
        .from('messages')
        .insert([messageData])
        .select();

      if (error) {
        // Fallback jika database belum menjalankan SQL migrasi channel/poll_data/is_best_answer
        if (error.message && (error.message.includes('channel') || error.message.includes('poll_data') || error.message.includes('is_best_answer'))) {
          const { channel: _Channel, is_best_answer: _IsBestAnswer, poll_data: _PollData, ...legacyData } = messageData;
          const retryRes = await supabase.from('messages').insert([legacyData]).select();
          if (retryRes.error) throw retryRes.error;
          return { data: retryRes.data[0], error: null };
        }
        throw error;
      }
      return { data: data[0], error: null };
    } catch (err) {
      return { data: null, error: err };
    }
  };

  // Handle Polling Creation
  const handleCreatePoll = useCallback(async (pollData) => {
    if (!user) return;
    try {
      const correlationId = `${user.id}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      const messageData = {
        user_id: user.id,
        username: user.username,
        content: `📊 **Jajak Pendapat**: ${pollData.question}`,
        role: user.role,
        channel: activeChannel,
        poll_data: pollData,
        correlation_id: correlationId,
        created_at: new Date().toISOString(),
        timestamp: Date.now(),
        status: 'sent'
      };

      setMessages(prev => [messageData, ...prev]);
      const { data: saved, error: pollError } = await sendMessageToDatabase(messageData);
      if (saved) {
        setMessages(prev => prev.map(m => m.correlation_id === correlationId ? saved : m));
      } else {
        // Gagal/ditolak moderasi AI: buang optimistic poll agar tidak jadi hantu.
        setMessages(prev => prev.filter(m => m.correlation_id !== correlationId));
        if (pollError) console.error('Polling gagal terkirim:', pollError.message || pollError);
      }
    } catch (err) {
      console.error('Failed to create poll message:', err);
    }
  }, [user, activeChannel]);

  // Handle Polling Vote (Atomik via RPC + optimistic update)
  const handleVotePoll = useCallback(async (pollId, optionId) => {
    if (!user || !isSupabaseConfigured || !supabase) return;
    const currentUserId = user.id || user.username;
    let targetMessageId = null;

    setMessages(prev => prev.map(msg => {
      if (msg.poll_data && (msg.poll_data.id === pollId || msg.id === pollId)) {
        const prevVoted = msg.poll_data.votedUsers?.[currentUserId];
        if (prevVoted === optionId) return msg;

        targetMessageId = msg.id;
        const updatedOptions = msg.poll_data.options.map(opt => {
          let votes = opt.votes || 0;
          if (opt.id === optionId) votes += 1;
          if (prevVoted && opt.id === prevVoted) votes = Math.max(0, votes - 1);
          return { ...opt, votes };
        });

        const updatedPoll = {
          ...msg.poll_data,
          options: updatedOptions,
          votedUsers: {
            ...(msg.poll_data.votedUsers || {}),
            [currentUserId]: optionId
          },
          totalVotes: updatedOptions.reduce((s, o) => s + o.votes, 0)
        };

        return { ...msg, poll_data: updatedPoll };
      }
      return msg;
    }));

    const resolvedId = targetMessageId || (typeof pollId === 'number' ? pollId : null);
    if (resolvedId) {
      try {
        const { data: rpcPoll, error: rpcError } = await supabase.rpc('vote_message_poll', {
          p_message_id: resolvedId,
          p_option_id: optionId
        });
        if (rpcError) throw rpcError;
        if (rpcPoll) {
          setMessages(prev => prev.map(m => (m.id === resolvedId ? { ...m, poll_data: rpcPoll } : m)));
        }
      } catch (err) {
        console.warn('Failed to vote poll:', err);
        setError('Gagal menyimpan voting polling.');
        fetchMessagesFromDatabase();
      }
    }
  }, [user, fetchMessagesFromDatabase]);

  // Handle Best Answer Toggle (Via RPC terotorisasi pemilik thread / staff)
  const handleToggleBestAnswer = useCallback(async (message) => {
    if (!user || !isSupabaseConfigured || !supabase) return;
    const newStatus = !message.is_best_answer;
    setMessages(prev => prev.map(m => m.id === message.id ? { ...m, is_best_answer: newStatus } : m));

    try {
      const { data: rpcStatus, error } = await supabase.rpc('toggle_best_answer', {
        p_message_id: message.id
      });
      if (error) throw error;
      if (typeof rpcStatus === 'boolean') {
        setMessages(prev => prev.map(m => m.id === message.id ? { ...m, is_best_answer: rpcStatus } : m));
      }
    } catch (err) {
      console.warn('Failed to toggle best answer:', err);
      setMessages(prev => prev.map(m => m.id === message.id ? { ...m, is_best_answer: message.is_best_answer } : m));
      setError('Gagal mengubah status Best Answer.');
    }
  }, [user]);

  // Handle Pin Toggle (staff only, via RPC; satu pin per channel di server)
  const handleTogglePin = useCallback(async (message) => {
    if (!user || !isSupabaseConfigured || !supabase) return;
    if (!['SUPER_ADMIN', 'ADMIN', 'MODERATOR'].includes(user.role)) return;
    // optimistic: pin baru melepas pin lama di channel sama (diselaraskan server via RPC)
    const newStatus = !message.is_pinned;
    setMessages(prev => prev.map(m => {
      if (m.id === message.id) return { ...m, is_pinned: newStatus };
      if (newStatus && m.is_pinned && (m.channel || 'umum') === (message.channel || 'umum')) return { ...m, is_pinned: false };
      return m;
    }));
    try {
      const { data: rpcStatus, error } = await supabase.rpc('toggle_pin_message', { p_message_id: message.id });
      if (error) {
        const isMissingRpc = error.code === 'PGRST202' || /toggle_pin_message|Could not find the function/i.test(error.message || '');
        if (!isMissingRpc) throw error;
        const { error: updateError } = await supabase.from('messages').update({ is_pinned: newStatus }).eq('id', message.id);
        if (updateError) throw updateError;
      } else if (typeof rpcStatus === 'boolean') {
        setMessages(prev => prev.map(m => m.id === message.id ? { ...m, is_pinned: rpcStatus } : m));
      }
      setSuccess(newStatus ? 'Pesan disematkan.' : 'Pin pesan dilepas.');
      setTimeout(() => setSuccess(''), 2500);
      fetchPinnedMessages(message.channel || 'umum');
    } catch (err) {
      console.warn('Failed to toggle pin:', err);
      setMessages(prev => prev.map(m => m.id === message.id ? { ...m, is_pinned: message.is_pinned } : m));
      setError('Gagal menyematkan pesan (khusus Moderator ke atas).');
    }
  }, [user]);

  // Pencarian server-side: cari di seluruh riwayat DB, bukan hanya 50 pesan termuat
  const handleServerSearch = useCallback(async ({ query, mediaOnly }) => {
    if (!isSupabaseConfigured || !supabase) return [];
    const q = (query || '').trim().replace(/[%_,()\\]/g, ' ').trim();
    let dbQuery = supabase.from('messages').select('*').order('timestamp', { ascending: false }).limit(30);
    if (q) dbQuery = dbQuery.or(`content.ilike.%${q}%,username.ilike.%${q}%`);
    if (mediaOnly) dbQuery = dbQuery.not('media_url', 'is', null);
    const { data, error } = await dbQuery;
    if (error) { console.warn('Server search failed:', error); return []; }
    return data || [];
  }, []);

  // Handle Jump to Message (dari hasil Pencarian; muat dari DB bila belum termuat)
  const handleJumpToMessage = async (messageId, knownMessage = null) => {
    let targetMsg = knownMessage || messages.find(m => m.id === messageId);
    // Pesan dari pencarian server/pin mungkin belum ada di state termuat:
    // sisipkan agar elemen target benar-benar ter-render sebelum scroll.
    if (targetMsg && !messages.some(m => m.id === targetMsg.id)) {
      setMessages(prev => prev.some(m => m.id === targetMsg.id) ? prev : [...prev, targetMsg]);
    }
    if (!targetMsg && isSupabaseConfigured && supabase) {
      const { data } = await supabase.from('messages').select('*').eq('id', messageId).maybeSingle();
      if (data) {
        targetMsg = data;
        setMessages(prev => prev.some(m => m.id === data.id) ? prev : [...prev, data]);
      }
    }
    if (targetMsg?.channel && targetMsg.channel !== activeChannel) {
      setActiveChannel(targetMsg.channel);
    }
    setHighlightedMessageId(messageId);
    setTimeout(() => {
      document.getElementById(`msg-${messageId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 250);
    setTimeout(() => setHighlightedMessageId(null), 3500);
  };

  // Siarkan fase proses AI ke semua anggota room (thinking → writing → done/error)
  const broadcastAiStatus = (phase, channel, replyToId, text = '') => {
    try {
      const sent = messageChannelRef.current?.send({
        type: 'broadcast',
        event: 'ai-status',
        payload: { id: user.id, username: user.username, channel, phase, replyToId: replyToId || null, text: String(text || '').slice(0, 3000), ts: Date.now() },
      });
      if (sent?.catch) sent.catch(() => {});
    } catch { /* channel belum siap — status lokal tetap tampil */ }
  };

  // Balasan AI hanya boleh dibuat untuk pesan sumber berusia < 10 menit
  // (diverifikasi edge function DAN RPC send_ai_reply di server). Cek di muka
  // di sini agar regenerate pesan lama / antrean yang menunggu lama tidak
  // membuang waktu generasi lalu tetap ditolak server di akhir.
  const AI_SOURCE_MAX_AGE_MS = 9 * 60 * 1000 + 30 * 1000; // 9,5 menit (margin dari batas server 10 menit)
  const isAiSourceStale = (source) => {
    if (!source) return false;
    const rawTime = source.created_at || source.timestamp;
    const ts = typeof rawTime === 'number' ? rawTime : Date.parse(rawTime || '');
    if (!Number.isFinite(ts)) return false;
    return Date.now() - ts > AI_SOURCE_MAX_AGE_MS;
  };
  const AI_SOURCE_STALE_MESSAGE = 'Pesan sumber sudah lebih dari 10 menit sehingga tidak bisa dibalas AI. Kirim pesan baru dengan menyebut @Saipul.';

  // Jalankan AI untuk satu pesan sumber: tampilkan proses + streaming ke pengirim,
  // siarkan fasenya ke anggota lain, lalu posting jawaban final lewat RPC.
  const executeAiReply = async (sourceMessage, queryText, history, aiOptions = {}) => {
    if (!user || !sourceMessage) return;
    const channel = sourceMessage.channel || activeChannel;
    const controller = new AbortController();
    aiAbortRef.current = controller;

    broadcastAiStatus('thinking', channel, sourceMessage.id);
    setAiStream({ sourceId: sourceMessage.id, channel, text: '', phase: 'thinking' });
    // Perbarui status fase thinking berkala agar tidak kedaluwarsa di layar anggota lain
    // bila token pertama datang lambat (>30 detik).
    const thinkingTimer = setInterval(() => broadcastAiStatus('thinking', channel, sourceMessage.id), 10000);

    let announcedWriting = false;
    try {
      if (isAiSourceStale(sourceMessage)) {
        broadcastAiStatus('error', channel, sourceMessage.id);
        setError(AI_SOURCE_STALE_MESSAGE);
        return;
      }
      const result = await generateAiRoomReplyStream(queryText, user.username, {
        history,
        signal: controller.signal,
        style: aiStyle,
        // Sesi server terpisah per akun + channel; konteks akun terbatas
        // (role & ringkasan aktivitas) agar jawaban adaptif tanpa membuka profil penuh.
        sessionId: `live-${user.id}-${channel}`,
        accountContext: `${user.roleName || user.role || 'USER'} di Live Discussion, ${user.messageCount || 0} pesan terkirim`,
        ...(aiOptions.regenerate ? { regenerate: true, previousAnswer: aiOptions.previousAnswer || null, regenNonce: aiOptions.regenNonce || Date.now() } : {}),
        // Khusus room: SaipulLM (tokenisasi BPE + generasi) menjadi jalur utama,
        // bukan sekadar fallback bila KB tidak yakin.
        llmPrimary: true,
        channel,
        edgeContext: { sourceId: sourceMessage.id, channel },
        onToken: (accumulated) => {
          if (controller.signal.aborted) return;
          if (!announcedWriting) {
            announcedWriting = true;
            clearInterval(thinkingTimer);
            broadcastAiStatus('writing', channel, sourceMessage.id, accumulated);
            aiLastBroadcastRef.current = Date.now();
          } else if (Date.now() - aiLastBroadcastRef.current >= 300) {
            // Teruskan teks terkomulasi (throttle 300ms) agar anggota lain
            // juga melihat jawaban mengalir, bukan hanya status fase.
            aiLastBroadcastRef.current = Date.now();
            broadcastAiStatus('writing', channel, sourceMessage.id, accumulated);
          }
          setAiStream({ sourceId: sourceMessage.id, channel, text: accumulated, phase: 'writing' });
        },
      });
      if (controller.signal.aborted) return;

      const fullText = String(result.text || '').trim().slice(0, 3000);
      if (!fullText) throw new Error('Jawaban AI kosong.');

      // Jalur Edge Function: balasan sudah ter-insert di server (service role).
      if (result.via === 'edge' && result.messageId) {
        const { data: botSaved } = await supabase.from('messages').select('*').eq('id', result.messageId).maybeSingle();
        if (botSaved) {
          setMessages(prev => (prev.some(m => m.id === botSaved.id) ? prev : [botSaved, ...prev]));
          if (Array.isArray(result.suggestions) && result.suggestions.length > 0) {
            setAiSuggestions({ forId: botSaved.id, items: result.suggestions });
          }
        }
        broadcastAiStatus('done', channel, sourceMessage.id);
        return;
      }

      const botReplyTo = {
        id: sourceMessage.id,
        username: sourceMessage.username || user.username,
        content: String(sourceMessage.content || '').substring(0, 50) + (String(sourceMessage.content || '').length > 50 ? '...' : ''),
      };
      const { data: botSaved, error: rpcError } = await supabase.rpc('send_ai_reply', {
        p_content: fullText,
        p_channel: channel,
        p_reply_to: botReplyTo,
        p_correlation_id: `saipul-${Date.now()}`,
        p_source: result.source || null,
        p_confidence: result.confidence !== null && result.confidence !== undefined && Number.isFinite(Number(result.confidence)) ? Number(result.confidence) : null,
        p_via: result.via || null,
      });
      if (rpcError) {
        broadcastAiStatus('error', channel, sourceMessage.id);
        const isMissingRpc = rpcError.code === 'PGRST202'
          || /send_ai_reply/i.test(rpcError.message || '')
          || /could not find the function/i.test(rpcError.message || '');
        setError(isMissingRpc
          ? 'AI belum aktif di server. Jalankan SQL Live Discussion terbaru.'
          : /terlalu lama/i.test(rpcError.message || '')
            ? AI_SOURCE_STALE_MESSAGE
            : `Saipul AI gagal mengirim balasan: ${rpcError.message || 'Terjadi kesalahan'}`);
        return;
      }
      if (botSaved) {
        setMessages(prev => (prev.some(m => m.id === botSaved.id) ? prev : [botSaved, ...prev]));
        if (Array.isArray(result.suggestions) && result.suggestions.length > 0) {
          setAiSuggestions({ forId: botSaved.id, items: result.suggestions });
        }
      }
      broadcastAiStatus('done', channel, sourceMessage.id);
    } catch (err) {
      if (controller.signal.aborted) return;
      console.warn('Saipul AI reply failed:', err);
      broadcastAiStatus('error', channel, sourceMessage.id);
      setError('Saipul AI gagal memproses pertanyaan Anda. Coba lagi.');
    } finally {
      clearInterval(thinkingTimer);
      setAiStream(prev => (prev && prev.sourceId === sourceMessage.id ? null : prev));
    }
  };

  // Antrean serial per klien: pemanggilan AI kedua MENUNGGU yang pertama
  // selesai alih-alih membatalkannya (sebelumnya panggilan baru meng-abort
  // yang sedang berjalan sehingga balasan pertama hilang).
  const handleStopAi = () => {
    aiEpochRef.current += 1;
    aiAbortRef.current?.abort();
    if (aiStream) broadcastAiStatus('error', aiStream.channel, aiStream.sourceId);
    setAiStream(null);
  };

  const runAiReply = (sourceMessage, queryText, history, aiOptions = {}) => {
    const epoch = aiEpochRef.current;
    const run = aiQueueRef.current.enqueue(() =>
      epoch === aiEpochRef.current ? executeAiReply(sourceMessage, queryText, history, aiOptions) : undefined
    );
    return run.then((result) => {
      if (result === null) {
        setError('Antrean AI penuh (maks. 3 proses bersamaan). Tunggu balasan sebelumnya selesai.');
      }
    });
  };

  const handleRegenerateAi = (botMessage) => {
    const sourceId = botMessage?.reply_to?.id;
    const source = messages.find(m => String(m.id) === String(sourceId));
    if (!source || !user || String(source.user_id) !== String(user.id)) return;
    // Pesan sumber lama (mis. regenerate dari riwayat) tidak akan diterima
    // server — tolak di muka dengan instruksi yang jelas, tanpa generasi.
    if (isAiSourceStale(source)) {
      setError(AI_SOURCE_STALE_MESSAGE);
      return;
    }
    // Rating lama melekat pada jawaban lama: kosongkan milik sendiri sekarang
    // (server juga menghapus semua feedback saat isi balasan berubah, SQL seksi 25).
    setAiFeedback(prev => {
      if (!prev[botMessage.id]) return prev;
      const next = { ...prev };
      delete next[botMessage.id];
      return next;
    });
    runAiReply(source, extractAiQuery(source.content) || source.content, buildAiHistory(messages, 10, source.channel || activeChannel), {
      regenerate: true,
      previousAnswer: botMessage.content || '',
      regenNonce: Date.now(),
    });
  };

  const pendingAiSuggestionRef = useRef(false);
  const handleAiSuggestionClick = (suggestion) => {
    setAiSuggestions(null);
    setNewMessage(`@Saipul ${suggestion}`);
    pendingAiSuggestionRef.current = true;
  };

  useEffect(() => {
    if (!pendingAiSuggestionRef.current) return;
    pendingAiSuggestionRef.current = false;
    handleSendMessage(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newMessage]);

  const handleAiFeedback = async (message, rating, meta = null) => {
    if (!user || !message?.id) return;
    const previous = aiFeedback[message.id] || 0;
    const nextRating = previous === rating ? 0 : rating;
    setAiFeedback(prev => ({ ...prev, [message.id]: nextRating }));

    if (!nextRating) {
      // Toggle-off harus benar-benar menghapus baris lama, bukan hanya tampilan.
      const { error } = await supabase.from('ai_message_feedback')
        .delete().eq('message_id', message.id).eq('user_id', user.id);
      if (error) {
        setAiFeedback(prev => ({ ...prev, [message.id]: previous }));
        setError('Gagal menghapus feedback AI. Coba lagi.');
      }
      return;
    }

    const payload = {
      message_id: message.id,
      user_id: user.id,
      rating: nextRating,
      reason_category: nextRating === -1 ? (meta?.category || null) : null,
      comment: nextRating === -1 ? (String(meta?.comment || '').trim().slice(0, 300) || null) : null,
      updated_at: new Date().toISOString(),
    };
    let { error } = await supabase
      .from('ai_message_feedback')
      .upsert(payload, { onConflict: 'message_id,user_id' });
    if (error && /reason_category|comment|updated_at|schema cache/i.test(error.message || '')) {
      // DB belum menjalankan SQL seksi 25: simpan bentuk lama.
      ({ error } = await supabase
        .from('ai_message_feedback')
        .upsert(
          { message_id: message.id, user_id: user.id, rating: nextRating },
          { onConflict: 'message_id,user_id' }
        ));
    }
    if (error) {
      setAiFeedback(prev => ({ ...prev, [message.id]: previous }));
      setError('Gagal menyimpan feedback AI. Fitur feedback mungkin belum aktif (jalankan SQL terbaru).');
    }
  };

  // Jembatan feedback -> laporan: downvote bisa dilanjutkan menjadi laporan
  // resmi terhadap balasan AI (masuk antrean moderator seperti laporan lain,
  // lengkap dengan snapshot isi balasan saat dilaporkan).
  const submitFeedbackReport = async (message, meta = null) => {
    if (!user || !message?.id) return;
    const feedbackToReportCategory = { WRONG: 'MISINFORMATION', RUDE: 'PROFANITY', IRRELEVANT: 'OTHER', TOO_SHORT: 'OTHER', TOO_LONG: 'OTHER', OTHER: 'OTHER' };
    const category = feedbackToReportCategory[meta?.category] || 'OTHER';
    const detail = String(meta?.comment || '').trim().slice(0, 500);
    let { error } = await supabase.from('reports').insert({
      message_id: message.id,
      reported_from: 'message',
      reporter_id: user.id,
      category,
      reason: `FEEDBACK_REPORT: ${detail || 'Balasan AI dinilai tidak membantu oleh pengguna'}`,
      snapshot_content: String(message.content || '').slice(0, 1000),
      snapshot_username: 'Saipul AI',
      snapshot_channel: message.channel || activeChannel,
    });
    if (error && /category|snapshot|reported_from|schema cache/i.test(error.message || '')) {
      ({ error } = await supabase.from('reports').insert({
        message_id: message.id,
        reporter_id: user.id,
        reason: `FEEDBACK_REPORT: ${detail || 'Balasan AI dinilai tidak membantu oleh pengguna'}`,
      }));
    }
    if (error) {
      if (error.code === '23505' || /unique|duplicate/i.test(error.message || '')) {
        setError('Balasan ini sudah pernah Anda laporkan dan masih menunggu tinjauan moderator.');
      } else {
        setError(`Gagal melaporkan balasan AI: ${error.message || 'Terjadi kesalahan.'}`);
      }
      return;
    }
    setSuccess('Balasan AI telah dilaporkan ke moderator. Terima kasih atas laporannya.');
    setTimeout(() => setSuccess(''), 3000);
  };

  // Muat feedback AI milik user untuk pesan bot yang termuat
  const aiBotIdsKey = React.useMemo(
    () => messages.filter(m => m.username === 'Saipul AI' && m.id).map(m => m.id).join(','),
    [messages]
  );
  useEffect(() => {
    if (!user?.id || !aiBotIdsKey || !isSupabaseConfigured || !supabase) return undefined;
    let active = true;
    supabase
      .from('ai_message_feedback')
      .select('message_id, rating')
      .eq('user_id', user.id)
      .in('message_id', aiBotIdsKey.split(',').filter(Boolean))
      .then(({ data, error }) => {
        if (!active || error || !Array.isArray(data)) return;
        const map = {};
        data.forEach(row => { map[row.message_id] = row.rating; });
        setAiFeedback(map);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [aiBotIdsKey, user?.id]);

  // Handle send message
  const handleSendMessage = async (e, mediaUrl = null) => {
    if (e) e.preventDefault();
    if ((!newMessage.trim() && !mediaUrl) || !user || sending) return false;

    // Maintenance Check (Admin Bypass level Logic)
    if (systemConfig.maintenance_mode && !['SUPER_ADMIN', 'ADMIN'].includes(user.role)) {
      setError('Sistem sedang dalam pemeliharaan (Maintenance Mode). Chat dinonaktifkan sementara.');
      return false;
    }

    // Rate limit (Frontend Cooldown - Sycned with DB 2s)
    if (Date.now() - lastSentRef.current < 2000) {
      setError('Tenang! Mohon tunggu 2 detik antar pesan.');
      return false;
    }

    // Check message limit (Dynamic)
    const limit = systemConfig.message_limits[user.role] || 5;
    if (user.messageCount >= limit) {
      setError(`Limit tercapai (${user.messageCount}/${limit}). Upgrade akun untuk mengirim lebih banyak pesan.`);
      return false;
    }

    // Moderation Checks
    if (user.muteUntil && new Date(user.muteUntil) > new Date()) {
      setError(`Muted: Anda sedang di-mute sampai ${new Date(user.muteUntil).toLocaleString()}.`);
      return false;
    }

    lastSentRef.current = Date.now();
    const messageContent = newMessage.trim();
    if (!messageContent && !mediaUrl) return false;
    
    setNewMessage('');
    setSending(true);
    setError('');
    setSuccess('');

    // 1. Profanity Filter (Premium Auto-Mod)
    if (containsProfanity(messageContent, systemConfig.profanity_words)) {
      setError('Pesan Anda mengandung kata-kata yang tidak diperbolehkan. Mohon jaga kesopanan.');
      setSending(false);
      return false;
    }

    const correlationId = `${user.id}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    try {
      const messageData = {
        user_id: user.id,
        username: user.username,
        content: messageContent,
        role: user.role,
        channel: activeChannel,
        reply_to: replyTo ? {
          id: replyTo.id || replyTo.timestamp,
          username: replyTo.username,
          content: replyTo.content.substring(0, 50) + (replyTo.content.length > 50 ? '...' : '')
        } : null,
        media_url: mediaUrl,
        correlation_id: correlationId,
        created_at: new Date().toISOString(),
        timestamp: new Date().getTime(),
        status: 'sending' 
      };

      // 1. Optimistic Update (Show message instantly)
      setMessages(prev => [messageData, ...prev.slice(0, 99)]);
      setReplyTo(null);
      setNewMessage('');
      playSendSound();

      // 2. Send to DB
      const { data: savedData, error: sendError } = await sendMessageToDatabase({
        ...messageData,
        status: 'sent' 
      });

      if (sendError) {
        // Rollback & Show Exact DB Error (Anti-Spam, Cooldown, etc)
        setMessages(prev => prev.filter(m => m.correlation_id !== correlationId));
        setNewMessage(messageContent);
        setError(sendError.message || 'Gagal mengirim pesan');
        throw sendError;
      }

      // Baris kosong tanpa error = pesan ditolak/dihapus moderasi otomatis AI
      // di server (RETURN NULL / DELETE pada trigger). Rollback optimistic
      // agar tidak tampil terkirim padahal tidak pernah masuk room.
      if (!savedData) {
        setMessages(prev => prev.filter(m => m.correlation_id !== correlationId));
        setNewMessage(messageContent);
        setError('Pesan ditolak oleh sistem moderasi otomatis Saipul AI (pelanggaran tercatat di akun Anda). Periksa halaman profil untuk detail dan pengajuan banding.');
        return false;
      }

      // 3. Update local state with real data
      setMessages(prev => prev.map(m => m.correlation_id === correlationId ? savedData : m));

      // 4. Update message count lokal (DB Trigger akan menghitung di backend)
      const newCount = user.messageCount + 1;
      setUser(prev => ({ ...prev, messageCount: newCount }));

      // Slowmode cooldown per role (role_permissions); server tetap 2 dtk untuk non-staff
      if (rolePerms.slowmodeSeconds > 0) {
        setCooldownSeconds(rolePerms.slowmodeSeconds);
      }

      // 5. Achievement Check: Handled by Backend DB Trigger
      if ([1, 10, 50, 100].includes(newCount)) {
        setTimeout(() => loadAchievements(user.id), 2000);
      }

      setSuccess('Pesan terkirim!');
      setTimeout(() => setSuccess(''), 3000);

      // 6. AI Saipul: proses + streaming terlihat (tanpa delay buatan),
      // konteks percakapan terakhir disertakan, dan bisa dimatikan per channel.
      if (isAiMentioned(messageContent)) {
        const channelCfg = liveChannels.find(c => c.id === activeChannel);
        if (user.aiDisabled) {
          setError('AI dinonaktifkan untuk akun Anda. Aktifkan kembali dari halaman profil bila ingin menggunakannya.');
        } else if (channelCfg?.aiEnabled !== false) {
          const sourceForAi = savedData || {
            id: correlationId,
            user_id: user.id,
            username: user.username,
            content: messageContent,
            channel: activeChannel,
          };
          runAiReply(sourceForAi, extractAiQuery(messageContent), buildAiHistory(messages, 10, activeChannel));
        }
      }

      messageInputRef.current?.focus();
      return true;
    } catch (err) {
      console.error('Error sending message:', err);
      // Jangan timpa pesan error spesifik dari DB (sudah di-set di atas)
      // dengan teks generik — penyebab aslinya jadi tak terlihat pengguna.
      setError((prev) => prev || 'Gagal mengirim pesan. Silakan coba lagi.');
      return false;
    } finally {
      setSending(false);
    }
  };

  // Balasan thread: insert dengan reply_to menunjuk pesan induk (channel mengikuti induk)
  const handleSendThreadReply = async (parent, content) => {
    if (!user || !isSupabaseConfigured || !supabase || !content?.trim()) return null;
    if (systemConfig.maintenance_mode && !['SUPER_ADMIN', 'ADMIN'].includes(user.role)) {
      setError('Sistem sedang dalam pemeliharaan (Maintenance Mode).');
      return null;
    }
    if (user.muteUntil && new Date(user.muteUntil) > new Date()) {
      setError('Akun Anda sedang di-mute.');
      return null;
    }
    const limit = systemConfig.message_limits[user.role] || 5;
    if (user.messageCount >= limit) {
      setError(`Limit tercapai (${user.messageCount}/${limit}).`);
      return null;
    }
    if (Date.now() - lastSentRef.current < 2000) {
      setError('Tenang! Mohon tunggu 2 detik antar pesan.');
      return null;
    }
    if (containsProfanity(content, systemConfig.profanity_words)) {
      setError('Pesan Anda mengandung kata-kata yang tidak diperbolehkan.');
      return null;
    }
    lastSentRef.current = Date.now();
    const correlationId = `${user.id}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const channel = parent.channel || activeChannel;
    const optimistic = {
      user_id: user.id,
      username: user.username,
      content: content.trim(),
      role: user.role,
      channel,
      reply_to: {
        id: parent.id,
        username: parent.username,
        content: String(parent.content || '').substring(0, 50) + (String(parent.content || '').length > 50 ? '...' : ''),
      },
      media_url: null,
      correlation_id: correlationId,
      created_at: new Date().toISOString(),
      timestamp: Date.now(),
      status: 'sending',
    };
    setMessages(prev => [optimistic, ...prev]);
    const { data: savedData, error: sendError } = await sendMessageToDatabase({ ...optimistic, status: 'sent' });
    if (sendError) {
      setMessages(prev => prev.filter(m => m.correlation_id !== correlationId));
      setError(sendError.message || 'Gagal mengirim balasan thread.');
      return null;
    }
    if (!savedData) {
      // Ditolak/dihapus moderasi otomatis AI di server (tanpa error transport).
      setMessages(prev => prev.filter(m => m.correlation_id !== correlationId));
      setError('Balasan ditolak oleh sistem moderasi otomatis Saipul AI (pelanggaran tercatat di akun Anda).');
      return null;
    }
    const saved = savedData;
    setMessages(prev => prev.map(m => m.correlation_id === correlationId ? saved : m));
    setUser(prev => (prev ? { ...prev, messageCount: (prev.messageCount || 0) + 1 } : prev));
    playSendSound();
    return saved;
  };

  // Voice note dari perekam ChatInputArea: upload lalu kirim sebagai pesan media
  const handleVoiceUpload = async (blob) => {
    if (!user || !isSupabaseConfigured || !supabase || !blob) return false;
    const ext = (blob.type.split('/')[1] || 'webm').split(';')[0].replace(/[^a-z0-9]/g, '') || 'webm';
    const filePath = `${user.id}/voice-${Date.now()}.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from('live_discussion_media')
      .upload(filePath, blob, { contentType: blob.type || 'audio/webm' });
    if (uploadError) {
      setError('Gagal mengunggah voice note.');
      return false;
    }
    const { data } = supabase.storage.from('live_discussion_media').getPublicUrl(filePath);
    const sent = await handleSendMessage(null, data.publicUrl);
    if (!sent) {
      await supabase.storage.from('live_discussion_media').remove([filePath]).catch(() => {});
      return false;
    }
    return true;
  };

  // Tandai pesan channel aktif sebagai terbaca (sekali per posisi pesan terbaru)
  const lastMarkedReadKeyRef = useRef('');
  useEffect(() => {
    if (!user?.id || !isSupabaseConfigured || !supabase) return undefined;
    const visibleIds = messages
      .filter(m => (m.channel || 'umum') === activeChannel && String(m.user_id) !== String(user.id) && m.id && !String(m.id).startsWith('temp-'))
      .slice(0, 50)
      .map(m => m.id);
    if (visibleIds.length === 0) return undefined;
    const key = `${activeChannel}:${visibleIds[0]}:${visibleIds.length}`;
    if (lastMarkedReadKeyRef.current === key) return undefined;
    lastMarkedReadKeyRef.current = key;
    const timer = setTimeout(async () => {
      await supabase
        .from('message_reads')
        .upsert(
          visibleIds.map(id => ({ message_id: id, user_id: user.id })),
          { onConflict: 'message_id,user_id', ignoreDuplicates: true }
        );
    }, 800);
    return () => clearTimeout(timer);
  }, [messages, activeChannel, user?.id]);

  // Hitung pembaca untuk pesan sendiri + langganan realtime message_reads
  const ownMessageIdsKey = React.useMemo(
    () => messages.filter(m => user && String(m.user_id) === String(user.id) && m.id && !String(m.id).startsWith('temp-')).map(m => m.id).join(','),
    [messages, user]
  );
  useEffect(() => {
    if (!ownMessageIdsKey || !isSupabaseConfigured || !supabase) return undefined;
    let active = true;
    (async () => {
      const ids = ownMessageIdsKey.split(',').filter(Boolean);
      const { data, error } = await supabase
        .from('message_reads')
        .select('message_id,user_id')
        .in('message_id', ids)
        .limit(1000);
      if (!active || error || !Array.isArray(data)) return;
      const counts = {};
      data.forEach(row => {
        counts[row.message_id] = (counts[row.message_id] || 0) + 1;
      });
      setReadCounts(counts);
    })();
    return () => { active = false; };
  }, [ownMessageIdsKey, readTick]);

  useEffect(() => {
    if (!user?.id || !isSupabaseConfigured || !supabase) return undefined;
    const channel = supabase
      .channel(`live-message-reads-${user.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'message_reads' }, () => {
        setReadTick(t => t + 1);
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user?.id]);

  // Muat daftar blokir & bookmark milik user login
  useEffect(() => {
    if (!user?.id || !isSupabaseConfigured || !supabase) return undefined;
    let active = true;
    (async () => {
      const [{ data: blocks }, { data: savedRows }] = await Promise.all([
        supabase.from('user_blocks').select('blocked_id').eq('blocker_id', user.id),
        supabase.from('saved_messages').select('message_id').eq('user_id', user.id).limit(500),
      ]);
      if (!active) return;
      if (Array.isArray(blocks)) setBlockedUserIds(blocks.map((b) => String(b.blocked_id)));
      if (Array.isArray(savedRows)) setSavedMessageIds(savedRows.map((s) => String(s.message_id)));
    })();
    return () => { active = false; };
  }, [user?.id]);

  const handleToggleSave = useCallback(async (message) => {
    if (!user || !message?.id) return;
    const isSaved = savedMessageIds.includes(String(message.id));
    setSavedMessageIds((prev) => isSaved ? prev.filter((id) => id !== String(message.id)) : [...prev, String(message.id)]);
    if (isSaved) {
      const { error } = await supabase.from('saved_messages').delete().eq('user_id', user.id).eq('message_id', message.id);
      if (error) setSavedMessageIds((prev) => [...prev, String(message.id)]);
    } else {
      const { error } = await supabase.from('saved_messages').insert({ user_id: user.id, message_id: message.id });
      if (error) setSavedMessageIds((prev) => prev.filter((id) => id !== String(message.id)));
    }
  }, [user, savedMessageIds]);

  const handleBlockUser = async (targetUser) => {
    const targetId = targetUser?.id;
    if (!user || !targetId || String(targetId) === String(user.id)) return;
    const targetName = targetUser.nama || targetUser.username || 'pengguna ini';
    if (!window.confirm(`Blokir ${targetName}? Pesan mereka disembunyikan dari ruang diskusi Anda.`)) return;
    const { error } = await supabase.from('user_blocks').insert({ blocker_id: user.id, blocked_id: targetId });
    if (error) {
      setError('Gagal memblokir pengguna. Jalankan SQL terbaru bila fitur ini belum aktif.');
      return;
    }
    setBlockedUserIds((prev) => [...prev, String(targetId)]);
    setShowProfileModal(false);
    setSuccess(`${targetName} diblokir.`);
    setTimeout(() => setSuccess(''), 2500);
  };

  const handleWarnUser = async (message) => {
    if (!user || !message?.user_id) return;
    const reason = window.prompt('Alasan peringatan untuk penulis pesan ini:');
    if (!reason?.trim()) return;
    const { error } = await supabase.from('moderation_warnings').insert({
      target_id: message.user_id,
      moderator_id: user.id,
      reason: reason.trim().slice(0, 300),
    });
    if (error) {
      setError('Gagal mencatat peringatan. Fitur warn staff mungkin belum aktif (jalankan SQL terbaru).');
      return;
    }
    setSuccess('Peringatan tercatat untuk pengguna tersebut.');
    setTimeout(() => setSuccess(''), 2500);
  };

  const handleTimeoutUser = async (message) => {
    if (!user || !message?.user_id) return;
    const minutesInput = window.prompt('Mute penulis pesan ini berapa menit? (10 / 60 / 1440)', '60');
    const minutes = parseInt(minutesInput, 10);
    if (!minutes || minutes <= 0) return;
    const reason = window.prompt('Alasan mute:') || 'Pelanggaran aturan diskusi';
    const until = new Date(Date.now() + minutes * 60 * 1000).toISOString();
    const { error } = await supabase
      .from('users')
      .update({ mute_until: until, mute_reason: reason.slice(0, 300) })
      .eq('id', message.user_id);
    if (error) {
      setError('Gagal menerapkan mute: ' + error.message);
      return;
    }
    await supabase.from('audit_logs').insert({
      admin_id: user.id,
      target_id: message.user_id,
      action: 'MUTE_TIMEOUT',
      reason: reason.slice(0, 300),
      metadata: { minutes },
    }).then(() => {}, () => {});
    setSuccess(`Pengguna di-mute ${minutes} menit.`);
    setTimeout(() => setSuccess(''), 2500);
  };

  const handleScheduleMessage = async (content, sendAtIso) => {
    const text = String(content || '').trim();
    if (!user || !text || !sendAtIso) return false;
    if (containsProfanity(text, systemConfig.profanity_words)) {
      setError('Pesan Anda mengandung kata-kata yang tidak diperbolehkan.');
      return false;
    }
    const sendAt = new Date(sendAtIso);
    if (Number.isNaN(sendAt.getTime()) || sendAt.getTime() <= Date.now()) {
      setError('Waktu jadwal harus di masa depan.');
      return false;
    }
    const { error } = await supabase.from('scheduled_messages').insert({
      user_id: user.id,
      channel: activeChannel,
      content: text,
      send_at: sendAt.toISOString(),
    });
    if (error) {
      setError('Gagal menjadwalkan pesan. Fitur scheduled mungkin belum aktif (jalankan SQL terbaru).');
      return false;
    }
    setNewMessage('');
    setSuccess(`Pesan dijadwalkan ${sendAt.toLocaleString('id-ID')}.`);
    setTimeout(() => setSuccess(''), 3000);
    return true;
  };

  const handleBroadcastAnnouncement = async () => {
    if (!user || !['SUPER_ADMIN', 'ADMIN'].includes(user.role)) return;
    const text = window.prompt('Isi pengumuman untuk room ini:');
    if (!text?.trim()) return;
    const correlationId = `${user.id}-${Date.now()}-announce`;
    const messageData = {
      user_id: user.id,
      username: user.username,
      content: `📢 Pengumuman: ${text.trim().slice(0, 500)}`,
      role: user.role,
      channel: activeChannel,
      correlation_id: correlationId,
      created_at: new Date().toISOString(),
      timestamp: Date.now(),
      status: 'sent',
    };
    setMessages(prev => [messageData, ...prev]);
    const { data: saved, error } = await sendMessageToDatabase(messageData);
    if (error) {
      setMessages(prev => prev.filter(m => m.correlation_id !== correlationId));
      setError('Gagal mengirim pengumuman.');
      return;
    }
    if (saved) setMessages(prev => prev.map(m => m.correlation_id === correlationId ? saved : m));
    setSuccess('Pengumuman terkirim ke room.');
    setTimeout(() => setSuccess(''), 2500);
  };

  // Draft composer tersinkron per channel (hanya teks utama, bukan edit/reply)
  const prevChannelForDraftRef = useRef(activeChannel);
  useEffect(() => {
    if (!user?.id || !isSupabaseConfigured || !supabase) return undefined;
    if (prevChannelForDraftRef.current === activeChannel) return undefined;
    prevChannelForDraftRef.current = activeChannel;
    let active = true;
    supabase
      .from('user_drafts')
      .select('content')
      .eq('user_id', user.id)
      .eq('channel', activeChannel)
      .maybeSingle()
      .then(({ data }) => {
        if (active) setNewMessage(data?.content || '');
      })
      .catch(() => {});
    return () => { active = false; };
  }, [activeChannel, user?.id]);

  useEffect(() => {
    if (!user?.id || !isSupabaseConfigured || !supabase) return undefined;
    if (editingMessage || replyTo) return undefined;
    const timer = setTimeout(async () => {
      await supabase
        .from('user_drafts')
        .upsert(
          { user_id: user.id, channel: activeChannel, content: newMessage, updated_at: new Date().toISOString() },
          { onConflict: 'user_id,channel' }
        );
    }, 800);
    return () => clearTimeout(timer);
  }, [newMessage, activeChannel, user?.id, editingMessage, replyTo]);

  // Handle logout/login
  const handleAuthAction = async () => {
    if (user) {
      try {
        await supabase.auth.signOut();
      } catch (err) {
        console.warn('SignOut error:', err);
      }
      localStorage.removeItem('local_user');
      clearDiscussionRoomData();
      setUser(null);
      navigate('/Live-Discussion/login');
    } else {
      navigate('/Live-Discussion/login');
    }
  };

  // Navigate to dashboard (for admins and moderators)
  const goToDashboard = () => {
    if (user && ['SUPER_ADMIN', 'ADMIN', 'MODERATOR'].includes(user.role)) {
      navigate('/Live-Discussion/dashboard');
    }
  };

  // Format timestamp (Memoized)
  const formatTime = useCallback((timestamp) => {
    if (!timestamp) return 'Baru saja';
    const date = new Date(typeof timestamp === 'string' && /^\d+$/.test(timestamp) ? Number(timestamp) : timestamp);
    if (isNaN(date.getTime())) return 'Baru saja';
    const now = new Date();
    const diff = now - date;
    const seconds = Math.floor(diff / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) {
      return date.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
      });
    } else if (hours > 0) {
      return `${hours} jam lalu`;
    } else if (minutes > 0) {
      return `${minutes} menit lalu`;
    } else if (seconds > 10) {
      return `${seconds} detik lalu`;
    } else {
      return 'Baru saja';
    }
  }, []);

  // Get role badge
  const getRoleBadge = (role) => {
    const roleConfig = USER_ROLES[role] || USER_ROLES.USER;
    return (
      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-bold bg-gradient-to-r ${roleConfig.color} text-white`}>
        {roleConfig.badge} {roleConfig.name}
      </span>
    );
  };

  // Handle Profile Save
  const handleSaveProfile = async (formData) => {
    if (!user) return false;
    // Target profil yang sedang diedit (bisa member lain bila dibuka admin dari
    // sidebar). Sebelumnya selalu menulis ke baris admin sendiri.
    const targetId = profileData?.id || user.id;
    const isOwnProfile = String(targetId) === String(user.id);
    if (!isOwnProfile && !['SUPER_ADMIN', 'ADMIN'].includes(user.role)) return false;
    try {
      let avatarUrl = formData.avatarUrl || (isOwnProfile ? user.avatarUrl : profileData?.avatar_url || profileData?.avatarUrl) || null;
      if (formData.avatarFile) {
        const compressed = await compressImageToWebP(formData.avatarFile, 256, 256, 0.82);
        const ext = (compressed.name.split('.').pop() || 'webp').toLowerCase().replace(/[^a-z0-9]/g, '') || 'webp';
        // Folder storage wajib milik pengunggah (RLS), isi profil target boleh milik admin.
        const avatarPath = `${user.id}/avatar-${Date.now()}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from('live_discussion_media')
          .upload(avatarPath, compressed, { contentType: compressed.type || 'image/webp', upsert: true });
        if (uploadError) throw uploadError;
        avatarUrl = supabase.storage.from('live_discussion_media').getPublicUrl(avatarPath).data.publicUrl;
      }

      const actorCanStyle = ['PREMIUM', 'MODERATOR', 'ADMIN', 'SUPER_ADMIN'].includes(user.role);
      const nameStyleValue = actorCanStyle
        ? (formData.nameStyle || '')
        : (isOwnProfile ? (user.nameStyle || '') : (profileData?.name_style || profileData?.nameStyle || ''));

      const { error } = await supabase
        .from('users')
        .update({
          nama: formData.nama,
          bio: formData.bio,
          custom_status: formData.customStatus || '',
          name_style: nameStyleValue,
          avatar_url: avatarUrl
        })
        .eq('id', targetId);

      if (error) {
        if (error.code === '23505') {
          alert('Nama ini sudah digunakan oleh pengguna lain. Silakan pilih nama lain.');
        } else {
          throw error;
        }
        return false;
      }
      
      // Update local state hanya bila yang diubah profil sendiri
      if (isOwnProfile) {
        setUser(prev => ({ ...prev, username: formData.nama, bio: formData.bio, customStatus: formData.customStatus || '', nameStyle: nameStyleValue, avatarUrl }));
      }
      setAllProfiles(prev => prev.map(p => String(p.id) === String(targetId) ? { ...p, nama: formData.nama, username: formData.nama, bio: formData.bio, custom_status: formData.customStatus || '', name_style: nameStyleValue, avatar_url: avatarUrl } : p));
      alert('Profil berhasil diperbarui!');
      return true;
    } catch (err) {
      console.error('Error updating profile:', err);
      alert('Gagal memperbarui profil: ' + err.message);
      return false;
    }
  };

  const openProfileEditor = (targetUser = user) => {
    setProfileData(targetUser);
    setEditForm({
      nama: targetUser.username || targetUser.nama || '',
      bio: targetUser.bio || '',
      customStatus: targetUser.customStatus || targetUser.custom_status || '',
      nameStyle: targetUser.nameStyle || targetUser.name_style || '',
      avatarUrl: targetUser.avatarUrl || targetUser.avatar_url || null,
      avatarFile: null
    });
    setShowProfileModal(true);
  };

  const fetchAllProfiles = async () => {
    if (!isSupabaseConfigured || !supabase) return;
    try {
      // Gunakan RPC get_public_profiles agar tetap menghormati privasi email di RLS users
      let { data, error } = await supabase
        .rpc('get_public_profiles')
        .order('nama', { ascending: true });

      if (error) {
        const res = await supabase
          .from('profiles')
          .select('*')
          .order('nama', { ascending: true });
        data = res.data;
      }

      const mapped = (data || []).map(u => ({
        ...u,
        username: u.nama || 'Member'
      }));
      setAllProfiles(mapped);
    } catch (err) {
      console.error('Error fetching all profiles:', err);
    }
  };

  const fetchMentions = async (userId) => {
    try {
      const { data, error } = await supabase
        .from('mentions')
        .select('*, message:messages(content, username)')
        .eq('target_id', userId)
        .eq('is_read', false)
        .order('created_at', { ascending: false });

      if (error) throw error;
      
      const formatted = data.map(m => ({
        fromUser: m.message.username,
        messagePreview: m.message.content,
        time: new Date(m.created_at).toLocaleTimeString(),
        timestamp: new Date(m.created_at).getTime()
      }));
      
      setMentions(formatted);
      setUnreadMentions(formatted.length);
    } catch (err) {
      console.error('Error fetching mentions:', err);
    }
  };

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

  const submitReportMessage = async () => {
    if (!user || !reportTarget || reportBusy) return;
    setReportBusy(true);
    const detail = reportDetail.trim().slice(0, 500);
    const payload = {
      message_id: reportTarget.id,
      reported_from: 'message',
      reporter_id: user.id,
      category: reportCategory,
      reason: detail || 'MANUAL_REPORT',
      // Snapshot isi asli saat dilaporkan: pesan yang kemudian diedit/dihapus
      // tetap bisa ditinjau moderator apa adanya.
      snapshot_content: String(reportTarget.content || '').slice(0, 1000),
      snapshot_username: reportTarget.username || null,
      snapshot_channel: reportTarget.channel || activeChannel,
    };
    try {
      let { error } = await supabase.from('reports').insert(payload);
      if (error && /category|snapshot|reported_from|schema cache/i.test(error.message || '')) {
        // DB belum menjalankan SQL seksi 21/24: jatuh ke bentuk laporan lama.
        ({ error } = await supabase.from('reports').insert({
          message_id: reportTarget.id,
          reporter_id: user.id,
          reason: detail || 'MANUAL_REPORT',
        }));
      }
      if (error) {
        if (error.code === '23505' || /unique|duplicate/i.test(error.message || '')) {
          setError('Pesan ini sudah pernah Anda laporkan dan masih menunggu tinjauan moderator.');
        } else if (/tidak dapat melaporkan|terlalu banyak laporan/i.test(error.message || '')) {
          setError(error.message);
        } else {
          throw error;
        }
        return;
      }
      setReportTarget(null);
      setReportDetail('');
      setSuccess('Pesan telah dilaporkan ke moderator.');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      console.error('Error reporting message:', err);
      setError('Gagal melaporkan pesan.');
    } finally {
      setReportBusy(false);
    }
  };

  const handleReportMessage = (message) => {
    if (!user || !message) return;
    setReportTarget(message);
    setReportCategory('OTHER');
    setReportDetail('');
  };
  
  const handleSumbitAppeal = async () => {
    if (!appealReason.trim() || !user) return;
    setIsSubmittingAppeal(true);
    try {
      const { error } = await supabase
        .from('appeals')
        .insert({
          user_id: user.id,
          reason: appealReason.trim()
        });
        
      if (error) throw error;
      setSuccess('Banding berhasil dikirim. Mohon tunggu evaluasi Moderator.');
      setShowAppealModal(false);
      setAppealReason('');
    } catch (err) {
      console.error('Error submitting appeal:', err);
      setError('Gagal mengirim banding. Coba lagi nanti.');
    } finally {
      setIsSubmittingAppeal(false);
    }
  };

  // Reactions Logic
  const fetchReactionsForMessages = async (messageIds) => {
    if (!messageIds.length) return;
    try {
      const { data, error } = await supabase
        .from('reactions')
        .select('*')
        .in('message_id', messageIds);

      if (error) throw error;
      
      const grouped = data.reduce((acc, curr) => {
        acc[curr.message_id] = acc[curr.message_id] || [];
        acc[curr.message_id].push(curr);
        return acc;
      }, {});
      
      setReactions(prev => ({ ...prev, ...grouped }));
    } catch (err) {
      console.error('Error fetching reactions:', err);
    }
  };

  const toggleReaction = useCallback(async (messageId, emoji) => {
    if (!user) return;
    
    const existing = (reactions[messageId] || []).find(
      r => r.emoji === emoji && (r.user_id === user.id || r.user_id === user.username)
    );

    // Optimistic Update: Instant feedback without waiting for network
    setReactions(prev => {
      const current = prev[messageId] || [];
      if (existing) {
        return {
          ...prev,
          [messageId]: current.filter(r => !(r.emoji === emoji && (r.user_id === user.id || r.user_id === user.username)))
        };
      } else {
        const optimisticReaction = {
          id: `temp-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
          message_id: messageId,
          user_id: user.id,
          emoji
        };
        return {
          ...prev,
          [messageId]: [...current, optimisticReaction]
        };
      }
    });

    try {
      if (existing) {
        if (existing.id && !String(existing.id).startsWith('temp-')) {
          const { error } = await supabase.from('reactions').delete().eq('id', existing.id);
          if (error) throw error;
        } else {
          const { error } = await supabase.from('reactions').delete().match({ message_id: messageId, user_id: user.id, emoji });
          if (error) throw error;
        }
      } else {
        const { data, error } = await supabase
          .from('reactions')
          .insert({
            message_id: messageId,
            user_id: user.id,
            emoji: emoji
          })
          .select()
          .maybeSingle();

        if (error) throw error;
        if (data) {
          setReactions(prev => {
            const current = prev[messageId] || [];
            return {
              ...prev,
              [messageId]: current.map(r => (r.emoji === emoji && r.user_id === user.id ? data : r))
            };
          });
        }
      }
    } catch (err) {
      console.error('Error toggling reaction:', err);
      fetchReactionsForMessages([messageId]);
    }
  }, [user, reactions]);

  // Media Upload Logic: gambar dikompres WebP; video/audio/PDF/teks apa adanya
  const handleFileSelect = async (e) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile || !user) return;

    const isImage = rawFile.type.startsWith('image/');
    const isVideo = rawFile.type.startsWith('video/');
    const isAudio = rawFile.type.startsWith('audio/');
    const isDoc = ['application/pdf', 'text/plain', 'text/markdown'].includes(rawFile.type)
      || /\.(pdf|txt|md)$/i.test(rawFile.name);
    if (!isImage && !isVideo && !isAudio && !isDoc) {
      setError('Format file tidak didukung. Gunakan gambar, video, audio, PDF, atau teks.');
      return;
    }
    const uploadLimits = rolePerms.maxUploadMB || { image: 15, video: 25, doc: 10 };
    const maxBytes = (isVideo || isAudio)
      ? uploadLimits.video * 1024 * 1024
      : (isDoc ? uploadLimits.doc * 1024 * 1024 : uploadLimits.image * 1024 * 1024);
    if (rawFile.size > maxBytes) {
      setError(`Ukuran file melebihi ${Math.round(maxBytes / 1024 / 1024)} MB.`);
      return;
    }

    setUploadingMedia(true);
    try {
      const file = isImage ? await compressImageToWebP(rawFile) : rawFile;
      const fileExt = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
      const fileName = `${Date.now()}-${Math.random().toString(36).substr(2, 6)}.${fileExt}`;
      const filePath = `${user.id}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('live_discussion_media')
        .upload(filePath, file, { contentType: file.type || rawFile.type });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage
        .from('live_discussion_media')
        .getPublicUrl(filePath);

      const sent = await handleSendMessage(null, data.publicUrl);
      if (!sent) {
        // Gagal kirim (kuota/cooldown/moderasi): bersihkan file yatim di storage.
        await supabase.storage.from('live_discussion_media').remove([filePath]).catch(() => {});
        return;
      }
      setSuccess(isImage ? 'Gambar teroptimasi berhasil diunggah!' : 'File berhasil diunggah!');
    } catch (err) {
      console.error('Error uploading file:', err);
      setError('Gagal mengunggah file.');
    } finally {
      setUploadingMedia(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
        fileInputRef.current.accept = 'image/*,video/*,audio/*,.pdf,.txt,.md';
      }
    }
  };

  // Delete message with optimistic removal
  const handleDeleteMessage = useCallback(async (message) => {
    if (!isSupabaseConfigured || !supabase) return;
    const messageId = typeof message === 'object' ? message.id : message;
    if (!window.confirm('Yakin ingin menghapus pesan ini?')) return;
    
    // Optimistic deletion
    setMessages(prev => prev.filter(m => m.id !== messageId));

    try {
      // 1. If has media, delete from storage
      if (typeof message === 'object' && message.media_url) {
        try {
          const rawPath = message.media_url.split('/public/live_discussion_media/')[1]?.split('?')[0];
          if (rawPath) {
            await supabase.storage.from('live_discussion_media').remove([decodeURIComponent(rawPath)]);
          }
        } catch (storageErr) {
          console.warn('Could not cleanup storage asset:', storageErr);
        }
      }

      // 2. Delete from DB
      const { error } = await supabase.from('messages').delete().eq('id', messageId);
      if (error) throw error;
      setSuccess('Pesan berhasil dihapus');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      console.error('Error deleting message:', err);
      setError('Gagal menghapus pesan.');
      fetchMessagesFromDatabase();
    }
  }, [fetchMessagesFromDatabase]);

  // Start edit message
  const startEditMessage = useCallback((message) => {
    setEditingMessage(message);
    setNewMessage(message.content);
    messageInputRef.current?.focus();
  }, []);

  // Save edited message
  const handleSaveEdit = async () => {
    if (!newMessage.trim() || !editingMessage) return;

    if (containsProfanity(newMessage.trim(), systemConfig.profanity_words)) {
      setError('Pesan Anda mengandung kata-kata yang tidak diperbolehkan. Mohon jaga kesopanan.');
      return;
    }

    setSending(true);
    try {
      const { data: updatedRows, error } = await supabase
        .from('messages')
        .update({ content: newMessage.trim(), is_edited: true })
        .eq('id', editingMessage.id)
        .select('id');

      if (error) throw error;
      // Baris kosong tanpa error = edit dibatalkan moderasi otomatis AI
      // (trigger BEFORE UPDATE mengembalikan NULL). Biarkan editor tetap
      // terbuka agar pengguna bisa memperbaiki teksnya.
      if (!updatedRows || updatedRows.length === 0) {
        setError('Edit ditolak oleh sistem moderasi otomatis Saipul AI (pelanggaran tercatat di akun Anda). Perbaiki teksnya lalu coba lagi.');
        return;
      }
      setSuccess('Pesan diperbarui');
      setEditingMessage(null);
      setNewMessage('');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      console.error('Error updating message:', err);
      setError('Gagal mengedit pesan.');
    } finally {
      setSending(false);
    }
  };

  const cancelEdit = useCallback(() => {
    setEditingMessage(null);
    setNewMessage('');
  }, []);

  // Copy message content
  const copyToClipboard = useCallback((text) => {
    navigator.clipboard.writeText(text);
    setSuccess('Teks disalin!');
    setTimeout(() => setSuccess(''), 2000);
  }, []);

  // Loading state
  if (loading) {
    return (
      <div className={`live-shell theme-${theme} h-[100dvh] bg-[var(--theme-bg)] text-[var(--theme-text)] flex items-center justify-center p-4`}>
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-2 border-[var(--theme-border)] border-t-[var(--theme-accent)] rounded-full animate-spin mx-auto" />
          <p className="text-sm font-medium text-[var(--theme-text-muted)]">
            Memuat ruang diskusi...
          </p>
        </div>
      </div>
    );
  }

  // Punishment Screen (Banned User)
  if (user && user.banReason) {
    return (
      <div className={`live-shell theme-${theme} min-h-[100dvh] bg-[var(--theme-bg)] text-[var(--theme-text)] flex items-center justify-center p-4 sm:p-6`}>
        <div className="max-w-md w-full bg-[var(--theme-surface)] border border-[var(--theme-border)] p-6 sm:p-8 rounded-2xl text-center shadow-sm">
          <div className="w-14 h-14 bg-[var(--theme-danger-soft)] text-[var(--theme-danger)] rounded-2xl flex items-center justify-center mx-auto mb-5">
            <Lock className="w-7 h-7" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-bold text-[var(--theme-text)] mb-1.5">Akses Akun Dibatasi</h1>
          <p className="text-sm text-[var(--theme-text-muted)] mb-5">
            Akun Anda saat ini tidak dapat mengirim atau membaca diskusi.
          </p>

          <div className="bg-[var(--theme-surface-elevated)] p-4 rounded-xl border border-[var(--theme-border)] mb-6 text-left">
            <span className="text-xs font-semibold text-[var(--theme-text-muted)] block mb-1">
              Alasan pembatasan:
            </span>
            <p className="text-sm text-[var(--theme-text)] leading-relaxed">
              "{user.banReason || 'Pelanggaran standar komunitas.'}"
            </p>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => setShowAppealModal(true)}
              className="w-full min-h-[44px] bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-white rounded-xl font-semibold text-sm transition-colors"
            >
              Ajukan Banding
            </button>
            <button
              type="button"
              onClick={handleAuthAction}
              className="w-full min-h-[44px] bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] hover:bg-[var(--theme-surface-hover)] text-[var(--theme-text)] rounded-xl font-semibold text-sm transition-colors"
            >
              Keluar dari Akun
            </button>
          </div>
        </div>

        <AppealModal
          showAppealModal={showAppealModal}
          setShowAppealModal={setShowAppealModal}
          appealReason={appealReason}
          setAppealReason={setAppealReason}
          handleSumbitAppeal={handleSumbitAppeal}
          isSubmittingAppeal={isSubmittingAppeal}
        />
      </div>
    );
  }

  const isAdminOrMod = user && ['SUPER_ADMIN', 'ADMIN', 'MODERATOR'].includes(user.role);
  const onlineCount = Object.keys(onlineUsers).length;

  return (
    <div className={`live-shell theme-${theme} h-[100dvh] w-full bg-[var(--theme-bg)] text-[var(--theme-text)] overflow-hidden flex font-sans`}>
      <SEO
        title="Live Discussion"
        description="Ruang diskusi real-time, polling komunitas, dan obrolan interaktif bersama SaipulAI."
        keywords="Live Discussion, Forum, Chat Komunitas, SaipulAI"
        canonicalPath="/Live-Discussion"
        noindex={true}
      />

      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-[var(--theme-border)] bg-[var(--theme-surface)]">
        {/* Brand Header */}
        <div className="h-16 px-4 border-b border-[var(--theme-border)] flex items-center gap-3 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-[var(--theme-accent)] text-white flex items-center justify-center shrink-0">
            <MessageCircle className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-[var(--theme-text)] truncate leading-tight">
              Live Discussion
            </p>
            <p className="text-xs text-[var(--theme-text-muted)] flex items-center gap-1.5 mt-0.5 leading-tight">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  connectionStatus === 'online' ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
                aria-hidden="true"
              />
              {onlineCount} anggota online
            </p>
          </div>
        </div>

        {/* Navigation Groups */}
        <div className="flex-1 overflow-y-auto p-3 space-y-6 custom-scrollbar">
          <div>
            <p className="px-2.5 mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--theme-text-muted)]">
              Channel
            </p>
            <nav aria-label="Channel diskusi" className="space-y-1">
              {visibleChannels.map((ch) => {
                const Icon = ch.icon;
                const isActive = activeChannel === ch.id;
                const count = channelCounts[ch.id] || 0;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setActiveChannel(ch.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`w-full min-h-[40px] px-2.5 rounded-xl flex items-center justify-between text-sm transition-colors ${
                      isActive
                        ? 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] font-semibold'
                        : 'text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface-hover)] hover:text-[var(--theme-text)] font-medium'
                    }`}
                    title={ch.desc}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{ch.name}</span>
                      {ch.locked && <Lock className="w-3.5 h-3.5 shrink-0 text-red-400" aria-label="Channel dikunci" />}
                      {ch.visibility === 'premium' && <span className="text-[9px] font-black px-1 py-0.5 rounded bg-amber-500/20 text-amber-500 shrink-0">PRO</span>}
                      {ch.visibility === 'staff' && <span className="text-[9px] font-black px-1 py-0.5 rounded bg-red-500/20 text-red-400 shrink-0">STAFF</span>}
                    </span>
                    {count > 0 && (
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[11px] font-semibold leading-none ${
                          isActive
                            ? 'bg-[var(--theme-accent)]/20 text-[var(--theme-accent-text)]'
                            : 'bg-[var(--theme-surface-elevated)] text-[var(--theme-text-muted)]'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            {isChannelAdmin && (
              <div className="mt-2 space-y-1">
                <button
                  type="button"
                  onClick={async () => {
                    const name = window.prompt('Nama channel baru:');
                    if (name?.trim()) await handleCreateChannel(name.trim());
                  }}
                  className="w-full min-h-[36px] px-2.5 rounded-xl flex items-center gap-2.5 text-xs font-semibold border border-dashed border-[var(--theme-border)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] transition-colors"
                >
                  <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Buat channel</span>
                </button>
                <button
                  type="button"
                  onClick={handleToggleChannelLock}
                  className="w-full min-h-[36px] px-2.5 rounded-xl flex items-center gap-2.5 text-xs font-semibold text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] transition-colors"
                >
                  <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{liveChannels.find(c => c.id === activeChannel)?.locked ? 'Buka kunci channel aktif' : 'Kunci channel aktif'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSetChannelSlowmode}
                  className="w-full min-h-[36px] px-2.5 rounded-xl flex items-center gap-2.5 text-xs font-semibold text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] transition-colors"
                >
                  <span className="w-4 text-center shrink-0" aria-hidden="true">⏱</span>
                  <span>Slowmode: {liveChannels.find(c => c.id === activeChannel)?.slowmodeSeconds || 0}d</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateChannelSettings(activeChannel, { aiEnabled: liveChannels.find(c => c.id === activeChannel)?.aiEnabled === false })}
                  className="w-full min-h-[36px] px-2.5 rounded-xl flex items-center gap-2.5 text-xs font-semibold text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] transition-colors"
                >
                  <Sparkles className="w-4 h-4 shrink-0 text-purple-400" aria-hidden="true" />
                  <span>AI channel: {liveChannels.find(c => c.id === activeChannel)?.aiEnabled === false ? 'Nonaktif' : 'Aktif'}</span>
                </button>
                {isActiveChannelCustom && (
                  <button
                    type="button"
                    onClick={() => handleDeleteChannel(activeChannel)}
                    className="w-full min-h-[36px] px-2.5 rounded-xl flex items-center gap-2.5 text-xs font-semibold text-[var(--theme-danger)] hover:bg-[var(--theme-danger-soft)] transition-colors"
                  >
                    <X className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Hapus channel aktif</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <div>
            <p className="px-2.5 mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--theme-text-muted)]">
              Fitur
            </p>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setShowSummarizerModal(true)}
                className="w-full min-h-[40px] px-2.5 rounded-xl flex items-center gap-2.5 text-sm font-medium text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface-hover)] hover:text-[var(--theme-text)] transition-colors"
              >
                <Sparkles className="w-4 h-4 shrink-0 text-[var(--theme-accent-text)]" aria-hidden="true" />
                <span>Rangkum AI</span>
              </button>
              <button
                type="button"
                onClick={() => setShowLeaderboardModal(true)}
                className="w-full min-h-[40px] px-2.5 rounded-xl flex items-center gap-2.5 text-sm font-medium text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface-hover)] hover:text-[var(--theme-text)] transition-colors"
              >
                <Trophy className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Papan Peringkat</span>
              </button>
              {user && (
                <button
                  type="button"
                  onClick={() => setShowSavedModal(true)}
                  className="w-full min-h-[40px] px-2.5 rounded-xl flex items-center gap-2.5 text-sm font-medium text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface-hover)] hover:text-[var(--theme-text)] transition-colors"
                >
                  <Bookmark className="w-4 h-4 shrink-0 text-[var(--theme-accent-text)]" aria-hidden="true" />
                  <span>Pesan Tersimpan</span>
                </button>
              )}
              {isChannelAdmin && (
                <button
                  type="button"
                  onClick={handleBroadcastAnnouncement}
                  className="w-full min-h-[40px] px-2.5 rounded-xl flex items-center gap-2.5 text-sm font-medium text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface-hover)] hover:text-[var(--theme-text)] transition-colors"
                >
                  <Megaphone className="w-4 h-4 shrink-0 text-[var(--theme-accent-text)]" aria-hidden="true" />
                  <span>Broadcast Pengumuman</span>
                </button>
              )}
              {user && (
                <label className="flex items-center gap-2.5 px-2.5 min-h-[40px] text-sm font-medium text-[var(--theme-text-muted)]">
                  <Sparkles className="w-4 h-4 shrink-0 text-purple-400" aria-hidden="true" />
                  <span className="shrink-0">Gaya AI</span>
                  <select
                    value={aiStyle}
                    onChange={(e) => setAiStyle(e.target.value)}
                    aria-label="Gaya respon AI"
                    className="flex-1 min-w-0 px-2 py-1.5 rounded-lg bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] text-xs text-[var(--theme-text)] focus:outline-none focus:border-purple-400/50"
                  >
                    <option value="friendly">Ramah</option>
                    <option value="concise">Ringkas</option>
                    <option value="elaborate">Detail</option>
                    <option value="formal">Formal</option>
                    <option value="technical">Teknis</option>
                    <option value="step-by-step">Langkah demi langkah</option>
                  </select>
                </label>
              )}
              {user && (
                <button
                  type="button"
                  onClick={() => setShowPollModal(true)}
                  className="w-full min-h-[40px] px-2.5 rounded-xl flex items-center gap-2.5 text-sm font-medium text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface-hover)] hover:text-[var(--theme-text)] transition-colors"
                >
                  <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Buat Polling</span>
                </button>
              )}
              {isAdminOrMod && (
                <button
                  type="button"
                  onClick={goToDashboard}
                  className="w-full min-h-[40px] px-2.5 rounded-xl flex items-center gap-2.5 text-sm font-semibold text-[var(--theme-accent-text)] hover:bg-[var(--theme-accent-soft)] transition-colors"
                >
                  <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Dashboard Admin</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Sponsor house-ads: slot terpisah berlabel jelas, tidak pernah
            tampil sebagai pesan bot SaipulAI di ruang diskusi. */}
        <div className="px-3 pt-3 shrink-0">
          <AdSlot placement="live-sidebar" />
        </div>

        {/* Bottom Preferences + User Card */}
        <div className="p-3 border-t border-[var(--theme-border)] space-y-2.5 shrink-0 bg-[var(--theme-surface-elevated)]">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setTheme((prev) =>
                  prev === 'default' ? 'light' : prev === 'light' ? 'dark' : 'default'
                )
              }
              className="flex-1 h-9 px-2.5 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs font-medium text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] flex items-center justify-center gap-1.5 transition-colors"
              title="Ganti tema tampilan"
            >
              {theme === 'default' ? (
                <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
              ) : theme === 'dark' ? (
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span className="capitalize">{theme === 'default' ? 'Default' : theme === 'dark' ? 'Gelap' : 'Terang'}</span>
            </button>
            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundEnabled ? 'Matikan suara notifikasi' : 'Aktifkan suara notifikasi'}
              className="w-9 h-9 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] flex items-center justify-center transition-colors shrink-0"
              title={soundEnabled ? 'Suara aktif' : 'Suara senyap'}
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-[var(--theme-accent-text)]" aria-hidden="true" />
              ) : (
                <VolumeX className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {user ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('/Live-Discussion/profile')}
                className="flex-1 min-w-0 flex items-center gap-2.5 p-1.5 -m-1 rounded-xl hover:bg-[var(--theme-surface-hover)] text-left transition-colors cursor-pointer"
                title="Buka halaman profil"
                aria-label="Buka halaman profil saya"
              >
                {user.avatarUrl ? (
                  <img src={user.avatarUrl} alt="" className="w-9 h-9 rounded-xl object-cover shrink-0" />
                ) : (
                  <div className="w-9 h-9 rounded-xl bg-[var(--theme-accent)] text-white font-bold text-sm flex items-center justify-center shrink-0">
                    {user.username?.[0]?.toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--theme-text)] truncate leading-tight">
                    {user.username}
                  </p>
                  <p className="text-[11px] text-[var(--theme-text-muted)] truncate leading-tight mt-0.5">
                    {user.roleName || user.role}
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={handleAuthAction}
                aria-label="Keluar dari akun"
                className="w-9 h-9 rounded-lg text-[var(--theme-text-muted)] hover:text-[var(--theme-danger)] hover:bg-[var(--theme-danger-soft)] flex items-center justify-center transition-colors shrink-0"
                title="Keluar"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleAuthAction}
              className="w-full min-h-[40px] rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <UserCircle className="w-4 h-4" aria-hidden="true" />
              <span>Masuk</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        <ChatHeader
          connectionStatus={connectionStatus}
          onlineUsers={onlineUsers}
          user={user}
          getRoleBadge={getRoleBadge}
          theme={theme}
          setTheme={setTheme}
          setShowMembers={setShowMembers}
          unreadMentions={unreadMentions}
          setShowNotifications={setShowNotifications}
          setUnreadMentions={setUnreadMentions}
          goToDashboard={goToDashboard}
          goToProfile={() => navigate('/Live-Discussion/profile')}
          openProfileEditor={openProfileEditor}
          handleAuthAction={handleAuthAction}
          onOpenSearch={() => setShowSearchModal(true)}
          onOpenLeaderboard={() => setShowLeaderboardModal(true)}
          onOpenSummarizer={() => setShowSummarizerModal(true)}
          onOpenPollModal={() => setShowPollModal(true)}
          soundEnabled={soundEnabled}
          onToggleSound={toggleSound}
          activeChannel={activeChannel}
          onSelectChannel={setActiveChannel}
          channelCounts={channelCounts}
          channels={visibleChannels}
        />

        {/* Mobile/Tablet Channel Strip */}
        <ChannelBar
          activeChannel={activeChannel}
          onSelectChannel={setActiveChannel}
          channelCounts={channelCounts}
          channels={visibleChannels}
          canCreateChannel={isChannelAdmin || roleLevel >= 3}
          onCreateChannel={handleCreateChannel}
        />

        <main className="flex-1 min-h-0 flex flex-col relative overflow-hidden">
          {/* Toast Alerts */}
          <div className="fixed top-20 right-4 z-[60] flex flex-col gap-2 max-w-xs pointer-events-none">
            <AnimatePresence>
              {success && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="pointer-events-auto px-4 py-3 bg-[var(--theme-surface)] border border-emerald-500/30 rounded-xl shadow-lg flex items-center gap-2.5"
                >
                  <CheckCircle className="w-4 h-4 text-[var(--theme-success)] shrink-0" aria-hidden="true" />
                  <span className="text-xs font-medium text-[var(--theme-text)]">{success}</span>
                </motion.div>
              )}
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="pointer-events-auto px-4 py-3 bg-[var(--theme-surface)] border border-red-500/30 rounded-xl shadow-lg flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <AlertCircle className="w-4 h-4 text-[var(--theme-danger)] shrink-0" aria-hidden="true" />
                    <span className="text-xs font-medium text-[var(--theme-text)]">{error}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setError('')}
                    aria-label="Tutup"
                    className="text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] p-0.5"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Pinned strip (satu pin aktif per channel) */}
          {(() => {
            const pinned = pinnedMessages.length > 0 ? pinnedMessages : filteredChannelMessages.filter(m => m.is_pinned);
            if (pinned.length === 0) return null;
            const p = pinned[pinned.length - 1];
            return (
              <button
                type="button"
                onClick={() => handleJumpToMessage(p.id, p)}
                className="shrink-0 flex items-center gap-2 px-3 sm:px-6 py-2 border-b border-[var(--theme-border)] bg-[var(--theme-accent-soft)] text-left hover:opacity-90"
              >
                <Pin className="w-3.5 h-3.5 shrink-0 text-[var(--theme-accent-text)]" aria-hidden="true" />
                <span className="text-xs font-semibold text-[var(--theme-accent-text)] shrink-0">Disematkan</span>
                <span className="text-xs text-[var(--theme-text-muted)] truncate">
                  <strong className="text-[var(--theme-text)]">{p.username}:</strong> {p.content || (p.media_url ? 'Lampiran' : '')}
                </span>
              </button>
            );
          })()}

          {/* Scrollable Message Stream */}
          <div
            ref={messagesContainerRef}
            onScroll={handleScroll}
            className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-4 sm:py-6 custom-scrollbar"
            style={{ overflowAnchor: 'auto', WebkitOverflowScrolling: 'touch' }}
          >
            <div className="max-w-4xl mx-auto flex flex-col justify-start gap-3 sm:gap-4 min-h-full">
              {messages.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center py-16 text-center">
                  <div className="w-14 h-14 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] flex items-center justify-center mb-4 text-[var(--theme-accent-text)]">
                    <MessageCircle className="w-7 h-7" aria-hidden="true" />
                  </div>
                  <p className="text-base font-semibold text-[var(--theme-text)]">
                    Belum ada diskusi
                  </p>
                  <p className="text-sm text-[var(--theme-text-muted)] mt-1">
                    Jadilah yang pertama memulai percakapan di sini.
                  </p>
                </div>
              ) : (
                <AnimatePresence initial={false}>
                  {Object.values(typingUsers).length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="flex justify-start"
                    >
                      <div className="bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-xl px-3.5 py-2 inline-flex items-center gap-2.5 text-xs text-[var(--theme-text-muted)]">
                        <span className="flex gap-1" aria-hidden="true">
                          <span className="w-1.5 h-1.5 bg-[var(--theme-accent)] rounded-full animate-bounce" />
                          <span
                            className="w-1.5 h-1.5 bg-[var(--theme-accent)] rounded-full animate-bounce"
                            style={{ animationDelay: '120ms' }}
                          />
                          <span
                            className="w-1.5 h-1.5 bg-[var(--theme-accent)] rounded-full animate-bounce"
                            style={{ animationDelay: '240ms' }}
                          />
                        </span>
                        <span>
                          {Object.values(typingUsers).length === 1
                            ? `${Object.values(typingUsers)[0].username} sedang mengetik...`
                            : `${Object.values(typingUsers).length} orang sedang mengetik...`}
                        </span>
                      </div>
                    </motion.div>
                  )}

                  {Object.values(aiStatusByUser)
                    .filter((s) => s.channel === activeChannel && Date.now() - (s.ts || 0) < 30000)
                    .map((s) => (
                      <motion.div key={`ai-status-${s.id}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex justify-start">
                        {s.text ? (
                          <div role="status" aria-live="polite" className="max-w-[85%] sm:max-w-[75%] rounded-2xl rounded-tl-sm border border-purple-500/30 bg-[var(--theme-surface)] px-3.5 py-2.5 sm:px-4 sm:py-3 shadow-sm">
                            <p className="text-xs font-semibold text-purple-400 flex items-center gap-1.5">
                              <Sparkles className="w-3.5 h-3.5 animate-pulse" aria-hidden="true" />
                              Saipul AI
                              <span className="font-medium text-[var(--theme-text-muted)]">· sedang menulis untuk @{s.username}…</span>
                            </p>
                            <p className="text-sm leading-relaxed break-words whitespace-pre-wrap mt-1">
                              {s.text}
                              <span className="inline-block w-1.5 h-3.5 ml-0.5 bg-purple-400 animate-pulse align-text-bottom" aria-hidden="true" />
                            </p>
                          </div>
                        ) : (
                          <div role="status" aria-live="polite" className="bg-[var(--theme-surface)] border border-purple-500/25 rounded-xl px-3.5 py-2 inline-flex items-center gap-2.5 text-xs text-[var(--theme-text-muted)]">
                            <Sparkles className="w-3.5 h-3.5 text-purple-400 animate-pulse shrink-0" aria-hidden="true" />
                            <span>
                              Saipul AI sedang {s.phase === 'writing' ? 'menulis balasan' : 'memproses pertanyaan'} untuk @{s.username}…
                            </span>
                          </div>
                        )}
                      </motion.div>
                    ))}

                  {aiStream && aiStream.channel === activeChannel && (
                    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex justify-start" role="status" aria-live="polite">
                      <div className="max-w-[85%] sm:max-w-[75%] rounded-2xl rounded-tl-sm border border-purple-500/30 bg-[var(--theme-surface)] px-3.5 py-2.5 sm:px-4 sm:py-3 shadow-sm">
                        <p className="text-xs font-semibold text-purple-400 flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 animate-pulse" aria-hidden="true" />
                          Saipul AI
                          <span className="font-medium text-[var(--theme-text-muted)]">
                            {aiStream.phase === 'writing' ? '· sedang menulis…' : '· sedang memproses…'}
                          </span>
                        </p>
                        <button
                          type="button"
                          onClick={handleStopAi}
                          className="mt-1.5 mb-1 inline-flex items-center gap-1 text-[11px] font-bold text-red-400 hover:text-red-300"
                        >
                          <X className="w-3 h-3" aria-hidden="true" /> Berhenti
                        </button>
                        {aiStream.text ? (
                          <p className="text-sm leading-relaxed break-words whitespace-pre-wrap mt-1">
                            {aiStream.text}
                            <span className="inline-block w-1.5 h-3.5 ml-0.5 bg-purple-400 animate-pulse align-text-bottom" aria-hidden="true" />
                          </p>
                        ) : (
                          <span className="flex gap-1 mt-2" aria-label="Saipul AI sedang memproses">
                            <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce" />
                            <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce" style={{ animationDelay: '120ms' }} />
                            <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce" style={{ animationDelay: '240ms' }} />
                          </span>
                        )}
                      </div>
                    </motion.div>
                  )}

                  {filteredChannelMessages.length === 0 && (
                    <div className="flex-1 flex flex-col items-center justify-center py-16 text-center">
                      <div className="w-12 h-12 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] flex items-center justify-center mb-3 text-[var(--theme-accent-text)]">
                        <MessageCircle className="w-6 h-6" aria-hidden="true" />
                      </div>
                      <h2 className="text-base font-semibold text-[var(--theme-text)]">
                        Belum ada pesan di #{activeChannel}
                      </h2>
                      <p className="text-sm text-[var(--theme-text-muted)] max-w-sm mt-1">
                        Kirim pesan, potongan kode, atau pertanyaan pertama Anda di channel ini.
                      </p>
                    </div>
                  )}

                  {displayMessages.map(({ message, index, currentDate, showDateDivider }) => {
                    const isOwnMessage = Boolean(
                      user &&
                        ((message.user_id &&
                          user.id &&
                          String(message.user_id) === String(user.id)) ||
                          (message.username &&
                            (message.username === user.username ||
                              message.username === user.nama)))
                    );
                    const alignRight = isOwnMessage;
                    const replyData = message.reply_to || null;

                    return (
                      <MessageItem
                        key={message.id || message.correlation_id || message.timestamp || index}
                        message={message}
                        index={index}
                        showDateDivider={showDateDivider}
                        currentDate={currentDate}
                        isOwnMessage={isOwnMessage}
                        alignRight={alignRight}
                        replyData={replyData}
                        user={user}
                        userRoles={USER_ROLES}
                        reactions={reactions[message.id]}
                        activeReactionPicker={activeReactionPicker}
                        isHighlighted={highlightedMessageId === message.id}
                        onReply={handleReply}
                        onStartEdit={startEditMessage}
                        onDelete={handleDeleteMessage}
                        onCopy={copyToClipboard}
                        onReport={handleReportMessage}
                        onToggleBestAnswer={handleToggleBestAnswer}
                        onTogglePin={handleTogglePin}
                        replyCount={replyCountsByParentId[String(message.id)] || 0}
                        onOpenThread={user ? setThreadParent : undefined}
                        readCount={readCounts[message.id] || 0}
                        onViewEditHistory={setEditHistoryMessage}
                        isSaved={savedMessageIds.includes(String(message.id))}
                        onToggleSave={handleToggleSave}
                        onWarnUser={handleWarnUser}
                        onTimeoutUser={handleTimeoutUser}
                        authorNameStyle={profilesById.get(String(message.user_id))?.name_style || (isOwnMessage ? user.nameStyle : '')}
                        aiFeedback={aiFeedback[message.id] || 0}
                        onAiFeedback={handleAiFeedback}
                        onReportFeedback={submitFeedbackReport}
                        onRegenerateAi={handleRegenerateAi}
                        canRegenerateAi={message.username === 'Saipul AI' && String(message.reply_to?.username) === String(user?.username)}
                        aiSuggestions={aiSuggestions?.forId === message.id ? aiSuggestions.items : []}
                        onAiSuggestionClick={handleAiSuggestionClick}
                        authorAvatarUrl={profilesById.get(String(message.user_id))?.avatar_url || (isOwnMessage ? user.avatarUrl : null)}
                        authorCustomStatus={profilesById.get(String(message.user_id))?.custom_status || (isOwnMessage ? user.customStatus : '')}
                        onToggleReaction={toggleReaction}
                        onSetActiveReactionPicker={setActiveReactionPicker}
                        onVotePoll={handleVotePoll}
                        onOpenLightbox={handleOpenLightbox}
                        formatTime={formatTime}
                      />
                    );
                  })}
                </AnimatePresence>
              )}
              <div ref={messagesEndRef} />
            </div>
          </div>

          {/* Bottom Composer / Guest Bar */}
          <div className="border-t border-[var(--theme-border)] bg-[var(--theme-surface)] px-3 sm:px-6 py-2.5 sm:py-3.5 relative shrink-0">
            <AnimatePresence>
              {showScrollToBottom && (
                <motion.button
                  type="button"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  onClick={scrollToBottom}
                  aria-label="Gulir ke pesan terbaru"
                  className="absolute -top-12 right-4 sm:right-6 h-10 px-3.5 bg-[var(--theme-surface)] border border-[var(--theme-border-strong)] rounded-full text-[var(--theme-text)] text-xs font-semibold shadow-lg hover:bg-[var(--theme-surface-hover)] flex items-center gap-1.5 z-20"
                >
                  <ArrowDown className="w-4 h-4 text-[var(--theme-accent-text)]" aria-hidden="true" />
                  <span className="hidden sm:inline">Pesan terbaru</span>
                </motion.button>
              )}
            </AnimatePresence>

            {user ? (
              <ChatInputArea
                user={user}
                systemConfig={systemConfig}
                replyTo={replyTo}
                editingMessage={editingMessage}
                cancelEdit={cancelEdit}
                cancelReply={cancelReply}
                handleSaveEdit={handleSaveEdit}
                handleSendMessage={handleSendMessage}
                newMessage={newMessage}
                setNewMessage={setNewMessage}
                handleTyping={handleTyping}
                fileInputRef={fileInputRef}
                uploadingMedia={uploadingMedia}
                handleFileSelect={handleFileSelect}
                showEmojiPicker={showEmojiPicker}
                setShowEmojiPicker={setShowEmojiPicker}
                emojiPickerRef={emojiPickerRef}
                handleEmojiClick={handleEmojiClick}
                theme={theme}
                sending={sending}
                error={error}
                setError={setError}
                cooldownSeconds={cooldownSeconds}
                onOpenPollModal={rolePerms.canCreatePoll ? () => setShowPollModal(true) : undefined}
                onSendVoice={handleVoiceUpload}
                voiceMaxSeconds={rolePerms.voiceMaxSeconds}
                onScheduleMessage={handleScheduleMessage}
                canUseStickers={roleLevel >= 3}
              />
            ) : (
              <GuestCTA />
            )}
          </div>
        </main>
      </div>

      {/* Profile Modal */}
      <AnimatePresence>
        {showProfileModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[var(--theme-overlay)]"
            role="dialog"
            aria-modal="true"
            aria-label="Edit profil"
          >
            <motion.div
              initial={{ scale: 0.96, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.96, y: 12 }}
              className="bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-2xl w-full max-w-xl p-5 sm:p-7 shadow-2xl relative max-h-[90dvh] overflow-y-auto"
            >
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                aria-label="Tutup modal profil"
                className="absolute top-4 right-4 w-9 h-9 flex items-center justify-center text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] rounded-lg hover:bg-[var(--theme-surface-hover)] transition-colors"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>

              <ProfileEditor
                profile={profileData}
                currentUser={user}
                isEditing={isEditingProfile}
                setIsEditing={setIsEditingProfile}
                editForm={editForm}
                setEditForm={setEditForm}
                onSave={handleSaveProfile}
                loading={sending}
                onDirectMessage={
                  profileData && user && String(profileData.id) !== String(user.id)
                    ? () => {
                        setDmTarget(profileData);
                        setShowProfileModal(false);
                      }
                    : undefined
                }
                onOpenProfilePage={
                  profileData
                    ? () => {
                        const isSelf = user && String(profileData.id) === String(user.id);
                        setShowProfileModal(false);
                        if (isSelf) {
                          navigate('/Live-Discussion/profile');
                        } else {
                          // Pakai id (UUID) sebagai identifier publik: email tidak
                          // boleh masuk URL, nama bisa duplikat/ambigu.
                          navigate(
                            profileData.id
                              ? `/Live-Discussion/profile/${encodeURIComponent(profileData.id)}`
                              : '/Live-Discussion/profile'
                          );
                        }
                      }
                    : undefined
                }
                onBlockUser={
                  profileData && user && String(profileData.id) !== String(user.id)
                    ? handleBlockUser
                    : undefined
                }
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Member Sidebar */}
      <MemberSidebar
        isOpen={showMembers}
        onClose={() => setShowMembers(false)}
        onlineUsers={Object.values(onlineUsers)}
        allProfiles={allProfiles}
        messages={messages}
        currentUser={user}
        onSelectMember={(targetMember) => {
          openProfileEditor(targetMember);
          setShowMembers(false);
        }}
        onDirectMessage={(targetMember) => {
          setDmTarget(targetMember);
          setShowMembers(false);
        }}
        onSelectMessage={(targetMsg) => {
          handleReply(targetMsg);
          setShowMembers(false);
        }}
      />

      {/* Report Message Modal */}
      <AnimatePresence>
        {reportTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[var(--theme-overlay)]"
            role="dialog"
            aria-modal="true"
            aria-label="Laporkan pesan"
            onClick={() => !reportBusy && setReportTarget(null)}
          >
            <motion.div
              initial={{ scale: 0.96, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.96, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-2xl p-5 space-y-4"
            >
              <div>
                <h3 className="text-sm font-bold text-[var(--theme-text)]">Laporkan pesan</h3>
                <p className="text-xs text-[var(--theme-text-muted)] mt-1">
                  Laporan dikirim ke moderator beserta salinan isi pesan saat ini di #{reportTarget.channel || activeChannel}.
                </p>
              </div>
              <div className="max-h-28 overflow-y-auto rounded-xl bg-[var(--theme-surface-hover)]/60 border border-[var(--theme-border)] p-3 text-xs text-[var(--theme-text-muted)] whitespace-pre-line break-words">
                <span className="font-bold text-[var(--theme-text)]">@{reportTarget.username}</span>: {String(reportTarget.content || '')}
              </div>
              <label className="block text-xs font-semibold text-[var(--theme-text)]">
                Kategori
                <select
                  value={reportCategory}
                  onChange={(e) => setReportCategory(e.target.value)}
                  className="mt-1.5 w-full min-h-[44px] px-3 rounded-xl bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] text-sm focus:outline-none focus:border-[var(--theme-accent)]"
                  aria-label="Kategori laporan"
                >
                  {REPORT_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-semibold text-[var(--theme-text)]">
                Keterangan tambahan (opsional)
                <textarea
                  value={reportDetail}
                  onChange={(e) => setReportDetail(e.target.value)}
                  rows={3}
                  maxLength={500}
                  placeholder="Contoh: pesan ini berisi nomor HP saya…"
                  className="mt-1.5 w-full p-3 rounded-xl bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] text-sm resize-none focus:outline-none focus:border-[var(--theme-accent)]"
                />
              </label>
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setReportTarget(null)}
                  disabled={reportBusy}
                  className="px-4 py-2.5 min-h-[44px] rounded-xl text-xs font-bold bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] text-[var(--theme-text-muted)] disabled:opacity-40 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={submitReportMessage}
                  disabled={reportBusy}
                  className="px-5 py-2.5 min-h-[44px] rounded-xl text-xs font-bold bg-amber-500 text-black disabled:opacity-40 cursor-pointer"
                >
                  {reportBusy ? 'Melaporkan…' : 'Kirim Laporan'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Notification Modal */}
      <AnimatePresence>
        {showNotifications && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[var(--theme-overlay)]"
            role="dialog"
            aria-modal="true"
            aria-label="Pusat notifikasi"
          >
            <motion.div
              initial={{ scale: 0.96, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.96, y: 12 }}
              className="bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-2xl w-full max-w-lg p-5 sm:p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-4 border-b border-[var(--theme-border)] mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] rounded-xl flex items-center justify-center">
                    <Bell className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-[var(--theme-text)]">Notifikasi</h2>
                    <p className="text-xs text-[var(--theme-text-muted)]">
                      {mentions.length} mention terbaru
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNotifications(false)}
                  aria-label="Tutup notifikasi"
                  className="w-9 h-9 flex items-center justify-center hover:bg-[var(--theme-surface-hover)] rounded-lg text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              <div className="max-h-[340px] overflow-y-auto space-y-2.5 custom-scrollbar">
                {mentions.length === 0 ? (
                  <div className="text-center py-10">
                    <Bell className="w-10 h-10 mx-auto text-[var(--theme-text-muted)] opacity-40 mb-2.5" aria-hidden="true" />
                    <p className="text-sm font-semibold text-[var(--theme-text)]">
                      Belum ada notifikasi baru
                    </p>
                    <p className="text-xs text-[var(--theme-text-muted)] mt-1">
                      Mention dengan @nama akan muncul di sini.
                    </p>
                  </div>
                ) : (
                  mentions.map((mention, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] flex items-start justify-between gap-3"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-[var(--theme-text)]">
                          <span className="text-[var(--theme-accent-text)]">@{mention.fromUser}</span> menyebut Anda
                        </p>
                        <p className="text-xs text-[var(--theme-text-muted)] mt-1 line-clamp-2">
                          "{mention.messagePreview}"
                        </p>
                        <span className="text-[11px] text-[var(--theme-text-muted)] mt-1.5 block">
                          {mention.time}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setMentions((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Hapus notifikasi"
                        className="text-[var(--theme-text-muted)] hover:text-[var(--theme-danger)] p-1"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              {mentions.length > 0 && (
                <div className="mt-4 pt-3 border-t border-[var(--theme-border)] flex justify-end">
                  <button
                    type="button"
                    onClick={() => setMentions([])}
                    className="px-3.5 py-2 text-xs font-semibold text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] rounded-lg transition-colors"
                  >
                    Hapus semua
                  </button>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <MentionNotifications
        mentions={mentions}
        onDismiss={(idx) => setMentions((prev) => prev.filter((_, i) => i !== idx))}
      />

      <MessageSearchModal
        isOpen={showSearchModal}
        onClose={() => setShowSearchModal(false)}
        messages={messages}
        onJumpToMessage={handleJumpToMessage}
        onServerSearch={handleServerSearch}
      />

      <AISummarizerModal
        isOpen={showSummarizerModal}
        onClose={() => setShowSummarizerModal(false)}
        messages={filteredChannelMessages}
        activeChannel={activeChannel}
      />

      <LeaderboardModal
        isOpen={showLeaderboardModal}
        onClose={() => setShowLeaderboardModal(false)}
        currentUserId={user?.id}
      />

      <PollModal
        isOpen={showPollModal}
        onClose={() => setShowPollModal(false)}
        onCreatePoll={handleCreatePoll}
      />

      <ImageLightbox
        src={lightboxMedia.url}
        isOpen={lightboxMedia.isOpen}
        onClose={() => setLightboxMedia({ isOpen: false, url: '' })}
      />

      {threadParent && (
        <ThreadModal
          parent={threadParent}
          currentUser={user}
          loadedMessages={messages}
          onClose={() => setThreadParent(null)}
          onSendReply={handleSendThreadReply}
        />
      )}

      {editHistoryMessage && (
        <MessageEditHistoryModal
          message={editHistoryMessage}
          onClose={() => setEditHistoryMessage(null)}
        />
      )}

      {dmTarget && user && (
        <DirectMessageModal
          currentUser={user}
          targetUser={dmTarget}
          canInitiateDm={rolePerms.canInitiateDm}
          onClose={() => setDmTarget(null)}
        />
      )}

      {showSavedModal && user && (
        <SavedMessagesModal
          currentUser={user}
          onClose={() => setShowSavedModal(false)}
          onJumpToMessage={handleJumpToMessage}
          onUnsave={(msg) => handleToggleSave(msg)}
        />
      )}
    </div>
  );
}

export default Live;
