import React, { useState, useEffect, useRef } from 'react';
import {
  Clock, MoreVertical, Play, CheckCircle2,
  BookmarkCheck, Share2, Download, ThumbsUp,
  UserPlus, UserCheck, Eye, Film, Trash2
} from 'lucide-react';
import { useReadOnlyControl } from '../../../../hooks/useReadOnlyControl';

const VideoCard = ({
  video,
  layout = 'grid',
  isLiked = false,
  isSaved = false,
  isSubscribed = false,
  onVideoClick,
  onToggleLike,
  onToggleWatchLater,
  onToggleSubscribe,
  onShare,
  onRemoveFromHistory,
  showRemoveHistory = false
}) => {
  const [imgError, setImgError] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef(null);
  const isStreamingReadOnly = useReadOnlyControl('streamingDisabled');

  useEffect(() => {
    setImgError(false);
  }, [video.thumbnail]);

  useEffect(() => {
    setAvatarError(false);
  }, [video.channelLogo]);

  useEffect(() => {
    if (!showMenu) return;
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setShowMenu(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setShowMenu(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [showMenu]);

  const handleDownload = (e) => {
    e.stopPropagation();
    setShowMenu(false);
    if (!video.videoUrl) return;
    const link = document.createElement('a');
    link.href = video.videoUrl;
    link.download = `${video.title || 'video'}.mp4`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const renderThumbnail = (className) => (
    <button
      type="button"
      onClick={() => onVideoClick(video)}
      aria-label={`Putar video: ${video.title || 'Video'}`}
      className={`relative block overflow-hidden rounded-xl text-left group/thumb ${className}`}
      style={{ backgroundColor: 'var(--theme-surface-elevated)' }}
    >
      {video.thumbnail && !imgError ? (
        <img
          src={video.thumbnail}
          alt={video.title || 'Thumbnail video'}
          onError={() => setImgError(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover/thumb:scale-[1.03]"
          loading="lazy"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center" style={{ color: 'var(--theme-text-muted)' }}>
          <Film size={28} aria-hidden="true" />
        </div>
      )}

      {/* Subtle hover play affordance */}
      <span
        className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 group-hover/thumb:opacity-100 transition-opacity duration-200"
        aria-hidden="true"
      >
        <span
          className="w-11 h-11 rounded-full flex items-center justify-center shadow-lg"
          style={{ backgroundColor: 'var(--theme-accent)', color: '#041219' }}
        >
          <Play size={18} fill="currentColor" className="ml-0.5" />
        </span>
      </span>

      {/* Live indicator (only for genuinely live streams) */}
      {video.isLive && (
        <span className="absolute top-2 left-2 inline-flex items-center gap-1.5 bg-red-600 text-white text-[11px] font-semibold px-2 py-0.5 rounded-md">
          LIVE
        </span>
      )}

      {/* Duration or live viewer count */}
      {(video.isLive || video.duration) && (
        <span className="absolute bottom-2 right-2 bg-black/80 text-white text-xs font-medium px-1.5 py-0.5 rounded-md tabular-nums inline-flex items-center gap-1">
          {video.isLive ? (
            <>
              <Eye size={11} aria-hidden="true" />
              {Number(video.liveViewers || 0).toLocaleString('id-ID')}
            </>
          ) : (
            video.duration
          )}
        </span>
      )}

      {/* Progress bar if watched */}
      {Number(video.progress) > 0 && (
        <span className="absolute bottom-0 left-0 right-0 h-1 bg-black/50" aria-hidden="true">
          <span
            className="block h-full"
            style={{
              width: `${Math.min(100, Number(video.progress))}%`,
              backgroundColor: 'var(--theme-accent)'
            }}
          />
        </span>
      )}
    </button>
  );

  const renderMenu = () => (
    <div ref={menuRef} className="relative shrink-0">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setShowMenu((prev) => !prev);
        }}
        aria-label={`Opsi untuk ${video.title || 'video'}`}
        aria-expanded={showMenu}
        className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors hover:bg-[var(--theme-surface-hover)]"
        style={{ color: 'var(--theme-text-muted)' }}
      >
        <MoreVertical size={16} aria-hidden="true" />
      </button>

      {showMenu && (
        <div
          className="absolute right-0 mt-1 w-56 rounded-xl border shadow-xl py-1.5 z-30"
          style={{
            backgroundColor: 'var(--theme-surface)',
            borderColor: 'var(--theme-border-strong)'
          }}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowMenu(false);
              onToggleWatchLater(video);
            }}
            className="w-full px-3.5 py-2.5 text-sm flex items-center gap-2.5 text-left transition-colors hover:bg-[var(--theme-surface-hover)]"
            style={{ color: 'var(--theme-text)' }}
          >
            {isSaved ? (
              <BookmarkCheck size={16} style={{ color: 'var(--theme-accent-text)' }} aria-hidden="true" />
            ) : (
              <Clock size={16} aria-hidden="true" />
            )}
            <span>{isSaved ? 'Hapus dari Tonton Nanti' : 'Simpan ke Tonton Nanti'}</span>
          </button>

          <button
            type="button"
            disabled={isStreamingReadOnly}
            onClick={(e) => {
              e.stopPropagation();
              setShowMenu(false);
              onToggleLike(video);
            }}
            className="w-full px-3.5 py-2.5 text-sm flex items-center gap-2.5 text-left transition-colors hover:bg-[var(--theme-surface-hover)] disabled:opacity-40"
            style={{ color: 'var(--theme-text)' }}
          >
            <ThumbsUp
              size={16}
              style={{ color: isLiked ? 'var(--theme-accent-text)' : undefined }}
              aria-hidden="true"
            />
            <span>{isLiked ? 'Batalkan Suka' : 'Sukai Video'}</span>
          </button>

          {video.channel && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowMenu(false);
                onToggleSubscribe(video.channel);
              }}
              className="w-full px-3.5 py-2.5 text-sm flex items-center gap-2.5 text-left transition-colors hover:bg-[var(--theme-surface-hover)]"
              style={{ color: 'var(--theme-text)' }}
            >
              {isSubscribed ? (
                <UserCheck size={16} style={{ color: 'var(--theme-accent-text)' }} aria-hidden="true" />
              ) : (
                <UserPlus size={16} aria-hidden="true" />
              )}
              <span className="truncate">{isSubscribed ? `Berhenti ikuti ${video.channel}` : `Ikuti ${video.channel}`}</span>
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowMenu(false);
              onShare(video);
            }}
            className="w-full px-3.5 py-2.5 text-sm flex items-center gap-2.5 text-left transition-colors hover:bg-[var(--theme-surface-hover)]"
            style={{ color: 'var(--theme-text)' }}
          >
            <Share2 size={16} aria-hidden="true" />
            <span>Bagikan / Salin tautan</span>
          </button>

          {video.videoUrl && (
            <button
              type="button"
              onClick={handleDownload}
              className="w-full px-3.5 py-2.5 text-sm flex items-center gap-2.5 text-left transition-colors hover:bg-[var(--theme-surface-hover)]"
              style={{ color: 'var(--theme-text)' }}
            >
              <Download size={16} aria-hidden="true" />
              <span>Unduh video</span>
            </button>
          )}

          {showRemoveHistory && onRemoveFromHistory && (
            <>
              <div className="my-1 border-t" style={{ borderColor: 'var(--theme-border)' }} />
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowMenu(false);
                  onRemoveFromHistory(video.id);
                }}
                className="w-full px-3.5 py-2.5 text-sm flex items-center gap-2.5 text-left transition-colors hover:bg-[var(--theme-danger-soft)]"
                style={{ color: 'var(--theme-danger)' }}
              >
                <Trash2 size={16} aria-hidden="true" />
                <span>Hapus dari riwayat</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );

  const channelInitial = String(video.channel || 'C').charAt(0).toUpperCase();

  if (layout === 'list') {
    return (
      <article
        className="flex flex-col sm:flex-row gap-4 p-3 rounded-xl border transition-colors"
        style={{
          backgroundColor: 'var(--theme-surface)',
          borderColor: 'var(--theme-border)'
        }}
      >
        {renderThumbnail('w-full sm:w-64 aspect-video shrink-0')}

        <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <button
                type="button"
                onClick={() => onVideoClick(video)}
                className="text-left font-semibold text-base line-clamp-2 hover:underline"
                style={{ color: 'var(--theme-text)' }}
              >
                {video.title}
              </button>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs" style={{ color: 'var(--theme-text-muted)' }}>
                {video.views && <span>{video.views}</span>}
                {video.uploadTime && !video.isLive && <span>{video.uploadTime}</span>}
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <ThumbsUp size={12} aria-hidden="true" />
                  {Number(video.likes || 0).toLocaleString('id-ID')}
                </span>
              </div>
            </div>
            {renderMenu()}
          </div>

          <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--theme-text-muted)' }}>
            {video.channelLogo && !avatarError ? (
              <img
                src={video.channelLogo}
                alt={video.channel || 'Channel'}
                onError={() => setAvatarError(true)}
                className="w-6 h-6 rounded-full object-cover shrink-0"
                loading="lazy"
              />
            ) : (
              <span
                className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-semibold shrink-0"
                style={{ backgroundColor: 'var(--theme-surface-elevated)', color: 'var(--theme-text)' }}
                aria-hidden="true"
              >
                {channelInitial}
              </span>
            )}
            <span className="truncate font-medium" style={{ color: 'var(--theme-text)' }}>
              {video.channel || 'Channel'}
            </span>
            {video.verified && (
              <CheckCircle2 size={13} style={{ color: 'var(--theme-accent-text)' }} aria-label="Terverifikasi" />
            )}
          </div>

          {video.description && (
            <p className="text-xs line-clamp-2" style={{ color: 'var(--theme-text-muted)' }}>
              {video.description}
            </p>
          )}
        </div>
      </article>
    );
  }

  return (
    <article className="flex flex-col gap-3">
      {renderThumbnail('w-full aspect-video')}

      <div className="flex items-start gap-3">
        {/* Channel avatar */}
        {video.channelLogo && !avatarError ? (
          <img
            src={video.channelLogo}
            alt={video.channel || 'Channel'}
            onError={() => setAvatarError(true)}
            className="w-9 h-9 rounded-full object-cover shrink-0 mt-0.5"
            loading="lazy"
          />
        ) : (
          <span
            className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 mt-0.5"
            style={{ backgroundColor: 'var(--theme-surface-elevated)', color: 'var(--theme-text)' }}
            aria-hidden="true"
          >
            {channelInitial}
          </span>
        )}

        <div className="flex-1 min-w-0">
          <button
            type="button"
            onClick={() => onVideoClick(video)}
            className="text-left text-sm font-semibold leading-snug line-clamp-2 hover:underline"
            style={{ color: 'var(--theme-text)' }}
          >
            {video.title}
          </button>

          <div className="mt-1 flex items-center gap-1 text-xs" style={{ color: 'var(--theme-text-muted)' }}>
            <span className="truncate">{video.channel || 'Channel'}</span>
            {video.verified && (
              <CheckCircle2 size={12} style={{ color: 'var(--theme-accent-text)' }} aria-label="Terverifikasi" />
            )}
          </div>

          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs tabular-nums" style={{ color: 'var(--theme-text-muted)' }}>
            {video.views && <span>{video.views}</span>}
            {!video.isLive && video.uploadTime && <span>{video.uploadTime}</span>}
            {video.isNew && (
              <span
                className="px-1.5 py-0.5 rounded text-[10px] font-semibold"
                style={{
                  backgroundColor: 'var(--theme-accent-soft)',
                  color: 'var(--theme-accent-text)'
                }}
              >
                Baru
              </span>
            )}
          </div>
        </div>

        {renderMenu()}
      </div>
    </article>
  );
};

export default VideoCard;
