import { useEffect, useState } from 'react';
import { X, Upload, Trash2, AlertCircle } from 'lucide-react';

const PRESET_CATEGORIES = [
  'Programming',
  'Design',
  'Business',
  'Education',
  'Art',
  'Music',
  'Health',
  'Sport',
  'Social',
];

const inputClass =
  'w-full min-h-[44px] px-3.5 py-2.5 rounded-lg bg-[var(--theme-bg)] border border-[var(--theme-border-strong)] text-sm text-[var(--theme-text)] placeholder:text-[var(--theme-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)] focus:border-transparent transition-colors';

const labelClass = 'block text-sm font-medium text-[var(--theme-text)] mb-1.5';

const CommunityForm = ({
  showForm,
  editingId,
  formData,
  formError,
  isSubmitting,
  onInputChange,
  onClearImage,
  onSubmit,
  onClose,
}) => {
  const [localPreview, setLocalPreview] = useState('');
  const [tagsText, setTagsText] = useState('');

  useEffect(() => {
    if (showForm) {
      setTagsText(
        Array.isArray(formData.tags)
          ? formData.tags.join(', ')
          : formData.tags || ''
      );
    }
    // Sync only when modal opens or switches record
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showForm, editingId]);

  useEffect(() => {
    if (!formData.image_file) {
      setLocalPreview('');
      return undefined;
    }
    const objectUrl = URL.createObjectURL(formData.image_file);
    setLocalPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [formData.image_file]);

  useEffect(() => {
    if (!showForm) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [showForm, isSubmitting, onClose]);

  if (!showForm) return null;

  const previewSrc = localPreview || formData.image_url || '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--theme-overlay)]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="community-form-title"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-xl border border-[var(--theme-border-strong)] bg-[var(--theme-surface)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-5 border-b border-[var(--theme-border)]">
          <div>
            <h2
              id="community-form-title"
              className="text-xl font-semibold text-[var(--theme-text)]"
            >
              {editingId ? 'Edit komunitas' : 'Tambah komunitas baru'}
            </h2>
            <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">
              Kolom bertanda * wajib diisi.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Tutup formulir"
            className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] disabled:opacity-40 transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={onSubmit} className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
            {formError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-[var(--theme-danger)]/35 bg-[var(--theme-danger-soft)] p-3.5 text-sm text-[var(--theme-danger)]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}

            {/* Identitas dasar */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cf-name" className={labelClass}>
                  Nama komunitas *
                </label>
                <input
                  id="cf-name"
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={onInputChange}
                  required
                  placeholder="Contoh: Komunitas React Jakarta"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="cf-category" className={labelClass}>
                  Kategori *
                </label>
                <select
                  id="cf-category"
                  name="category"
                  value={formData.category}
                  onChange={onInputChange}
                  required
                  className={inputClass}
                >
                  <option value="" disabled className="bg-[var(--theme-surface)] text-[var(--theme-text)]">
                    Pilih kategori
                  </option>
                  {PRESET_CATEGORIES.map((cat) => (
                    <option
                      key={cat}
                      value={cat}
                      className="bg-[var(--theme-surface)] text-[var(--theme-text)]"
                    >
                      {cat}
                    </option>
                  ))}
                  {!PRESET_CATEGORIES.includes(formData.category) &&
                    formData.category && (
                      <option
                        value={formData.category}
                        className="bg-[var(--theme-surface)] text-[var(--theme-text)]"
                      >
                        {formData.category}
                      </option>
                    )}
                </select>
              </div>
            </div>

            {/* Banner / Logo */}
            <div>
              <span className={labelClass}>Banner atau logo</span>
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] p-4">
                {previewSrc ? (
                  <div className="w-28 aspect-[16/9] rounded-md overflow-hidden border border-[var(--theme-border)] shrink-0 bg-[var(--theme-surface-elevated)]">
                    <img
                      src={previewSrc}
                      alt="Pratinjau gambar komunitas"
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="w-28 aspect-[16/9] rounded-md border border-dashed border-[var(--theme-border-strong)] shrink-0 flex items-center justify-center text-xs text-[var(--theme-text-muted)]">
                    Tanpa gambar
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                  <label
                    htmlFor="cf-image"
                    className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-lg border border-[var(--theme-border-strong)] bg-[var(--theme-surface)] text-sm font-medium text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] transition-colors"
                  >
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    Pilih gambar
                  </label>
                  <input
                    id="cf-image"
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        onInputChange({
                          target: { name: 'image_file', value: file },
                        });
                      }
                    }}
                  />
                  {previewSrc && onClearImage && (
                    <button
                      type="button"
                      onClick={onClearImage}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg text-sm text-[var(--theme-danger)] hover:bg-[var(--theme-danger-soft)] transition-colors"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                      Hapus
                    </button>
                  )}
                  <p className="w-full text-xs text-[var(--theme-text-muted)]">
                    Format gambar (JPG, PNG, WebP). Rasio mendatar disarankan.
                  </p>
                </div>
              </div>
            </div>

            {/* Description */}
            <div>
              <label htmlFor="cf-description" className={labelClass}>
                Deskripsi
              </label>
              <textarea
                id="cf-description"
                name="description"
                value={formData.description}
                onChange={onInputChange}
                rows={3}
                placeholder="Jelaskan fokus kegiatan dan siapa saja yang cocok bergabung..."
                className={`${inputClass} resize-y`}
              />
            </div>

            {/* Members, Location, Tags */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cf-members" className={labelClass}>
                  Jumlah anggota
                </label>
                <input
                  id="cf-members"
                  type="number"
                  name="members"
                  min={0}
                  value={formData.members}
                  onChange={onInputChange}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="cf-location" className={labelClass}>
                  Lokasi
                </label>
                <input
                  id="cf-location"
                  type="text"
                  name="location"
                  value={formData.location}
                  onChange={onInputChange}
                  placeholder="Kota atau Daring"
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="cf-tags" className={labelClass}>
                  Tag (pisahkan dengan koma)
                </label>
                <input
                  id="cf-tags"
                  type="text"
                  name="tags_input"
                  value={tagsText}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setTagsText(raw);
                    const parsed = raw
                      .split(',')
                      .map((t) => t.trim())
                      .filter(Boolean);
                    onInputChange({
                      target: { name: 'tags', value: parsed },
                    });
                  }}
                  placeholder="javascript, meetup, pemula"
                  className={inputClass}
                />
              </div>
            </div>

            {/* Kontak */}
            <fieldset className="pt-5 border-t border-[var(--theme-border)] space-y-4">
              <legend className="text-sm font-semibold text-[var(--theme-text)] mb-1">
                Informasi kontak
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="cf-email" className={labelClass}>
                    Email
                  </label>
                  <input
                    id="cf-email"
                    type="email"
                    name="contact_email"
                    value={formData.contact_email}
                    onChange={onInputChange}
                    placeholder="email@komunitas.id"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="cf-phone" className={labelClass}>
                    Telepon
                  </label>
                  <input
                    id="cf-phone"
                    type="tel"
                    name="contact_phone"
                    value={formData.contact_phone}
                    onChange={onInputChange}
                    placeholder="+62..."
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="cf-website" className={labelClass}>
                    Website
                  </label>
                  <input
                    id="cf-website"
                    type="url"
                    name="contact_website"
                    value={formData.contact_website}
                    onChange={onInputChange}
                    placeholder="https://..."
                    className={inputClass}
                  />
                </div>
              </div>
            </fieldset>

            {/* Media sosial */}
            <fieldset className="pt-5 border-t border-[var(--theme-border)] space-y-4">
              <legend className="text-sm font-semibold text-[var(--theme-text)] mb-1">
                Media sosial
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="cf-facebook" className={labelClass}>
                    Facebook
                  </label>
                  <input
                    id="cf-facebook"
                    type="url"
                    name="social_media_facebook"
                    value={formData.social_media_facebook}
                    onChange={onInputChange}
                    placeholder="https://facebook.com/..."
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="cf-twitter" className={labelClass}>
                    Twitter / X
                  </label>
                  <input
                    id="cf-twitter"
                    type="url"
                    name="social_media_twitter"
                    value={formData.social_media_twitter}
                    onChange={onInputChange}
                    placeholder="https://x.com/..."
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="cf-instagram" className={labelClass}>
                    Instagram
                  </label>
                  <input
                    id="cf-instagram"
                    type="url"
                    name="social_media_instagram"
                    value={formData.social_media_instagram}
                    onChange={onInputChange}
                    placeholder="https://instagram.com/..."
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="cf-linkedin" className={labelClass}>
                    LinkedIn
                  </label>
                  <input
                    id="cf-linkedin"
                    type="url"
                    name="social_media_linkedin"
                    value={formData.social_media_linkedin}
                    onChange={onInputChange}
                    placeholder="https://linkedin.com/..."
                    className={inputClass}
                  />
                </div>
              </div>
            </fieldset>

            {/* Status aktif */}
            <div className="pt-4 border-t border-[var(--theme-border)]">
              <label
                htmlFor="cf-active"
                className="inline-flex items-center gap-3 text-sm text-[var(--theme-text)] select-none"
              >
                <input
                  id="cf-active"
                  type="checkbox"
                  name="is_active"
                  checked={formData.is_active}
                  onChange={onInputChange}
                  className="w-4 h-4 rounded border-[var(--theme-border-strong)] accent-[var(--theme-accent)]"
                />
                <span>Komunitas aktif dan tampil secara default</span>
              </label>
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-[var(--theme-border)] bg-[var(--theme-bg)] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="min-h-[44px] px-5 rounded-lg border border-[var(--theme-border-strong)] bg-[var(--theme-surface)] text-sm font-medium text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] disabled:opacity-40 transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-[44px] px-6 rounded-lg bg-[var(--theme-accent)] text-[#0f172a] text-sm font-semibold hover:bg-[var(--theme-accent-hover)] disabled:opacity-60 transition-colors"
            >
              {isSubmitting
                ? 'Menyimpan...'
                : editingId
                  ? 'Simpan perubahan'
                  : 'Tambah komunitas'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CommunityForm;
