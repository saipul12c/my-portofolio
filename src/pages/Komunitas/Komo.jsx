import { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Plus, Sun, Moon, X, CheckCircle2, AlertCircle } from 'lucide-react';

import CommunityStatistics from './components/CommunityStatistics';
import CommunityFilters from './components/CommunityFilters';
import CommunityGrid from './components/CommunityGrid';
import CommunityModal from './components/CommunityModal';
import CommunityForm from './components/CommunityForm';
import { useCommunity } from '../../context/useCommunity';
import communityApi from './lib/communityApi';
import { uploadMedia } from '../../utils/storageHelper';

const EMPTY_FORM = {
  name: '',
  description: '',
  category: '',
  members: 0,
  location: '',
  contact_email: '',
  contact_phone: '',
  contact_website: '',
  social_media_facebook: '',
  social_media_twitter: '',
  social_media_instagram: '',
  social_media_linkedin: '',
  tags: [],
  is_active: true,
  image_url: '',
  image_file: null,
};

const getInitialTheme = () => {
  try {
    const saved = localStorage.getItem('komunitas_theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore storage errors
  }
  return 'dark';
};

const getInitialViewMode = () => {
  try {
    const saved = localStorage.getItem('komunitas_view_mode');
    if (saved === 'list' || saved === 'grid') return saved;
  } catch {
    // ignore storage errors
  }
  return 'grid';
};

const Komunitas = () => {
  const { setSelectedCommunity: setSelectedCommunityGlobal } = useCommunity();
  const [communities, setCommunities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statistics, setStatistics] = useState(null);

  const [theme, setTheme] = useState(getInitialTheme);
  const [viewMode, setViewMode] = useState(getInitialViewMode);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [showActiveOnly, setShowActiveOnly] = useState(true);
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState('asc');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 9;

  const [showModal, setShowModal] = useState(false);
  const [selectedCommunity, setSelectedCommunity] = useState(null);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [feedback, setFeedback] = useState(null);

  const showFeedback = useCallback((type, message) => {
    setFeedback({ type, message });
  }, []);

  useEffect(() => {
    if (!feedback) return undefined;
    const timer = setTimeout(() => setFeedback(null), 5000);
    return () => clearTimeout(timer);
  }, [feedback]);

  useEffect(() => {
    try {
      localStorage.setItem('komunitas_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem('komunitas_view_mode', viewMode);
    } catch {
      // ignore storage errors
    }
  }, [viewMode]);

  useEffect(() => {
    if (!deleteTarget) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isDeleting) setDeleteTarget(null);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [deleteTarget, isDeleting]);

  const fetchCommunities = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const data = await communityApi.communities.list();
      setCommunities(data);
    } catch (err) {
      setError('Tidak dapat terhubung ke layanan data komunitas. Periksa koneksi Anda lalu coba lagi.');
      console.error('Error fetching communities:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchStatistics = useCallback(async () => {
    try {
      const stats = await communityApi.communities.getStats();
      setStatistics(stats);
    } catch (err) {
      console.error('Error fetching statistics:', err);
    }
  }, []);

  useEffect(() => {
    fetchCommunities();
    fetchStatistics();
  }, [fetchCommunities, fetchStatistics]);

  const categories = useMemo(
    () => [...new Set(communities.map((c) => c.category).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [communities]
  );

  const categoryCounts = useMemo(() => {
    const counts = {};
    communities.forEach((c) => {
      if (c.category) {
        counts[c.category] = (counts[c.category] || 0) + 1;
      }
    });
    return counts;
  }, [communities]);

  const filteredCommunities = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = communities.filter((community) => {
      if (showActiveOnly && community.is_active === false) return false;
      if (selectedCategory && community.category !== selectedCategory) return false;
      if (q) {
        const matchName = community.name?.toLowerCase().includes(q);
        const matchDesc = community.description?.toLowerCase().includes(q);
        const matchLoc = community.location?.toLowerCase().includes(q);
        const matchTag = community.tags?.some((t) => t.toLowerCase().includes(q));
        if (!matchName && !matchDesc && !matchLoc && !matchTag) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'name') {
        const cmp = (a.name || '').localeCompare(b.name || '');
        return sortOrder === 'asc' ? cmp : -cmp;
      }
      if (sortBy === 'members') {
        const diff = (a.members || 0) - (b.members || 0);
        return sortOrder === 'asc' ? diff : -diff;
      }
      if (sortBy === 'created_at') {
        const diff = new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime();
        return sortOrder === 'asc' ? diff : -diff;
      }
      return 0;
    });
  }, [communities, searchTerm, selectedCategory, showActiveOnly, sortBy, sortOrder]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedCategory, showActiveOnly, sortBy, sortOrder]);

  const hasActiveFilters = Boolean(searchTerm.trim()) || Boolean(selectedCategory) || !showActiveOnly;

  const totalPages = Math.max(1, Math.ceil(filteredCommunities.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const currentItems = filteredCommunities.slice(
    (safePage - 1) * itemsPerPage,
    safePage * itemsPerPage
  );

  const openCreateForm = () => {
    setEditingId(null);
    setFormData({ ...EMPTY_FORM });
    setFormError('');
    setShowForm(true);
  };

  const handleResetFilters = () => {
    setSearchTerm('');
    setSelectedCategory('');
    setShowActiveOnly(true);
  };

  const handleViewDetails = (community) => {
    setSelectedCommunity(community);
    if (setSelectedCommunityGlobal) setSelectedCommunityGlobal(community);
    setShowModal(true);
  };

  const handleEdit = (community) => {
    setFormData({
      name: community.name || '',
      description: community.description || '',
      category: community.category || '',
      members: community.members || 0,
      location: community.location || '',
      contact_email: community.contact?.email || '',
      contact_phone: community.contact?.phone || '',
      contact_website: community.contact?.website || '',
      social_media_facebook: community.social_media?.facebook || '',
      social_media_twitter: community.social_media?.twitter || '',
      social_media_instagram: community.social_media?.instagram || '',
      social_media_linkedin: community.social_media?.linkedin || '',
      tags: Array.isArray(community.tags) ? community.tags : [],
      is_active: community.is_active !== false,
      image_url: community.image_url || '',
      image_file: null,
    });
    setEditingId(community.id);
    setFormError('');
    setShowForm(true);
    if (setSelectedCommunityGlobal) setSelectedCommunityGlobal(community);
  };

  const handleRequestDelete = (target) => {
    if (typeof target === 'object' && target !== null) {
      setDeleteTarget(target);
      return;
    }
    const found = communities.find((c) => c.id === target);
    setDeleteTarget(found || { id: target, name: 'komunitas ini' });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setIsDeleting(true);
      await communityApi.communities.delete(deleteTarget.id);
      await Promise.all([fetchCommunities(), fetchStatistics()]);
      showFeedback('success', `Komunitas "${deleteTarget.name}" berhasil dihapus.`);
      setDeleteTarget(null);
    } catch (err) {
      showFeedback('error', 'Gagal menghapus komunitas. Silakan coba lagi.');
      console.error('Error deleting community:', err);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.name.trim()) {
      setFormError('Nama komunitas wajib diisi.');
      return;
    }
    if (!formData.category.trim()) {
      setFormError('Pilih salah satu kategori komunitas.');
      return;
    }

    try {
      setIsSubmitting(true);
      let currentImageUrl = formData.image_url;

      if (formData.image_file) {
        try {
          currentImageUrl = await uploadMedia(formData.image_file, 'media', 'communities');
        } catch (err) {
          console.error('Failed to upload image:', err);
          setFormError('Gagal mengunggah gambar. Anda dapat menyimpan tanpa gambar atau mencoba file lain.');
          setIsSubmitting(false);
          return;
        }
      }

      const { image_file: _ImageFile, ...submissionData } = formData;
      const communityData = {
        ...submissionData,
        name: formData.name.trim(),
        image_url: currentImageUrl,
        members: Math.max(0, parseInt(formData.members, 10) || 0),
        tags: Array.isArray(formData.tags) ? formData.tags : [],
        updated_at: new Date().toISOString(),
      };

      if (editingId) {
        await communityApi.communities.update(editingId, communityData);
        showFeedback('success', `Perubahan pada "${communityData.name}" tersimpan.`);
      } else {
        await communityApi.communities.create(communityData);
        showFeedback('success', `Komunitas "${communityData.name}" berhasil ditambahkan.`);
      }

      await Promise.all([fetchCommunities(), fetchStatistics()]);
      setShowForm(false);
      setEditingId(null);
      setFormData({ ...EMPTY_FORM });
    } catch (err) {
      setFormError('Terjadi kesalahan saat menyimpan data komunitas. Silakan coba lagi.');
      console.error('Error saving community:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    const newVal =
      type === 'checkbox'
        ? checked
        : type === 'number'
          ? value === ''
            ? ''
            : Number(value)
          : value;
    setFormData((prev) => ({
      ...prev,
      [name]: newVal,
    }));
  };

  const handleClearImage = () => {
    setFormData((prev) => ({ ...prev, image_url: '', image_file: null }));
  };

  const handlePageChange = (page) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div
      className={`komunitas-shell ${theme === 'light' ? 'theme-light' : 'theme-dark'} min-h-screen bg-[var(--theme-bg)] text-[var(--theme-text)] transition-colors`}
    >
      {/* Top navigation & action bar */}
      <header className="border-b border-[var(--theme-border)] bg-[var(--theme-surface)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 min-h-[44px] px-2 -ml-2 rounded-lg text-sm font-medium text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] transition-colors"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Beranda</span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              className="w-10 h-10 inline-flex items-center justify-center rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:border-[var(--theme-border-strong)] transition-colors"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-lg bg-[var(--theme-accent)] text-[#020617] text-sm font-semibold hover:bg-[var(--theme-accent-hover)] transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Tambah komunitas</span>
            </button>
          </div>
        </div>
      </header>

      {/* Editorial directory heading + inline metrics */}
      <div className="border-b border-[var(--theme-border)] bg-[var(--theme-bg)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--theme-text)]">
              Komunitas Indonesia
            </h1>
            <p className="mt-2 text-sm sm:text-base text-[var(--theme-text-muted)] leading-relaxed">
              Jelajahi, kelola, dan temukan komunitas berdasarkan bidang keahlian maupun kota.
            </p>
          </div>

          <CommunityStatistics statistics={statistics} loading={loading && !statistics} />
        </div>
      </div>

      {/* Inline feedback banner */}
      {feedback && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${
              feedback.type === 'error'
                ? 'border-[var(--theme-danger)]/35 bg-[var(--theme-danger-soft)] text-[var(--theme-danger)]'
                : 'border-[var(--theme-success)]/35 bg-[var(--theme-success-soft)] text-[var(--theme-success)]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {feedback.type === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{feedback.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Tutup notifikasi"
              className="p-1 rounded hover:opacity-75 transition-opacity"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Main directory workspace */}
      <div>
        <CommunityFilters
          searchTerm={searchTerm}
          onSearchChange={(e) => setSearchTerm(e.target.value)}
          onClearSearch={() => setSearchTerm('')}
          selectedCategory={selectedCategory}
          onCategoryFilter={setSelectedCategory}
          showActiveOnly={showActiveOnly}
          onActiveOnlyChange={setShowActiveOnly}
          sortBy={sortBy}
          sortOrder={sortOrder}
          onSortChange={(nextBy, nextOrder) => {
            setSortBy(nextBy);
            setSortOrder(nextOrder);
          }}
          categories={categories}
          categoryCounts={categoryCounts}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          totalResults={filteredCommunities.length}
          totalAll={communities.length}
          hasActiveFilters={hasActiveFilters}
          onResetFilters={handleResetFilters}
        />

        <CommunityGrid
          communities={currentItems}
          loading={loading}
          error={error}
          viewMode={viewMode}
          hasActiveFilters={hasActiveFilters}
          totalAll={communities.length}
          onRetry={() => {
            fetchCommunities();
            fetchStatistics();
          }}
          onResetFilters={handleResetFilters}
          onAddCommunity={openCreateForm}
          onViewDetails={handleViewDetails}
          onEdit={handleEdit}
          onDelete={handleRequestDelete}
          currentPage={safePage}
          totalPages={totalPages}
          onPageChange={handlePageChange}
        />
      </div>

      {/* Detail Modal */}
      <CommunityModal
        showModal={showModal}
        selectedCommunity={selectedCommunity}
        onClose={() => setShowModal(false)}
        onEdit={handleEdit}
        onDelete={handleRequestDelete}
      />

      {/* Add / Edit Form Modal */}
      <CommunityForm
        showForm={showForm}
        editingId={editingId}
        formData={formData}
        formError={formError}
        isSubmitting={isSubmitting}
        onInputChange={handleInputChange}
        onClearImage={handleClearImage}
        onSubmit={handleSubmit}
        onClose={() => {
          if (!isSubmitting) setShowForm(false);
        }}
      />

      {/* Delete Confirmation Dialog */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--theme-overlay)]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
          onClick={() => {
            if (!isDeleting) setDeleteTarget(null);
          }}
        >
          <div
            className="w-full max-w-md rounded-xl border border-[var(--theme-border-strong)] bg-[var(--theme-surface)] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2
              id="delete-dialog-title"
              className="text-lg font-semibold text-[var(--theme-text)]"
            >
              Hapus komunitas?
            </h2>
            <p className="mt-2 text-sm text-[var(--theme-text-muted)] leading-relaxed">
              Anda akan menghapus <strong className="font-semibold text-[var(--theme-text)]">{deleteTarget.name}</strong> dari direktori. Tindakan ini tidak dapat dibatalkan.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
                className="min-h-[44px] px-4 rounded-lg border border-[var(--theme-border-strong)] bg-[var(--theme-bg)] text-sm font-medium text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] disabled:opacity-40 transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="min-h-[44px] px-5 rounded-lg bg-[var(--theme-danger)] text-white text-sm font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity"
              >
                {isDeleting ? 'Menghapus...' : 'Hapus komunitas'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Komunitas;
