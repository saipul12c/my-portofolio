import { useState } from 'react';
import {
  Users,
  MapPin,
  Calendar,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  RotateCcw,
  Plus,
} from 'lucide-react';

const getInitials = (name = '') => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'KM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
};

const formatDate = (value) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const CommunityMedia = ({ imageUrl, name, compact = false }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(imageUrl) && !imgFailed;

  if (compact) {
    return (
      <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0 border border-[var(--theme-border)] bg-[var(--theme-surface-elevated)] flex items-center justify-center">
        {showImage ? (
          <img
            src={imageUrl}
            alt={`Gambar ${name}`}
            width={48}
            height={48}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <span
            className="text-sm font-semibold tracking-tight text-[var(--theme-accent-text)] select-none"
            aria-hidden="true"
          >
            {getInitials(name)}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="relative aspect-[16/7] w-full overflow-hidden border-b border-[var(--theme-border)] bg-[var(--theme-surface-elevated)] flex items-center justify-center">
      {showImage ? (
        <img
          src={imageUrl}
          alt={`Banner ${name}`}
          width={640}
          height={280}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span
          className="text-3xl font-semibold tracking-tight text-[var(--theme-text-muted)]/60 select-none"
          aria-hidden="true"
        >
          {getInitials(name)}
        </span>
      )}
    </div>
  );
};

const getPageNumbers = (current, total) => {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages = [1];
  if (current > 3) pages.push('ellipsis-start');
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let i = start; i <= end; i += 1) pages.push(i);
  if (current < total - 2) pages.push('ellipsis-end');
  pages.push(total);
  return pages;
};

const CommunityGrid = ({
  communities,
  loading,
  error,
  viewMode = 'grid',
  hasActiveFilters,
  totalAll,
  onRetry,
  onResetFilters,
  onAddCommunity,
  onViewDetails,
  onEdit,
  onDelete,
  currentPage,
  totalPages,
  onPageChange,
}) => {
  if (loading) {
    return (
      <section
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8"
        aria-busy="true"
        aria-label="Memuat daftar komunitas"
      >
        <p className="sr-only">Memuat data komunitas dari server...</p>
        {viewMode === 'list' ? (
          <div className="border border-[var(--theme-border)] rounded-xl overflow-hidden divide-y divide-[var(--theme-border)] bg-[var(--theme-surface)]">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="p-4 flex items-center gap-4 animate-pulse">
                <div className="w-12 h-12 rounded-lg bg-[var(--theme-surface-hover)] shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-1/3 rounded bg-[var(--theme-surface-hover)]" />
                  <div className="h-3 w-2/3 rounded bg-[var(--theme-surface-hover)]" />
                </div>
                <div className="hidden md:block h-4 w-24 rounded bg-[var(--theme-surface-hover)]" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden animate-pulse"
              >
                <div className="aspect-[16/7] w-full bg-[var(--theme-surface-hover)]" />
                <div className="p-5 space-y-3">
                  <div className="h-4 w-24 rounded bg-[var(--theme-surface-hover)]" />
                  <div className="h-5 w-3/4 rounded bg-[var(--theme-surface-hover)]" />
                  <div className="h-4 w-full rounded bg-[var(--theme-surface-hover)]" />
                  <div className="h-4 w-2/3 rounded bg-[var(--theme-surface-hover)]" />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    );
  }

  if (error) {
    return (
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div
          role="alert"
          className="max-w-lg mx-auto rounded-xl border border-[var(--theme-danger)]/35 bg-[var(--theme-danger-soft)] p-6 text-center"
        >
          <AlertCircle className="w-8 h-8 text-[var(--theme-danger)] mx-auto mb-3" aria-hidden="true" />
          <h2 className="text-base font-semibold text-[var(--theme-text)] mb-1">
            Gagal memuat daftar komunitas
          </h2>
          <p className="text-sm text-[var(--theme-text-muted)] mb-5">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-lg bg-[var(--theme-accent)] text-[#0f172a] font-semibold text-sm hover:bg-[var(--theme-accent-hover)] transition-colors"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            Muat ulang
          </button>
        </div>
      </section>
    );
  }

  if (communities.length === 0) {
    const isEmptyDatabase = totalAll === 0 && !hasActiveFilters;
    return (
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="max-w-md mx-auto rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-8 text-center">
          <Users className="w-10 h-10 text-[var(--theme-text-muted)] mx-auto mb-3" aria-hidden="true" />
          <h2 className="text-lg font-semibold text-[var(--theme-text)] mb-1.5">
            {isEmptyDatabase
              ? 'Belum ada komunitas terdaftar'
              : 'Tidak ada hasil yang cocok'}
          </h2>
          <p className="text-sm text-[var(--theme-text-muted)] mb-6">
            {isEmptyDatabase
              ? 'Mulai bangun direktori dengan menambahkan komunitas pertama Anda.'
              : 'Coba ubah kata kunci pencarian, kategori, atau tampilkan juga komunitas non-aktif.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-lg border border-[var(--theme-border-strong)] bg-[var(--theme-bg)] text-sm font-medium text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] transition-colors"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Reset filter
              </button>
            )}
            <button
              type="button"
              onClick={onAddCommunity}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-lg bg-[var(--theme-accent)] text-[#0f172a] font-semibold text-sm hover:bg-[var(--theme-accent-hover)] transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Tambah komunitas
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8"
      aria-label="Daftar komunitas"
    >
      {viewMode === 'list' ? (
        <div className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-[var(--theme-border)] text-xs font-medium text-[var(--theme-text-muted)]">
                <th scope="col" className="py-3 pl-5 pr-4">Komunitas</th>
                <th scope="col" className="py-3 px-4">Kategori</th>
                <th scope="col" className="py-3 px-4">Lokasi</th>
                <th scope="col" className="py-3 px-4 text-right">Anggota</th>
                <th scope="col" className="py-3 px-4">Status</th>
                <th scope="col" className="py-3 pl-4 pr-5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--theme-border)]">
              {communities.map((community) => {
                const isActive = community.is_active !== false;
                return (
                  <tr
                    key={community.id}
                    className="hover:bg-[var(--theme-surface-hover)]/60 transition-colors"
                  >
                    <td className="py-3.5 pl-5 pr-4">
                      <div className="flex items-center gap-3.5 min-w-0 max-w-md">
                        <CommunityMedia
                          imageUrl={community.image_url}
                          name={community.name}
                          compact
                        />
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => onViewDetails(community)}
                            className="font-semibold text-sm text-[var(--theme-text)] hover:text-[var(--theme-accent-text)] transition-colors text-left truncate block max-w-full"
                          >
                            {community.name}
                          </button>
                          {community.description && (
                            <p className="text-xs text-[var(--theme-text-muted)] truncate mt-0.5">
                              {community.description}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-sm text-[var(--theme-text)] whitespace-nowrap">
                      {community.category || (
                        <span className="text-[var(--theme-text-muted)]">-</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-sm text-[var(--theme-text-muted)] whitespace-nowrap">
                      {community.location || '-'}
                    </td>
                    <td className="py-3.5 px-4 text-sm font-medium text-[var(--theme-text)] text-right tabular-nums whitespace-nowrap">
                      {(community.members || 0).toLocaleString('id-ID')}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                          isActive
                            ? 'text-[var(--theme-success)]'
                            : 'text-[var(--theme-text-muted)]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isActive
                              ? 'bg-[var(--theme-success)]'
                              : 'bg-[var(--theme-text-muted)]'
                          }`}
                          aria-hidden="true"
                        />
                        {isActive ? 'Aktif' : 'Non-aktif'}
                      </span>
                    </td>
                    <td className="py-3.5 pl-4 pr-5 whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onViewDetails(community)}
                          className="min-h-[36px] px-3 rounded-md text-xs font-medium text-[var(--theme-accent-text)] hover:bg-[var(--theme-accent-soft)] transition-colors"
                        >
                          Detail
                        </button>
                        <button
                          type="button"
                          onClick={() => onEdit(community)}
                          aria-label={`Edit ${community.name}`}
                          className="w-9 h-9 inline-flex items-center justify-center rounded-md text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-elevated)] transition-colors"
                        >
                          <Pencil className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(community)}
                          aria-label={`Hapus ${community.name}`}
                          className="w-9 h-9 inline-flex items-center justify-center rounded-md text-[var(--theme-text-muted)] hover:text-[var(--theme-danger)] hover:bg-[var(--theme-danger-soft)] transition-colors"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {communities.map((community) => {
            const isActive = community.is_active !== false;
            const formattedDate = formatDate(community.created_at);
            return (
              <article
                key={community.id}
                className="flex flex-col rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-border-strong)] transition-colors overflow-hidden"
              >
                <CommunityMedia
                  imageUrl={community.image_url}
                  name={community.name}
                />

                <div className="p-5 flex-1 flex flex-col">
                  {/* Meta top row */}
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span className="text-xs font-medium text-[var(--theme-accent-text)] truncate">
                      {community.category || 'Umum'}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-medium shrink-0 ${
                        isActive
                          ? 'text-[var(--theme-success)]'
                          : 'text-[var(--theme-text-muted)]'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isActive
                            ? 'bg-[var(--theme-success)]'
                            : 'bg-[var(--theme-text-muted)]'
                        }`}
                        aria-hidden="true"
                      />
                      {isActive ? 'Aktif' : 'Non-aktif'}
                    </span>
                  </div>

                  {/* Title & description */}
                  <h2 className="text-lg font-semibold leading-snug text-[var(--theme-text)] line-clamp-2">
                    <button
                      type="button"
                      onClick={() => onViewDetails(community)}
                      className="text-left hover:text-[var(--theme-accent-text)] transition-colors"
                    >
                      {community.name}
                    </button>
                  </h2>

                  <p className="mt-2 text-sm text-[var(--theme-text-muted)] leading-relaxed line-clamp-2 flex-1">
                    {community.description || 'Belum ada deskripsi untuk komunitas ini.'}
                  </p>

                  {/* Facts */}
                  <div className="mt-4 pt-3.5 border-t border-[var(--theme-border)] flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--theme-text-muted)]">
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      {(community.members || 0).toLocaleString('id-ID')} anggota
                    </span>
                    {community.location && (
                      <span className="inline-flex items-center gap-1.5 truncate max-w-[180px]">
                        <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{community.location}</span>
                      </span>
                    )}
                    {formattedDate && (
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        {formattedDate}
                      </span>
                    )}
                  </div>

                  {/* Tags */}
                  {community.tags?.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {community.tags.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className="text-xs px-2 py-0.5 rounded bg-[var(--theme-bg)] border border-[var(--theme-border)] text-[var(--theme-text-muted)]"
                        >
                          {tag}
                        </span>
                      ))}
                      {community.tags.length > 3 && (
                        <span className="text-xs px-2 py-0.5 rounded text-[var(--theme-text-muted)]">
                          +{community.tags.length - 3}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Actions */}
                  <div className="mt-4 pt-3 border-t border-[var(--theme-border)] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onViewDetails(community)}
                      className="min-h-[40px] px-3.5 rounded-lg border border-[var(--theme-border-strong)] bg-[var(--theme-bg)] text-sm font-medium text-[var(--theme-text)] hover:border-[var(--theme-accent)] hover:text-[var(--theme-accent-text)] transition-colors"
                    >
                      Lihat detail
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEdit(community)}
                        aria-label={`Edit ${community.name}`}
                        className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] transition-colors"
                      >
                        <Pencil className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(community)}
                        aria-label={`Hapus ${community.name}`}
                        className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-[var(--theme-text-muted)] hover:text-[var(--theme-danger)] hover:bg-[var(--theme-danger-soft)] transition-colors"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <nav
          aria-label="Navigasi halaman komunitas"
          className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--theme-border)] pt-6"
        >
          <p className="text-xs text-[var(--theme-text-muted)] tabular-nums">
            Halaman <strong className="font-semibold text-[var(--theme-text)]">{currentPage}</strong> dari {totalPages}
          </p>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onPageChange(Math.max(currentPage - 1, 1))}
              disabled={currentPage === 1}
              aria-label="Halaman sebelumnya"
              className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[38px] px-3 rounded-lg border border-[var(--theme-border-strong)] bg-[var(--theme-surface)] text-sm text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] disabled:opacity-40 disabled:hover:bg-[var(--theme-surface)] transition-colors"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Sebelumnya</span>
            </button>

            {getPageNumbers(currentPage, totalPages).map((entry) => {
              if (typeof entry === 'string') {
                return (
                  <span
                    key={entry}
                    className="px-2 text-sm text-[var(--theme-text-muted)] select-none"
                    aria-hidden="true"
                  >
                    ...
                  </span>
                );
              }
              const isCurrent = currentPage === entry;
              return (
                <button
                  key={entry}
                  type="button"
                  onClick={() => onPageChange(entry)}
                  aria-current={isCurrent ? 'page' : undefined}
                  aria-label={`Halaman ${entry}`}
                  className={`min-w-[44px] sm:min-w-[38px] min-h-[44px] sm:min-h-[38px] px-2.5 rounded-lg border text-sm font-medium tabular-nums transition-colors ${
                    isCurrent
                      ? 'bg-[var(--theme-accent)] text-[#0f172a] border-[var(--theme-accent)]'
                      : 'bg-[var(--theme-surface)] text-[var(--theme-text)] border-[var(--theme-border)] hover:bg-[var(--theme-surface-hover)]'
                  }`}
                >
                  {entry}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => onPageChange(Math.min(currentPage + 1, totalPages))}
              disabled={currentPage === totalPages}
              aria-label="Halaman berikutnya"
              className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[38px] px-3 rounded-lg border border-[var(--theme-border-strong)] bg-[var(--theme-surface)] text-sm text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] disabled:opacity-40 disabled:hover:bg-[var(--theme-surface)] transition-colors"
            >
              <span className="hidden sm:inline">Berikutnya</span>
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </nav>
      )}
    </section>
  );
};

export default CommunityGrid;
