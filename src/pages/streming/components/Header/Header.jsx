import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Search, Mic, X, Play, Menu,
  Settings, Moon, Sun, Keyboard
} from 'lucide-react';
import { SEARCH_SUGGESTIONS, VIDEO_QUALITIES, KEYBOARD_SHORTCUTS } from '../../utils/constants';
import AuthButtons from '../AuthButtons';

const Header = ({
  searchQuery,
  setSearchQuery,
  onSearchSubmit,
  onVoiceSearch,
  isListening,
  onOpenMobileMenu,
  onResetHome,
  isDarkMode,
  onToggleTheme,
  settings,
  onUpdateSettings,
  suggestionsPool = []
}) => {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const inputRef = useRef(null);
  const dropdownWrapRef = useRef(null);
  const settingsWrapRef = useRef(null);

  const suggestions = useMemo(() => {
    const merged = Array.from(new Set([...suggestionsPool, ...SEARCH_SUGGESTIONS])).filter(Boolean);
    const q = searchQuery.trim().toLowerCase();
    if (!q) return merged.slice(0, 6);
    return merged.filter((item) => item.toLowerCase().includes(q)).slice(0, 6);
  }, [searchQuery, suggestionsPool]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownWrapRef.current && !dropdownWrapRef.current.contains(event.target)) {
        setShowSuggestions(false);
      }
      if (settingsWrapRef.current && !settingsWrapRef.current.contains(event.target)) {
        setShowSettings(false);
      }
    };
    const handleEsc = (event) => {
      if (event.key === 'Escape') {
        setShowSuggestions(false);
        setShowSettings(false);
        setShowShortcuts(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSearchSubmit(searchQuery);
    setShowSuggestions(false);
  };

  const handlePickSuggestion = (value) => {
    setSearchQuery(value);
    onSearchSubmit(value);
    setShowSuggestions(false);
  };

  const handleClear = () => {
    setSearchQuery('');
    onSearchSubmit('');
    inputRef.current?.focus();
  };

  return (
    <>
      <header
        className="sticky top-0 z-30 h-16 px-4 lg:px-6 flex items-center justify-between gap-3 border-b"
        style={{
          backgroundColor: 'var(--theme-surface)',
          borderColor: 'var(--theme-border)'
        }}
      >
        {/* Left: mobile menu + brand */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Buka menu navigasi"
            className="lg:hidden w-10 h-10 rounded-lg flex items-center justify-center transition-colors hover:bg-[var(--theme-surface-hover)]"
            style={{ color: 'var(--theme-text)' }}
          >
            <Menu size={20} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onResetHome}
            className="flex lg:hidden items-center gap-2"
            aria-label="Beranda JasPro Tubs"
          >
            <span
              className="w-8 h-8 rounded-lg flex items-center justify-center"
              style={{ backgroundColor: 'var(--theme-accent)', color: '#041219' }}
            >
              <Play size={16} fill="currentColor" aria-hidden="true" />
            </span>
            <span className="font-semibold text-sm hidden sm:inline" style={{ color: 'var(--theme-text)' }}>
              JasPro Tubs
            </span>
          </button>
        </div>

        {/* Center: search bar */}
        <div ref={dropdownWrapRef} className="relative flex-1 max-w-2xl">
          <form onSubmit={handleSubmit} className="flex items-center gap-1.5" role="search">
            <div className="relative flex-1 flex items-center">
              <label htmlFor="streming-search" className="sr-only">
                Cari video
              </label>
              <input
                id="streming-search"
                ref={inputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setShowSuggestions(true)}
                placeholder="Cari video, channel, atau topik..."
                className="w-full h-10 pl-4 pr-16 rounded-lg text-sm outline-none transition-colors"
                style={{
                  backgroundColor: 'var(--theme-bg)',
                  color: 'var(--theme-text)',
                  border: '1px solid var(--theme-border-strong)'
                }}
              />
              <div className="absolute right-1.5 flex items-center gap-0.5">
                {searchQuery && (
                  <button
                    type="button"
                    onClick={handleClear}
                    aria-label="Hapus pencarian"
                    className="w-8 h-8 rounded-md flex items-center justify-center hover:bg-[var(--theme-surface-hover)]"
                    style={{ color: 'var(--theme-text-muted)' }}
                  >
                    <X size={15} aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onVoiceSearch}
                  aria-label={isListening ? 'Sedang mendengarkan suara' : 'Cari dengan suara'}
                  title={isListening ? 'Sedang mendengarkan...' : 'Cari dengan suara'}
                  className="w-8 h-8 rounded-md flex items-center justify-center transition-colors hover:bg-[var(--theme-surface-hover)]"
                  style={{
                    color: isListening ? 'var(--theme-danger)' : 'var(--theme-text-muted)',
                    backgroundColor: isListening ? 'var(--theme-danger-soft)' : 'transparent'
                  }}
                >
                  <Mic size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
            <button
              type="submit"
              aria-label="Jalankan pencarian"
              className="h-10 px-4 rounded-lg flex items-center justify-center shrink-0 transition-colors hover:bg-[var(--theme-surface-hover)]"
              style={{
                backgroundColor: 'var(--theme-surface-elevated)',
                border: '1px solid var(--theme-border)',
                color: 'var(--theme-text)'
              }}
            >
              <Search size={17} aria-hidden="true" />
            </button>
          </form>

          {showSuggestions && suggestions.length > 0 && (
            <div
              className="absolute top-full left-0 right-0 mt-1.5 rounded-xl border shadow-xl overflow-hidden z-40"
              style={{
                backgroundColor: 'var(--theme-surface)',
                borderColor: 'var(--theme-border-strong)'
              }}
            >
              <div
                className="px-3.5 py-2 text-xs font-medium border-b"
                style={{
                  color: 'var(--theme-text-muted)',
                  borderColor: 'var(--theme-border)'
                }}
              >
                {searchQuery.trim() ? 'Saran pencarian' : 'Pencarian populer'}
              </div>
              <div className="py-1 max-h-64 overflow-y-auto">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => handlePickSuggestion(suggestion)}
                    className="w-full px-3.5 py-2.5 text-left text-sm flex items-center gap-2.5 transition-colors hover:bg-[var(--theme-surface-hover)]"
                    style={{ color: 'var(--theme-text)' }}
                  >
                    <Search size={14} style={{ color: 'var(--theme-text-muted)' }} aria-hidden="true" />
                    <span className="truncate">{suggestion}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: theme, settings, shortcuts, auth */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDarkMode ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'}
            title={isDarkMode ? 'Tema terang' : 'Tema gelap'}
            className="w-10 h-10 rounded-lg flex items-center justify-center transition-colors hover:bg-[var(--theme-surface-hover)]"
            style={{ color: 'var(--theme-text)' }}
          >
            {isDarkMode ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
          </button>

          <button
            type="button"
            onClick={() => setShowShortcuts(true)}
            aria-label="Lihat pintasan keyboard"
            title="Pintasan keyboard"
            className="hidden sm:flex w-10 h-10 rounded-lg items-center justify-center transition-colors hover:bg-[var(--theme-surface-hover)]"
            style={{ color: 'var(--theme-text)' }}
          >
            <Keyboard size={18} aria-hidden="true" />
          </button>

          <div ref={settingsWrapRef} className="relative">
            <button
              type="button"
              onClick={() => setShowSettings((prev) => !prev)}
              aria-label="Pengaturan pemutar"
              aria-expanded={showSettings}
              title="Pengaturan"
              className="w-10 h-10 rounded-lg flex items-center justify-center transition-colors hover:bg-[var(--theme-surface-hover)]"
              style={{ color: 'var(--theme-text)' }}
            >
              <Settings size={18} aria-hidden="true" />
            </button>

            {showSettings && (
              <div
                className="absolute right-0 mt-2 w-72 rounded-xl border shadow-xl p-4 z-40 space-y-4"
                style={{
                  backgroundColor: 'var(--theme-surface)',
                  borderColor: 'var(--theme-border-strong)'
                }}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold" style={{ color: 'var(--theme-text)' }}>
                    Pengaturan Pemutar
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowSettings(false)}
                    aria-label="Tutup pengaturan"
                    className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-[var(--theme-surface-hover)]"
                    style={{ color: 'var(--theme-text-muted)' }}
                  >
                    <X size={15} aria-hidden="true" />
                  </button>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="default-quality" className="block text-xs font-medium" style={{ color: 'var(--theme-text-muted)' }}>
                    Kualitas default
                  </label>
                  <select
                    id="default-quality"
                    value={settings.quality}
                    onChange={(e) => onUpdateSettings({ quality: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg text-sm border outline-none"
                    style={{
                      backgroundColor: 'var(--theme-bg)',
                      borderColor: 'var(--theme-border-strong)',
                      color: 'var(--theme-text)'
                    }}
                  >
                    {VIDEO_QUALITIES.map((q) => (
                      <option key={q.value} value={q.value}>{q.label}</option>
                    ))}
                  </select>
                </div>

                <label htmlFor="setting-autoplay" className="flex items-center justify-between gap-3 text-sm" style={{ color: 'var(--theme-text)' }}>
                  <span>Putar otomatis saat dibuka</span>
                  <input
                    id="setting-autoplay"
                    type="checkbox"
                    checked={Boolean(settings.autoplay)}
                    onChange={(e) => onUpdateSettings({ autoplay: e.target.checked })}
                    className="w-4 h-4 accent-[#06b6d4]"
                  />
                </label>

                <label htmlFor="setting-shortcuts" className="flex items-center justify-between gap-3 text-sm" style={{ color: 'var(--theme-text)' }}>
                  <span>Aktifkan pintasan keyboard</span>
                  <input
                    id="setting-shortcuts"
                    type="checkbox"
                    checked={settings.keyboardShortcuts !== false}
                    onChange={(e) => onUpdateSettings({ keyboardShortcuts: e.target.checked })}
                    className="w-4 h-4 accent-[#06b6d4]"
                  />
                </label>
              </div>
            )}
          </div>

          <div className="hidden md:flex items-center pl-1.5 ml-1 border-l" style={{ borderColor: 'var(--theme-border)' }}>
            <AuthButtons />
          </div>
        </div>
      </header>

      {/* Keyboard shortcuts modal */}
      {showShortcuts && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Pintasan keyboard"
        >
          <div
            className="fixed inset-0"
            style={{ backgroundColor: 'var(--theme-overlay)' }}
            onClick={() => setShowShortcuts(false)}
            aria-hidden="true"
          />
          <div
            className="relative z-10 w-full max-w-md rounded-xl border shadow-2xl p-5"
            style={{
              backgroundColor: 'var(--theme-surface)',
              borderColor: 'var(--theme-border-strong)'
            }}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold" style={{ color: 'var(--theme-text)' }}>
                Pintasan Keyboard
              </h2>
              <button
                type="button"
                onClick={() => setShowShortcuts(false)}
                aria-label="Tutup pintasan keyboard"
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[var(--theme-surface-hover)]"
                style={{ color: 'var(--theme-text-muted)' }}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <div className="divide-y" style={{ borderColor: 'var(--theme-border)' }}>
              {KEYBOARD_SHORTCUTS.map((item) => (
                <div
                  key={item.key}
                  className="py-2.5 flex items-center justify-between gap-4 text-sm"
                  style={{ borderColor: 'var(--theme-border)' }}
                >
                  <span style={{ color: 'var(--theme-text-muted)' }}>{item.label}</span>
                  <kbd
                    className="px-2 py-0.5 rounded-md text-xs font-medium whitespace-nowrap"
                    style={{
                      backgroundColor: 'var(--theme-bg)',
                      border: '1px solid var(--theme-border-strong)',
                      color: 'var(--theme-text)'
                    }}
                  >
                    {item.key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Header;
