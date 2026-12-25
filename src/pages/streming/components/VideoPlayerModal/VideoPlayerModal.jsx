import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  X, Play, Pause, SkipBack, SkipForward, Volume2, VolumeX,
  Maximize, Minimize, CheckCircle2, ThumbsUp, ThumbsDown,
  Share2, Download, Bookmark, BookmarkCheck, Settings, Film
} from 'lucide-react';
import CommentSection from '../CommentSection/CommentSection';
import useVideoPlayer from '../../hooks/useVideoPlayer';
import { PLAYBACK_SPEEDS } from '../../utils/constants';
import { useReadOnlyControl } from '../../../../hooks/useReadOnlyControl';

const VideoPlayerModal = ({
  video,
  isOpen,
  onClose,
  allVideos = [],
  settings = {},
  isLiked = false,
  isDisliked = false,
  isSaved = false,
  isSubscribed = false,
  onSelectVideo,
  onToggleLike,
  onToggleDislike,
  onToggleWatchLater,
  onToggleSubscribe,
  onShare
}) => {
  const videoRef = useRef(null);
  const playerWrapRef = useRef(null);
  const isStreamingReadOnly = useReadOnlyControl('streamingDisabled');

  const [showDescription, setShowDescription] = useState(false);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const [commentCount, setCommentCount] = useState(Number(video?.comments || 0));

  const {
    isPlaying,
    currentTime,
    duration,
    volume,
    isMuted,
    playbackSpeed,
    isFullscreen,
    showControls,
    hasError,
    togglePlay,
    seek,
    skip,
    updateVolume,
    toggleMute,
    changeSpeed,
    toggleFullscreen,
    formatTime,
    revealControls
  } = useVideoPlayer(videoRef, settings.volume ?? 80, settings.playbackSpeed ?? 1);

  // Reset modal UI state when switching to another video
  useEffect(() => {
    setShowDescription(false);
    setShowSpeedMenu(false);
    setCommentCount(Number(video?.comments || 0));
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
      if (settings.autoplay !== false && video?.videoUrl) {
        videoRef.current.play().catch(() => {});
      }
    }
  }, [video?.id, video?.videoUrl, video?.comments, settings.autoplay]);

  // Keyboard shortcuts (ignored while typing inside form controls)
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (showSpeedMenu) {
          setShowSpeedMenu(false);
        } else {
          onClose();
        }
        return;
      }

      if (settings.keyboardShortcuts === false) return;
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) {
        return;
      }

      switch (e.key.toLowerCase()) {
        case ' ':
        case 'k':
          e.preventDefault();
          togglePlay();
          break;
        case 'j':
          e.preventDefault();
          skip(-10);
          break;
        case 'l':
          e.preventDefault();
          skip(10);
          break;
        case 'm':
          e.preventDefault();
          toggleMute();
          break;
        case 'f':
          e.preventDefault();
          toggleFullscreen(playerWrapRef.current);
          break;
        case 'arrowleft':
          e.preventDefault();
          skip(-5);
          break;
        case 'arrowright':
          e.preventDefault();
          skip(5);
          break;
        case 'arrowup':
          e.preventDefault();
          updateVolume(Math.min(100, volume + 10));
          break;
        case 'arrowdown':
          e.preventDefault();
          updateVolume(Math.max(0, volume - 10));
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isOpen,
    onClose,
    showSpeedMenu,
    settings.keyboardShortcuts,
    togglePlay,
    skip,
    toggleMute,
    toggleFullscreen,
    updateVolume,
    volume
  ]);

  const relatedVideos = useMemo(() => {
    if (!video) return [];
    const currentCats = Array.isArray(video.category) ? video.category : (video.category ? [video.category] : []);
    const others = allVideos.filter((v) => String(v.id) !== String(video.id));
    if (currentCats.length === 0) return others.slice(0, 12);
    const matching = others.filter((v) => {
      const cats = Array.isArray(v.category) ? v.category : (v.category ? [v.category] : []);
      return cats.some((c) => currentCats.includes(c));
    });
    const rest = others.filter((v) => !matching.includes(v));
    return [...matching, ...rest].slice(0, 12);
  }, [allVideos, video]);

  if (!isOpen || !video) return null;

  const handleDownload = () => {
    if (!video.videoUrl) return;
    const link = document.createElement('a');
    link.href = video.videoUrl;
    link.download = `${video.title || 'video'}.mp4`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleLikeClick = () => {
    if (isStreamingReadOnly) return;
    onToggleLike(video);
  };

  const handleDislikeClick = () => {
    if (isStreamingReadOnly) return;
    if (typeof onToggleDislike === 'function') {
      onToggleDislike(video);
    }
  };

  const channelInitial = String(video.channel || 'C').charAt(0).toUpperCase();
  const likesDisplay = Number(video.likes || 0);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950 text-white flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={`Pemutar video: ${video.title || 'Video'}`}
    >
      {/* Top bar */}
      <div className="h-14 px-4 lg:px-6 border-b border-slate-800 flex items-center justify-between gap-4 shrink-0 bg-slate-950">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white transition-colors"
        >
          <X size={20} aria-hidden="true" />
          <span>Kembali</span>
        </button>
        <p className="text-sm font-medium text-slate-300 truncate max-w-[60vw]">
          {video.title}
        </p>
        <div className="w-16 hidden sm:block" aria-hidden="true" />
      </div>

      {/* Main scrollable watch layout */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-[1440px] mx-auto px-4 lg:px-6 py-5 grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px] gap-6">
          {/* Left: Player + Metadata + Comments */}
          <div className="min-w-0 space-y-5">
            {/* Player stage */}
            <div
              ref={playerWrapRef}
              onMouseMove={revealControls}
              className="relative w-full aspect-video bg-black rounded-xl overflow-hidden border border-slate-800"
            >
              {video.videoUrl && !hasError ? (
                <video
                  ref={videoRef}
                  src={video.videoUrl}
                  poster={video.thumbnail || undefined}
                  playsInline
                  onClick={togglePlay}
                  className="w-full h-full object-contain cursor-pointer"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-400 p-6 text-center">
                  <Film size={36} aria-hidden="true" />
                  <p className="text-sm font-medium text-white">Video tidak dapat diputar</p>
                  <p className="text-xs text-slate-400">
                    {video.videoUrl ? 'Sumber video gagal dimuat atau format tidak didukung.' : 'Tautan sumber video belum tersedia.'}
                  </p>
                </div>
              )}

              {/* Custom controls overlay */}
              {video.videoUrl && !hasError && (
                <div
                  className={`absolute inset-x-0 bottom-0 p-3 sm:p-4 bg-gradient-to-t from-black/90 via-black/50 to-transparent transition-opacity duration-200 ${
                    showControls || !isPlaying ? 'opacity-100' : 'opacity-0 pointer-events-none'
                  }`}
                >
                  {/* Seek bar */}
                  <div className="mb-2">
                    <label htmlFor="video-seek" className="sr-only">
                      Posisi waktu video
                    </label>
                    <input
                      id="video-seek"
                      type="range"
                      min="0"
                      max={duration || 100}
                      step="0.1"
                      value={currentTime}
                      onChange={(e) => seek(parseFloat(e.target.value))}
                      className="w-full h-1.5 accent-cyan-400 cursor-pointer"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 sm:gap-2">
                      <button
                        type="button"
                        onClick={togglePlay}
                        aria-label={isPlaying ? 'Jeda video' : 'Putar video'}
                        className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-white/15"
                      >
                        {isPlaying ? <Pause size={18} aria-hidden="true" /> : <Play size={18} fill="currentColor" aria-hidden="true" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => skip(-10)}
                        aria-label="Mundur 10 detik"
                        className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-white/15"
                      >
                        <SkipBack size={17} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => skip(10)}
                        aria-label="Maju 10 detik"
                        className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-white/15"
                      >
                        <SkipForward size={17} aria-hidden="true" />
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={toggleMute}
                          aria-label={isMuted ? 'Nyalakan suara' : 'Bisukan suara'}
                          className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-white/15"
                        >
                          {isMuted ? <VolumeX size={17} aria-hidden="true" /> : <Volume2 size={17} aria-hidden="true" />}
                        </button>
                        <label htmlFor="video-volume" className="sr-only">Volume</label>
                        <input
                          id="video-volume"
                          type="range"
                          min="0"
                          max="100"
                          value={isMuted ? 0 : volume}
                          onChange={(e) => updateVolume(parseInt(e.target.value, 10))}
                          className="w-16 sm:w-24 accent-cyan-400 cursor-pointer"
                        />
                      </div>

                      <span className="text-xs text-slate-200 tabular-nums ml-1">
                        {formatTime(currentTime)} / {formatTime(duration)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 relative">
                      <button
                        type="button"
                        onClick={() => setShowSpeedMenu((prev) => !prev)}
                        aria-label="Kecepatan putar"
                        aria-expanded={showSpeedMenu}
                        className="h-9 px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 hover:bg-white/15"
                      >
                        <Settings size={15} aria-hidden="true" />
                        <span>{playbackSpeed}x</span>
                      </button>

                      {showSpeedMenu && (
                        <div className="absolute bottom-11 right-10 w-36 rounded-lg bg-slate-900 border border-slate-700 p-1 shadow-xl z-20">
                          {PLAYBACK_SPEEDS.map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => {
                                changeSpeed(opt.value);
                                setShowSpeedMenu(false);
                              }}
                              className={`w-full px-3 py-1.5 rounded text-left text-xs ${
                                playbackSpeed === opt.value
                                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                                  : 'text-slate-200 hover:bg-slate-800'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => toggleFullscreen(playerWrapRef.current)}
                        aria-label={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
                        className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-white/15"
                      >
                        {isFullscreen ? <Minimize size={17} aria-hidden="true" /> : <Maximize size={17} aria-hidden="true" />}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Video title & action row */}
            <div className="space-y-4">
              <h1 className="text-xl sm:text-2xl font-bold leading-snug text-white">
                {video.title}
              </h1>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  {video.channelLogo ? (
                    <img
                      src={video.channelLogo}
                      alt={video.channel || 'Channel'}
                      className="w-10 h-10 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <span className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center text-sm font-semibold shrink-0">
                      {channelInitial}
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-sm truncate">{video.channel || 'Channel'}</span>
                      {video.verified && <CheckCircle2 size={14} className="text-cyan-400 shrink-0" aria-label="Terverifikasi" />}
                    </div>
                    {video.subscribers && (
                      <p className="text-xs text-slate-400">{video.subscribers} subscriber</p>
                    )}
                  </div>
                  {video.channel && (
                    <button
                      type="button"
                      onClick={() => onToggleSubscribe(video.channel)}
                      className={`ml-2 h-9 px-4 rounded-lg text-xs font-semibold transition-colors shrink-0 ${
                        isSubscribed
                          ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                          : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                      }`}
                    >
                      {isSubscribed ? 'Diikuti' : 'Ikuti'}
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center rounded-lg overflow-hidden border border-slate-700 bg-slate-900">
                    <button
                      type="button"
                      onClick={handleLikeClick}
                      disabled={isStreamingReadOnly}
                      aria-pressed={isLiked}
                      className={`h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium transition-colors disabled:opacity-40 ${
                        isLiked ? 'text-cyan-400 bg-cyan-500/15' : 'text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      <ThumbsUp size={15} aria-hidden="true" />
                      <span className="tabular-nums">{likesDisplay.toLocaleString('id-ID')}</span>
                    </button>
                    <span className="w-px h-5 bg-slate-700" aria-hidden="true" />
                    <button
                      type="button"
                      onClick={handleDislikeClick}
                      disabled={isStreamingReadOnly}
                      aria-label="Tidak suka"
                      aria-pressed={isDisliked}
                      className={`h-9 px-3 inline-flex items-center transition-colors disabled:opacity-40 ${
                        isDisliked ? 'text-rose-400 bg-rose-500/15' : 'text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      <ThumbsDown size={15} aria-hidden="true" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleWatchLater(video)}
                    aria-pressed={isSaved}
                    className={`h-9 px-3.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                      isSaved
                        ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-300'
                        : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    {isSaved ? <BookmarkCheck size={15} aria-hidden="true" /> : <Bookmark size={15} aria-hidden="true" />}
                    <span>{isSaved ? 'Tersimpan' : 'Simpan'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onShare(video)}
                    className="h-9 px-3.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Share2 size={15} aria-hidden="true" />
                    <span>Bagikan</span>
                  </button>

                  {video.videoUrl && (
                    <button
                      type="button"
                      onClick={handleDownload}
                      className="h-9 px-3.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Download size={15} aria-hidden="true" />
                      <span>Unduh</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Description box */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-2">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-300">
                {video.views && <span>{video.views}</span>}
                {video.uploadTime && <span>{video.uploadTime}</span>}
                {video.duration && <span>Durasi {video.duration}</span>}
              </div>
              {video.description ? (
                <>
                  <p className={`text-sm text-slate-200 whitespace-pre-wrap ${showDescription ? '' : 'line-clamp-3'}`}>
                    {video.description}
                  </p>
                  {video.description.length > 160 && (
                    <button
                      type="button"
                      onClick={() => setShowDescription((prev) => !prev)}
                      className="text-xs font-semibold text-cyan-400 hover:text-cyan-300"
                    >
                      {showDescription ? 'Tampilkan lebih sedikit' : 'Selengkapnya'}
                    </button>
                  )}
                </>
              ) : (
                <p className="text-sm text-slate-400">Tidak ada deskripsi untuk video ini.</p>
              )}

              {Array.isArray(video.tags) && video.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-2">
                  {video.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2.5 py-0.5 rounded-md text-xs bg-slate-800 text-slate-300"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Comments section */}
            <div className="pt-2 border-t border-slate-800">
              <CommentSection
                videoId={video.id}
                onCountChange={(count) => setCommentCount(count)}
              />
              <span className="sr-only">{commentCount} komentar</span>
            </div>
          </div>

          {/* Right: Up next list */}
          <aside className="space-y-3" aria-label="Video berikutnya">
            <h2 className="text-sm font-semibold text-white">Video Berikutnya</h2>
            {relatedVideos.length === 0 ? (
              <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/50 text-xs text-slate-400">
                Belum ada video lain untuk diputar.
              </div>
            ) : (
              <div className="space-y-2.5">
                {relatedVideos.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectVideo(item)}
                    className="w-full flex gap-3 p-2 rounded-xl text-left hover:bg-slate-900 border border-transparent hover:border-slate-800 transition-colors"
                  >
                    <div className="relative w-36 aspect-video rounded-lg overflow-hidden bg-slate-800 shrink-0">
                      {item.thumbnail ? (
                        <img
                          src={item.thumbnail}
                          alt={item.title || 'Thumbnail video'}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-500">
                          <Film size={18} aria-hidden="true" />
                        </div>
                      )}
                      {item.duration && (
                        <span className="absolute bottom-1 right-1 bg-black/80 text-white text-[10px] px-1.5 py-0.5 rounded tabular-nums">
                          {item.duration}
                        </span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-xs font-semibold text-white line-clamp-2 leading-snug">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-[11px] text-slate-400 truncate">
                        {item.channel || 'Channel'}
                      </p>
                      {item.views && (
                        <p className="text-[11px] text-slate-500 truncate">{item.views}</p>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
};

export default VideoPlayerModal;
