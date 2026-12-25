import { useState, useRef, useEffect, useCallback } from 'react';

const useVideoPlayer = (videoRef, initialVolume = 80, initialSpeed = 1) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(initialVolume);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(initialSpeed);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [hasError, setHasError] = useState(false);

  const controlsTimeoutRef = useRef(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.volume = Math.max(0, Math.min(1, initialVolume / 100));
    video.playbackRate = initialSpeed;

    const updateTime = () => setCurrentTime(video.currentTime || 0);
    const updateDuration = () => setDuration(Number.isFinite(video.duration) ? video.duration : 0);
    const handlePlay = () => {
      setIsPlaying(true);
      setHasError(false);
    };
    const handlePause = () => setIsPlaying(false);
    const handleEnded = () => setIsPlaying(false);
    const handleError = () => {
      setHasError(true);
      setIsPlaying(false);
    };

    video.addEventListener('timeupdate', updateTime);
    video.addEventListener('loadedmetadata', updateDuration);
    video.addEventListener('durationchange', updateDuration);
    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);
    video.addEventListener('ended', handleEnded);
    video.addEventListener('error', handleError);

    return () => {
      video.removeEventListener('timeupdate', updateTime);
      video.removeEventListener('loadedmetadata', updateDuration);
      video.removeEventListener('durationchange', updateDuration);
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('ended', handleEnded);
      video.removeEventListener('error', handleError);
    };
  }, [videoRef, initialVolume, initialSpeed]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement || document.webkitFullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, []);

  const revealControls = useCallback(() => {
    setShowControls(true);
    clearTimeout(controlsTimeoutRef.current);
    controlsTimeoutRef.current = setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) {
        setShowControls(false);
      }
    }, 2800);
  }, [videoRef]);

  useEffect(() => {
    return () => clearTimeout(controlsTimeoutRef.current);
  }, []);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
    revealControls();
  }, [videoRef, revealControls]);

  const seek = useCallback((time) => {
    const video = videoRef.current;
    if (!video) return;
    const max = Number.isFinite(video.duration) ? video.duration : time;
    const clamped = Math.max(0, Math.min(max, time));
    video.currentTime = clamped;
    setCurrentTime(clamped);
  }, [videoRef]);

  const skip = useCallback((seconds) => {
    const video = videoRef.current;
    if (!video) return;
    const max = Number.isFinite(video.duration) ? video.duration : Infinity;
    const next = Math.max(0, Math.min(max, (video.currentTime || 0) + seconds));
    video.currentTime = next;
    setCurrentTime(next);
    revealControls();
  }, [videoRef, revealControls]);

  const updateVolume = useCallback((newVolume) => {
    const video = videoRef.current;
    const clamped = Math.max(0, Math.min(100, newVolume));
    setVolume(clamped);
    if (video) {
      video.volume = clamped / 100;
      video.muted = clamped === 0;
    }
    setIsMuted(clamped === 0);
  }, [videoRef]);

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (isMuted) {
      const restore = volume > 0 ? volume : 50;
      video.muted = false;
      video.volume = restore / 100;
      setVolume(restore);
      setIsMuted(false);
    } else {
      video.muted = true;
      setIsMuted(true);
    }
  }, [videoRef, isMuted, volume]);

  const changeSpeed = useCallback((speed) => {
    const video = videoRef.current;
    if (video) {
      video.playbackRate = speed;
    }
    setPlaybackSpeed(speed);
  }, [videoRef]);

  const toggleFullscreen = useCallback((targetEl) => {
    const element = targetEl || videoRef.current?.parentElement;
    if (!element) return;
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      if (element.requestFullscreen) element.requestFullscreen().catch(() => {});
      else if (element.webkitRequestFullscreen) element.webkitRequestFullscreen();
    } else {
      if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    }
  }, [videoRef]);

  const formatTime = useCallback((time) => {
    if (!Number.isFinite(time) || time < 0) return '0:00';
    const hrs = Math.floor(time / 3600);
    const mins = Math.floor((time % 3600) / 60);
    const secs = Math.floor(time % 60);
    if (hrs > 0) {
      return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${mins}:${String(secs).padStart(2, '0')}`;
  }, []);

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return {
    isPlaying,
    currentTime,
    duration,
    volume,
    isMuted,
    playbackSpeed,
    isFullscreen,
    showControls,
    hasError,
    progress,
    togglePlay,
    seek,
    skip,
    updateVolume,
    toggleMute,
    changeSpeed,
    toggleFullscreen,
    formatTime,
    setShowControls,
    revealControls
  };
};

export default useVideoPlayer;
