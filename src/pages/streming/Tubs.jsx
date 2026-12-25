import React, { useState, useEffect, useCallback, useMemo, Suspense } from 'react';
import {
  LayoutGrid, List, Search, AlertCircle, RefreshCw,
  Trash2, Clapperboard, Film
} from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import Sidebar from './components/Sidebar/Sidebar';
import Header from './components/Header/Header';
import FilterBar from './components/FilterBar/FilterBar';
import VideoCard from './components/VideoCard/VideoCard';
import {
  videoHistory,
  likedVideos,
  watchLater,
  likedShorts,
  savedShorts,
  subscriptions,
  userSettings,
  getSpeechRecognition
} from './utils/storage';
import api from './lib/api';

const VideoPlayerModal = React.lazy(() => import('./components/VideoPlayerModal/VideoPlayerModal'));
const ShortsPlayer = React.lazy(() => import('./components/ShortsPlayer/ShortsPlayer'));

const PAGE_SIZE = 12;

const VIEW_META = {
  home: {
    title: 'Jelajahi Video',
    subtitle: 'Pilih video yang ingin kamu tonton.'
  },
  shorts: {
    title: 'Shorts',
    subtitle: 'Video vertikal singkat.'
  },
  live: {
    title: 'Siaran Langsung',
    subtitle: 'Video yang sedang berlangsung saat ini.'
  },
  watchLater: {
    title: 'Tonton Nanti',
    subtitle: 'Video yang kamu simpan untuk ditonton kembali.'
  },
  history: {
    title: 'Riwayat Tonton',
    subtitle: 'Daftar video yang terakhir kali kamu buka.'
  },
  liked: {
    title: 'Video Disukai',
    subtitle: 'Kumpulan video yang kamu beri tanda suka.'
  }
};

const parseNumericViews = (val) => {
  if (typeof val === 'number') return val;
  if (!val) return 0;
  const str = String(val).toUpperCase().replace(/,/g, '');
  const match = str.match(/([\d.]+)\s*([KMB])?/);
  if (!match) return 0;
  const num = parseFloat(match[1]);
  const unit = match[2];
  if (unit === 'B') return num * 1_000_000_000;
  if (unit === 'M') return num * 1_000_000;
  if (unit === 'K') return num * 1_000;
  return num;
};

const Tubs = () => {
  const { user } = useAuth();
  const initialSettings = useMemo(() => userSettings.get(), []);

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [settings, setSettings] = useState(initialSettings);
  const [isDarkMode, setIsDarkMode] = useState(Boolean(initialSettings.darkMode));

  const [activeView, setActiveView] = useState('home');
  const [activeFilter, setActiveFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [sortBy, setSortBy] = useState('default');
  const [viewMode, setViewMode] = useState('grid');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const [allVideos, setAllVideos] = useState([]);
  const [shorts, setShorts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Persisted library lists mirrored in state so UI updates immediately
  const [historyList, setHistoryList] = useState(() => videoHistory.get());
  const [likedList, setLikedList] = useState(() => likedVideos.get());
  const [dislikedIds, setDislikedIds] = useState([]);
  const [watchLaterList, setWatchLaterList] = useState(() => watchLater.get());
  const [likedShortIds, setLikedShortIds] = useState(() => likedShorts.get().map((s) => String(s.id)));
  const [savedShortIds, setSavedShortIds] = useState(() => savedShorts.get().map((s) => String(s.id)));
  const [subscribedList, setSubscribedList] = useState(() => subscriptions.get());

  // Modals
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [isPlayerOpen, setIsPlayerOpen] = useState(false);
  const [selectedShort, setSelectedShort] = useState(null);
  const [isShortsOpen, setIsShortsOpen] = useState(false);

  // Voice search & feedback banner
  const [isListening, setIsListening] = useState(false);
  const [notice, setNotice] = useState(null);

  const showNotice = useCallback((message, tone = 'info') => {
    setNotice({ message, tone, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 3200);
    return () => clearTimeout(timer);
  }, [notice]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [videosRes, shortsRes] = await Promise.all([
        api.videos.list('', 'All'),
        api.shorts.list().catch(() => [])
      ]);
      setAllVideos(Array.isArray(videosRes) ? videosRes : []);
      setShorts(Array.isArray(shortsRes) ? shortsRes : []);
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal memuat daftar video. Periksa koneksi atau konfigurasi server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Hydrate user-specific data from Supabase once user & catalog are ready
  useEffect(() => {
    if (!user?.id || allVideos.length === 0) return;
    let mounted = true;
    const videoById = new Map(allVideos.map((v) => [String(v.id), v]));

    const hydrateUserData = async () => {
      const [
        watchLaterRes,
        historyRes,
        reactionsRes,
        shortReactionsRes,
        subsRes,
        settingsRes
      ] = await Promise.allSettled([
        api.library.listWatchLater(user.id),
        api.library.listHistory(user.id),
        api.videos.listMyReactions(user.id),
        api.shorts.listMyReactions(user.id),
        api.library.listSubscriptions(user.id),
        api.library.getSettings(user.id)
      ]);

      if (!mounted) return;

      if (watchLaterRes.status === 'fulfilled' && Array.isArray(watchLaterRes.value)) {
        const mapped = watchLaterRes.value
          .map((row) => videoById.get(String(row.video_id)))
          .filter(Boolean);
        setWatchLaterList(mapped);
      }

      if (historyRes.status === 'fulfilled' && Array.isArray(historyRes.value)) {
        const mapped = historyRes.value
          .map((row) => {
            const vid = videoById.get(String(row.video_id));
            if (!vid) return null;
            return { ...vid, watchedAt: row.watched_at, progress: row.progress ?? vid.progress ?? 0 };
          })
          .filter(Boolean);
        setHistoryList(mapped);
      }

      if (reactionsRes.status === 'fulfilled' && Array.isArray(reactionsRes.value)) {
        const likes = [];
        const dislikes = [];
        reactionsRes.value.forEach((row) => {
          const vid = videoById.get(String(row.video_id));
          if (row.reaction === 'like' && vid) likes.push(vid);
          if (row.reaction === 'dislike') dislikes.push(String(row.video_id));
        });
        setLikedList(likes);
        setDislikedIds(dislikes);
      }

      if (shortReactionsRes.status === 'fulfilled' && Array.isArray(shortReactionsRes.value)) {
        setLikedShortIds(
          shortReactionsRes.value.filter((r) => r.is_liked).map((r) => String(r.short_id))
        );
        setSavedShortIds(
          shortReactionsRes.value.filter((r) => r.is_saved).map((r) => String(r.short_id))
        );
      }

      if (subsRes.status === 'fulfilled' && Array.isArray(subsRes.value)) {
        setSubscribedList(subsRes.value);
      }

      if (settingsRes.status === 'fulfilled' && settingsRes.value) {
        setSettings(settingsRes.value);
        setIsDarkMode(Boolean(settingsRes.value.darkMode));
        userSettings.update(settingsRes.value);
      }
    };

    hydrateUserData();
    return () => {
      mounted = false;
    };
  }, [user?.id, allVideos.length]);

  // Reset pagination when filters/view/search change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [activeView, activeFilter, appliedQuery, sortBy]);

  // Global `/` shortcut to focus search bar
  useEffect(() => {
    const onKeyDown = (e) => {
      if (isPlayerOpen || isShortsOpen) return;
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) return;
      if (e.key === '/' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        document.getElementById('streming-search')?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPlayerOpen, isShortsOpen]);

  const handleToggleTheme = useCallback(() => {
    setIsDarkMode((prev) => {
      const next = !prev;
      const updated = userSettings.update({ darkMode: next });
      setSettings(updated);
      if (user?.id) {
        api.library.saveSettings(user.id, updated).catch(() => {});
      }
      return next;
    });
  }, [user?.id]);

  const handleUpdateSettings = useCallback((patch) => {
    const updated = userSettings.update(patch);
    setSettings(updated);
    if (user?.id) {
      api.library.saveSettings(user.id, updated).catch(() => {
        showNotice('Pengaturan disimpan lokal (tabel streaming_user_settings belum aktif).', 'error');
      });
    }
  }, [user?.id, showNotice]);

  const handleSearchSubmit = useCallback((query) => {
    setAppliedQuery(String(query || '').trim());
    if (activeView === 'shorts' && String(query || '').trim()) {
      setActiveView('home');
    }
  }, [activeView]);

  const handleVoiceSearch = useCallback(() => {
    const Recognition = getSpeechRecognition();
    if (!Recognition) {
      showNotice('Pencarian suara tidak didukung di browser ini.', 'error');
      return;
    }
    const recognition = new Recognition();
    recognition.lang = 'id-ID';
    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => {
      setIsListening(false);
      showNotice('Pencarian suara gagal. Coba ulangi.', 'error');
    };
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setSearchQuery(transcript);
        setAppliedQuery(transcript.trim());
      }
    };
    try {
      recognition.start();
    } catch {
      setIsListening(false);
      showNotice('Tidak dapat memulai mikrofon.', 'error');
    }
  }, [showNotice]);

  const handleSelectView = useCallback((viewId) => {
    setActiveView(viewId);
    if (viewId !== 'home') {
      setActiveFilter('All');
    }
  }, []);

  const handleResetHome = useCallback(() => {
    setActiveView('home');
    setActiveFilter('All');
    setSearchQuery('');
    setAppliedQuery('');
    setSortBy('default');
  }, []);

  const handleVideoClick = useCallback((video) => {
    setSelectedVideo(video);
    setIsPlayerOpen(true);
    const updatedHistory = videoHistory.add(video);
    setHistoryList(updatedHistory);
    if (user?.id && video?.id) {
      api.library.upsertHistory(user.id, video.id, video.progress || 0).catch(() => {});
    }
  }, [user?.id]);

  const handleShortClick = useCallback((short) => {
    setSelectedShort(short);
    setIsShortsOpen(true);
  }, []);

  const likedIdSet = useMemo(() => new Set(likedList.map((v) => String(v.id))), [likedList]);
  const dislikedIdSet = useMemo(() => new Set(dislikedIds), [dislikedIds]);
  const savedIdSet = useMemo(() => new Set(watchLaterList.map((v) => String(v.id))), [watchLaterList]);
  const subscribedSet = useMemo(() => new Set(subscribedList), [subscribedList]);

  const syncVideoLikeCount = useCallback((videoId, nextCount) => {
    setAllVideos((prev) =>
      prev.map((item) => (String(item.id) === String(videoId) ? { ...item, likes: nextCount } : item))
    );
    setSelectedVideo((prev) =>
      prev && String(prev.id) === String(videoId) ? { ...prev, likes: nextCount } : prev
    );
  }, []);

  const handleToggleLike = useCallback(async (video) => {
    if (!video) return;
    const isCurrentlyLiked = likedIdSet.has(String(video.id));
    const nextReaction = isCurrentlyLiked ? null : 'like';

    likedVideos.toggle(video);
    setLikedList((prev) =>
      isCurrentlyLiked
        ? prev.filter((item) => String(item.id) !== String(video.id))
        : [video, ...prev.filter((item) => String(item.id) !== String(video.id))]
    );
    setDislikedIds((prev) => prev.filter((id) => id !== String(video.id)));
    const optimisticLikes = Math.max(0, Number(video.likes || 0) + (isCurrentlyLiked ? -1 : 1));
    syncVideoLikeCount(video.id, optimisticLikes);

    if (user?.id) {
      try {
        const res = await api.videos.setReaction(video.id, nextReaction);
        if (res && typeof res.likes === 'number') {
          syncVideoLikeCount(video.id, res.likes);
        }
        showNotice(isCurrentlyLiked ? 'Dihapus dari Video Disukai.' : 'Ditambahkan ke Video Disukai.');
        return;
      } catch {
        // Fallback to existing RPC increment_video_like if new migration not run yet
        try {
          const fb = await api.videos.like(video.id, !isCurrentlyLiked);
          if (fb && typeof fb.likes === 'number') {
            syncVideoLikeCount(video.id, fb.likes);
          }
          showNotice(isCurrentlyLiked ? 'Dihapus dari Video Disukai.' : 'Ditambahkan ke Video Disukai.');
          return;
        } catch {
          showNotice('Gagal menyimpan status suka ke database.', 'error');
          return;
        }
      }
    }
    showNotice(isCurrentlyLiked ? 'Dihapus dari Video Disukai.' : 'Ditambahkan ke Video Disukai.');
  }, [user?.id, likedIdSet, syncVideoLikeCount, showNotice]);

  const handleToggleDislike = useCallback(async (video) => {
    if (!video) return;
    const idStr = String(video.id);
    const wasDisliked = dislikedIdSet.has(idStr);
    const wasLiked = likedIdSet.has(idStr);
    const nextReaction = wasDisliked ? null : 'dislike';

    setDislikedIds((prev) =>
      wasDisliked ? prev.filter((id) => id !== idStr) : [...prev, idStr]
    );
    if (wasLiked) {
      setLikedList((prev) => prev.filter((item) => String(item.id) !== idStr));
      syncVideoLikeCount(video.id, Math.max(0, Number(video.likes || 0) - 1));
    }

    if (user?.id) {
      try {
        const res = await api.videos.setReaction(video.id, nextReaction);
        if (res && typeof res.likes === 'number') {
          syncVideoLikeCount(video.id, res.likes);
        }
      } catch {
        showNotice('Dislike belum tersimpan ke database (jalankan migrasi SQL streaming).', 'error');
      }
    }
  }, [user?.id, dislikedIdSet, likedIdSet, syncVideoLikeCount, showNotice]);

  const handleToggleWatchLater = useCallback(async (video) => {
    if (!video) return;
    const nowSaved = watchLater.toggle(video);
    setWatchLaterList((prev) =>
      nowSaved
        ? [video, ...prev.filter((item) => String(item.id) !== String(video.id))]
        : prev.filter((item) => String(item.id) !== String(video.id))
    );
    if (user?.id) {
      try {
        if (nowSaved) await api.library.addWatchLater(user.id, video.id);
        else await api.library.removeWatchLater(user.id, video.id);
      } catch {
        showNotice('Tonton Nanti disimpan lokal (jalankan migrasi SQL streaming).', 'error');
        return;
      }
    }
    showNotice(nowSaved ? 'Disimpan ke Tonton Nanti.' : 'Dihapus dari Tonton Nanti.');
  }, [user?.id, showNotice]);

  const handleToggleSubscribe = useCallback(async (channelName) => {
    if (!channelName) return;
    const nowSub = subscriptions.toggle(channelName);
    setSubscribedList((prev) =>
      nowSub ? [channelName, ...prev.filter((c) => c !== channelName)] : prev.filter((c) => c !== channelName)
    );
    if (user?.id) {
      try {
        if (nowSub) await api.library.addSubscription(user.id, channelName);
        else await api.library.removeSubscription(user.id, channelName);
      } catch {
        showNotice('Channel diikuti disimpan lokal (jalankan migrasi SQL streaming).', 'error');
        return;
      }
    }
    showNotice(nowSub ? `Mengikuti ${channelName}.` : `Berhenti mengikuti ${channelName}.`);
  }, [user?.id, showNotice]);

  const handleRemoveFromHistory = useCallback(async (videoId) => {
    const updated = videoHistory.remove(videoId);
    setHistoryList((prev) => prev.filter((item) => String(item.id) !== String(videoId)));
    if (user?.id) {
      try {
        await api.library.removeHistory(user.id, videoId);
      } catch {
        setHistoryList(updated);
      }
    }
    showNotice('Video dihapus dari riwayat.');
  }, [user?.id, showNotice]);

  const handleClearHistory = useCallback(async () => {
    videoHistory.clear();
    setHistoryList([]);
    if (user?.id) {
      try {
        await api.library.clearHistory(user.id);
      } catch {
        showNotice('Riwayat lokal dihapus (tabel DB belum aktif).', 'error');
        return;
      }
    }
    showNotice('Riwayat tonton dikosongkan.');
  }, [user?.id, showNotice]);

  const handleClearWatchLater = useCallback(async () => {
    watchLater.clear();
    setWatchLaterList([]);
    if (user?.id) {
      try {
        await api.library.clearWatchLater(user.id);
      } catch {
        showNotice('Daftar lokal dikosongkan (tabel DB belum aktif).', 'error');
        return;
      }
    }
    showNotice('Daftar Tonton Nanti dikosongkan.');
  }, [user?.id, showNotice]);

  const handleShare = useCallback(async (item) => {
    const url = window.location.href;
    const title = item?.title || 'JasPro Tubs';
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        showNotice('Tautan disalin ke clipboard.');
        return;
      }
    } catch {
      // User cancelled share or clipboard blocked
      return;
    }
    showNotice('Tidak dapat menyalin tautan secara otomatis.', 'error');
  }, [showNotice]);

  const handleToggleShortLike = useCallback(async (short) => {
    if (!short) return;
    const nowLiked = likedShorts.toggle(short);
    setLikedShortIds((prev) =>
      nowLiked ? Array.from(new Set([...prev, String(short.id)])) : prev.filter((id) => id !== String(short.id))
    );
    if (user?.id) {
      try {
        const res = await api.shorts.toggleLike(short.id);
        if (res && typeof res.likes === 'number') {
          setShorts((prev) =>
            prev.map((item) => (String(item.id) === String(short.id) ? { ...item, likes: res.likes } : item))
          );
          setSelectedShort((prev) =>
            prev && String(prev.id) === String(short.id) ? { ...prev, likes: res.likes } : prev
          );
        }
      } catch {
        showNotice('Like short disimpan lokal (jalankan migrasi SQL streaming).', 'error');
        return;
      }
    }
    showNotice(nowLiked ? 'Short disukai.' : 'Batal menyukai short.');
  }, [user?.id, showNotice]);

  const handleToggleShortSave = useCallback(async (short) => {
    if (!short) return;
    const nowSaved = savedShorts.toggle(short);
    setSavedShortIds((prev) =>
      nowSaved ? Array.from(new Set([...prev, String(short.id)])) : prev.filter((id) => id !== String(short.id))
    );
    if (user?.id) {
      try {
        await api.shorts.setSaved(user.id, short.id, nowSaved);
      } catch {
        showNotice('Short disimpan lokal (jalankan migrasi SQL streaming).', 'error');
        return;
      }
    }
    showNotice(nowSaved ? 'Short disimpan.' : 'Short dihapus dari simpanan.');
  }, [user?.id, showNotice]);

  // Extract real categories & suggestion pool from loaded videos
  const extraCategories = useMemo(() => {
    const set = new Set();
    allVideos.forEach((v) => {
      if (Array.isArray(v.category)) v.category.forEach((c) => c && set.add(c));
      else if (typeof v.category === 'string' && v.category) set.add(v.category);
    });
    return Array.from(set);
  }, [allVideos]);

  const suggestionsPool = useMemo(() => {
    return allVideos.map((v) => v.title).filter(Boolean).slice(0, 10);
  }, [allVideos]);

  // Compute displayed videos for current view + filter + search + sort
  const displayedVideos = useMemo(() => {
    let base = allVideos;

    if (activeView === 'live') {
      base = allVideos.filter((v) => Boolean(v.isLive));
    } else if (activeView === 'watchLater') {
      base = watchLaterList;
    } else if (activeView === 'history') {
      base = historyList;
    } else if (activeView === 'liked') {
      base = likedList;
    } else if (activeView.startsWith('channel:')) {
      const targetChannel = activeView.slice('channel:'.length);
      base = allVideos.filter((v) => v.channel === targetChannel);
    }

    if (activeView === 'home' && activeFilter !== 'All') {
      base = base.filter((v) => {
        const cats = Array.isArray(v.category) ? v.category : (v.category ? [v.category] : []);
        const tags = Array.isArray(v.tags) ? v.tags : [];
        return cats.some((c) => c.toLowerCase() === activeFilter.toLowerCase())
          || tags.some((t) => String(t).toLowerCase() === activeFilter.toLowerCase());
      });
    }

    const q = appliedQuery.toLowerCase();
    if (q) {
      base = base.filter((v) => {
        const hay = [
          v.title,
          v.channel,
          v.description,
          ...(Array.isArray(v.tags) ? v.tags : []),
          ...(Array.isArray(v.category) ? v.category : [v.category])
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      });
    }

    const sorted = [...base];
    if (sortBy === 'popular') {
      sorted.sort((a, b) => parseNumericViews(b.views) - parseNumericViews(a.views));
    } else if (sortBy === 'likes') {
      sorted.sort((a, b) => Number(b.likes || 0) - Number(a.likes || 0));
    } else if (sortBy === 'title') {
      sorted.sort((a, b) => String(a.title || '').localeCompare(String(b.title || ''), 'id'));
    }

    return sorted;
  }, [allVideos, activeView, activeFilter, appliedQuery, sortBy, watchLaterList, historyList, likedList]);

  const displayedShorts = useMemo(() => {
    const q = appliedQuery.toLowerCase();
    if (!q) return shorts;
    return shorts.filter((s) =>
      `${s.title || ''} ${s.channel || ''}`.toLowerCase().includes(q)
    );
  }, [shorts, appliedQuery]);

  const paginatedVideos = displayedVideos.slice(0, visibleCount);
  const hasMoreVideos = displayedVideos.length > visibleCount;

  const activeShortIndex = selectedShort
    ? displayedShorts.findIndex((s) => String(s.id) === String(selectedShort.id))
    : -1;

  const handleNextShort = useCallback(() => {
    if (activeShortIndex >= 0 && activeShortIndex < displayedShorts.length - 1) {
      setSelectedShort(displayedShorts[activeShortIndex + 1]);
    }
  }, [activeShortIndex, displayedShorts]);

  const handlePreviousShort = useCallback(() => {
    if (activeShortIndex > 0) {
      setSelectedShort(displayedShorts[activeShortIndex - 1]);
    }
  }, [activeShortIndex, displayedShorts]);

  const headerMeta = activeView.startsWith('channel:')
    ? {
        title: activeView.slice('channel:'.length),
        subtitle: 'Semua video dari channel ini.'
      }
    : (VIEW_META[activeView] || VIEW_META.home);

  const navCounts = useMemo(() => ({
    shorts: shorts.length,
    live: allVideos.filter((v) => v.isLive).length,
    watchLater: watchLaterList.length,
    history: historyList.length,
    liked: likedList.length
  }), [shorts.length, allVideos, watchLaterList.length, historyList.length, likedList.length]);

  const getEmptyStateContent = () => {
    if (appliedQuery) {
      return {
        title: `Tidak ada hasil untuk "${appliedQuery}"`,
        desc: 'Coba kata kunci lain atau hapus pencarian untuk melihat semua video.',
        actionLabel: 'Reset pencarian',
        onAction: () => {
          setSearchQuery('');
          setAppliedQuery('');
        }
      };
    }
    if (activeView === 'home' && activeFilter !== 'All') {
      return {
        title: `Belum ada video di kategori "${activeFilter}"`,
        desc: 'Pilih kategori lain atau tampilkan semua video.',
        actionLabel: 'Tampilkan semua',
        onAction: () => setActiveFilter('All')
      };
    }
    if (activeView === 'watchLater') {
      return {
        title: 'Daftar Tonton Nanti kosong',
        desc: 'Simpan video dari menu opsi atau tombol Simpan saat memutar video.',
        actionLabel: 'Jelajahi video',
        onAction: () => setActiveView('home')
      };
    }
    if (activeView === 'history') {
      return {
        title: 'Belum ada riwayat tonton',
        desc: 'Video yang kamu putar akan muncul di sini.',
        actionLabel: 'Jelajahi video',
        onAction: () => setActiveView('home')
      };
    }
    if (activeView === 'liked') {
      return {
        title: 'Belum ada video yang disukai',
        desc: 'Tekan tombol suka pada video untuk menyimpannya di sini.',
        actionLabel: 'Jelajahi video',
        onAction: () => setActiveView('home')
      };
    }
    if (activeView === 'live') {
      return {
        title: 'Tidak ada siaran langsung saat ini',
        desc: 'Cek kembali nanti atau tonton video lain di Beranda.',
        actionLabel: 'Ke Beranda',
        onAction: () => setActiveView('home')
      };
    }
    if (activeView === 'shorts') {
      return {
        title: 'Belum ada video Shorts',
        desc: 'Video pendek akan tampil di sini setelah ditambahkan ke database.',
        actionLabel: 'Ke Beranda',
        onAction: () => setActiveView('home')
      };
    }
    return {
      title: 'Belum ada video tersedia',
      desc: 'Tidak ada data video yang ditemukan di server saat ini.',
      actionLabel: 'Muat ulang',
      onAction: loadData
    };
  };

  const emptyState = getEmptyStateContent();

  return (
    <div
      className={`streming-shell ${isDarkMode ? 'theme-dark' : 'theme-light'} min-h-screen flex`}
      style={{
        backgroundColor: 'var(--theme-bg)',
        color: 'var(--theme-text)'
      }}
    >
      <Sidebar
        isCollapsed={isSidebarCollapsed}
        isMobileOpen={isMobileMenuOpen}
        onToggleDesktop={() => setIsSidebarCollapsed((prev) => !prev)}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
        activeView={activeView}
        onSelectView={handleSelectView}
        counts={navCounts}
        subscribedChannels={subscribedList}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <Header
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          onSearchSubmit={handleSearchSubmit}
          onVoiceSearch={handleVoiceSearch}
          isListening={isListening}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          onResetHome={handleResetHome}
          isDarkMode={isDarkMode}
          onToggleTheme={handleToggleTheme}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          suggestionsPool={suggestionsPool}
        />

        {activeView === 'home' && (
          <FilterBar
            activeFilter={activeFilter}
            onFilterChange={setActiveFilter}
            extraCategories={extraCategories}
          />
        )}

        <main className="flex-1 px-4 lg:px-6 py-6 max-w-[1600px] w-full mx-auto">
          {/* View heading & controls */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--theme-text)' }}>
                {headerMeta.title}
              </h1>
              <p className="mt-1 text-sm" style={{ color: 'var(--theme-text-muted)' }}>
                {headerMeta.subtitle}
                {!loading && activeView !== 'shorts' && displayedVideos.length > 0 && (
                  <span className="ml-2 tabular-nums">({displayedVideos.length} video)</span>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeView === 'history' && historyList.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearHistory}
                  className="h-9 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border transition-colors"
                  style={{
                    color: 'var(--theme-danger)',
                    backgroundColor: 'var(--theme-danger-soft)',
                    borderColor: 'transparent'
                  }}
                >
                  <Trash2 size={14} aria-hidden="true" />
                  <span>Hapus semua</span>
                </button>
              )}

              {activeView === 'watchLater' && watchLaterList.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearWatchLater}
                  className="h-9 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border transition-colors"
                  style={{
                    color: 'var(--theme-danger)',
                    backgroundColor: 'var(--theme-danger-soft)',
                    borderColor: 'transparent'
                  }}
                >
                  <Trash2 size={14} aria-hidden="true" />
                  <span>Kosongkan</span>
                </button>
              )}

              {activeView !== 'shorts' && (
                <>
                  <label htmlFor="video-sort" className="sr-only">
                    Urutkan video
                  </label>
                  <select
                    id="video-sort"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="h-9 px-3 rounded-lg text-sm border outline-none"
                    style={{
                      backgroundColor: 'var(--theme-surface)',
                      borderColor: 'var(--theme-border-strong)',
                      color: 'var(--theme-text)'
                    }}
                  >
                    <option value="default">Urutan default</option>
                    <option value="popular">Paling banyak ditonton</option>
                    <option value="likes">Paling banyak disukai</option>
                    <option value="title">Judul A-Z</option>
                  </select>

                  <div
                    className="inline-flex items-center p-0.5 rounded-lg border"
                    style={{
                      backgroundColor: 'var(--theme-surface)',
                      borderColor: 'var(--theme-border)'
                    }}
                    role="group"
                    aria-label="Mode tampilan"
                  >
                    <button
                      type="button"
                      onClick={() => setViewMode('grid')}
                      aria-label="Tampilan kisi"
                      aria-pressed={viewMode === 'grid'}
                      className="w-8 h-8 rounded-md flex items-center justify-center transition-colors"
                      style={{
                        backgroundColor: viewMode === 'grid' ? 'var(--theme-accent-soft)' : 'transparent',
                        color: viewMode === 'grid' ? 'var(--theme-accent-text)' : 'var(--theme-text-muted)'
                      }}
                    >
                      <LayoutGrid size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('list')}
                      aria-label="Tampilan daftar"
                      aria-pressed={viewMode === 'list'}
                      className="w-8 h-8 rounded-md flex items-center justify-center transition-colors"
                      style={{
                        backgroundColor: viewMode === 'list' ? 'var(--theme-accent-soft)' : 'transparent',
                        color: viewMode === 'list' ? 'var(--theme-accent-text)' : 'var(--theme-text-muted)'
                      }}
                    >
                      <List size={16} aria-hidden="true" />
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Content area */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5" aria-busy="true">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="space-y-3 animate-pulse">
                  <div
                    className="w-full aspect-video rounded-xl"
                    style={{ backgroundColor: 'var(--theme-surface-elevated)' }}
                  />
                  <div className="flex gap-3">
                    <div
                      className="w-9 h-9 rounded-full shrink-0"
                      style={{ backgroundColor: 'var(--theme-surface-elevated)' }}
                    />
                    <div className="flex-1 space-y-2 pt-1">
                      <div
                        className="h-3.5 rounded w-11/12"
                        style={{ backgroundColor: 'var(--theme-surface-elevated)' }}
                      />
                      <div
                        className="h-3 rounded w-1/2"
                        style={{ backgroundColor: 'var(--theme-surface-elevated)' }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : errorMsg && activeView !== 'watchLater' && activeView !== 'history' && activeView !== 'liked' ? (
            <div
              className="rounded-xl border p-8 sm:p-12 text-center max-w-lg mx-auto my-8"
              style={{
                backgroundColor: 'var(--theme-surface)',
                borderColor: 'var(--theme-border)'
              }}
            >
              <AlertCircle
                size={32}
                className="mx-auto mb-3"
                style={{ color: 'var(--theme-danger)' }}
                aria-hidden="true"
              />
              <h2 className="text-base font-semibold mb-1.5" style={{ color: 'var(--theme-text)' }}>
                Gagal memuat data streaming
              </h2>
              <p className="text-sm mb-5" style={{ color: 'var(--theme-text-muted)' }}>
                {errorMsg}
              </p>
              <button
                type="button"
                onClick={loadData}
                className="h-10 px-5 rounded-lg text-sm font-medium inline-flex items-center gap-2 transition-colors"
                style={{ backgroundColor: 'var(--theme-accent)', color: '#041219' }}
              >
                <RefreshCw size={15} aria-hidden="true" />
                <span>Coba lagi</span>
              </button>
            </div>
          ) : activeView === 'shorts' ? (
            displayedShorts.length === 0 ? (
              <div
                className="rounded-xl border p-10 text-center max-w-md mx-auto my-8"
                style={{
                  backgroundColor: 'var(--theme-surface)',
                  borderColor: 'var(--theme-border)'
                }}
              >
                <Clapperboard
                  size={30}
                  className="mx-auto mb-3"
                  style={{ color: 'var(--theme-text-muted)' }}
                  aria-hidden="true"
                />
                <h2 className="text-base font-semibold mb-1" style={{ color: 'var(--theme-text)' }}>
                  {emptyState.title}
                </h2>
                <p className="text-sm mb-5" style={{ color: 'var(--theme-text-muted)' }}>
                  {emptyState.desc}
                </p>
                <button
                  type="button"
                  onClick={emptyState.onAction}
                  className="h-10 px-5 rounded-lg text-sm font-medium transition-colors"
                  style={{ backgroundColor: 'var(--theme-accent)', color: '#041219' }}
                >
                  {emptyState.actionLabel}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {displayedShorts.map((short) => (
                  <button
                    key={short.id}
                    type="button"
                    onClick={() => handleShortClick(short)}
                    className="text-left group"
                  >
                    <div
                      className="relative aspect-[9/16] rounded-xl overflow-hidden mb-2 border"
                      style={{
                        backgroundColor: 'var(--theme-surface-elevated)',
                        borderColor: 'var(--theme-border)'
                      }}
                    >
                      {short.thumbnail ? (
                        <img
                          src={short.thumbnail}
                          alt={short.title || 'Short thumbnail'}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center" style={{ color: 'var(--theme-text-muted)' }}>
                          <Film size={24} aria-hidden="true" />
                        </div>
                      )}
                      {short.duration && (
                        <span className="absolute bottom-2 right-2 bg-black/80 text-white text-xs px-1.5 py-0.5 rounded tabular-nums">
                          {short.duration}
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-semibold line-clamp-2 leading-snug" style={{ color: 'var(--theme-text)' }}>
                      {short.title}
                    </h3>
                    {short.views && (
                      <p className="text-xs mt-0.5" style={{ color: 'var(--theme-text-muted)' }}>
                        {short.views}
                      </p>
                    )}
                  </button>
                ))}
              </div>
            )
          ) : paginatedVideos.length === 0 ? (
            <div
              className="rounded-xl border p-10 text-center max-w-md mx-auto my-8"
              style={{
                backgroundColor: 'var(--theme-surface)',
                borderColor: 'var(--theme-border)'
              }}
            >
              <Search
                size={30}
                className="mx-auto mb-3"
                style={{ color: 'var(--theme-text-muted)' }}
                aria-hidden="true"
              />
              <h2 className="text-base font-semibold mb-1" style={{ color: 'var(--theme-text)' }}>
                {emptyState.title}
              </h2>
              <p className="text-sm mb-5" style={{ color: 'var(--theme-text-muted)' }}>
                {emptyState.desc}
              </p>
              <button
                type="button"
                onClick={emptyState.onAction}
                className="h-10 px-5 rounded-lg text-sm font-medium transition-colors"
                style={{ backgroundColor: 'var(--theme-accent)', color: '#041219' }}
              >
                {emptyState.actionLabel}
              </button>
            </div>
          ) : (
            <>
              {viewMode === 'grid' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-5 gap-y-7">
                  {paginatedVideos.map((video) => (
                    <VideoCard
                      key={video.id}
                      video={video}
                      layout="grid"
                      isLiked={likedIdSet.has(String(video.id))}
                      isSaved={savedIdSet.has(String(video.id))}
                      isSubscribed={subscribedSet.has(video.channel)}
                      onVideoClick={handleVideoClick}
                      onToggleLike={handleToggleLike}
                      onToggleWatchLater={handleToggleWatchLater}
                      onToggleSubscribe={handleToggleSubscribe}
                      onShare={handleShare}
                      showRemoveHistory={activeView === 'history'}
                      onRemoveFromHistory={handleRemoveFromHistory}
                    />
                  ))}
                </div>
              ) : (
                <div className="space-y-3 max-w-4xl">
                  {paginatedVideos.map((video) => (
                    <VideoCard
                      key={video.id}
                      video={video}
                      layout="list"
                      isLiked={likedIdSet.has(String(video.id))}
                      isSaved={savedIdSet.has(String(video.id))}
                      isSubscribed={subscribedSet.has(video.channel)}
                      onVideoClick={handleVideoClick}
                      onToggleLike={handleToggleLike}
                      onToggleWatchLater={handleToggleWatchLater}
                      onToggleSubscribe={handleToggleSubscribe}
                      onShare={handleShare}
                      showRemoveHistory={activeView === 'history'}
                      onRemoveFromHistory={handleRemoveFromHistory}
                    />
                  ))}
                </div>
              )}

              {hasMoreVideos && (
                <div className="flex justify-center mt-10">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                    className="h-10 px-6 rounded-lg text-sm font-medium border transition-colors hover:bg-[var(--theme-surface-hover)]"
                    style={{
                      backgroundColor: 'var(--theme-surface)',
                      borderColor: 'var(--theme-border-strong)',
                      color: 'var(--theme-text)'
                    }}
                  >
                    Muat lebih banyak ({displayedVideos.length - visibleCount} tersisa)
                  </button>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Video Player Modal */}
      {isPlayerOpen && selectedVideo && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 bg-slate-950/90 text-white flex items-center justify-center text-sm">
              Memuat pemutar video...
            </div>
          }
        >
          <VideoPlayerModal
            video={selectedVideo}
            isOpen={isPlayerOpen}
            onClose={() => setIsPlayerOpen(false)}
            allVideos={allVideos}
            settings={settings}
            isLiked={likedIdSet.has(String(selectedVideo.id))}
            isDisliked={dislikedIdSet.has(String(selectedVideo.id))}
            isSaved={savedIdSet.has(String(selectedVideo.id))}
            isSubscribed={subscribedSet.has(selectedVideo.channel)}
            onSelectVideo={handleVideoClick}
            onToggleLike={handleToggleLike}
            onToggleDislike={handleToggleDislike}
            onToggleWatchLater={handleToggleWatchLater}
            onToggleSubscribe={handleToggleSubscribe}
            onShare={handleShare}
          />
        </Suspense>
      )}

      {/* Shorts Player Modal */}
      {isShortsOpen && selectedShort && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 bg-black/90 text-white flex items-center justify-center text-sm">
              Memuat pemutar Shorts...
            </div>
          }
        >
          <ShortsPlayer
            short={selectedShort}
            isOpen={isShortsOpen}
            onClose={() => setIsShortsOpen(false)}
            onNext={handleNextShort}
            onPrevious={handlePreviousShort}
            hasNext={activeShortIndex >= 0 && activeShortIndex < displayedShorts.length - 1}
            hasPrevious={activeShortIndex > 0}
            isLiked={likedShortIds.includes(String(selectedShort.id))}
            isSaved={savedShortIds.includes(String(selectedShort.id))}
            isSubscribed={subscribedSet.has(selectedShort.channel)}
            onToggleLike={handleToggleShortLike}
            onToggleSave={handleToggleShortSave}
            onToggleSubscribe={handleToggleSubscribe}
            onShare={handleShare}
          />
        </Suspense>
      )}

      {/* Subtle feedback toast */}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-[60] px-4 py-2.5 rounded-lg border shadow-lg text-sm font-medium"
          style={{
            backgroundColor: 'var(--theme-surface)',
            borderColor: notice.tone === 'error' ? 'var(--theme-danger)' : 'var(--theme-border-strong)',
            color: notice.tone === 'error' ? 'var(--theme-danger)' : 'var(--theme-text)'
          }}
        >
          {notice.message}
        </div>
      )}
    </div>
  );
};

export default Tubs;
