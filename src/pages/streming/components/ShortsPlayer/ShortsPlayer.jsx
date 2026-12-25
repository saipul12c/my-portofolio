import React, { useState, useRef, useEffect } from 'react';
import {
  X, Volume2, VolumeX, Heart, Share2,
  Pause, Play, ChevronUp, ChevronDown,
  Music, Bookmark, BookmarkCheck, Film
} from 'lucide-react';
import useVideoPlayer from '../../hooks/useVideoPlayer';
import { useReadOnlyControl } from '../../../../hooks/useReadOnlyControl';

const ShortsPlayer = ({
  short,
  isOpen,
  onNext,
  onPrevious,
  onClose,
  hasNext = false,
  hasPrevious = false,
  isLiked = false,
  isSaved = false,
  isSubscribed = false,
  onToggleLike,
  onToggleSave,
  onToggleSubscribe,
  onShare
}) => {
  const videoRef = useRef(null);
  const [hasMediaError, setHasMediaError] = useState(false);
  const isStreamingReadOnly = useReadOnlyControl('streamingDisabled');

  const {
    isPlaying,
    togglePlay,
    isMuted,
    toggleMute
  } = useVideoPlayer(videoRef);

  useEffect(() => {
    setHasMediaError(false);
    if (videoRef.current && short?.videoUrl && isOpen) {
      videoRef.current.currentTime = 0;
      videoRef.current.play().catch(() => {});
    }
  }, [short?.id, short?.videoUrl, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      switch (e.key) {
        case 'Escape':
          e.preventDefault();
          onClose();
          break;
        case ' ':
        case 'k':
        case 'K':
          e.preventDefault();
          togglePlay();
          break;
        case 'ArrowUp':
          e.preventDefault();
          if (hasPrevious) onPrevious();
          break;
        case 'ArrowDown':
          e.preventDefault();
          if (hasNext) onNext();
          break;
        case 'm':
        case 'M':
          e.preventDefault();
          toggleMute();
          break;
        default:
          break;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, togglePlay, onPrevious, onNext, hasPrevious, hasNext, toggleMute]);

  if (!isOpen || !short) return null;

  const likesCount = Number(short.likes || 0);
  const channelInitial = String(short.channel || 'C').charAt(0).toUpperCase();

  return (
    <div
      className="fixed inset-0 z-50 bg-black/95 text-white flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Pemutar Shorts: ${short.title || 'Short'}`}
    >
      {/* Close button */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Tutup pemutar Shorts"
        className="absolute top-4 left-4 z-20 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
      >
        <X size={20} aria-hidden="true" />
      </button>

      {/* Mute button */}
      <button
        type="button"
        onClick={toggleMute}
        aria-label={isMuted ? 'Nyalakan audio' : 'Bisukan audio'}
        className="absolute top-4 right-4 z-20 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
      >
        {isMuted ? <VolumeX size={19} aria-hidden="true" /> : <Volume2 size={19} aria-hidden="true" />}
      </button>

      {/* Main vertical stage */}
      <div className="relative flex items-center gap-4 h-full max-h-[88vh]">
        <div className="relative h-full aspect-[9/16] max-w-[92vw] rounded-2xl overflow-hidden bg-slate-950 border border-slate-800">
          {short.videoUrl && !hasMediaError ? (
            <video
              ref={videoRef}
              src={short.videoUrl}
              poster={short.thumbnail || undefined}
              loop
              playsInline
              onClick={togglePlay}
              onError={() => setHasMediaError(true)}
              className="w-full h-full object-cover cursor-pointer"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-400 p-6 text-center">
              <Film size={32} aria-hidden="true" />
              <p className="text-sm text-white font-medium">Video short tidak dapat dimuat</p>
            </div>
          )}

          {/* Paused indicator */}
          {!isPlaying && short.videoUrl && !hasMediaError && (
            <button
              type="button"
              onClick={togglePlay}
              aria-label="Putar video short"
              className="absolute inset-0 flex items-center justify-center bg-black/25"
            >
              <span className="w-16 h-16 rounded-full bg-black/60 flex items-center justify-center">
                <Play size={28} fill="white" className="ml-1" aria-hidden="true" />
              </span>
            </button>
          )}

          {/* Bottom info overlay */}
          <div className="absolute inset-x-0 bottom-0 p-4 pr-16 bg-gradient-to-t from-black/90 via-black/45 to-transparent space-y-2">
            <div className="flex items-center gap-2.5">
              {short.channelLogo ? (
                <img
                  src={short.channelLogo}
                  alt={short.channel || 'Channel'}
                  className="w-8 h-8 rounded-full object-cover shrink-0"
                />
              ) : (
                <span className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-xs font-semibold shrink-0">
                  {channelInitial}
                </span>
              )}
              <span className="text-sm font-semibold truncate">{short.channel || 'Channel'}</span>
              {short.channel && (
                <button
                  type="button"
                  onClick={() => onToggleSubscribe(short.channel)}
                  className={`px-3 py-1 rounded-md text-xs font-semibold shrink-0 transition-colors ${
                    isSubscribed
                      ? 'bg-white/20 text-white'
                      : 'bg-cyan-500 text-slate-950'
                  }`}
                >
                  {isSubscribed ? 'Diikuti' : 'Ikuti'}
                </button>
              )}
            </div>

            <h3 className="text-sm font-medium leading-snug line-clamp-2">{short.title}</h3>

            {(short.music || short.musicInfo) && (
              <div className="flex items-center gap-1.5 text-xs text-slate-300">
                <Music size={13} aria-hidden="true" />
                <span className="truncate">{short.music || short.musicInfo}</span>
              </div>
            )}
          </div>

          {/* Right action column inside frame */}
          <div className="absolute right-2.5 bottom-4 flex flex-col items-center gap-4">
            <button
              type="button"
              disabled={isStreamingReadOnly}
              onClick={() => onToggleLike(short)}
              aria-label={isLiked ? 'Batalkan suka' : 'Sukai short'}
              aria-pressed={isLiked}
              className="flex flex-col items-center gap-1 disabled:opacity-40"
            >
              <span className={`w-10 h-10 rounded-full flex items-center justify-center ${
                isLiked ? 'bg-cyan-500 text-slate-950' : 'bg-black/55 text-white hover:bg-black/80'
              }`}>
                <Heart size={19} className={isLiked ? 'fill-current' : ''} aria-hidden="true" />
              </span>
              <span className="text-[11px] tabular-nums">{likesCount.toLocaleString('id-ID')}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSave(short)}
              aria-label={isSaved ? 'Hapus dari tersimpan' : 'Simpan short'}
              aria-pressed={isSaved}
              className="flex flex-col items-center gap-1"
            >
              <span className={`w-10 h-10 rounded-full flex items-center justify-center ${
                isSaved ? 'bg-cyan-500 text-slate-950' : 'bg-black/55 text-white hover:bg-black/80'
              }`}>
                {isSaved ? <BookmarkCheck size={19} aria-hidden="true" /> : <Bookmark size={19} aria-hidden="true" />}
              </span>
              <span className="text-[11px]">Simpan</span>
            </button>

            <button
              type="button"
              onClick={() => onShare(short)}
              aria-label="Bagikan short"
              className="flex flex-col items-center gap-1"
            >
              <span className="w-10 h-10 rounded-full bg-black/55 hover:bg-black/80 flex items-center justify-center">
                <Share2 size={18} aria-hidden="true" />
              </span>
              <span className="text-[11px]">Bagikan</span>
            </button>
          </div>
        </div>

        {/* Desktop Prev/Next controls */}
        <div className="hidden sm:flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={onPrevious}
            disabled={!hasPrevious}
            aria-label="Short sebelumnya"
            className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-30 flex items-center justify-center transition-colors"
          >
            <ChevronUp size={22} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Jeda' : 'Putar'}
            className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
          >
            {isPlaying ? <Pause size={18} aria-hidden="true" /> : <Play size={18} className="ml-0.5" aria-hidden="true" />}
          </button>
          <button
            type="button"
            onClick={onNext}
            disabled={!hasNext}
            aria-label="Short berikutnya"
            className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-30 flex items-center justify-center transition-colors"
          >
            <ChevronDown size={22} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Mobile Prev/Next floating bottom bar */}
      <div className="flex sm:hidden items-center gap-4 absolute bottom-4 right-4 z-20">
        <button
          type="button"
          onClick={onPrevious}
          disabled={!hasPrevious}
          aria-label="Short sebelumnya"
          className="w-10 h-10 rounded-full bg-black/70 border border-white/15 disabled:opacity-30 flex items-center justify-center"
        >
          <ChevronUp size={20} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={!hasNext}
          aria-label="Short berikutnya"
          className="w-10 h-10 rounded-full bg-black/70 border border-white/15 disabled:opacity-30 flex items-center justify-center"
        >
          <ChevronDown size={20} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

export default ShortsPlayer;
