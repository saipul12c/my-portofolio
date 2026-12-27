import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { 
  Users, 
  User, 
  MessageSquare, 
  BarChart3, 
  Settings, 
  LogOut, 
  UserCheck, 
  UserX, 
  Edit, 
  Trash2, 
  Search, 
  Download, 
  Upload,
  Eye,
  Plus, 
  Trophy, 
  AlertCircle, 
  CheckCircle,
  LayoutDashboard,
  Shield,
  MessageCircle,
  Activity,
  ArrowRight,
  AlertTriangle,
  Sun,
  Moon,
  Monitor,
  RefreshCw,
  Hash
} from 'lucide-react';
import { LIVE_CHANNELS, slugifyChannelId } from '../components/channels';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase, isSupabaseConfigured } from '../../../lib/supabaseClient';
import { ACHIEVEMENTS } from '../hooks/useAchievements';
import SEO from '../../../components/SEO';

const SEARCHABLE_TABS = ['users', 'messages', 'reports', 'appeals', 'audit'];

const Dashboard = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pulse, setPulse] = useState(false); // New: Live Signal Pulse indicator

  const ROLE_LEVELS = {
    'SUPER_ADMIN': 10,
    'ADMIN': 8,
    'MODERATOR': 5,
    'PREMIUM': 3,
    'VERIFIED': 2,
    'USER': 1
  };
  const [stats, setStats] = useState({
    totalUsers: 0,
    activeUsers: 0,
    totalMessages: 0,
    todayMessages: 0
  });
  const [userCount, setUserCount] = useState(0);
  const [messageCount, setMessageCount] = useState(0);
  const [users, setUsers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [activeTab, setActiveTab] = useState('overview');
  const [newChannelName, setNewChannelName] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [dataErrors, setDataErrors] = useState({});
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [userPage, setUserPage] = useState(0);
  const [msgPage, setMsgPage] = useState(0);
  const PAGE_SIZE = 15;
  const [selectedUser, setSelectedUser] = useState(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState({
    nama: '',
    email: '',
    role: 'USER',
    status: 'aktif'
  });
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [newUserForm, setNewUserForm] = useState({
    nama: '',
    email: '',
    password: '',
    role: 'USER',
    status: 'aktif'
  });
  const [showAchievementModal, setShowAchievementModal] = useState(false);
  const [selectedUserForAchievement, setSelectedUserForAchievement] = useState(null);
  
  // Reports & Appeals State
  const [reports, setReports] = useState([]);
  const [appeals, setAppeals] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [warnings, setWarnings] = useState([]);
  const [aiFeedbackStats, setAiFeedbackStats] = useState({ rows: [], totalUp: 0, totalDown: 0 });
  const [profanityText, setProfanityText] = useState('');
  const [channelVisibility, setChannelVisibility] = useState('public');
  const [loadingReports, setLoadingReports] = useState(false);
  const [reportCategoryFilter, setReportCategoryFilter] = useState('ALL');
  const REPORT_CATEGORY_OPTIONS = [
    ['ALL', 'Semua kategori'], ['SPAM', 'Spam'], ['PROFANITY', 'Kata kasar'], ['THREAT', 'Ancaman'],
    ['HARASSMENT', 'Pelecehan'], ['HATE', 'Ujaran kebencian'], ['MISINFORMATION', 'Menyesatkan'],
    ['PRIVACY', 'Data pribadi'], ['OTHER', 'Lainnya'],
  ];
  const [theme, setTheme] = useState(localStorage.getItem('saipul_theme') || 'default');
  const loadDashboardDataRef = useRef(null);
  const loadUsersPageRef = useRef(null);
  const loadMessagesPageRef = useRef(null);
  const fetchReportsRef = useRef(null);
  const fetchAiFeedbackStatsRef = useRef(null);
  const [aiFeedbackFilter, setAiFeedbackFilter] = useState({ channel: 'ALL', via: 'ALL', reason: 'ALL' });

  // System Config State (New Phase 2)
  const [systemConfigs, setSystemConfigs] = useState({
    message_limits: {
      SUPER_ADMIN: 999999,
      ADMIN: 500,
      MODERATOR: 100,
      PREMIUM: 50,
      VERIFIED: 25,
      USER: 5
    },
    maintenance_mode: false
  });
  const [isUpdatingConfig, setIsUpdatingConfig] = useState(false);

  // RBAC tab dashboard per role (system_config 'live_dashboard_rbac', Super Admin selalu penuh)
  const DASH_TAB_IDS = ['overview', 'users', 'messages', 'reports', 'appeals', 'warnings', 'ai-feedback', 'audit', 'achievements', 'channels', 'settings'];
  const DEFAULT_DASH_RBAC = {
    ADMIN: [...DASH_TAB_IDS],
    MODERATOR: ['overview', 'users', 'messages', 'reports', 'appeals', 'warnings', 'ai-feedback'],
  };
  const canViewDashTab = (tabId) => {
    const role = String(user?.role || '').toUpperCase();
    if (role === 'SUPER_ADMIN') return true;
    const configured = systemConfigs.live_dashboard_rbac?.[role];
    const allowed = Array.isArray(configured) ? configured : (DEFAULT_DASH_RBAC[role] || []);
    return allowed.includes(tabId);
  };

  useEffect(() => {
    if (user && !canViewDashTab(activeTab)) setActiveTab('overview');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, user?.role, systemConfigs.live_dashboard_rbac]);

  useEffect(() => {
    if (Array.isArray(systemConfigs.profanity_words)) {
      setProfanityText(systemConfigs.profanity_words.join('\n'));
    }
  }, [systemConfigs.profanity_words]);

  useEffect(() => {
    localStorage.setItem('saipul_theme', theme);
  }, [theme]);

  // Verify that the current authenticated user has dashboard access.
  useEffect(() => {
    const isMounted = { current: true };
    const savedRaw = localStorage.getItem('local_user');
    if (!savedRaw) {
      navigate('/Live-Discussion/login');
      return;
    }

    const checkAccess = async () => {
      if (!isSupabaseConfigured || !supabase) {
        navigate('/Live-Discussion/login');
        return;
      }
      try {
        // 1. Get real user session from Supabase Auth (Anti-Spoofing)
        const authRes = await supabase.auth.getUser().catch(() => null);
        const authUser = authRes?.data?.user;
        
        if (!authUser) {
          navigate('/Live-Discussion/login');
          return;
        }

        // 2. Deep DB Verification (Prevent Stale Session Access)
        const { data: dbUser, error: dbError } = await supabase
          .from('users')
          .select('id, role, nama')
          .eq('id', authUser.id)
          .maybeSingle();

        if (dbError || !dbUser || !['SUPER_ADMIN', 'ADMIN', 'MODERATOR'].includes(dbUser.role)) {
          console.warn('Dashboard access revoked or profile missing.');
          localStorage.removeItem('local_user');
          navigate('/Live-Discussion');
          return;
        }

        if (isMounted.current) {
          const userData = {
            ...dbUser,
            username: dbUser.nama // Map for UI consistency
          };
          setUser(userData);
          localStorage.setItem('local_user', JSON.stringify(userData));
          loadDashboardDataRef.current?.();
        }
      } catch (err) {
        console.error('Error verifying dashboard access:', err);
        navigate('/Live-Discussion/login');
      }
    };

    checkAccess();
    return () => { isMounted.current = false; };
  }, [navigate]);

  // System Config Handlers
  const fetchSystemConfigs = async () => {
    try {
      const { data, error } = await supabase.from('system_config').select('*');
      if (error) throw error;
      if (data && data.length > 0) {
        const configObj = { ...systemConfigs };
        data.forEach(item => {
          configObj[item.key] = item.value;
        });
        setSystemConfigs(configObj);
      }
      clearSectionError('settings');
    } catch (err) {
      setSectionError('settings', err);
    }
  };

  const handleLimitChange = (role, val) => {
    const parsed = parseInt(val, 10);
    setSystemConfigs(prev => ({
      ...prev,
      message_limits: {
        ...prev.message_limits,
        [role]: isNaN(parsed) ? 0 : parsed
      }
    }));
  };

  const updateSystemConfigs = async (key, val) => {
    try {
      setIsUpdatingConfig(true);
      const { error } = await supabase
        .from('system_config')
        .upsert({ key, value: val, updated_at: new Date().toISOString() });
      if (error) throw error;
      setSystemConfigs(prev => ({ ...prev, [key]: val }));
      alert(`Konfigurasi "${key}" berhasil diperbarui!`);
    } catch (err) {
      console.error('Failed to update system config:', err);
      alert('Gagal memperbarui konfigurasi sistem: ' + (err.message || 'Error'));
    } finally {
      setIsUpdatingConfig(false);
    }
  };

  const customChannels = Array.isArray(systemConfigs.live_channels) ? systemConfigs.live_channels : [];
  const isChannelManager = Boolean(user && ['SUPER_ADMIN', 'ADMIN'].includes(user.role));

  const handleCreateCustomChannel = async () => {
    const name = newChannelName.trim().slice(0, 40);
    const id = slugifyChannelId(name);
    if (!id) { alert('Nama channel tidak valid.'); return; }
    if (LIVE_CHANNELS.some(c => c.id === id) || customChannels.some(c => c.id === id)) {
      alert('Channel dengan nama itu sudah ada.');
      return;
    }
    await updateSystemConfigs('live_channels', [...customChannels, { id, name, desc: '', icon: 'Hash', visibility: channelVisibility }]);
    setNewChannelName('');
  };

  const handleDeleteCustomChannel = async (channelId) => {
    if (!window.confirm(`Hapus channel #${channelId}? Pesan di dalamnya tetap tersimpan di database.`)) return;
    await updateSystemConfigs('live_channels', customChannels.filter(c => c.id !== channelId));
  };

  const fetchWarnings = async () => {
    try {
      const { data, error } = await supabase
        .from('moderation_warnings')
        .select('*, target:users!target_id(nama, role), moderator:users!moderator_id(nama)')
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      setWarnings(data || []);
      clearSectionError('warnings');
    } catch (err) {
      setSectionError('warnings', err);
    }
  };

  const fetchAiFeedbackStats = async () => {
    try {
      let { data: feedbackRows, error: fbErr } = await supabase
        .from('ai_message_feedback')
        .select('id, message_id, rating, reason_category, comment, created_at, updated_at, user:users!user_id(nama)')
        .order('created_at', { ascending: false }).limit(500);
      if (fbErr && /reason_category|comment|updated_at|schema cache/i.test(fbErr.message || '')) {
        // DB belum menjalankan SQL seksi 25: pakai kolom lama.
        ({ data: feedbackRows, error: fbErr } = await supabase.from('ai_message_feedback')
          .select('id, message_id, rating, created_at, user:users!user_id(nama)').order('created_at', { ascending: false }).limit(500));
      }
      const { data: botMessages, error: msgErr } = await supabase
        .from('messages').select('id, content, username, channel, created_at, ai_source, ai_via, ai_confidence').eq('username', 'Saipul AI').order('created_at', { ascending: false }).limit(50);
      if (fbErr) throw fbErr;
      if (msgErr) throw msgErr;
      const byMessage = new Map();
      (botMessages || []).forEach((m) => byMessage.set(m.id, { message: m, up: 0, down: 0, voters: [], reasons: {}, comments: [] }));
      let totalUp = 0;
      let totalDown = 0;
      (feedbackRows || []).forEach((row) => {
        if (row.rating === 1) totalUp += 1;
        if (row.rating === -1) totalDown += 1;
        if (!byMessage.has(row.message_id)) byMessage.set(row.message_id, { message: null, up: 0, down: 0, voters: [], reasons: {}, comments: [] });
        const entry = byMessage.get(row.message_id);
        if (row.rating === 1) entry.up += 1;
        if (row.rating === -1) {
          entry.down += 1;
          const reasonKey = row.reason_category || 'OTHER';
          entry.reasons[reasonKey] = (entry.reasons[reasonKey] || 0) + 1;
          if (row.comment) entry.comments.push({ voter: row.user?.nama || 'Pengguna', text: row.comment, reason: reasonKey });
        }
        entry.voters.push(row.user?.nama || 'Pengguna');
      });
      // Isi pesan di luar jendela 50 balasan terakhir tetap ditampilkan dengan
      // benar; label "(balasan sudah terhapus)" hanya bila benar-benar hilang.
      const orphanIds = [...byMessage.entries()].filter(([, e]) => !e.message).map(([id]) => id);
      if (orphanIds.length > 0) {
        const { data: orphanMessages } = await supabase.from('messages')
          .select('id, content, username, channel, created_at, ai_source, ai_via, ai_confidence')
          .in('id', orphanIds);
        (orphanMessages || []).forEach((m) => {
          const entry = byMessage.get(m.id);
          if (entry) entry.message = m;
        });
      }
      const rows = [...byMessage.values()]
        .filter((entry) => entry.up + entry.down > 0)
        .sort((a, b) => (b.down - a.down) || (b.up - a.up));
      setAiFeedbackStats({ rows, totalUp, totalDown });
      clearSectionError('ai-feedback');
    } catch (err) {
      setSectionError('ai-feedback', err);
    }
  };

  const deleteAiFeedbackForMessage = async (messageId) => {
    if (!window.confirm('Hapus semua feedback untuk balasan AI ini?')) return;
    const { error } = await supabase.from('ai_message_feedback').delete().eq('message_id', messageId);
    if (error) { alert('Gagal menghapus feedback: ' + error.message); return; }
    await createAuditLog(null, 'DELETE_AI_FEEDBACK', 'Feedback AI pada satu balasan dihapus moderator', { message_id: messageId });
    fetchAiFeedbackStats();
  };

  const deleteWarning = async (id) => {
    if (!window.confirm('Hapus catatan peringatan ini?')) return;
    const { error } = await supabase.from('moderation_warnings').delete().eq('id', id);
    if (error) { alert('Gagal menghapus peringatan: ' + error.message); return; }
    fetchWarnings();
  };

  const downloadCsv = (filename, header, rows) => {
    const csv = [header, ...rows]
      .map((cols) => cols.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const exportMessagesCsv = () => {
    downloadCsv(
      `live-messages-${new Date().toISOString().split('T')[0]}.csv`,
      ['waktu', 'pengguna', 'role', 'channel', 'isi'],
      messages.map((m) => [m.created_at, m.username, m.role, m.channel || 'umum', m.content])
    );
  };

  const exportAuditCsv = () => {
    downloadCsv(
      `live-audit-${new Date().toISOString().split('T')[0]}.csv`,
      ['waktu', 'admin', 'aksi', 'target', 'alasan'],
      auditLogs.map((l) => [l.created_at, l.admin_name, l.action, l.target_id || '', l.reason || ''])
    );
  };

  const handleForcePasswordReset = async (targetUser) => {
    if (!window.confirm(`Paksa ${targetUser.nama} mengganti password pada login berikutnya?`)) return;
    const { error } = await supabase.from('users').update({ force_password_reset: true }).eq('id', targetUser.id);
    if (error) { alert('Gagal: ' + error.message); return; }
    alert(`${targetUser.nama} wajib mengganti password pada login berikutnya.`);
  };

  const handleExportConfigBackup = () => {
    const blob = new Blob([JSON.stringify(systemConfigs, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `live-config-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleImportConfigBackup = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Struktur JSON tidak valid.');
      for (const [key, value] of Object.entries(parsed)) {
        const { error } = await supabase.from('system_config').upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: 'key' });
        if (error) throw error;
      }
      await fetchSystemConfigs();
      alert('Backup konfigurasi berhasil dipulihkan.');
    } catch (err) {
      alert('Gagal memulihkan backup: ' + (err.message || 'Error'));
    }
  };

  const handleSaveProfanityWords = async () => {
    const words = profanityText.split('\n').map((w) => w.trim().toLowerCase()).filter((w) => /^[a-z0-9]+$/.test(w));
    await updateSystemConfigs('profanity_words', Array.from(new Set(words)));
  };

  const handleToggleRbacTab = async (role, tabId) => {
    const current = systemConfigs.live_dashboard_rbac?.[role];
    const base = Array.isArray(current) ? current : (DEFAULT_DASH_RBAC[role] || []);
    const next = base.includes(tabId) ? base.filter((t) => t !== tabId) : [...base, tabId];
    await updateSystemConfigs('live_dashboard_rbac', { ...(systemConfigs.live_dashboard_rbac || {}), [role]: next });
  };

  const setSectionError = (section, error) => {
    console.error(`Error loading ${section}:`, error);
    setDataErrors(prev => ({ ...prev, [section]: error?.message || 'Gagal memuat data.' }));
  };

  const clearSectionError = (section) => {
    setDataErrors(prev => {
      const next = { ...prev };
      delete next[section];
      return next;
    });
  };

  // Load dashboard data (Lightweight Server-Side Stats)
  const loadDashboardData = async () => {
    try {
      const { data: statsData, error: statsError } = await supabase.rpc('get_dashboard_stats');
      if (statsError) throw statsError;
      if (!statsData) throw new Error('Statistik dashboard tidak tersedia.');
      setStats(statsData);
      clearSectionError('overview');

      await Promise.all([
        fetchSystemConfigs(),
        loadUsersPage(0, searchTerm),
        loadMessagesPage(0, searchTerm),
        fetchReports(),
        fetchAppeals(),
        fetchAuditLogs(),
        fetchWarnings(),
        fetchAiFeedbackStats()
      ]);
    } catch (err) {
      setSectionError('overview', err);
    } finally {
      setLoading(false);
    }
  };

  // Load a page of users and preserve the filtered result count for pagination.
  const loadUsersPage = async (page, search = searchTerm) => {
    setLoadingUsers(true);
    try {
      const from = page * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;
      let query = supabase
        .from('users')
        .select('*', { count: 'exact' });

      const term = search.trim().replace(/[,%()]/g, ' ');
      if (term) {
        query = query.or(`nama.ilike.%${term}%,email.ilike.%${term}%,role.ilike.%${term}%`);
      }

      const { data, count, error } = await query
        .order('tanggal_daftar', { ascending: false })
        .range(from, to);

      if (error) throw error;
      setUsers(data || []);
      setUserCount(count || 0);
      setUserPage(page);
      clearSectionError('users');
    } catch (err) {
      setSectionError('users', err);
    } finally {
      setLoadingUsers(false);
    }
  };

  // Load the newest page first, with optional server-side search.
  const loadMessagesPage = async (page, search = searchTerm) => {
    setLoadingMessages(true);
    try {
      const from = page * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;
      let query = supabase
        .from('messages')
        .select('*', { count: 'exact' });
      const term = search.trim().replace(/[,%()]/g, ' ');
      if (term) {
        query = query.or(`username.ilike.%${term}%,content.ilike.%${term}%`);
      }

      const { data, count, error } = await query
        .order('created_at', { ascending: false })
        .range(from, to);

      if (error) throw error;
      setMessages(data || []);
      setMessageCount(count || 0);
      setMsgPage(page);
      clearSectionError('messages');
    } catch (err) {
      setSectionError('messages', err);
    } finally {
      setLoadingMessages(false);
    }
  };

  loadUsersPageRef.current = loadUsersPage;
  loadMessagesPageRef.current = loadMessagesPage;

  useEffect(() => {
    if (!user || !SEARCHABLE_TABS.includes(activeTab)) return undefined;
    const timer = setTimeout(() => {
      if (activeTab === 'users') loadUsersPageRef.current?.(0, searchTerm);
      if (activeTab === 'messages') loadMessagesPageRef.current?.(0, searchTerm);
    }, searchTerm.trim() ? 300 : 0);
    return () => clearTimeout(timer);
  }, [activeTab, searchTerm, user]);

  // Realtime Listener for Dashboard (Throttled for Performance)
  useEffect(() => {
    if (!user || !isSupabaseConfigured || !supabase) return;
    let lastRefresh = 0;
    const REFRESH_THRESHOLD = 2000; // 2 seconds throttle

    const dashboardChannel = supabase
      .channel('dashboard-precision-updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'users' }, () => {
        const now = Date.now();
        if (now - lastRefresh > REFRESH_THRESHOLD) {
          loadDashboardDataRef.current?.();
          lastRefresh = now;
        }
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, () => {
        // Trigger visual pulse when new message arrives (keep this instant)
        setPulse(true);
        setTimeout(() => setPulse(false), 2000);
        
        const now = Date.now();
        if (now - lastRefresh > REFRESH_THRESHOLD) {
          loadDashboardDataRef.current?.();
          lastRefresh = now;
        }
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'reports' }, () => {
        fetchReportsRef.current?.();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ai_message_feedback' }, () => {
        fetchAiFeedbackStatsRef.current?.();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(dashboardChannel);
    };
  }, [user]);

  // Helper: Verify Authorization Hierarchy
  const canManageUser = (targetUser) => {
    if (!user || !targetUser) return false;
    const myLevel = ROLE_LEVELS[user.role] || 0;
    const targetLevel = ROLE_LEVELS[targetUser.role] || 0;
    
    // Admin cannot manage Super Admin. 
    // Moderator cannot manage Admin/Super Admin.
    // Must have strictly higher level to manage.
    return myLevel > targetLevel;
  };

  // Handle user edit
  const handleEditUser = (user) => {
    if (!canManageUser(user)) {
      alert('Anda tidak memiliki izin untuk mengubah user ini.');
      return;
    }
    setSelectedUser(user);
    setEditForm({
      nama: user.nama || '',
      email: user.email || '',
      role: user.role || 'USER',
      status: user.status || 'aktif'
    });
    setShowEditModal(true);
  };

  // Update user
  const updateUser = async () => {
    if (!selectedUser || !canManageUser(selectedUser)) {
      alert('Anda tidak memiliki izin untuk mengubah user ini.');
      return;
    }

    const updateData = {
      nama: editForm.nama,
      status: editForm.status
    };
    if (user.role !== 'MODERATOR') updateData.role = editForm.role;

    try {
      const { error } = await supabase
        .from('users')
        .update(updateData)
        .eq('id', selectedUser.id);

      if (!error) {
        alert('Data user berhasil diperbarui.');
        setShowEditModal(false);
        loadDashboardData();
      } else {
        throw error;
      }
    } catch (error) {
      console.error('Error updating user:', error);
      alert(`Gagal memperbarui user: ${error.message || 'Terjadi kesalahan.'}`);
    }
  };

  // Toggle user status (Active / Banned)
  const toggleUserStatus = async (targetUser) => {
    if (!canManageUser(targetUser)) {
      alert('Anda tidak memiliki izin untuk mengubah status user ini.');
      return;
    }
    
    const isBanning = targetUser.status === 'aktif' || targetUser.status === 'active';
    const newStatus = isBanning ? 'banned' : 'aktif';
    
    let reason = 'Restorasi akses normal';
    if (isBanning) {
      reason = prompt('Alasan Banned:', 'Melanggar standar komunitas');
      if (reason === null) return;
    }

    try {
      const { error } = await supabase
        .from('users')
        .update({ 
          status: newStatus,
          ban_reason: isBanning ? reason : null 
        })
        .eq('id', targetUser.id);

      if (!error) {
        alert(`User ${targetUser.nama} set to ${newStatus}!`);
        loadDashboardData();
      } else {
        throw error;
      }
    } catch (error) {
      console.error('Error updating user status:', error);
    }
  };

  const toggleShadowban = async (targetUser) => {
    if (!canManageUser(targetUser)) {
      alert('Unauthorized.');
      return;
    }
    const newStatus = !targetUser.is_shadowbanned;
    try {
      const { error } = await supabase.from('users').update({ is_shadowbanned: newStatus }).eq('id', targetUser.id);
      if (error) throw error;
      alert(newStatus ? 'User shadowbanned!' : 'Shadowban lifted!');
      loadDashboardData();
    } catch (err) {
      console.error('Error shadowbanning:', err);
    }
  };

  const muteUser = async (targetUser, days = 1) => {
    if (!canManageUser(targetUser)) {
      alert('Unauthorized.');
      return;
    }
    
    const reason = prompt('Masukkan alasan pembungkaman (mute):', 'Melanggar aturan diskusi');
    if (reason === null) return;

    const until = new Date();
    until.setDate(until.getDate() + days);
    
    try {
      const { error } = await supabase
        .from('users')
        .update({ 
          mute_until: until.toISOString(),
          mute_reason: reason 
        })
        .eq('id', targetUser.id);
        
      if (error) throw error;
      
      alert(`User muted for ${days} days!`);
      loadDashboardData();
    } catch (err) {
      console.error('Error muting user:', err);
    }
  };

  const createAuditLog = async (targetId, action, reason, metadata = {}) => {
    if (!user) return;
    try {
      await supabase.from('audit_logs').insert({
        admin_id: user.id,
        target_id: targetId,
        action,
        reason,
        metadata
      });
    } catch (err) {
      console.error('Failed to create audit log:', err);
    }
  };

  const fetchReports = async () => {
    setLoadingReports(true);
    try {
      let { data, error } = await supabase
        .from('reports')
        .select(`
          *,
          message:messages(*),
          reporter:users!reports_reporter_id_fkey(id, nama),
          reported_user:users!reports_reported_user_id_fkey(id, nama)
        `)
        .in('status', ['pending', 'reviewing'])
        .order('created_at', { ascending: false });

      // Sebelum SQL seksi 21 dijalankan, kolom laporan profil belum ada:
      // jangan sampai seluruh tab Laporan rusak hanya karena join tambahan.
      if (error && /reported_user|reported_from|schema cache/i.test(error.message || '')) {
        ({ data, error } = await supabase
          .from('reports')
          .select(`
            *,
            message:messages(*),
            reporter:users!reports_reporter_id_fkey(id, nama)
          `)
          .in('status', ['pending', 'reviewing'])
          .order('created_at', { ascending: false }));
      }

      if (error) throw error;
      setReports(data || []);
      clearSectionError('reports');
    } catch (err) {
      setSectionError('reports', err);
    } finally {
      setLoadingReports(false);
    }
  };

  const fetchAppeals = async () => {
    try {
      const { data, error } = await supabase
        .from('appeals')
        .select(`*, user:users(id, nama, ban_reason)`)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setAppeals(data || []);
      clearSectionError('appeals');
    } catch (err) {
      setSectionError('appeals', err);
    }
  };

  const fetchAuditLogs = async () => {
    try {
      const { data, error } = await supabase
        .from('audit_logs')
        .select(`*, admin:users!audit_logs_admin_id_fkey(nama), target:users!audit_logs_target_id_fkey(nama)`)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      setAuditLogs(data || []);
      clearSectionError('audit');
    } catch (err) {
      setSectionError('audit', err);
    }
  };

  const handleAppealAction = async (appeal, status) => {
    try {
      const response = prompt(`Masukkan tanggapan Anda untuk user (Status: ${status}):`);
      if (response === null) return;

      const { error } = await supabase
        .from('appeals')
        .update({ status, admin_response: response })
        .eq('id', appeal.id);

      if (error) throw error;

      if (status === 'approved') {
        const { error: unbanError } = await supabase
          .from('users')
          .update({ status: 'aktif', ban_reason: null })
          .eq('id', appeal.user_id);
        if (unbanError) throw unbanError;
        await createAuditLog(appeal.user_id, 'UNBAN_APPEAL', response);
      }

      alert(`Banding ${status}!`);
      loadDashboardData();
    } catch (err) {
      console.error('Error handling appeal:', err);
    }
  };

  const dismissReport = async (reportId) => {
    try {
      const { error } = await supabase
        .from('reports')
        .update({ status: 'dismissed' })
        .eq('id', reportId)
        .eq('status', 'pending');
      if (error) throw error;
      setReports(prev => prev.filter(r => r.id !== reportId));
      await createAuditLog(null, 'DISMISS_REPORT', 'Laporan ditutup tanpa tindakan moderasi', { report_id: reportId });
    } catch (err) {
      console.error('Error dismissing report:', err);
      alert(`Gagal menutup laporan: ${err.message || 'Terjadi kesalahan.'}`);
    }
  };

  const reportTargetUserId = (r) => r.message?.user_id || r.reported_user_id || r.reported_user?.id || null;

  const markReportReviewing = async (report) => {
    try {
      const { error } = await supabase.from('reports')
        .update({ status: 'reviewing' })
        .eq('id', report.id)
        .eq('status', 'pending');
      if (error) throw error;
      setReports(prev => prev.map(r => (r.id === report.id ? { ...r, status: 'reviewing' } : r)));
    } catch (err) {
      alert(`Gagal menandai laporan: ${err.message || 'Terjadi kesalahan.'}`);
    }
  };

  const warnReportedUser = async (report) => {
    const targetId = reportTargetUserId(report);
    if (!targetId) { alert('Pengguna terlapor tidak tersedia pada laporan ini.'); return; }
    if (!confirm('Kirim peringatan resmi ke pengguna ini berdasarkan laporan?')) return;
    try {
      const { error } = await supabase.from('moderation_warnings').insert({
        target_id: targetId,
        moderator_id: user?.id || null,
        reason: `Dari laporan kategori ${report.category || 'OTHER'}: ${String(report.reason || '').replace(/^(PROFILE_)?REPORT:\s*/, '').slice(0, 200) || 'ditindaklanjuti dari antrean laporan'}`,
      });
      if (error) throw error;
      await createAuditLog(targetId, 'WARN_FROM_REPORT', 'Peringatan diberikan dari antrean laporan', { report_id: report.id });
      alert('Peringatan tercatat untuk pengguna.');
    } catch (err) {
      alert(`Gagal memberi peringatan: ${err.message || 'Terjadi kesalahan.'}`);
    }
  };

  const muteReportedUser = async (report) => {
    const targetId = reportTargetUserId(report);
    if (!targetId) { alert('Pengguna terlapor tidak tersedia pada laporan ini.'); return; }
    if (!confirm('Bisukan pengguna ini selama 1 hari berdasarkan laporan?')) return;
    try {
      const { data: targetUser, error: fetchError } = await supabase.from('users').select('*').eq('id', targetId).single();
      if (fetchError) throw fetchError;
      if (!canManageUser(targetUser)) { alert('Anda tidak memiliki izin untuk membisukan pengguna ini.'); return; }
      const until = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const effectiveUntil = targetUser.mute_until && new Date(targetUser.mute_until) > until
        ? targetUser.mute_until
        : until.toISOString();
      const { error } = await supabase.from('users').update({
        mute_until: effectiveUntil,
        mute_reason: `Dari laporan kategori ${report.category || 'OTHER'} (bisukan 1 hari oleh moderator)`,
      }).eq('id', targetId);
      if (error) throw error;
      await supabase.from('reports').update({ status: 'resolved' }).eq('id', report.id).in('status', ['pending', 'reviewing']);
      setReports(prev => prev.filter(r => r.id !== report.id));
      await createAuditLog(targetId, 'MUTE_FROM_REPORT', 'Pengguna dibisukan 1 hari dari antrean laporan', { report_id: report.id });
      alert('Pengguna dibisukan 1 hari dan laporan ditandai selesai.');
    } catch (err) {
      alert(`Gagal membisukan pengguna: ${err.message || 'Terjadi kesalahan.'}`);
    }
  };

  const updateStatus = async (targetUser, newStatus) => {
    if (!canManageUser(targetUser)) {
      alert('Anda tidak memiliki izin untuk mengubah status user ini.');
      return;
    }
    try {
      const { error } = await supabase
        .from('users')
        .update({ status: newStatus })
        .eq('id', targetUser.id);
      if (error) throw error;
      await createAuditLog(targetUser.id, newStatus === 'nonaktif' ? 'BAN_USER' : 'UPDATE_STATUS', 'Tindakan moderasi laporan');
      loadDashboardData();
      return true;
    } catch (err) {
      console.error('Error updating user status:', err);
      alert(`Gagal memperbarui status user: ${err.message || 'Terjadi kesalahan.'}`);
      return false;
    }
  };

  const handleModerationAction = async (report, action) => {
    if (action === 'delete_message') {
      if (!confirm('Hapus pesan ini permanen?')) return;
      await deleteMessage(report.message_id, true);
    } else if (action === 'ban_user') {
      if (!confirm('Nonaktifkan user ini?')) return;
      const targetUserId = report.message?.user_id || report.reported_user_id;
      if (!targetUserId) {
        alert('Data pengguna yang dilaporkan tidak tersedia; laporan tidak dapat diproses dengan aksi ini.');
        return;
      }
      const { data: userData, error } = await supabase.from('users').select('*').eq('id', targetUserId).single();
      if (error) {
        alert(`Gagal memuat user yang dilaporkan: ${error.message}`);
        return;
      }
      if (userData) {
        const updated = await updateStatus(userData, 'nonaktif');
        if (updated) {
          const { error: reportError } = await supabase
            .from('reports')
            .update({ status: 'resolved' })
            .eq('id', report.id)
            .eq('status', 'pending');
          if (reportError) {
            alert(`User dinonaktifkan, tetapi status laporan gagal diperbarui: ${reportError.message}`);
            return;
          }
          setReports(prev => prev.filter(item => item.id !== report.id));
          await createAuditLog(userData.id, 'RESOLVE_REPORT', 'User dinonaktifkan berdasarkan laporan', { report_id: report.id });
        }
      }
    }
  };

  // Add new user (pertahankan sesi admin agar update role/status tetap lolos RLS)
  const addNewUser = async () => {
    if (!isSupabaseConfigured || !supabase) {
      alert('Koneksi Supabase belum aktif.');
      return;
    }
    if (!newUserForm.nama || !newUserForm.email || !newUserForm.password) {
      alert('Mohon isi semua field yang diperlukan!');
      return;
    }

    try {
      const { data: adminSessionRes } = await supabase.auth.getSession();
      const prevAdminSession = adminSessionRes?.session;

      const { data, error } = await supabase.auth.signUp({
        email: newUserForm.email.trim().toLowerCase(),
        password: newUserForm.password,
        options: {
          data: {
            nama: newUserForm.nama.trim()
          }
        }
      });

      if (error) throw error;

      // Jika Auto-Confirm aktif, signUp mengganti sesi browser aktif ke user baru — kembalikan sesi Admin terlebih dahulu!
      if (data?.session && prevAdminSession?.access_token && data.session.user?.id !== prevAdminSession.user?.id) {
        const { error: restoreErr } = await supabase.auth.setSession({
          access_token: prevAdminSession.access_token,
          refresh_token: prevAdminSession.refresh_token
        });
        if (restoreErr) {
          console.warn('Gagal memulihkan sesi admin secara otomatis:', restoreErr.message);
        }
      }

      if (data.user) {
        // Beri jeda singkat agar trigger handle_new_user selesai menyisipkan baris
        await new Promise((r) => setTimeout(r, 400));

        // Force update profile record to match admin intent (membutuhkan sesi admin aktif)
        const { error: updateError } = await supabase
          .from('users')
          .update({
            role: newUserForm.role,
            status: newUserForm.status
          })
          .eq('id', data.user.id);

        if (updateError) {
          console.warn('Profile role update after signUp failed:', updateError.message);
          alert(
            `Akun Auth ${newUserForm.nama} dibuat, tetapi role/status belum terupdate (${updateError.message}). Perbarui manual di daftar pengguna atau Dashboard Supabase.`
          );
        } else {
          const confirmNote = !data.session
            ? '\n(Catatan: Confirm Email aktif di Supabase — user perlu verifikasi email sebelum login.)'
            : '';
          alert(`User ${newUserForm.nama} berhasil ditambahkan!${confirmNote}`);
        }

        setShowAddUserModal(false);
        setNewUserForm({
          nama: '',
          email: '',
          password: '',
          role: 'USER',
          status: 'aktif'
        });
        loadDashboardData();
      }
    } catch (error) {
      console.error('Error adding user:', error);
      alert('Gagal menambahkan user: ' + (error.message || 'Unknown error'));
    }
  };

  loadDashboardDataRef.current = loadDashboardData;
  fetchReportsRef.current = fetchReports;
  fetchAiFeedbackStatsRef.current = fetchAiFeedbackStats;

  // Delete single message with media cleanup
  const deleteMessage = async (messageId, skipConfirmation = false) => {
    if (!isSupabaseConfigured || !supabase) return false;
    if (!skipConfirmation && !confirm('Apakah Anda yakin ingin menghapus pesan ini?')) return false;

    let linkedReportIds = [];
    try {
      const { data: msg, error: fetchError } = await supabase.from('messages').select('*').eq('id', messageId).single();
      if (fetchError) throw fetchError;

      const { data: linkedReports, error: reportsError } = await supabase
        .from('reports')
        .select('id')
        .eq('message_id', messageId)
        .eq('status', 'pending');
      if (reportsError) throw reportsError;

      linkedReportIds = (linkedReports || []).map(report => report.id);
      if (linkedReportIds.length) {
        const { error } = await supabase
          .from('reports')
          .update({ message_id: null, status: 'resolved' })
          .in('id', linkedReportIds);
        if (error) throw error;
      }
      
      if (msg && msg.media_url) {
        const rawPath = msg.media_url.split('/public/live_discussion_media/')[1]?.split('?')[0];
        if (rawPath) {
          const { error } = await supabase.storage.from('live_discussion_media').remove([decodeURIComponent(rawPath)]);
          if (error) throw error;
        }
      }

      const { error } = await supabase.from('messages').delete().eq('id', messageId);
      if (error) throw error;
      await createAuditLog(msg?.user_id, 'DELETE_MESSAGE', 'Moderation: Cleanup requirement');
      if (linkedReportIds.length) {
        await createAuditLog(msg?.user_id, 'RESOLVE_REPORT', 'Pesan dihapus berdasarkan laporan', { report_ids: linkedReportIds });
      }
      alert('Pesan berhasil dihapus!');
      loadDashboardData();
      return true;
    } catch (error) {
      if (linkedReportIds.length) {
        const { error: restoreError } = await supabase
          .from('reports')
          .update({ message_id: messageId, status: 'pending' })
          .in('id', linkedReportIds);
        if (restoreError) console.error('Failed to restore reports after message deletion failed:', restoreError);
      }
      console.error('Error deleting message:', error);
      alert(`Gagal menghapus pesan: ${error.message || 'Terjadi kesalahan.'}`);
      return false;
    }
  };

  // Delete all messages
  const deleteAllMessages = async () => {
    if (!confirm('PERINGATAN! Apakah Anda yakin ingin menghapus SEMUA pesan? Tindakan ini tidak dapat dibatalkan!')) return;

    try {
      setLoading(true);

      // Menggunakan empty filter untuk menghapus seluruh data yang tidak id-nya kosong
      const { error } = await supabase.from('messages').delete().neq('id', '00000000-0000-0000-0000-000000000000');

      if (!error) {
        alert('Semua pesan berhasil dihapus!');
        loadDashboardData();
      } else throw error;
    } catch (error) {
      console.error('Error deleting all messages:', error);
      alert('Gagal menghapus semua pesan');
      setLoading(false);
    }
  };

  // Add achievement to user
  const addAchievement = async (userId, achievement) => {
    try {
      const achievementData = {
        user_id: userId,
        achievement_id: achievement.id,
        name: achievement.name,
        icon: achievement.icon,
        points: achievement.points,
        category: achievement.category,
        date_unlocked: new Date().toISOString()
      };

      const { error } = await supabase.from('achievements').insert([achievementData]);

      if (!error) {
        alert(`Achievement "${achievement.name}" berhasil ditambahkan untuk user!`);
        setShowAchievementModal(false);
        setSelectedUserForAchievement(null);
      } else if (error.code === '23505') {
        alert('User ini sudah memiliki achievement tersebut.');
      } else {
        throw error;
      }
    } catch (error) {
      console.error('Error adding achievement:', error);
      alert('Gagal menambahkan achievement: ' + (error.message || 'Pastikan koneksi database stabil.'));
    }
  };

  // Filter users
  const normalizeSearch = (value) => value?.toLowerCase() || '';
  const normalizedSearch = normalizeSearch(searchTerm).trim();
  const filteredUsers = users;
  const filteredReports = reports.filter(report =>
    (reportCategoryFilter === 'ALL' || (report.category || 'OTHER') === reportCategoryFilter) &&
    (!normalizedSearch ||
    [report.reason, report.category, report.snapshot_content, report.snapshot_username, report.reporter?.nama, report.reported_user?.nama, report.message?.content, report.message?.username]
      .some(value => normalizeSearch(value).includes(normalizedSearch)))
  );
  const AI_FEEDBACK_REASON_LABELS = {
    WRONG: 'Jawaban salah', IRRELEVANT: 'Tidak relevan', TOO_SHORT: 'Terlalu singkat',
    TOO_LONG: 'Terlalu panjang', RUDE: 'Tidak sopan', OTHER: 'Lainnya',
  };
  const aiFeedbackChannelOptions = [...new Set(aiFeedbackStats.rows.map((e) => e.message?.channel).filter(Boolean))];
  const aiFeedbackViaOptions = [...new Set(aiFeedbackStats.rows.map((e) => e.message?.ai_via).filter(Boolean))];
  const filteredAiFeedbackRows = aiFeedbackStats.rows.filter((entry) => (
    (aiFeedbackFilter.channel === 'ALL' || entry.message?.channel === aiFeedbackFilter.channel)
    && (aiFeedbackFilter.via === 'ALL' || entry.message?.ai_via === aiFeedbackFilter.via)
    && (aiFeedbackFilter.reason === 'ALL' || (entry.reasons?.[aiFeedbackFilter.reason] || 0) > 0)
  ));

  // Hitungan laporan pending+reviewing per target (penanda prioritas antrean).
  const reportTargetCounts = reports.reduce((acc, r) => {
    const key = r.message_id ? `m:${r.message_id}` : `u:${r.reported_user_id || r.reported_user?.id || ''}`;
    if (key.length > 2) acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
  const filteredAppeals = appeals.filter(appeal => (
    !normalizedSearch ||
    [appeal.reason, appeal.user?.nama, appeal.status]
      .some(value => normalizeSearch(value).includes(normalizedSearch))
  ));
  const filteredAuditLogs = auditLogs.filter(log => (
    !normalizedSearch ||
    [log.action, log.reason, log.admin?.nama, log.target?.nama]
      .some(value => normalizeSearch(value).includes(normalizedSearch))
  ));
  const pendingAppealCount = appeals.filter(appeal => appeal.status === 'pending').length;
  const canChangeRoles = user && ['SUPER_ADMIN', 'ADMIN'].includes(user.role);
  const manageableRoles = Object.keys(ROLE_LEVELS).filter(role => (
    ROLE_LEVELS[role] < (ROLE_LEVELS[user?.role] || 0)
  ));

  const exportUsersCsv = async () => {
    const escapeCell = (value) => {
      const text = String(value ?? '');
      const safeText = /^[=+\-@]/.test(text) ? `'${text}` : text;
      return `"${safeText.replace(/"/g, '""')}"`;
    };
    try {
      const allUsers = [];
      const term = searchTerm.trim().replace(/[,%()]/g, ' ');
      for (let from = 0; from < userCount; from += 500) {
        let query = supabase
          .from('users')
          .select('nama, email, role, status, tanggal_daftar');
        if (term) query = query.or(`nama.ilike.%${term}%,email.ilike.%${term}%,role.ilike.%${term}%`);
        const { data, error } = await query
          .order('tanggal_daftar', { ascending: false })
          .range(from, from + 499);
        if (error) throw error;
        allUsers.push(...(data || []));
      }

      const rows = [
        ['Nama', 'Email', 'Role', 'Status', 'Tanggal Daftar'],
        ...allUsers.map(item => [item.nama, item.email, item.role, item.status, item.tanggal_daftar])
      ];
      const csv = rows.map(row => row.map(escapeCell).join(',')).join('\r\n');
      const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'live-discussion-users.csv';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch (error) {
      console.error('Error exporting users:', error);
      alert(`Gagal mengekspor data pengguna: ${error.message || 'Terjadi kesalahan.'}`);
    }
  };

  const refreshActiveTab = async () => {
    if (activeTab === 'overview' || activeTab === 'settings') {
      await loadDashboardData();
    } else if (activeTab === 'users') {
      await loadUsersPage(userPage, searchTerm);
    } else if (activeTab === 'messages') {
      await loadMessagesPage(msgPage, searchTerm);
    } else if (activeTab === 'reports') {
      await fetchReports();
    } else if (activeTab === 'appeals') {
      await fetchAppeals();
    } else if (activeTab === 'audit') {
      await fetchAuditLogs();
    } else if (activeTab === 'warnings') {
      await fetchWarnings();
    } else if (activeTab === 'ai-feedback') {
      await fetchAiFeedbackStats();
    }
  };

  // Handle logout
  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.warn('SignOut error:', err);
    }
    localStorage.removeItem('local_user');
    navigate('/Live-Discussion/login?logout=true', { replace: true });
  };

  // Reset all message counts via RPC
  const handleResetMessageCounts = async () => {
    if (!isSupabaseConfigured || !supabase) return;
    if (!confirm('Apakah Anda yakin ingin mereset SEMUA hitungan pesan user menjadi 0?')) return;
    try {
      setLoading(true);
      const { error } = await supabase.rpc('reset_monthly_message_counts');
      if (error) throw error;
      alert('Semua hitungan pesan berhasil direset!');
      loadDashboardData();
    } catch (err) {
      console.error('Error resetting counts:', err);
      alert('Gagal mereset hitungan pesan: ' + (err.message || 'Pastikan Anda memiliki role Admin/Super Admin.'));
    } finally {
      setLoading(false);
    }
  };

  // New: Archive Old Messages Trigger
  const handleArchiveMessages = async () => {
    if (!isSupabaseConfigured || !supabase) return;
    if (!confirm('Apakah Anda yakin ingin memindahkan pesan lama ke arsip (menghapus dari tabel utama)? Pesan yang lebih tua dari 30 hari akan dibersihkan.')) return;
    try {
      setLoading(true);
      const { data: deletedCount, error } = await supabase.rpc('archive_old_messages', { days_to_keep: 30 });
      if (error) throw error;
      alert(`Pembersihan Berhasil: Berhasil mengarsipkan ${deletedCount} pesan lama.`);
      loadDashboardData();
    } catch (err) {
      console.error('Error archiving messages:', err);
      alert('Gagal menjalankan pengarsipan sistem: ' + (err.message || 'Pastikan Anda memiliki izin akses.'));
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className={`dashboard-root theme-${theme} min-h-[100dvh] bg-[var(--theme-bg)] text-[var(--theme-text)] flex items-center justify-center p-4`}>
        <SEO title="Dashboard Live Discussion" noindex={true} />
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-2 border-[var(--theme-border)] border-t-[var(--theme-accent)] rounded-full animate-spin mx-auto" />
          <p className="text-sm font-medium text-[var(--theme-text-muted)]">Memuat dashboard...</p>
        </div>
      </div>
    );
  }

  const navGroups = [
    {
      label: 'Utama',
      items: [
        { id: 'overview', icon: LayoutDashboard, label: 'Ringkasan' },
        { id: 'users', icon: Users, label: 'Pengguna' },
        { id: 'messages', icon: MessageCircle, label: 'Pesan' }
      ]
    },
    {
      label: 'Moderasi',
      items: [
        { id: 'reports', icon: AlertTriangle, label: 'Laporan', badge: reports.length },
        { id: 'appeals', icon: UserCheck, label: 'Banding', badge: pendingAppealCount },
        { id: 'warnings', icon: AlertTriangle, label: 'Peringatan', badge: warnings.length || undefined },
        { id: 'ai-feedback', icon: MessageCircle, label: 'Feedback AI', badge: aiFeedbackStats.totalDown || undefined },
        { id: 'audit', icon: Activity, label: 'Log Audit' }
      ]
    },
    {
      label: 'Lainnya',
      items: [
        { id: 'achievements', icon: Trophy, label: 'Lencana' },
        { id: 'channels', icon: Hash, label: 'Channel' },
        { id: 'settings', icon: Settings, label: 'Pengaturan' }
      ]
    }
  ];

  const visibleNavGroups = navGroups
    .map((g) => ({ ...g, items: g.items.filter((i) => canViewDashTab(i.id)) }))
    .filter((g) => g.items.length > 0);
  const allNavItems = visibleNavGroups.flatMap((g) => g.items);

  const tabMeta = {
    overview: { title: 'Ringkasan', subtitle: 'Pantau statistik pengguna, pesan, dan antrean moderasi.' },
    users: { title: 'Pengguna', subtitle: 'Kelola peran, status akun, dan batasan pengguna.' },
    messages: { title: 'Pesan Diskusi', subtitle: 'Tinjau dan moderasi pesan terbaru di ruang diskusi.' },
    reports: { title: 'Laporan', subtitle: 'Tinjau laporan pesan dari anggota komunitas.' },
    appeals: { title: 'Banding', subtitle: 'Evaluasi pengajuan pembukaan akses dari pengguna.' },
    warnings: { title: 'Peringatan', subtitle: 'Riwayat peringatan (strike) yang diberikan moderator kepada pengguna.' },
    'ai-feedback': { title: 'Feedback AI', subtitle: 'Penilaian pengguna terhadap balasan Saipul AI, terburuk di atas.' },
    audit: { title: 'Log Audit', subtitle: 'Riwayat 50 tindakan moderasi dan administrasi terbaru.' },
    achievements: { title: 'Lencana', subtitle: 'Kelola dan berikan penghargaan kepada anggota aktif.' },
    channels: { title: 'Channel Diskusi', subtitle: 'Buat dan hapus channel kustom selain channel bawaan.' },
    settings: { title: 'Pengaturan Sistem', subtitle: 'Atur batas pesan harian, arsip, dan mode pemeliharaan.' }
  };

  const currentTabMeta = tabMeta[activeTab] || tabMeta.overview;

  return (
    <div className={`dashboard-root theme-${theme} min-h-[100dvh] h-[100dvh] bg-[var(--theme-bg)] text-[var(--theme-text)] font-sans flex flex-col lg:flex-row overflow-hidden`}>
      <SEO title="Dashboard Live Discussion" noindex={true} />

      {/* Mobile / Tablet Top Header & Scrollable Tabs */}
      <div className="lg:hidden flex flex-col bg-[var(--theme-surface)] border-b border-[var(--theme-border)] z-40 shrink-0">
        <div className="h-14 px-4 flex justify-between items-center border-b border-[var(--theme-border)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 bg-[var(--theme-accent)] rounded-xl flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4 text-white" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[var(--theme-text)] leading-tight truncate">Admin Dashboard</p>
              <p className="text-[11px] text-[var(--theme-text-muted)] leading-tight truncate">{user?.username} • {user?.role}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <Link
              to="/Live-Discussion"
              aria-label="Kembali ke Live Discussion"
              className="w-9 h-9 flex items-center justify-center border border-[var(--theme-border)] rounded-xl text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)]"
              title="Buka Diskusi"
            >
              <Eye className="w-4 h-4" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'default' ? 'light' : prev === 'light' ? 'dark' : 'default'))}
              aria-label="Ganti tema"
              className="w-9 h-9 flex items-center justify-center border border-[var(--theme-border)] rounded-xl text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)]"
            >
              {theme === 'default' ? <Monitor className="w-4 h-4" aria-hidden="true" /> : theme === 'dark' ? <Moon className="w-4 h-4" aria-hidden="true" /> : <Sun className="w-4 h-4" aria-hidden="true" />}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Keluar"
              className="w-9 h-9 flex items-center justify-center bg-[var(--theme-danger-soft)] text-[var(--theme-danger)] rounded-xl"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <nav aria-label="Menu dashboard" className="flex overflow-x-auto px-3 py-2 gap-1.5 scrollbar-none">
          {allNavItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors border ${
                  isActive
                    ? 'bg-[var(--theme-accent)] text-white border-transparent'
                    : 'bg-[var(--theme-surface-elevated)] text-[var(--theme-text-muted)] border-[var(--theme-border)] hover:text-[var(--theme-text)]'
                }`}
              >
                <item.icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`ml-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold leading-none ${
                      isActive ? 'bg-white/25 text-white' : 'bg-red-500 text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 bg-[var(--theme-surface)] border-r border-[var(--theme-border)] flex-col">
        <div className="h-16 px-5 border-b border-[var(--theme-border)] flex items-center gap-3 shrink-0">
          <div className="w-9 h-9 bg-[var(--theme-accent)] rounded-xl flex items-center justify-center shrink-0">
            <Shield className="w-5 h-5 text-white" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-[var(--theme-text)] truncate leading-tight">Live Discussion</p>
            <p className="text-xs text-[var(--theme-text-muted)] truncate leading-tight">Admin Dashboard</p>
          </div>
        </div>

        <nav aria-label="Menu dashboard" className="flex-1 overflow-y-auto p-3 space-y-5 custom-scrollbar">
          {visibleNavGroups.map((group) => (
            <div key={group.label}>
              <p className="px-2.5 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--theme-text-muted)]">
                {group.label}
              </p>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`w-full min-h-[40px] flex items-center justify-between px-2.5 rounded-xl text-sm transition-colors ${
                        isActive
                          ? 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] font-semibold'
                          : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] font-medium'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <item.icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge !== undefined && item.badge > 0 && (
                        <span className="px-1.5 py-0.5 rounded-md bg-red-500 text-white text-[10px] font-bold leading-none">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-[var(--theme-border)] bg-[var(--theme-surface-elevated)] space-y-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setTheme((prev) => (prev === 'default' ? 'light' : prev === 'light' ? 'dark' : 'default'))}
            className="w-full min-h-[38px] flex items-center justify-between px-3 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] text-xs font-medium text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] transition-colors"
          >
            <span>Tema: {theme === 'default' ? 'Default' : theme === 'dark' ? 'Gelap' : 'Terang'}</span>
            {theme === 'default' ? <Monitor className="w-4 h-4" aria-hidden="true" /> : theme === 'dark' ? <Moon className="w-4 h-4" aria-hidden="true" /> : <Sun className="w-4 h-4" aria-hidden="true" />}
          </button>
          <Link
            to="/Live-Discussion"
            className="w-full min-h-[38px] flex items-center gap-2.5 px-3 rounded-xl text-xs font-medium text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] transition-colors"
          >
            <Eye className="w-4 h-4" aria-hidden="true" />
            <span>Kembali ke Ruang Diskusi</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full min-h-[38px] flex items-center gap-2.5 px-3 rounded-xl text-xs font-semibold text-[var(--theme-danger)] hover:bg-[var(--theme-danger-soft)] transition-colors"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
        {/* Header */}
        <header className="px-4 sm:px-6 lg:px-8 py-4 sm:py-5 border-b border-[var(--theme-border)] bg-[var(--theme-surface)] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--theme-text)]">
                {currentTabMeta.title}
              </h1>
              {pulse && (
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] text-[11px] font-medium"
                  title="Pesan baru masuk"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--theme-accent)]" />
                  Baru
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] mt-0.5">
              {currentTabMeta.subtitle}
            </p>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
            {SEARCHABLE_TABS.includes(activeTab) && (
              <div className="relative flex-1 sm:flex-none">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--theme-text-muted)] pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label={`Cari ${activeTab}`}
                  placeholder={`Cari ${activeTab === 'users' ? 'pengguna' : activeTab === 'messages' ? 'pesan' : activeTab === 'reports' ? 'laporan' : activeTab === 'appeals' ? 'banding' : 'log audit'}...`}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full sm:w-64 min-h-[40px] pl-9 pr-3 bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] rounded-xl text-sm text-[var(--theme-text)] placeholder:text-[var(--theme-text-muted)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]/20 focus:border-[var(--theme-accent)] transition-colors"
                />
              </div>
            )}
            <button
              type="button"
              onClick={refreshActiveTab}
              aria-label={`Muat ulang ${currentTabMeta.title}`}
              title="Muat ulang data"
              className="w-10 h-10 flex items-center justify-center bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] rounded-xl hover:bg-[var(--theme-surface-hover)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] transition-colors shrink-0"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 custom-scrollbar">
          {dataErrors[activeTab] && (
            <div role="alert" className="mb-5 flex items-center justify-between gap-4 rounded-xl border border-red-500/25 bg-[var(--theme-danger-soft)] px-4 py-3 text-sm text-[var(--theme-danger)]">
              <span>{dataErrors[activeTab]}</span>
              <button type="button" onClick={refreshActiveTab} className="shrink-0 font-semibold underline underline-offset-2">
                Coba lagi
              </button>
            </div>
          )}

          {activeTab === 'overview' && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-6 max-w-6xl"
            >
              {/* Stat Cards */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
                {[
                  { label: 'Total Pengguna', value: stats.totalUsers, icon: Users },
                  { label: 'Akun Aktif', value: stats.activeUsers, icon: Activity },
                  { label: 'Total Pesan', value: stats.totalMessages, icon: MessageCircle },
                  { label: 'Pesan Hari Ini', value: stats.todayMessages, icon: BarChart3 },
                  { label: 'Laporan Pending', value: reports.length, icon: AlertTriangle, alert: reports.length > 0 }
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className={`bg-[var(--theme-surface)] border rounded-2xl p-4 sm:p-5 ${
                      stat.alert ? 'border-amber-500/40' : 'border-[var(--theme-border)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="text-xs font-medium text-[var(--theme-text-muted)]">
                        {stat.label}
                      </span>
                      <stat.icon
                        className={`w-4 h-4 shrink-0 ${
                          stat.alert ? 'text-[var(--theme-warning)]' : 'text-[var(--theme-accent-text)]'
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                    <p className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--theme-text)] tabular-nums">
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
                {/* Account Status Distribution */}
                <section
                  className="lg:col-span-7 bg-[var(--theme-surface)] border border-[var(--theme-border)] p-5 sm:p-6 rounded-2xl"
                  aria-labelledby="account-status-title"
                >
                  <div className="flex items-center gap-2.5 mb-5">
                    <BarChart3 className="w-5 h-5 text-[var(--theme-accent-text)]" aria-hidden="true" />
                    <h2 id="account-status-title" className="text-base font-bold text-[var(--theme-text)]">
                      Distribusi Status Akun
                    </h2>
                  </div>
                  {[
                    { label: 'Aktif', value: stats.activeUsers, color: 'bg-emerald-500' },
                    { label: 'Nonaktif / Dibatasi', value: Math.max(stats.totalUsers - stats.activeUsers, 0), color: 'bg-slate-400' }
                  ].map((item) => {
                    const pct = stats.totalUsers ? Math.round((item.value / stats.totalUsers) * 100) : 0;
                    return (
                      <div key={item.label} className="mb-4 last:mb-0">
                        <div className="flex justify-between text-sm mb-1.5">
                          <span className="font-medium text-[var(--theme-text)]">{item.label}</span>
                          <span className="text-[var(--theme-text-muted)] tabular-nums">
                            {item.value} pengguna ({pct}%)
                          </span>
                        </div>
                        <div className="h-2.5 rounded-full bg-[var(--theme-surface-elevated)] overflow-hidden border border-[var(--theme-border)]">
                          <div
                            className={`h-full rounded-full ${item.color} transition-all`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                  <p className="mt-4 text-xs text-[var(--theme-text-muted)]">
                    Dihitung berdasarkan status akun di database, bukan indikator pengguna yang sedang online.
                  </p>
                </section>

                {/* Moderation Quick Links */}
                <section className="lg:col-span-5 bg-[var(--theme-surface)] border border-[var(--theme-border)] p-5 sm:p-6 rounded-2xl flex flex-col justify-between gap-4">
                  <div>
                    <h2 className="text-base font-bold text-[var(--theme-text)] mb-1">
                      Antrean Moderasi
                    </h2>
                    <p className="text-xs text-[var(--theme-text-muted)]">
                      Tinjau laporan pesan dan pengajuan banding yang menunggu tindakan.
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => setActiveTab('reports')}
                      className="w-full p-3.5 rounded-xl bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] hover:border-[var(--theme-border-strong)] flex items-center justify-between text-left transition-colors"
                    >
                      <span className="flex items-center gap-3">
                        <AlertTriangle className="w-4 h-4 text-[var(--theme-warning)]" aria-hidden="true" />
                        <span className="text-sm font-medium text-[var(--theme-text)]">Laporan pending</span>
                      </span>
                      <span className="text-sm font-bold text-[var(--theme-text)] tabular-nums">{reports.length}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('appeals')}
                      className="w-full p-3.5 rounded-xl bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] hover:border-[var(--theme-border-strong)] flex items-center justify-between text-left transition-colors"
                    >
                      <span className="flex items-center gap-3">
                        <UserCheck className="w-4 h-4 text-[var(--theme-accent-text)]" aria-hidden="true" />
                        <span className="text-sm font-medium text-[var(--theme-text)]">Banding pending</span>
                      </span>
                      <span className="text-sm font-bold text-[var(--theme-text)] tabular-nums">{pendingAppealCount}</span>
                    </button>
                  </div>
                </section>
              </div>
            </motion.div>
          )}

        {/* User Management */}
        {activeTab === 'users' && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-2xl overflow-hidden max-w-6xl"
          >
            <div className="p-4 sm:p-6 border-b border-[var(--theme-border)] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h2 className="text-base font-bold text-[var(--theme-text)]">Daftar Pengguna</h2>
                <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">Total hasil: {userCount} pengguna</p>
              </div>
              {canChangeRoles && (
                <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setShowAddUserModal(true)}
                    className="flex-1 sm:flex-none min-h-[40px] px-4 bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-white rounded-xl font-semibold text-xs transition-colors flex items-center justify-center gap-2"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    Tambah Pengguna
                  </button>
                  <button
                    type="button"
                    onClick={exportUsersCsv}
                    className="flex-1 sm:flex-none min-h-[40px] px-4 bg-[var(--theme-surface-elevated)] hover:bg-[var(--theme-surface-hover)] text-[var(--theme-text)] rounded-xl font-semibold text-xs transition-colors border border-[var(--theme-border)] flex items-center justify-center gap-2"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    Ekspor CSV
                  </button>
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[var(--theme-surface-elevated)] border-b border-[var(--theme-border)]">
                    <th className="px-4 sm:px-6 py-3.5 text-xs font-semibold text-[var(--theme-text-muted)]">Pengguna</th>
                    <th className="px-4 sm:px-6 py-3.5 text-xs font-semibold text-[var(--theme-text-muted)]">Peran & Status</th>
                    <th className="px-4 sm:px-6 py-3.5 text-xs font-semibold text-[var(--theme-text-muted)]">Pesan</th>
                    <th className="px-4 sm:px-6 py-3.5 text-xs font-semibold text-[var(--theme-text-muted)] text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--theme-border)]">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-[var(--theme-surface-hover)]/60 transition-colors">
                      <td className="px-4 sm:px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] flex items-center justify-center font-bold text-sm shrink-0">
                            {u.nama?.[0]?.toUpperCase() || <User className="w-4 h-4" aria-hidden="true" />}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[var(--theme-text)] truncate">{u.nama}</p>
                            <p className="text-xs text-[var(--theme-text-muted)] truncate">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 sm:px-6 py-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] text-[var(--theme-text)]">
                            {u.role}
                          </span>
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                              u.status === 'aktif' || u.status === 'active'
                                ? 'bg-[var(--theme-success-soft)] text-[var(--theme-success)]'
                                : 'bg-[var(--theme-danger-soft)] text-[var(--theme-danger)]'
                            }`}
                          >
                            {u.status === 'aktif' || u.status === 'active' ? 'Aktif' : 'Nonaktif'}
                          </span>
                          {u.is_shadowbanned && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-purple-500/15 text-purple-400">
                              Shadowban
                            </span>
                          )}
                          {u.mute_until && new Date(u.mute_until) > new Date() && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[var(--theme-warning-soft)] text-[var(--theme-warning)]">
                              Muted
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 sm:px-6 py-4">
                        <span className="text-sm font-medium text-[var(--theme-text)] tabular-nums">
                          {u.message_count || 0}
                        </span>
                      </td>
                      <td className="px-4 sm:px-6 py-4">
                        <div className="flex justify-end gap-1">
                          {canManageUser(u) ? (
                            <>
                              <button
                                type="button"
                                onClick={() => muteUser(u)}
                                aria-label={`Mute ${u.nama} 24 jam`}
                                className="w-9 h-9 flex items-center justify-center hover:bg-[var(--theme-warning-soft)] rounded-lg text-[var(--theme-warning)] transition-colors"
                                title="Mute 24 jam"
                              >
                                <AlertCircle className="w-4 h-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleShadowban(u)}
                                aria-label={`Toggle shadowban ${u.nama}`}
                                className={`w-9 h-9 flex items-center justify-center rounded-lg transition-colors ${
                                  u.is_shadowbanned
                                    ? 'bg-purple-500/20 text-purple-400'
                                    : 'hover:bg-purple-500/10 text-[var(--theme-text-muted)] hover:text-purple-400'
                                }`}
                                title="Toggle Shadowban"
                              >
                                <Eye className="w-4 h-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleUserStatus(u)}
                                aria-label={`Ubah status ${u.nama}`}
                                className={`w-9 h-9 flex items-center justify-center rounded-lg transition-colors ${
                                  !['aktif', 'active'].includes(u.status)
                                    ? 'bg-[var(--theme-danger-soft)] text-[var(--theme-danger)]'
                                    : 'hover:bg-[var(--theme-danger-soft)] text-[var(--theme-text-muted)] hover:text-[var(--theme-danger)]'
                                }`}
                                title="Blokir / Aktifkan"
                              >
                                <UserX className="w-4 h-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleEditUser(u)}
                                aria-label={`Edit ${u.nama}`}
                                className="w-9 h-9 flex items-center justify-center hover:bg-[var(--theme-accent-soft)] rounded-lg text-[var(--theme-accent-text)] transition-colors"
                                title="Edit pengguna"
                              >
                                <Edit className="w-4 h-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleForcePasswordReset(u)}
                                aria-label={`Paksa reset password ${u.nama}`}
                                className="w-9 h-9 flex items-center justify-center hover:bg-amber-500/10 rounded-lg text-amber-500 transition-colors"
                                title="Paksa ganti password saat login berikutnya"
                              >
                                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                              </button>
                            </>
                          ) : (
                            <span className="text-xs text-[var(--theme-text-muted)] pr-2">-</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!loadingUsers && filteredUsers.length === 0 && (
                    <tr>
                      <td colSpan="4" className="px-6 py-12 text-center text-sm text-[var(--theme-text-muted)]">
                        {searchTerm ? 'Tidak ada pengguna yang cocok dengan pencarian.' : 'Belum ada data pengguna.'}
                      </td>
                    </tr>
                  )}
                  {loadingUsers && (
                    <tr>
                      <td colSpan="4" className="px-6 py-12 text-center text-sm text-[var(--theme-text-muted)]">
                        Memuat daftar pengguna...
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="px-4 sm:px-6 py-4 bg-[var(--theme-surface-elevated)] border-t border-[var(--theme-border)] flex flex-col sm:flex-row justify-between items-center gap-3">
              <p className="text-xs text-[var(--theme-text-muted)]">
                {userCount === 0
                  ? 'Tidak ada hasil'
                  : `Menampilkan ${userPage * PAGE_SIZE + 1}–${Math.min((userPage + 1) * PAGE_SIZE, userCount)} dari ${userCount}`}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={userPage === 0 || loadingUsers}
                  onClick={() => loadUsersPage(userPage - 1)}
                  className="min-h-[38px] px-4 bg-[var(--theme-surface)] border border-[var(--theme-border)] disabled:opacity-40 rounded-xl text-xs font-semibold text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] transition-colors"
                >
                  Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={(userPage + 1) * PAGE_SIZE >= userCount || loadingUsers}
                  onClick={() => loadUsersPage(userPage + 1)}
                  className="min-h-[38px] px-4 bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] border border-[var(--theme-accent)]/25 disabled:opacity-40 rounded-xl text-xs font-semibold hover:bg-[var(--theme-accent)] hover:text-white transition-colors"
                >
                  Berikutnya
                </button>
              </div>
            </div>
          </motion.div>
        )}

          {/* Messages */}
          {activeTab === 'messages' && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-4 max-w-5xl"
            >
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-[var(--theme-surface)] border border-[var(--theme-border)] p-4 sm:p-5 rounded-2xl">
                <div>
                  <h2 className="text-base font-bold text-[var(--theme-text)]">Riwayat Pesan</h2>
                  <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">
                    Menampilkan {messages.length} dari {messageCount} pesan
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={exportMessagesCsv}
                    disabled={messages.length === 0}
                    className="min-h-[40px] px-4 bg-[var(--theme-surface-elevated)] hover:bg-[var(--theme-surface-hover)] text-[var(--theme-text)] rounded-xl font-semibold text-xs transition-colors flex items-center gap-2 border border-[var(--theme-border)] disabled:opacity-40"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    Export CSV
                  </button>
                {user?.role !== 'MODERATOR' && (
                  <button
                    type="button"
                    onClick={deleteAllMessages}
                    className="min-h-[40px] px-4 bg-[var(--theme-danger-soft)] hover:bg-red-500 text-[var(--theme-danger)] hover:text-white rounded-xl font-semibold text-xs transition-colors flex items-center gap-2 border border-red-500/20"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                    Hapus Semua Pesan
                  </button>
                )}
                </div>
              </div>

              <div className="space-y-3">
                {loadingMessages && (
                  <p className="py-10 text-center text-sm text-[var(--theme-text-muted)]">Memuat pesan...</p>
                )}
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className="bg-[var(--theme-surface)] border border-[var(--theme-border)] p-4 sm:p-5 rounded-2xl"
                  >
                    <div className="flex justify-between items-start gap-3 mb-2.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] flex items-center justify-center font-bold text-sm shrink-0">
                          {m.username?.[0]?.toUpperCase() || <MessageCircle className="w-4 h-4" aria-hidden="true" />}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[var(--theme-text)] truncate">{m.username}</p>
                          <p className="text-xs text-[var(--theme-text-muted)]">
                            {new Date(m.created_at).toLocaleString('id-ID')}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteMessage(m.id)}
                        aria-label="Hapus pesan"
                        className="w-9 h-9 flex items-center justify-center bg-[var(--theme-surface-elevated)] hover:bg-[var(--theme-danger-soft)] text-[var(--theme-text-muted)] hover:text-[var(--theme-danger)] rounded-lg transition-colors shrink-0"
                        title="Hapus pesan"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                    <p className="text-sm text-[var(--theme-text)] bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] px-4 py-3 rounded-xl leading-relaxed break-words">
                      {m.content}
                    </p>
                  </div>
                ))}
                {!loadingMessages && messages.length === 0 && (
                  <div className="py-16 text-center text-sm text-[var(--theme-text-muted)] bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-2xl">
                    {searchTerm ? 'Tidak ada pesan yang cocok dengan pencarian.' : 'Belum ada pesan.'}
                  </div>
                )}
              </div>

              <div className="flex justify-center gap-2 pt-2">
                <button
                  type="button"
                  disabled={msgPage === 0}
                  onClick={() => loadMessagesPage(msgPage - 1)}
                  className="min-h-[40px] px-4 bg-[var(--theme-surface)] border border-[var(--theme-border)] disabled:opacity-40 rounded-xl text-xs font-semibold text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] transition-colors"
                >
                  Pesan Lebih Baru
                </button>
                <button
                  type="button"
                  disabled={(msgPage + 1) * PAGE_SIZE >= messageCount || loadingMessages}
                  onClick={() => loadMessagesPage(msgPage + 1)}
                  className="min-h-[40px] px-4 bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] border border-[var(--theme-accent)]/25 disabled:opacity-40 rounded-xl text-xs font-semibold hover:bg-[var(--theme-accent)] hover:text-white transition-colors"
                >
                  Pesan Lebih Lama
                </button>
              </div>
            </motion.div>
          )}

          {/* System Settings */}
          {activeTab === 'settings' && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="max-w-4xl space-y-6"
            >
              <section className="bg-[var(--theme-surface)] border border-[var(--theme-border)] p-5 sm:p-6 rounded-2xl">
                <h2 className="text-base font-bold text-[var(--theme-text)] mb-1">Batas Pesan Harian per Peran</h2>
                <p className="text-xs text-[var(--theme-text-muted)] mb-5">
                  Tentukan jumlah maksimum pesan yang dapat dikirim setiap peran sebelum reset harian.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {Object.keys(systemConfigs.message_limits)
                    .filter((role) => role !== 'SUPER_ADMIN')
                    .map((type) => (
                      <div key={type} className="space-y-1.5">
                        <label
                          htmlFor={`limit-${type}`}
                          className="block text-xs font-semibold text-[var(--theme-text-muted)]"
                        >
                          {type}
                        </label>
                        <input
                          id={`limit-${type}`}
                          type="number"
                          value={systemConfigs.message_limits[type]}
                          onChange={(e) => handleLimitChange(type, e.target.value)}
                          className="w-full min-h-[42px] px-3.5 bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] rounded-xl text-sm font-medium text-[var(--theme-text)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]/20 focus:border-[var(--theme-accent)]"
                        />
                      </div>
                    ))}
                </div>
                <button
                  type="button"
                  onClick={() => updateSystemConfigs('message_limits', systemConfigs.message_limits)}
                  disabled={isUpdatingConfig}
                  className="mt-5 min-h-[42px] px-5 bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-white rounded-xl font-semibold text-sm transition-colors disabled:opacity-50"
                >
                  {isUpdatingConfig ? 'Menyimpan...' : 'Simpan Batas Pesan'}
                </button>
              </section>

              <section className="bg-[var(--theme-surface)] border border-[var(--theme-border)] p-5 sm:p-6 rounded-2xl space-y-3">
                <h2 className="text-base font-bold text-[var(--theme-text)]">Kata Terlarang Kustom</h2>
                <p className="text-xs text-[var(--theme-text-muted)]">
                  Satu kata per baris (huruf/angka saja), ditambahkan ke daftar bawaan. Berlaku untuk pesan baru dan edit.
                </p>
                <textarea
                  value={profanityText}
                  onChange={(e) => setProfanityText(e.target.value)}
                  rows={4}
                  placeholder={'kata1\nkata2'}
                  aria-label="Daftar kata terlarang kustom"
                  className="w-full px-3.5 py-3 bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] rounded-xl text-sm font-mono text-[var(--theme-text)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]/20"
                />
                <button
                  type="button"
                  onClick={handleSaveProfanityWords}
                  disabled={isUpdatingConfig}
                  className="min-h-[42px] px-5 bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-white rounded-xl font-semibold text-sm disabled:opacity-50"
                >
                  Simpan Kata Terlarang
                </button>
              </section>

              {user?.role === 'SUPER_ADMIN' && (
                <section className="bg-[var(--theme-surface)] border border-[var(--theme-border)] p-5 sm:p-6 rounded-2xl space-y-4">
                  <div>
                    <h2 className="text-base font-bold text-[var(--theme-text)]">Matriks Akses Tab Dashboard</h2>
                    <p className="text-xs text-[var(--theme-text-muted)] mt-1">Super Admin selalu penuh. Perubahan langsung tersimpan ke `live_dashboard_rbac`.</p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[var(--theme-border)]">
                          <th className="py-2 pr-3 font-semibold text-[var(--theme-text-muted)]">Tab</th>
                          {['ADMIN', 'MODERATOR'].map((role) => (
                            <th key={role} className="py-2 px-3 font-semibold text-center text-[var(--theme-text-muted)]">{role}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {DASH_TAB_IDS.map((tabId) => (
                          <tr key={tabId} className="border-b border-[var(--theme-border)]/60">
                            <td className="py-2 pr-3 font-medium">{tabId}</td>
                            {['ADMIN', 'MODERATOR'].map((role) => {
                              const configured = systemConfigs.live_dashboard_rbac?.[role];
                              const allowed = Array.isArray(configured) ? configured : (DEFAULT_DASH_RBAC[role] || []);
                              return (
                                <td key={role} className="py-2 px-3 text-center">
                                  <input
                                    type="checkbox"
                                    checked={allowed.includes(tabId)}
                                    disabled={isUpdatingConfig}
                                    onChange={() => handleToggleRbacTab(role, tabId)}
                                    aria-label={`${role} boleh membuka tab ${tabId}`}
                                    className="w-4 h-4 accent-[var(--theme-accent)]"
                                  />
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {user?.role === 'SUPER_ADMIN' && (
                <section className="bg-[var(--theme-surface)] border border-[var(--theme-border)] p-5 sm:p-6 rounded-2xl space-y-3">
                  <h2 className="text-base font-bold text-[var(--theme-text)]">Backup & Restore Konfigurasi</h2>
                  <p className="text-xs text-[var(--theme-text-muted)]">Ekspor seluruh `system_config` dashboard ini, atau pulihkan dari file backup JSON.</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" onClick={handleExportConfigBackup} className="min-h-[40px] px-4 rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-white font-semibold text-xs inline-flex items-center gap-1.5">
                      <Download className="w-4 h-4" aria-hidden="true" /> Export Backup JSON
                    </button>
                    <label className="min-h-[40px] px-4 rounded-xl bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--theme-surface-hover)]">
                      <Upload className="w-4 h-4" aria-hidden="true" /> Restore Backup
                      <input type="file" accept="application/json,.json" className="hidden" onChange={handleImportConfigBackup} />
                    </label>
                  </div>
                </section>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  {
                    label: 'Bersihkan Cache Lokal',
                    desc: 'Hapus cache sesi lokal dan muat ulang data dashboard.',
                    btn: 'Bersihkan',
                    danger: false,
                    action: () => {
                      localStorage.removeItem('local_user');
                      loadDashboardData();
                      alert('Cache sesi lokal dibersihkan & data disinkronkan kembali.');
                    }
                  },
                  {
                    label: 'Arsipkan Pesan Lama',
                    desc: 'Hapus pesan yang berusia lebih dari 30 hari dari tabel utama.',
                    btn: 'Arsipkan',
                    danger: false,
                    action: handleArchiveMessages
                  },
                  {
                    label: 'Reset Hitungan Pesan',
                    desc: 'Kembalikan hitungan pesan harian seluruh pengguna ke 0.',
                    btn: 'Reset',
                    danger: false,
                    action: handleResetMessageCounts
                  },
                  {
                    label: systemConfigs.maintenance_mode ? 'Aktifkan Ruang Diskusi' : 'Kunci Ruang Diskusi',
                    desc: systemConfigs.maintenance_mode
                      ? 'Akhiri mode pemeliharaan agar pengguna dapat mengirim pesan lagi.'
                      : 'Batasi pengiriman pesan sementara untuk keperluan pemeliharaan.',
                    btn: systemConfigs.maintenance_mode ? 'Aktifkan' : 'Kunci',
                    danger: !systemConfigs.maintenance_mode,
                    action: () => updateSystemConfigs('maintenance_mode', !systemConfigs.maintenance_mode)
                  }
                ].map((item) => (
                  <div
                    key={item.label}
                    className="bg-[var(--theme-surface)] border border-[var(--theme-border)] p-5 rounded-2xl flex flex-col justify-between gap-4"
                  >
                    <div>
                      <h3 className="text-sm font-bold text-[var(--theme-text)]">{item.label}</h3>
                      <p className="text-xs text-[var(--theme-text-muted)] mt-1 leading-relaxed">{item.desc}</p>
                    </div>
                    <button
                      type="button"
                      onClick={item.action}
                      className={`self-start min-h-[38px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors border ${
                        item.danger
                          ? 'bg-[var(--theme-danger-soft)] text-[var(--theme-danger)] border-red-500/20 hover:bg-red-500 hover:text-white'
                          : 'bg-[var(--theme-surface-elevated)] text-[var(--theme-text)] border-[var(--theme-border)] hover:bg-[var(--theme-surface-hover)]'
                      }`}
                    >
                      <span>{item.btn}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* Channels */}
          {activeTab === 'channels' && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-4 max-w-3xl"
            >
              <section className="bg-[var(--theme-surface)] border border-[var(--theme-border)] p-5 rounded-2xl space-y-4">
                <div>
                  <h3 className="text-sm font-bold">Channel Bawaan</h3>
                  <p className="text-xs text-[var(--theme-text-muted)] mt-1">Channel ini selalu ada dan tidak dapat dihapus.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {LIVE_CHANNELS.map((c) => (
                    <span key={c.id} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] text-xs font-semibold">
                      <Hash className="w-3.5 h-3.5" aria-hidden="true" />{c.name}
                    </span>
                  ))}
                </div>
              </section>

              <section className="bg-[var(--theme-surface)] border border-[var(--theme-border)] p-5 rounded-2xl space-y-4">
                <div>
                  <h3 className="text-sm font-bold">Channel Kustom ({customChannels.length})</h3>
                  <p className="text-xs text-[var(--theme-text-muted)] mt-1">
                    {isChannelManager ? 'Pembuatan/penghapusan hanya untuk Admin & Super Admin.' : 'Hanya Admin & Super Admin yang dapat mengubah daftar channel.'}
                  </p>
                </div>
                {customChannels.length === 0 ? (
                  <p className="text-xs text-[var(--theme-text-muted)]">Belum ada channel kustom.</p>
                ) : (
                  <div className="space-y-2">
                    {customChannels.map((c) => (
                      <div key={c.id} className="flex items-center gap-2 rounded-xl bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] px-3.5 py-2.5">
                        <Hash className="w-4 h-4 shrink-0 text-[var(--theme-text-muted)]" aria-hidden="true" />
                        <span className="flex-1 min-w-0 text-sm font-medium truncate">{c.name} <span className="text-[var(--theme-text-muted)] text-xs">#{c.id}</span>{c.visibility && c.visibility !== 'public' && <span className="ml-1.5 text-[9px] font-black px-1 py-0.5 rounded bg-amber-500/20 text-amber-500 uppercase">{c.visibility}</span>}</span>
                        {isChannelManager && (
                          <button type="button" onClick={() => handleDeleteCustomChannel(c.id)} disabled={isUpdatingConfig} aria-label={`Hapus channel ${c.name}`} className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10 disabled:opacity-50">
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {isChannelManager && (
                  <form
                    onSubmit={(e) => { e.preventDefault(); handleCreateCustomChannel(); }}
                    className="flex gap-2 pt-1"
                  >
                    <input
                      value={newChannelName}
                      onChange={(e) => setNewChannelName(e.target.value)}
                      placeholder="Nama channel baru, mis. Pengumuman"
                      maxLength={40}
                      aria-label="Nama channel baru"
                      className="flex-1 min-w-0 min-h-[42px] px-3.5 bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]/20"
                    />
                    <select
                      value={channelVisibility}
                      onChange={(e) => setChannelVisibility(e.target.value)}
                      aria-label="Visibilitas channel"
                      className="min-h-[42px] px-2.5 bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] rounded-xl text-sm text-[var(--theme-text)] focus:outline-none"
                    >
                      <option value="public">Publik</option>
                      <option value="premium">Premium</option>
                      <option value="staff">Staff</option>
                    </select>
                    <button type="submit" disabled={isUpdatingConfig || !newChannelName.trim()} className="min-h-[42px] px-4 bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-white rounded-xl font-semibold text-sm inline-flex items-center gap-1.5 disabled:opacity-50">
                      <Plus className="w-4 h-4" aria-hidden="true" /> Buat
                    </button>
                  </form>
                )}
              </section>
            </motion.div>
          )}

          {/* AI Feedback */}
          {activeTab === 'ai-feedback' && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-4 max-w-4xl"
            >
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-[var(--theme-surface)] border border-[var(--theme-border)] p-5 rounded-2xl">
                  <p className="text-xs font-semibold text-[var(--theme-text-muted)]">Membantu 👍</p>
                  <p className="text-2xl font-black text-emerald-500 mt-1">{aiFeedbackStats.totalUp}</p>
                </div>
                <div className="bg-[var(--theme-surface)] border border-[var(--theme-border)] p-5 rounded-2xl">
                  <p className="text-xs font-semibold text-[var(--theme-text-muted)]">Tidak membantu 👎</p>
                  <p className="text-2xl font-black text-red-500 mt-1">{aiFeedbackStats.totalDown}</p>
                </div>
              </div>
              {dataErrors['ai-feedback'] && (
                <p className="text-sm text-[var(--theme-danger)] bg-[var(--theme-danger-soft)] border border-red-500/20 rounded-xl px-4 py-3">{dataErrors['ai-feedback']}</p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={aiFeedbackFilter.channel}
                  onChange={(e) => setAiFeedbackFilter((f) => ({ ...f, channel: e.target.value }))}
                  className="min-h-[38px] px-3 bg-[var(--theme-surface)] rounded-xl border border-[var(--theme-border)] text-[var(--theme-text)] font-semibold text-xs"
                  aria-label="Filter channel feedback AI"
                >
                  <option value="ALL">Semua channel</option>
                  {aiFeedbackChannelOptions.map((ch) => (
                    <option key={ch} value={ch}>#{ch}</option>
                  ))}
                </select>
                <select
                  value={aiFeedbackFilter.via}
                  onChange={(e) => setAiFeedbackFilter((f) => ({ ...f, via: e.target.value }))}
                  className="min-h-[38px] px-3 bg-[var(--theme-surface)] rounded-xl border border-[var(--theme-border)] text-[var(--theme-text)] font-semibold text-xs"
                  aria-label="Filter jalur generasi AI"
                >
                  <option value="ALL">Semua jalur</option>
                  {aiFeedbackViaOptions.map((via) => (
                    <option key={via} value={via}>via {via}</option>
                  ))}
                </select>
                <select
                  value={aiFeedbackFilter.reason}
                  onChange={(e) => setAiFeedbackFilter((f) => ({ ...f, reason: e.target.value }))}
                  className="min-h-[38px] px-3 bg-[var(--theme-surface)] rounded-xl border border-[var(--theme-border)] text-[var(--theme-text)] font-semibold text-xs"
                  aria-label="Filter alasan downvote"
                >
                  <option value="ALL">Semua alasan</option>
                  {Object.entries(AI_FEEDBACK_REASON_LABELS).map(([id, label]) => (
                    <option key={id} value={id}>{label}</option>
                  ))}
                </select>
                <span className="text-[11px] text-[var(--theme-text-muted)]">{filteredAiFeedbackRows.length} balasan tampil</span>
              </div>
              <div className="space-y-2">
                {aiFeedbackStats.rows.length === 0 ? (
                  <p className="text-sm text-[var(--theme-text-muted)] text-center py-12 bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-2xl">Belum ada feedback pada balasan AI terbaru.</p>
                ) : filteredAiFeedbackRows.length === 0 ? (
                  <p className="text-sm text-[var(--theme-text-muted)] text-center py-12 bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-2xl">Tidak ada balasan yang cocok dengan filter.</p>
                ) : filteredAiFeedbackRows.map((entry) => (
                  <div key={entry.message?.id || entry.voters.join('-')} className="flex items-start gap-3 bg-[var(--theme-surface)] border border-[var(--theme-border)] p-4 rounded-2xl">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm leading-relaxed line-clamp-3 break-words">
                        {entry.message?.content ? `"${entry.message.content}"` : '(balasan sudah terhapus)'}
                      </p>
                      <p className="text-xs text-[var(--theme-text-muted)] mt-1.5">
                        👍 {entry.up} · 👎 {entry.down}
                        {entry.message?.ai_via ? ` · via ${entry.message.ai_via}` : ''}
                        {entry.message?.ai_source ? ` · ${entry.message.ai_source}` : ''}
                        {entry.message?.created_at ? ` · ${new Date(entry.message.created_at).toLocaleString('id-ID')}` : ''}
                      </p>
                      {entry.voters.length > 0 && (
                        <p className="text-[11px] text-[var(--theme-text-muted)] mt-0.5">Penilai: {entry.voters.slice(0, 8).join(', ')}{entry.voters.length > 8 ? ` +${entry.voters.length - 8} lainnya` : ''}</p>
                      )}
                      {entry.message?.channel && (
                        <p className="text-[11px] text-[var(--theme-text-muted)] mt-0.5">Channel: #{entry.message.channel}</p>
                      )}
                      {entry.down >= 3 && (
                        <span className="inline-block mt-1.5 px-2 py-0.5 rounded-md bg-red-500/10 text-red-400 border border-red-500/30 text-[10px] font-bold uppercase">
                          Perlu ditinjau · {entry.down} downvote
                        </span>
                      )}
                      {entry.reasons && Object.keys(entry.reasons).length > 0 && (
                        <p className="text-[11px] text-red-300/90 mt-1">
                          Alasan downvote: {Object.entries(entry.reasons).map(([reason, count]) => `${AI_FEEDBACK_REASON_LABELS[reason] || reason} ×${count}`).join(' · ')}
                        </p>
                      )}
                      {entry.comments?.length > 0 && (
                        <ul className="mt-1.5 space-y-1">
                          {entry.comments.slice(0, 3).map((c, idx) => (
                            <li key={idx} className="text-[11px] text-[var(--theme-text-muted)] italic">“{c.text}” — {c.voter}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                    {entry.message?.id && (
                      <button type="button" onClick={() => deleteAiFeedbackForMessage(entry.message.id)} aria-label="Hapus feedback balasan ini" className="p-2 rounded-lg text-red-500 hover:bg-red-500/10 shrink-0">
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* Warnings */}
          {activeTab === 'warnings' && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-4 max-w-4xl"
            >
              <div className="bg-[var(--theme-surface)] border border-[var(--theme-border)] p-4 sm:p-5 rounded-2xl flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[var(--theme-text)]">Riwayat Peringatan</h2>
                  <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">{warnings.length} peringatan tercatat. Beri peringatan lewat tombol ⚠️ pada pesan di ruang diskusi.</p>
                </div>
                <button type="button" onClick={fetchWarnings} className="min-h-[38px] px-4 rounded-xl bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] text-xs font-semibold inline-flex items-center gap-1.5">
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" /> Segarkan
                </button>
              </div>
              {dataErrors.warnings && (
                <p className="text-sm text-[var(--theme-danger)] bg-[var(--theme-danger-soft)] border border-red-500/20 rounded-xl px-4 py-3">{dataErrors.warnings}</p>
              )}
              <div className="space-y-2">
                {warnings.length === 0 ? (
                  <p className="text-sm text-[var(--theme-text-muted)] text-center py-12 bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-2xl">Belum ada peringatan tercatat.</p>
                ) : warnings.map((w) => {
                  const strikeCount = warnings.filter((x) => x.target_id === w.target_id).length;
                  return (
                    <div key={w.id} className="flex items-start gap-3 bg-[var(--theme-surface)] border border-[var(--theme-border)] p-4 rounded-2xl">
                      <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-500" aria-hidden="true" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold truncate">
                          {w.target?.nama || 'Pengguna'} <span className="text-[var(--theme-text-muted)] font-medium">({w.target?.role || '-'})</span>
                          <span className="ml-2 text-[10px] font-black px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-500">{strikeCount} strike</span>
                        </p>
                        <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">
                          oleh {w.moderator?.nama || (String(w.reason || '').startsWith('AI_AUTO') ? 'Saipul AI (otomatis)' : 'Moderator')} · {new Date(w.created_at).toLocaleString('id-ID')}
                        </p>
                        {w.reason && <p className="text-sm mt-1.5 break-words">{w.reason}</p>}
                      </div>
                      <button type="button" onClick={() => deleteWarning(w.id)} aria-label="Hapus peringatan" className="p-2 rounded-lg text-red-500 hover:bg-red-500/10 shrink-0">
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}

          {/* Reports */}
          {activeTab === 'reports' && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-4 max-w-5xl"
            >
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-[var(--theme-surface)] p-4 sm:p-5 rounded-2xl border border-[var(--theme-border)]">
                <div>
                  <h2 className="text-base font-bold text-[var(--theme-text)]">Antrean Laporan</h2>
                  <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">
                    {reports.length} laporan menunggu peninjauan
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={reportCategoryFilter}
                    onChange={(e) => setReportCategoryFilter(e.target.value)}
                    className="min-h-[38px] px-3 bg-[var(--theme-surface-elevated)] rounded-xl border border-[var(--theme-border)] text-[var(--theme-text)] font-semibold text-xs"
                    aria-label="Filter kategori laporan"
                  >
                    {REPORT_CATEGORY_OPTIONS.map(([id, label]) => (
                      <option key={id} value={id}>{label}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={fetchReports}
                    disabled={loadingReports}
                    className="min-h-[38px] px-4 bg-[var(--theme-surface-elevated)] hover:bg-[var(--theme-surface-hover)] rounded-xl border border-[var(--theme-border)] text-[var(--theme-text)] font-semibold text-xs transition-colors"
                  >
                    Muat ulang laporan
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {loadingReports ? (
                  <div className="py-12 text-center text-sm text-[var(--theme-text-muted)]">Memuat laporan...</div>
                ) : filteredReports.length === 0 ? (
                  <div className="py-16 text-center bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-2xl flex flex-col items-center">
                    <CheckCircle className="w-10 h-10 mb-3 text-[var(--theme-success)]" aria-hidden="true" />
                    <p className="text-sm font-semibold text-[var(--theme-text)]">
                      {searchTerm ? 'Tidak ada laporan yang cocok' : 'Tidak ada laporan pending'}
                    </p>
                    <p className="text-xs text-[var(--theme-text-muted)] mt-1">
                      {searchTerm ? 'Coba kata kunci pencarian lain.' : 'Semua laporan yang masuk sudah ditangani.'}
                    </p>
                  </div>
                ) : (
                  filteredReports.map((r) => (
                    <div
                      key={r.id}
                      className="bg-[var(--theme-surface)] border border-[var(--theme-border)] p-4 sm:p-5 rounded-2xl flex flex-col md:flex-row gap-4 justify-between"
                    >
                      <div className="space-y-3 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <AlertTriangle className="w-4 h-4 text-[var(--theme-warning)] shrink-0" aria-hidden="true" />
                          <p className="text-sm font-semibold text-[var(--theme-text)]">
                            Dilaporkan oleh {r.reporter?.nama || 'Anonim'}
                          </p>
                          <span className="text-xs text-[var(--theme-text-muted)]">
                            • {new Date(r.created_at).toLocaleString('id-ID')}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] text-[10px] font-bold uppercase">
                            {REPORT_CATEGORY_OPTIONS.find(([id]) => id === (r.category || 'OTHER'))?.[1] || r.category || 'Lainnya'}
                          </span>
                          {r.status === 'reviewing' && (
                            <span className="px-2 py-0.5 rounded-md bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 text-[10px] font-bold uppercase">Sedang ditinjau</span>
                          )}
                          {(() => {
                            const key = r.message_id ? `m:${r.message_id}` : `u:${r.reported_user_id || r.reported_user?.id || ''}`;
                            const total = reportTargetCounts[key] || 0;
                            return total > 1 ? (
                              <span className="px-2 py-0.5 rounded-md bg-red-500/10 text-red-400 border border-red-500/30 text-[10px] font-bold uppercase">
                                ×{total} laporan target ini
                              </span>
                            ) : null;
                          })()}
                        </div>

                        <div className="bg-[var(--theme-surface-elevated)] p-3.5 rounded-xl border border-[var(--theme-border)] space-y-2">
                          <p className="text-sm text-[var(--theme-text)] leading-relaxed whitespace-pre-wrap break-words">
                            {r.reported_from === 'profile'
                              ? `Laporan profil: ${r.reported_user?.nama || r.snapshot_username || 'Pengguna'}${r.snapshot_content ? ` — “${r.snapshot_content}”` : ''}`
                              : r.snapshot_content
                                ? r.snapshot_content
                                : r.message ? r.message.content : '[Pesan tidak ditemukan atau sudah dihapus]'}
                          </p>
                          {r.reason && r.reason !== 'MANUAL_REPORT' && (
                            <p className="text-xs text-[var(--theme-text-muted)]">
                              Keterangan pelapor: {String(r.reason).replace(/^PROFILE_REPORT:\s*/, '')}
                            </p>
                          )}
                          {r.snapshot_content && r.message && r.message.content !== r.snapshot_content && (
                            <p className="text-[11px] text-[var(--theme-text-muted)] italic">
                              Isi pesan saat ini berbeda dari snapshot laporan (mungkin sudah diedit).
                            </p>
                          )}
                          {(r.reported_user_id || r.reported_user?.id || r.message?.user_id) && (
                            <button
                              type="button"
                              onClick={() => navigate(`/Live-Discussion/profile/${encodeURIComponent(r.reported_user_id || r.reported_user?.id || r.message?.user_id)}`)}
                              className="text-[11px] font-semibold text-[var(--theme-accent-text)] hover:underline cursor-pointer"
                            >
                              Lihat profil terlapor →
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap md:flex-col gap-2 md:min-w-[160px] shrink-0">
                        {r.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => markReportReviewing(r)}
                          className="flex-1 md:flex-none min-h-[38px] px-3.5 bg-cyan-500/10 hover:bg-cyan-500 text-cyan-400 hover:text-white text-xs font-semibold rounded-xl transition-colors border border-cyan-500/30"
                        >
                          Tandai Ditinjau
                        </button>
                        )}
                        <button
                          type="button"
                          onClick={() => warnReportedUser(r)}
                          className="flex-1 md:flex-none min-h-[38px] px-3.5 bg-[var(--theme-surface-elevated)] hover:bg-[var(--theme-surface-hover)] text-[var(--theme-text)] text-xs font-semibold rounded-xl transition-colors border border-[var(--theme-border)]"
                        >
                          Peringatkan
                        </button>
                        <button
                          type="button"
                          onClick={() => muteReportedUser(r)}
                          className="flex-1 md:flex-none min-h-[38px] px-3.5 bg-[var(--theme-surface-elevated)] hover:bg-[var(--theme-surface-hover)] text-[var(--theme-text)] text-xs font-semibold rounded-xl transition-colors border border-[var(--theme-border)]"
                        >
                          Mute 1 Hari
                        </button>
                        {r.reported_from !== 'profile' && (
                        <button
                          type="button"
                          onClick={() => handleModerationAction(r, 'delete_message')}
                          className="flex-1 md:flex-none min-h-[38px] px-3.5 bg-[var(--theme-danger-soft)] hover:bg-red-500 text-[var(--theme-danger)] hover:text-white text-xs font-semibold rounded-xl transition-colors border border-red-500/20"
                        >
                          Hapus Pesan
                        </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleModerationAction(r, 'ban_user')}
                          className="flex-1 md:flex-none min-h-[38px] px-3.5 bg-[var(--theme-warning-soft)] text-[var(--theme-warning)] text-xs font-semibold rounded-xl transition-colors border border-amber-500/20 hover:opacity-90"
                        >
                          Nonaktifkan Akun
                        </button>
                        <button
                          type="button"
                          onClick={() => dismissReport(r.id)}
                          className="flex-1 md:flex-none min-h-[38px] px-3.5 bg-[var(--theme-surface-elevated)] hover:bg-[var(--theme-surface-hover)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] text-xs font-semibold rounded-xl transition-colors border border-[var(--theme-border)]"
                        >
                          Abaikan
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          )}

          {/* Achievements */}
          {activeTab === 'achievements' && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-6 max-w-6xl"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {Object.values(ACHIEVEMENTS).map((b) => (
                  <div
                    key={b.id}
                    className="bg-[var(--theme-surface)] border border-[var(--theme-border)] p-5 rounded-2xl flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] flex items-center justify-center shrink-0">
                        <span className="text-lg" aria-hidden="true">{b.icon}</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-md bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] text-[11px] font-semibold text-[var(--theme-accent-text)]">
                        +{b.points} poin
                      </span>
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[var(--theme-text)]">{b.name}</h3>
                      <p className="text-xs text-[var(--theme-text-muted)] mt-1 leading-relaxed">{b.description}</p>
                    </div>
                    <span className="text-[11px] text-[var(--theme-text-muted)] capitalize">{b.category}</span>
                  </div>
                ))}
              </div>

              <section className="bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-2xl p-5 sm:p-6">
                <h2 className="text-base font-bold text-[var(--theme-text)] mb-4">Berikan Lencana ke Pengguna</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {users.map((u, idx) => (
                    <div
                      key={u.id || idx}
                      className="flex items-center justify-between gap-3 p-3.5 bg-[var(--theme-surface-elevated)] rounded-xl border border-[var(--theme-border)]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] flex items-center justify-center font-bold text-sm shrink-0">
                          {u.nama?.[0]?.toUpperCase() || 'U'}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[var(--theme-text)] truncate">{u.nama}</p>
                          <p className="text-xs text-[var(--theme-text-muted)] truncate">{u.email}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={`Berikan lencana ke ${u.nama}`}
                        onClick={() => {
                          setSelectedUserForAchievement(u);
                          setShowAchievementModal(true);
                        }}
                        className="w-9 h-9 bg-[var(--theme-accent-soft)] hover:bg-[var(--theme-accent)] text-[var(--theme-accent-text)] hover:text-white rounded-lg flex items-center justify-center transition-colors shrink-0"
                        title="Berikan lencana"
                      >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            </motion.div>
          )}

          {/* Appeals */}
          {activeTab === 'appeals' && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-4 max-w-5xl"
            >
              <div className="bg-[var(--theme-surface)] p-4 sm:p-5 rounded-2xl border border-[var(--theme-border)]">
                <h2 className="text-base font-bold text-[var(--theme-text)]">Pengajuan Banding</h2>
                <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">
                  {pendingAppealCount} menunggu peninjauan • {appeals.length} total pengajuan
                </p>
              </div>

              <div className="space-y-3">
                {filteredAppeals.length === 0 ? (
                  <div className="py-16 text-center bg-[var(--theme-surface)] rounded-2xl border border-[var(--theme-border)] text-sm text-[var(--theme-text-muted)]">
                    {searchTerm ? 'Tidak ada banding yang cocok.' : 'Belum ada pengajuan banding.'}
                  </div>
                ) : (
                  filteredAppeals.map((a) => (
                    <div
                      key={a.id}
                      className="bg-[var(--theme-surface)] border border-[var(--theme-border)] p-4 sm:p-5 rounded-2xl flex flex-col md:flex-row justify-between gap-4"
                    >
                      <div className="flex-1 min-w-0 space-y-2.5">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] rounded-full flex items-center justify-center font-bold text-sm shrink-0">
                            {a.user?.nama?.[0]?.toUpperCase() || 'U'}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[var(--theme-text)] truncate">
                              @{a.user?.nama || 'Anonim'}
                            </p>
                            <p className="text-xs text-[var(--theme-danger)] truncate">
                              Alasan pembatasan: {a.user?.ban_reason || '-'}
                            </p>
                          </div>
                        </div>
                        <p className="text-sm text-[var(--theme-text)] bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] p-3.5 rounded-xl leading-relaxed">
                          "{a.reason}"
                        </p>
                        <p className="text-xs text-[var(--theme-text-muted)]">
                          Diajukan: {new Date(a.created_at).toLocaleString('id-ID')}
                        </p>
                      </div>

                      <div className="flex md:flex-col gap-2 justify-center shrink-0 md:min-w-[160px]">
                        {a.status === 'pending' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleAppealAction(a, 'approved')}
                              className="flex-1 md:flex-none min-h-[38px] px-4 bg-[var(--theme-success-soft)] text-[var(--theme-success)] border border-emerald-500/25 rounded-xl text-xs font-semibold hover:bg-emerald-600 hover:text-white transition-colors"
                            >
                              Setujui & Buka Akses
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAppealAction(a, 'rejected')}
                              className="flex-1 md:flex-none min-h-[38px] px-4 bg-[var(--theme-danger-soft)] text-[var(--theme-danger)] border border-red-500/25 rounded-xl text-xs font-semibold hover:bg-red-500 hover:text-white transition-colors"
                            >
                              Tolak
                            </button>
                          </>
                        ) : (
                          <span
                            className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 ${
                              a.status === 'approved'
                                ? 'bg-[var(--theme-success-soft)] text-[var(--theme-success)]'
                                : 'bg-[var(--theme-danger-soft)] text-[var(--theme-danger)]'
                            }`}
                          >
                            {a.status === 'approved' ? (
                              <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            {a.status === 'approved' ? 'Disetujui' : 'Ditolak'}
                          </span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          )}

          {/* Audit Log */}
          {activeTab === 'audit' && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-4 max-w-6xl"
            >
              <div className="bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-2xl overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-[var(--theme-border)] flex justify-between items-center">
                  <div>
                    <h2 className="text-base font-bold text-[var(--theme-text)]">Riwayat Audit</h2>
                    <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">50 tindakan administrasi terbaru</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={exportAuditCsv} disabled={auditLogs.length === 0} className="min-h-[38px] px-3.5 rounded-xl bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40">
                      <Download className="w-3.5 h-3.5" aria-hidden="true" /> Export CSV
                    </button>
                    <Activity className="w-5 h-5 text-[var(--theme-accent-text)]" aria-hidden="true" />
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-[var(--theme-surface-elevated)] border-b border-[var(--theme-border)]">
                      <tr>
                        <th className="px-4 sm:px-6 py-3.5 text-xs font-semibold text-[var(--theme-text-muted)]">Waktu</th>
                        <th className="px-4 sm:px-6 py-3.5 text-xs font-semibold text-[var(--theme-text-muted)]">Pelaksana</th>
                        <th className="px-4 sm:px-6 py-3.5 text-xs font-semibold text-[var(--theme-text-muted)]">Tindakan</th>
                        <th className="px-4 sm:px-6 py-3.5 text-xs font-semibold text-[var(--theme-text-muted)]">Keterangan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--theme-border)]">
                      {filteredAuditLogs.length === 0 ? (
                        <tr>
                          <td colSpan="4" className="px-6 py-14 text-center text-sm text-[var(--theme-text-muted)]">
                            {searchTerm ? 'Tidak ada log yang cocok.' : 'Belum ada log audit.'}
                          </td>
                        </tr>
                      ) : (
                        filteredAuditLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-[var(--theme-surface-hover)]/60 transition-colors">
                            <td className="px-4 sm:px-6 py-3.5 text-xs text-[var(--theme-text-muted)] whitespace-nowrap">
                              {new Date(log.created_at).toLocaleString('id-ID')}
                            </td>
                            <td className="px-4 sm:px-6 py-3.5 text-sm font-medium text-[var(--theme-text)] whitespace-nowrap">
                              {log.admin?.nama || 'Sistem'}
                            </td>
                            <td className="px-4 sm:px-6 py-3.5 whitespace-nowrap">
                              <span
                                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                                  log.action.includes('BAN')
                                    ? 'bg-[var(--theme-danger-soft)] text-[var(--theme-danger)]'
                                    : log.action.includes('MUTE')
                                      ? 'bg-[var(--theme-warning-soft)] text-[var(--theme-warning)]'
                                      : 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)]'
                                }`}
                              >
                                {log.action}
                              </span>
                            </td>
                            <td className="px-4 sm:px-6 py-3.5 text-xs text-[var(--theme-text-muted)] max-w-sm truncate">
                              {log.reason || '-'}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </main>

      {/* Modals */}
      <AnimatePresence>
        {showEditModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Edit pengguna">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowEditModal(false)}
              className="absolute inset-0 bg-[var(--theme-overlay)]"
            />
            <motion.div
              initial={{ scale: 0.96, opacity: 0, y: 12 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.96, opacity: 0, y: 12 }}
              className="relative w-full max-w-md bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-2xl shadow-2xl overflow-hidden"
            >
              <div className="px-6 py-5 border-b border-[var(--theme-border)]">
                <h2 className="text-lg font-bold text-[var(--theme-text)]">Edit Pengguna</h2>
                <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">{selectedUser?.email}</p>
              </div>

              <div className="p-6 space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="edit-nama" className="block text-xs font-semibold text-[var(--theme-text-muted)]">
                    Nama tampilan
                  </label>
                  <input
                    id="edit-nama"
                    type="text"
                    value={editForm.nama}
                    onChange={(e) => setEditForm({ ...editForm, nama: e.target.value })}
                    className="w-full min-h-[42px] px-3.5 bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] rounded-xl text-sm text-[var(--theme-text)] focus:ring-2 focus:ring-[var(--theme-accent)]/20 focus:border-[var(--theme-accent)] outline-none"
                  />
                </div>

                <div className={`grid ${canChangeRoles ? 'grid-cols-2' : 'grid-cols-1'} gap-3`}>
                  {canChangeRoles && (
                    <div className="space-y-1.5">
                      <label htmlFor="edit-role" className="block text-xs font-semibold text-[var(--theme-text-muted)]">
                        Peran
                      </label>
                      <select
                        id="edit-role"
                        value={editForm.role}
                        onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                        className="w-full min-h-[42px] px-3 bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] rounded-xl text-sm text-[var(--theme-text)] focus:ring-2 focus:ring-[var(--theme-accent)]/20 focus:border-[var(--theme-accent)] outline-none"
                      >
                        {manageableRoles.map((role) => (
                          <option key={role} value={role}>
                            {role}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <label htmlFor="edit-status" className="block text-xs font-semibold text-[var(--theme-text-muted)]">
                      Status
                    </label>
                    <select
                      id="edit-status"
                      value={editForm.status}
                      onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                      className="w-full min-h-[42px] px-3 bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] rounded-xl text-sm text-[var(--theme-text)] focus:ring-2 focus:ring-[var(--theme-accent)]/20 focus:border-[var(--theme-accent)] outline-none"
                    >
                      <option value="aktif">Aktif</option>
                      <option value="nonaktif">Nonaktif</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="px-6 py-4 bg-[var(--theme-surface-elevated)] border-t border-[var(--theme-border)] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="min-h-[40px] px-4 bg-[var(--theme-surface)] border border-[var(--theme-border)] text-[var(--theme-text)] rounded-xl font-semibold text-xs hover:bg-[var(--theme-surface-hover)]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={updateUser}
                  className="min-h-[40px] px-4 bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-white rounded-xl font-semibold text-xs"
                >
                  Simpan Perubahan
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {showAddUserModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Tambah pengguna">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAddUserModal(false)}
              className="absolute inset-0 bg-[var(--theme-overlay)]"
            />
            <motion.div
              initial={{ scale: 0.96, opacity: 0, y: 12 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.96, opacity: 0, y: 12 }}
              className="relative w-full max-w-md bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-2xl shadow-2xl overflow-hidden"
            >
              <div className="px-6 py-5 border-b border-[var(--theme-border)]">
                <h2 className="text-lg font-bold text-[var(--theme-text)]">Tambah Pengguna Baru</h2>
                <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">Buat akun baru untuk ruang diskusi.</p>
              </div>

              <div className="p-6 space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="add-nama" className="block text-xs font-semibold text-[var(--theme-text-muted)]">Nama lengkap</label>
                  <input
                    id="add-nama"
                    type="text"
                    placeholder="Nama tampilan"
                    value={newUserForm.nama}
                    onChange={(e) => setNewUserForm({ ...newUserForm, nama: e.target.value })}
                    className="w-full min-h-[42px] px-3.5 bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] rounded-xl text-sm text-[var(--theme-text)] focus:border-[var(--theme-accent)] outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="add-email" className="block text-xs font-semibold text-[var(--theme-text-muted)]">Email</label>
                  <input
                    id="add-email"
                    type="email"
                    placeholder="nama@email.com"
                    value={newUserForm.email}
                    onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
                    className="w-full min-h-[42px] px-3.5 bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] rounded-xl text-sm text-[var(--theme-text)] focus:border-[var(--theme-accent)] outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="add-password" className="block text-xs font-semibold text-[var(--theme-text-muted)]">Password</label>
                  <input
                    id="add-password"
                    type="password"
                    placeholder="Minimal 8 karakter"
                    value={newUserForm.password}
                    onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
                    className="w-full min-h-[42px] px-3.5 bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] rounded-xl text-sm text-[var(--theme-text)] focus:border-[var(--theme-accent)] outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label htmlFor="add-role" className="block text-xs font-semibold text-[var(--theme-text-muted)]">Peran</label>
                    <select
                      id="add-role"
                      value={newUserForm.role}
                      onChange={(e) => setNewUserForm({ ...newUserForm, role: e.target.value })}
                      className="w-full min-h-[42px] px-3 bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] rounded-xl text-sm text-[var(--theme-text)] outline-none"
                    >
                      <option value="USER">USER</option>
                      <option value="PREMIUM">PREMIUM</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="add-status" className="block text-xs font-semibold text-[var(--theme-text-muted)]">Status</label>
                    <select
                      id="add-status"
                      value={newUserForm.status}
                      onChange={(e) => setNewUserForm({ ...newUserForm, status: e.target.value })}
                      className="w-full min-h-[42px] px-3 bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] rounded-xl text-sm text-[var(--theme-text)] outline-none"
                    >
                      <option value="aktif">Aktif</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="px-6 py-4 bg-[var(--theme-surface-elevated)] border-t border-[var(--theme-border)] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddUserModal(false)}
                  className="min-h-[40px] px-4 bg-[var(--theme-surface)] border border-[var(--theme-border)] text-[var(--theme-text)] rounded-xl font-semibold text-xs hover:bg-[var(--theme-surface-hover)]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={addNewUser}
                  className="min-h-[40px] px-4 bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-white rounded-xl font-semibold text-xs"
                >
                  Tambah
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {showAchievementModal && selectedUserForAchievement && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Berikan lencana">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAchievementModal(false)}
              className="absolute inset-0 bg-[var(--theme-overlay)]"
            />
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="relative w-full max-w-md bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-2xl shadow-2xl overflow-hidden"
            >
              <div className="px-6 py-5 border-b border-[var(--theme-border)]">
                <h2 className="text-lg font-bold text-[var(--theme-text)]">Pilih Lencana</h2>
                <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">
                  Penerima: {selectedUserForAchievement.nama}
                </p>
              </div>

              <div className="p-4 space-y-2 max-h-[50vh] overflow-y-auto custom-scrollbar">
                {Object.values(ACHIEVEMENTS).map((ach) => (
                  <button
                    key={ach.id}
                    type="button"
                    onClick={() => addAchievement(selectedUserForAchievement.id, ach)}
                    className="w-full p-3.5 bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] rounded-xl hover:bg-[var(--theme-surface-hover)] transition-colors flex items-center gap-3 text-left"
                  >
                    <span className="w-9 h-9 rounded-lg bg-[var(--theme-accent-soft)] flex items-center justify-center text-lg shrink-0" aria-hidden="true">
                      {ach.icon}
                    </span>
                    <div className="min-w-0">
                      <span className="text-sm font-semibold text-[var(--theme-text)] block truncate">{ach.name}</span>
                      <span className="text-xs text-[var(--theme-text-muted)] block truncate">+{ach.points} poin • {ach.category}</span>
                    </div>
                  </button>
                ))}
              </div>

              <div className="px-6 py-4 bg-[var(--theme-surface-elevated)] border-t border-[var(--theme-border)] flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowAchievementModal(false)}
                  className="min-h-[38px] px-4 text-xs font-semibold text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]"
                >
                  Tutup
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Dashboard;