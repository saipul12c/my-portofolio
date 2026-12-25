import { useEffect, useState } from 'react';
import {
  X,
  Users,
  MapPin,
  Calendar,
  Mail,
  Phone,
  Globe,
  ExternalLink,
  Pencil,
  Trash2,
} from 'lucide-react';

const formatDateLong = (value) => {
  if (!value) return 'Tidak diketahui';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return 'Tidak diketahui';
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
};

const CommunityModal = ({
  showModal,
  selectedCommunity,
  onClose,
  onEdit,
  onDelete,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [selectedCommunity?.id, selectedCommunity?.image_url]);

  useEffect(() => {
    if (!showModal) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [showModal, onClose]);

  if (!showModal || !selectedCommunity) return null;

  const isActive = selectedCommunity.is_active !== false;
  const hasContact =
    selectedCommunity.contact?.email ||
    selectedCommunity.contact?.phone ||
    selectedCommunity.contact?.website;

  const socialEntries = [
    { label: 'Facebook', url: selectedCommunity.social_media?.facebook },
    { label: 'Twitter / X', url: selectedCommunity.social_media?.twitter },
    { label: 'Instagram', url: selectedCommunity.social_media?.instagram },
    { label: 'LinkedIn', url: selectedCommunity.social_media?.linkedin },
  ].filter((item) => Boolean(item.url));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--theme-overlay)]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="community-detail-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-xl border border-[var(--theme-border-strong)] bg-[var(--theme-surface)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header / Banner */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[var(--theme-border)]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-1.5">
              <span className="text-xs font-medium text-[var(--theme-accent-text)]">
                {selectedCommunity.category || 'Umum'}
              </span>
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
            </div>
            <h2
              id="community-detail-title"
              className="text-xl sm:text-2xl font-semibold text-[var(--theme-text)] leading-tight"
            >
              {selectedCommunity.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail komunitas"
            className="w-10 h-10 shrink-0 inline-flex items-center justify-center rounded-lg text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {selectedCommunity.image_url && !imgFailed && (
            <div className="aspect-[16/7] w-full rounded-lg overflow-hidden border border-[var(--theme-border)] bg-[var(--theme-surface-elevated)]">
              <img
                src={selectedCommunity.image_url}
                alt={`Banner ${selectedCommunity.name}`}
                width={640}
                height={280}
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div>
            <h3 className="text-xs font-semibold text-[var(--theme-text-muted)] mb-2">
              Tentang komunitas
            </h3>
            <p className="text-sm sm:text-base text-[var(--theme-text)] leading-relaxed whitespace-pre-line">
              {selectedCommunity.description || 'Belum ada deskripsi untuk komunitas ini.'}
            </p>
          </div>

          {/* Structured metadata */}
          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] p-4">
            <div>
              <dt className="flex items-center gap-1.5 text-xs text-[var(--theme-text-muted)]">
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                Anggota
              </dt>
              <dd className="mt-1 text-sm font-semibold text-[var(--theme-text)] tabular-nums">
                {(selectedCommunity.members || 0).toLocaleString('id-ID')}
              </dd>
            </div>
            <div>
              <dt className="flex items-center gap-1.5 text-xs text-[var(--theme-text-muted)]">
                <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                Lokasi
              </dt>
              <dd className="mt-1 text-sm font-semibold text-[var(--theme-text)]">
                {selectedCommunity.location || 'Tidak tersedia'}
              </dd>
            </div>
            <div>
              <dt className="flex items-center gap-1.5 text-xs text-[var(--theme-text-muted)]">
                <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                Terdaftar
              </dt>
              <dd className="mt-1 text-sm font-semibold text-[var(--theme-text)]">
                {formatDateLong(selectedCommunity.created_at)}
              </dd>
            </div>
          </dl>

          {/* Tags */}
          {selectedCommunity.tags?.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-[var(--theme-text-muted)] mb-2">
                Tag
              </h3>
              <div className="flex flex-wrap gap-2">
                {selectedCommunity.tags.map((tag) => (
                  <span
                    key={tag}
                    className="text-xs px-2.5 py-1 rounded-md border border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Contact */}
          {hasContact && (
            <div>
              <h3 className="text-xs font-semibold text-[var(--theme-text-muted)] mb-2.5">
                Kontak
              </h3>
              <div className="space-y-2.5">
                {selectedCommunity.contact?.email && (
                  <a
                    href={`mailto:${selectedCommunity.contact.email}`}
                    className="flex items-center gap-2.5 text-sm text-[var(--theme-text)] hover:text-[var(--theme-accent-text)] transition-colors break-all"
                  >
                    <Mail className="w-4 h-4 text-[var(--theme-text-muted)] shrink-0" aria-hidden="true" />
                    {selectedCommunity.contact.email}
                  </a>
                )}
                {selectedCommunity.contact?.phone && (
                  <a
                    href={`tel:${selectedCommunity.contact.phone}`}
                    className="flex items-center gap-2.5 text-sm text-[var(--theme-text)] hover:text-[var(--theme-accent-text)] transition-colors"
                  >
                    <Phone className="w-4 h-4 text-[var(--theme-text-muted)] shrink-0" aria-hidden="true" />
                    {selectedCommunity.contact.phone}
                  </a>
                )}
                {selectedCommunity.contact?.website && (
                  <a
                    href={selectedCommunity.contact.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-sm text-[var(--theme-accent-text)] hover:underline break-all"
                  >
                    <Globe className="w-4 h-4 shrink-0" aria-hidden="true" />
                    {selectedCommunity.contact.website}
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Social links */}
          {socialEntries.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-[var(--theme-text-muted)] mb-2.5">
                Media sosial
              </h3>
              <div className="flex flex-wrap gap-2">
                {socialEntries.map((item) => (
                  <a
                    key={item.label}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-lg border border-[var(--theme-border-strong)] bg-[var(--theme-bg)] text-sm text-[var(--theme-text)] hover:border-[var(--theme-accent)] hover:text-[var(--theme-accent-text)] transition-colors"
                  >
                    {item.label}
                    <ExternalLink className="w-3.5 h-3.5 opacity-70" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="px-6 py-4 border-t border-[var(--theme-border)] bg-[var(--theme-bg)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {onEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(selectedCommunity);
                }}
                className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-4 rounded-lg border border-[var(--theme-border-strong)] bg-[var(--theme-surface)] text-sm font-medium text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] transition-colors"
              >
                <Pencil className="w-4 h-4" aria-hidden="true" />
                Edit
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onDelete(selectedCommunity);
                }}
                className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-4 rounded-lg border border-[var(--theme-danger)]/35 bg-[var(--theme-danger-soft)] text-sm font-medium text-[var(--theme-danger)] hover:opacity-90 transition-opacity"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                Hapus
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] sm:min-h-[40px] px-5 rounded-lg bg-[var(--theme-accent)] text-[#0f172a] text-sm font-semibold hover:bg-[var(--theme-accent-hover)] transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};

export default CommunityModal;
