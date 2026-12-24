import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { 
  CheckCircle2, 
  AlertCircle, 
  Info, 
  X,
  ShieldAlert,
  LayoutDashboard
} from 'lucide-react';

import DashboardSidebar from './components/DashboardSidebar';
import DashboardNavbar from './components/DashboardNavbar';
import OverviewTab from './components/tabs/OverviewTab';
import PostsTab from './components/tabs/PostsTab';
import CommentsTab from './components/tabs/CommentsTab';
import CategoriesTab from './components/tabs/CategoriesTab';
import DataManagerTab from './components/tabs/DataManagerTab';
import SettingsTab from './components/tabs/SettingsTab';
import AuthorsTab from './components/tabs/AuthorsTab';
import EditorialCalendarTab from './components/tabs/EditorialCalendarTab';
import MediaLibraryTab from './components/tabs/MediaLibraryTab';
import AnalyticsTab from './components/tabs/AnalyticsTab';
import NewsletterTab from './components/tabs/NewsletterTab';
import PostEditorModal from './components/tabs/PostEditorModal';

import { 
  getAdminPosts, 
  createPost, 
  updatePost, 
  deletePost, 
  duplicatePost, 
  togglePostStatus, 
  togglePostFeatured, 
  getAllComments, 
  deleteAdminComment, 
  updateCommentStatus,
  replyToComment,
  scanCommentsForSpam,
  runScheduledAutoPublish,
  getAdminCategories, 
  saveAdminCategories, 
  getOverallBlogStats,
  bulkDeletePosts,
  bulkUpdatePostStatus,
  bulkUpdatePostCategory,
  bulkAddPostTags,
  bulkUpdatePostAuthor,
  getTrashedPosts,
  restoreTrashedPost,
  deleteTrashedPostPermanently,
  emptyTrash,
  runAutoBackupIfDue
} from './services/blogAdminService';
import { getAdminSession, logoutAdmin, hasPermission } from './services/blogAdminAuth';
import { logAuditEvent } from './services/blogAuditService';
import { supabase, isSupabaseConfigured } from '../../../lib/supabaseClient';
import SEO from '../../../components/SEO';

const DASHBOARD_TABS = ['overview', 'posts', 'calendar', 'media', 'comments', 'categories', 'authors', 'analytics', 'newsletter', 'data', 'settings'];

export default function BlogAdminDashboard() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Navigation & session state - tab aktif disimpan di URL agar bisa di-refresh,
  // dibagikan lewat tautan, dan mengikuti tombol back/forward browser.
  const tabParam = searchParams.get('tab');
  const activeTab = DASHBOARD_TABS.includes(tabParam) ? tabParam : 'overview';
  const editParam = searchParams.get('edit');

  const setActiveTab = useCallback((tab) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      next.delete('edit');
      if (tab && tab !== 'overview') next.set('tab', tab);
      else next.delete('tab');
      return next;
    });
  }, [setSearchParams]);

  const [adminSession, setAdminSession] = useState(() => getAdminSession());
  const [isOpenMobile, setIsOpenMobile] = useState(false);
  const [lastUpdatedTime, setLastUpdatedTime] = useState(null);

  // Data states
  const [posts, setPosts] = useState([]);
  const [comments, setComments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [trashedPosts, setTrashedPosts] = useState([]);
  const [stats, setStats] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Filter preset to pass from Overview to Posts tab
  const [postFilterPreset, setPostFilterPreset] = useState({ category: 'all', status: 'all', search: '' });

  // Editor Modal state
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingPost, setEditingPost] = useState(null);
  const editParamProcessedRef = useRef(null);

  // Toast notification
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((type, message, action = null) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ type, message, action });
    toastTimerRef.current = setTimeout(() => setToast(null), action ? 7000 : 4000);
  }, []);

  useEffect(() => () => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  }, []);

  // Muat data awal secara komprehensif
  const loadAllData = useCallback(async () => {
    try {
      const [fetchedPosts, fetchedComments, fetchedCategories, fetchedStats] = await Promise.all([
        getAdminPosts(),
        getAllComments(),
        Promise.resolve(getAdminCategories()),
        getOverallBlogStats()
      ]);

      setPosts(fetchedPosts);
      setComments(fetchedComments);
      setCategories(fetchedCategories);
      setStats(fetchedStats);
      setTrashedPosts(getTrashedPosts());
      setLastUpdatedTime(new Date().toLocaleTimeString('id-ID'));
    } catch (err) {
      console.warn('Error loading dashboard data:', err);
      showToast('error', 'Sebagian data gagal dimuat. Periksa koneksi lalu coba segarkan.');
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    const session = getAdminSession();
    if (!session) {
      navigate('/blog-admin/login', { replace: true });
      return;
    }
    setAdminSession(session);

    const initDashboard = async () => {
      try {
        const publishedDue = await runScheduledAutoPublish();
        if (publishedDue.length > 0) {
          showToast('success', `${publishedDue.length} artikel terjadwal otomatis diterbitkan!`);
        }
      } catch {
        // ignore
      }
      await loadAllData();
      runAutoBackupIfDue().catch(() => {});
    };

    initDashboard();

    const schedulerTimer = setInterval(async () => {
      try {
        const publishedDue = await runScheduledAutoPublish();
        if (publishedDue.length > 0) {
          showToast('success', `${publishedDue.length} artikel terjadwal otomatis diterbitkan!`);
          await loadAllData();
        }
      } catch {
        // ignore
      }
    }, 60000);

    return () => clearInterval(schedulerTimer);
  }, [navigate, loadAllData, showToast]);

  // Sinkronisasi realtime (Supabase): muat ulang data saat admin lain mengubah artikel/komentar
  useEffect(() => {
    if (!adminSession || adminSession.authMode !== 'supabase' || !isSupabaseConfigured || !supabase) return;

    let debounceTimer = null;
    const scheduleReload = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => loadAllData(), 800);
    };

    let channel = null;
    try {
      channel = supabase
        .channel('blog-admin-realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'blog_posts' }, scheduleReload)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'blog_comments' }, scheduleReload)
        .subscribe();
    } catch {
      // realtime opsional: abaikan jika gagal berlangganan
    }

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      if (channel) supabase.removeChannel(channel);
    };
  }, [adminSession, loadAllData]);

  // Buka editor otomatis jika URL memuat ?edit=<id|slug> (deep link)
  useEffect(() => {
    if (!editParam || isLoading || isEditorOpen) return;
    if (editParamProcessedRef.current === editParam) return;

    editParamProcessedRef.current = editParam;
    const found = posts.find(p => String(p.id) === editParam || p.slug === editParam);
    if (found) {
      setEditingPost(found);
      setIsEditorOpen(true);
    }
  }, [editParam, posts, isLoading, isEditorOpen]);

  // Logout handler
  const handleLogout = () => {
    logAuditEvent({ action: 'logout', targetType: 'session', label: 'Keluar sesi admin' });
    logoutAdmin();
    navigate('/blog-admin/login', { replace: true });
  };

  // Navigate helper with filter preset (from Overview drilldown)
  const handleNavigateToPosts = (preset = {}) => {
    setPostFilterPreset(prev => ({ ...prev, ...preset }));
    setActiveTab('posts');
  };

  // Post Actions
  const handleOpenCreateModal = (preset = null) => {
    setEditingPost(preset ? { ...preset } : null);
    setIsEditorOpen(true);
    setSearchParams(prev => {
      if (!prev.has('edit')) return prev;
      const next = new URLSearchParams(prev);
      next.delete('edit');
      return next;
    }, { replace: true });
  };

  const handleOpenEditModal = (post) => {
    setEditingPost(post);
    setIsEditorOpen(true);
    if (post?.id || post?.slug) {
      setSearchParams(prev => {
        const next = new URLSearchParams(prev);
        next.set('edit', post.id || post.slug);
        return next;
      }, { replace: true });
    }
  };

  const handleCloseEditor = () => {
    setIsEditorOpen(false);
    setEditingPost(null);
    setSearchParams(prev => {
      if (!prev.has('edit')) return prev;
      const next = new URLSearchParams(prev);
      next.delete('edit');
      return next;
    }, { replace: true });
  };

  const handleSavePost = async (postPayload, existingId) => {
    try {
      if (existingId) {
        await updatePost(existingId, postPayload);
        showToast('success', 'Artikel berhasil diperbarui!');
      } else {
        await createPost(postPayload);
        showToast('success', 'Artikel baru berhasil dibuat dan disimpan!');
      }
      logAuditEvent({
        action: existingId ? 'update_post' : 'create_post',
        targetType: 'post',
        targetId: existingId || postPayload.slug,
        label: postPayload.title || 'Artikel'
      });
      await loadAllData();
    } catch (err) {
      showToast('error', err.message || 'Gagal menyimpan artikel');
      throw err;
    }
  };

  const handleDeletePost = async (identifier) => {
    try {
      const target = posts.find(p => p.id === identifier || p.slug === identifier);
      await deletePost(identifier);
      logAuditEvent({
        action: 'trash_post',
        targetType: 'post',
        targetId: identifier,
        label: target?.title || identifier,
        details: 'Artikel dipindahkan ke sampah'
      });
      await loadAllData();
      showToast('success', 'Artikel dipindahkan ke sampah.', {
        label: 'Urungkan',
        onClick: () => handleRestorePost(identifier)
      });
    } catch (err) {
      showToast('error', 'Gagal menghapus artikel: ' + err.message);
    }
  };

  const handleRestorePost = async (identifier) => {
    try {
      const restored = await restoreTrashedPost(identifier);
      logAuditEvent({
        action: 'restore_post',
        targetType: 'post',
        targetId: restored.slug,
        label: restored.title
      });
      await loadAllData();
      showToast('success', `Artikel "${restored.title}" berhasil dipulihkan.`);
    } catch (err) {
      showToast('error', 'Gagal memulihkan artikel: ' + err.message);
    }
  };

  const handleDeleteTrashPermanent = (identifier) => {
    const target = trashedPosts.find(p => p.id === identifier || p.slug === identifier);
    deleteTrashedPostPermanently(identifier);
    setTrashedPosts(getTrashedPosts());
    logAuditEvent({
      action: 'delete_post_permanent',
      targetType: 'post',
      targetId: identifier,
      label: target?.title || identifier
    });
    showToast('success', 'Artikel dihapus permanen dari sampah.');
  };

  const handleEmptyTrash = () => {
    const count = trashedPosts.length;
    emptyTrash();
    setTrashedPosts([]);
    logAuditEvent({ action: 'empty_trash', targetType: 'post', details: `${count} artikel dihapus permanen` });
    showToast('success', `${count} artikel dihapus permanen dari sampah.`);
  };

  const handleDuplicatePost = async (identifier) => {
    try {
      const source = posts.find(p => p.id === identifier || p.slug === identifier);
      await duplicatePost(identifier);
      logAuditEvent({
        action: 'duplicate_post',
        targetType: 'post',
        targetId: identifier,
        label: source?.title || identifier
      });
      showToast('success', 'Artikel berhasil disalin sebagai draf baru!');
      await loadAllData();
    } catch (err) {
      showToast('error', 'Gagal menduplikasi artikel: ' + err.message);
    }
  };

  const handleToggleStatus = async (identifier) => {
    try {
      const updated = await togglePostStatus(identifier);
      if (updated) {
        showToast('success', `Status artikel diubah menjadi: ${updated.status === 'published' ? 'Terbit' : 'Draf'}`);
        setPosts(prev => prev.map(p => (p.id === updated.id || p.slug === updated.slug ? updated : p)));
        logAuditEvent({
          action: 'toggle_status',
          targetType: 'post',
          targetId: updated.slug,
          label: updated.title,
          details: updated.status
        });
        getOverallBlogStats().then(setStats).catch(() => {});
      }
    } catch {
      showToast('error', 'Gagal mengubah status artikel');
    }
  };

  const handleToggleFeatured = async (identifier) => {
    try {
      const updated = await togglePostFeatured(identifier);
      if (updated) {
        showToast('success', updated.featured ? 'Artikel ditandai sebagai Unggulan!' : 'Tanda unggulan dihapus.');
        setPosts(prev => prev.map(p => (p.id === updated.id || p.slug === updated.slug ? updated : p)));
        logAuditEvent({
          action: 'toggle_featured',
          targetType: 'post',
          targetId: updated.slug,
          label: updated.title,
          details: updated.featured ? 'Unggulan' : 'Bukan unggulan'
        });
      }
    } catch {
      showToast('error', 'Gagal mengubah status unggulan');
    }
  };

  const handleReschedulePost = async (post, newDateStr) => {
    if (!post || !newDateStr) return;
    try {
      const timePart = post.status === 'scheduled' && post.scheduledAt
        ? (post.scheduledAt.split('T')[1] || '09:00').slice(0, 5)
        : '09:00';

      if (post.status === 'published') {
        await updatePost(post.id || post.slug, { date: newDateStr });
        showToast('success', `Tanggal terbit "${post.title}" diubah ke ${newDateStr}.`);
      } else {
        await updatePost(post.id || post.slug, {
          status: 'scheduled',
          scheduledAt: `${newDateStr}T${timePart}`
        });
        showToast('success', `"${post.title}" dijadwalkan ulang ke ${newDateStr}.`);
      }

      logAuditEvent({
        action: 'reschedule_post',
        targetType: 'post',
        targetId: post.slug,
        label: post.title,
        details: newDateStr
      });
      await loadAllData();
    } catch (err) {
      showToast('error', 'Gagal menjadwalkan ulang: ' + err.message);
    }
  };

  // Bulk / Batch Actions
  const handleBulkDelete = async (identifiers) => {
    try {
      const count = await bulkDeletePosts(identifiers);
      logAuditEvent({ action: 'bulk_trash', targetType: 'post', details: `${count} artikel` });
      await loadAllData();
      showToast('success', `${count} artikel dipindahkan ke sampah!`, {
        label: 'Urungkan',
        onClick: async () => {
          for (const id of identifiers) {
            try { await restoreTrashedPost(id); } catch { /* skip */ }
          }
          await loadAllData();
          showToast('success', 'Artikel massal berhasil dipulihkan.');
        }
      });
    } catch (err) {
      showToast('error', 'Gagal menghapus artikel: ' + err.message);
    }
  };

  const handleBulkStatusChange = async (identifiers, newStatus) => {
    try {
      const count = await bulkUpdatePostStatus(identifiers, newStatus);
      logAuditEvent({ action: 'bulk_status', targetType: 'post', details: `${count} artikel → ${newStatus}` });
      showToast('success', `Status ${count} artikel berhasil diubah ke: ${newStatus}!`);
      await loadAllData();
    } catch (err) {
      showToast('error', 'Gagal memperbarui status artikel: ' + err.message);
    }
  };

  const handleBulkCategoryChange = async (identifiers, newCategory) => {
    try {
      const count = await bulkUpdatePostCategory(identifiers, newCategory);
      logAuditEvent({ action: 'bulk_category', targetType: 'post', details: `${count} artikel → ${newCategory}` });
      showToast('success', `Kategori ${count} artikel berhasil diubah ke: ${newCategory}!`);
      await loadAllData();
    } catch (err) {
      showToast('error', 'Gagal memperbarui kategori artikel: ' + err.message);
    }
  };

  const handleBulkTagsAdd = async (identifiers, tags) => {
    try {
      const count = await bulkAddPostTags(identifiers, tags);
      logAuditEvent({ action: 'bulk_tags', targetType: 'post', details: `${count} artikel ← tagar ${tags}` });
      showToast('success', `Tagar ditambahkan ke ${count} artikel.`);
      await loadAllData();
    } catch (err) {
      showToast('error', 'Gagal menambah tagar: ' + err.message);
    }
  };

  const handleBulkAuthorChange = async (identifiers, author) => {
    try {
      const count = await bulkUpdatePostAuthor(identifiers, author);
      logAuditEvent({ action: 'bulk_author', targetType: 'post', details: `${count} artikel → ${author}` });
      showToast('success', `Penulis ${count} artikel diubah ke: ${author}.`);
      await loadAllData();
    } catch (err) {
      showToast('error', 'Gagal mengubah penulis: ' + err.message);
    }
  };

  // Comment Actions
  const handleDeleteComment = async (commentId, postSlug) => {
    try {
      await deleteAdminComment(commentId, postSlug);
      logAuditEvent({ action: 'delete_comment', targetType: 'comment', targetId: commentId });
      showToast('success', 'Komentar berhasil dihapus.');
      await loadAllData();
    } catch {
      showToast('error', 'Gagal menghapus komentar.');
    }
  };

  const handleUpdateCommentStatus = async (commentId, postSlug, newStatus) => {
    try {
      await updateCommentStatus(commentId, postSlug, newStatus);
      logAuditEvent({ action: 'update_comment_status', targetType: 'comment', targetId: commentId, details: newStatus });
      showToast('success', `Komentar diubah menjadi: ${newStatus}`);
      await loadAllData();
    } catch {
      showToast('error', 'Gagal memperbarui status komentar.');
    }
  };

  const handleReplyComment = async (commentId, postSlug, replyText) => {
    try {
      await replyToComment(commentId, postSlug, replyText, adminSession);
      logAuditEvent({ action: 'reply_comment', targetType: 'comment', targetId: commentId });
      showToast('success', 'Balasan admin berhasil dipublikasikan!');
      await loadAllData();
    } catch (err) {
      showToast('error', err.message || 'Gagal membalas komentar.');
    }
  };

  const handleScanSpam = async () => {
    try {
      const { flaggedCount } = await scanCommentsForSpam();
      logAuditEvent({ action: 'scan_spam', targetType: 'comment', details: `${flaggedCount} terdeteksi` });
      showToast(
        'success',
        flaggedCount > 0
          ? `${flaggedCount} komentar terdeteksi sebagai spam.`
          : 'Pemindaian selesai: tidak ada spam baru ditemukan.'
      );
      await loadAllData();
    } catch {
      showToast('error', 'Gagal memindai spam komentar.');
    }
  };

  const handleRunAutoPublish = async () => {
    try {
      const published = await runScheduledAutoPublish();
      if (published.length > 0) {
        logAuditEvent({ action: 'auto_publish', targetType: 'post', details: `${published.length} artikel` });
        showToast('success', `${published.length} artikel terjadwal berhasil diterbitkan!`);
        await loadAllData();
      } else {
        showToast('success', 'Belum ada artikel terjadwal yang melewati waktu rilis.');
      }
    } catch {
      showToast('error', 'Gagal menjalankan auto-publish jadwal.');
    }
  };

  // Categories Actions
  const handleSaveCategories = (newCategories) => {
    saveAdminCategories(newCategories);
    setCategories(newCategories);
    logAuditEvent({ action: 'update_categories', targetType: 'category', details: `${newCategories.length} kategori` });
    showToast('success', 'Daftar kategori berhasil diperbarui!');
    loadAllData();
  };

  // Notifikasi ringkas untuk navbar (komentar pending, jadwal jatuh tempo, draf, spam)
  const notifications = useMemo(() => {
    const items = [];
    const pendingComments = comments.filter(c => c.status === 'pending').length;
    const spamComments = comments.filter(c => c.status === 'spam').length;
    const dueScheduled = posts.filter(p => p.status === 'scheduled' && p.scheduledAt && new Date(p.scheduledAt) <= new Date()).length;
    const draftCount = posts.filter(p => p.status === 'draft').length;

    if (pendingComments > 0) items.push({ id: 'pending-comments', label: `${pendingComments} komentar menunggu moderasi`, tab: 'comments', severity: 'warning' });
    if (dueScheduled > 0) items.push({ id: 'due-scheduled', label: `${dueScheduled} artikel terjadwal siap terbit`, tab: 'calendar', severity: 'info' });
    if (spamComments > 0) items.push({ id: 'spam-comments', label: `${spamComments} komentar terdeteksi spam`, tab: 'comments', severity: 'danger' });
    if (draftCount > 0) items.push({ id: 'drafts', label: `${draftCount} artikel masih berstatus draf`, tab: 'posts', severity: 'muted' });
    return items;
  }, [posts, comments]);

  const canAccessActiveTab = activeTab === 'overview' || hasPermission(adminSession, activeTab);

  const getTabTitle = () => {
    switch (activeTab) {
      case 'overview': return 'Ringkasan & Metrik Analitik';
      case 'posts': return 'Manajemen Konten & Artikel';
      case 'calendar': return 'Kalender Editorial & Penjadwalan Rilis';
      case 'media': return 'Galeri Media Terpadu & Unsplash';
      case 'comments': return 'Moderasi Komentar & Diskusi';
      case 'categories': return 'Kelola Kategori & Tagar';
      case 'authors': return 'Manajemen Profil Penulis';
      case 'analytics': return 'Analitik Trafik & Performa Pembaca';
      case 'newsletter': return 'Newsletter, Subscriber & RSS/Sitemap';
      case 'data': return 'Manajemen Basis Data & Cadangan';
      case 'settings': return 'Pengaturan & Keamanan Akses';
      default: return 'Blog Control Hub';
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white selection:bg-cyan-500/30 selection:text-cyan-200 flex">
      <SEO title="Dashboard Manajemen Blog" noindex={true} />
      
      {/* 🧭 Sidebar Navigasi Independen */}
      <DashboardSidebar 
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        adminSession={adminSession}
        stats={stats}
        onLogout={handleLogout}
        isOpenMobile={isOpenMobile}
        setIsOpenMobile={setIsOpenMobile}
        openCreateModal={handleOpenCreateModal}
      />

      {/* 🖥️ Area Konten Utama */}
      <div className="flex-1 md:ml-72 flex flex-col min-h-screen bg-slate-950 overflow-x-hidden">
        
        {/* Navbar Atas */}
        <DashboardNavbar 
          activeTabTitle={getTabTitle()}
          setIsOpenMobile={setIsOpenMobile}
          openCreateModal={handleOpenCreateModal}
          onRefresh={loadAllData}
          posts={posts}
          onEditPost={handleOpenEditModal}
          lastUpdatedTime={lastUpdatedTime}
          notifications={notifications}
          onNavigateTab={setActiveTab}
        />

        {/* Main Body per Tab */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {isLoading ? (
            <div className="py-24 flex flex-col items-center justify-center gap-3">
              <div className="w-10 h-10 border-4 border-cyan-500/30 border-t-cyan-400 rounded-full animate-spin"></div>
              <p className="text-xs font-mono text-gray-400">Sinkronisasi Data Blog Dashboard...</p>
            </div>
          ) : !canAccessActiveTab ? (
            <div className="py-24 flex flex-col items-center justify-center gap-3 text-center">
              <ShieldAlert className="w-10 h-10 text-red-400" />
              <p className="text-sm font-semibold text-white">Akses Ditolak</p>
              <p className="text-xs text-gray-400 max-w-sm">
                Role akun Anda ({adminSession?.roleKey || adminSession?.role || 'tidak dikenal'}) tidak memiliki izin untuk membuka tab "{activeTab}".
              </p>
              <button
                onClick={() => setActiveTab('overview')}
                className="mt-2 py-2 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-200 flex items-center gap-2 cursor-pointer"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                Kembali ke Ringkasan
              </button>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                {activeTab === 'overview' && (
                  <OverviewTab 
                    stats={stats}
                    openCreateModal={handleOpenCreateModal}
                    onEditPost={handleOpenEditModal}
                    setActiveTab={setActiveTab}
                    onNavigateToPosts={handleNavigateToPosts}
                    posts={posts}
                  />
                )}

                {activeTab === 'posts' && (
                  <PostsTab 
                    posts={posts}
                    categories={categories}
                    onEditPost={handleOpenEditModal}
                    onDeletePost={handleDeletePost}
                    onDuplicatePost={handleDuplicatePost}
                    onToggleStatus={handleToggleStatus}
                    onToggleFeatured={handleToggleFeatured}
                    openCreateModal={handleOpenCreateModal}
                    onBulkDelete={handleBulkDelete}
                    onBulkStatusChange={handleBulkStatusChange}
                    onBulkCategoryChange={handleBulkCategoryChange}
                    onBulkTagsAdd={handleBulkTagsAdd}
                    onBulkAuthorChange={handleBulkAuthorChange}
                    filterPreset={postFilterPreset}
                    trashedPosts={trashedPosts}
                    onRestorePost={handleRestorePost}
                    onDeleteTrashPermanent={handleDeleteTrashPermanent}
                    onEmptyTrash={handleEmptyTrash}
                  />
                )}

                {activeTab === 'calendar' && (
                  <EditorialCalendarTab 
                    posts={posts}
                    onEditPost={handleOpenEditModal}
                    openCreateModal={handleOpenCreateModal}
                    onRunAutoPublish={handleRunAutoPublish}
                    onReschedulePost={handleReschedulePost}
                  />
                )}

                {activeTab === 'media' && (
                  <MediaLibraryTab />
                )}

                {activeTab === 'comments' && (
                  <CommentsTab 
                    comments={comments}
                    onDeleteComment={handleDeleteComment}
                    onUpdateStatus={handleUpdateCommentStatus}
                    onReplyComment={handleReplyComment}
                    onScanSpam={handleScanSpam}
                  />
                )}

                {activeTab === 'categories' && (
                  <CategoriesTab 
                    categories={categories}
                    posts={posts}
                    onSaveCategories={handleSaveCategories}
                  />
                )}

                {activeTab === 'authors' && (
                  <AuthorsTab 
                    posts={posts}
                    setToast={showToast}
                  />
                )}

                {activeTab === 'analytics' && (
                  <AnalyticsTab posts={posts} />
                )}

                {activeTab === 'newsletter' && (
                  <NewsletterTab posts={posts} setToast={showToast} />
                )}

                {activeTab === 'data' && hasPermission(adminSession, 'data') && (
                  <DataManagerTab 
                    posts={posts}
                    stats={stats}
                    onDataChanged={loadAllData}
                    setToast={({ type, message }) => showToast(type, message)}
                  />
                )}

                {activeTab === 'settings' && hasPermission(adminSession, 'settings') && (
                  <SettingsTab 
                    onProfileUpdated={() => {
                      setAdminSession(getAdminSession());
                      loadAllData();
                    }}
                    setToast={({ type, message }) => showToast(type, message)}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </main>
      </div>

      {/* ✍️ Modal Editor Artikel Komprehensif */}
      <PostEditorModal 
        isOpen={isEditorOpen}
        onClose={handleCloseEditor}
        onSave={handleSavePost}
        initialPost={editingPost}
        categories={categories}
      />

      {/* 🔔 Floating Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className={`fixed bottom-6 right-6 z-50 p-4 rounded-2xl shadow-2xl border flex items-center gap-3 backdrop-blur-xl ${
              toast.type === 'error'
                ? 'bg-red-950/90 border-red-500/30 text-red-200'
                : 'bg-slate-900/90 border-cyan-500/30 text-cyan-200'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-cyan-400 shrink-0" />
            )}
            <span className="text-xs font-medium">{toast.message}</span>
            {toast.action && (
              <button
                onClick={() => {
                  const action = toast.action;
                  setToast(null);
                  action.onClick?.();
                }}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white shrink-0 cursor-pointer"
              >
                {toast.action.label}
              </button>
            )}
            <button
              onClick={() => setToast(null)}
              className="p-1 rounded-lg text-gray-400 hover:text-white transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}