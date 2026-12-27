import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Menu,
  Users as UsersIcon,
  LayoutDashboard,
  UserCircle,
  LogOut,
  Sun,
  Moon,
  Monitor,
  Search,
  Trophy,
  Sparkles,
  BarChart3,
  Volume2,
  VolumeX,
  X,
  ChevronRight,
  MessageCircle,
  Hash
} from 'lucide-react';
import { NotificationCenter } from './NotificationCenter';
import { LIVE_CHANNELS } from './channels';

export const ChatHeader = ({
  connectionStatus,
  onlineUsers = {},
  user,
  getRoleBadge,
  theme,
  setTheme,
  setShowMembers,
  unreadMentions = 0,
  setShowNotifications,
  setUnreadMentions,
  goToDashboard,
  goToProfile,
  openProfileEditor,
  handleAuthAction,
  onOpenSearch,
  onOpenLeaderboard,
  onOpenSummarizer,
  onOpenPollModal,
  soundEnabled = true,
  onToggleSound,
  activeChannel = 'umum',
  onSelectChannel,
  channelCounts = {},
  channels = LIVE_CHANNELS
}) => {
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const onlineCount = Object.keys(onlineUsers).length;
  const isAdminOrMod = user && ['SUPER_ADMIN', 'ADMIN', 'MODERATOR'].includes(user.role);
  const currentChannelObj = channels.find((c) => c.id === activeChannel) || channels[0] || LIVE_CHANNELS[0];
  const ChannelIcon = currentChannelObj?.icon || Hash;

  return (
    <>
      <header className="w-full h-14 sm:h-16 px-3 sm:px-5 border-b border-[var(--theme-border)] bg-[var(--theme-surface)]/95 backdrop-blur-md flex items-center justify-between gap-3 shrink-0 z-30">
        {/* Left: mobile menu trigger + active channel info */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setShowMobileMenu(true)}
            aria-label="Buka menu navigasi"
            className="lg:hidden w-10 h-10 flex items-center justify-center rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface-elevated)] text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] transition-colors shrink-0"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </button>

          <div className="w-9 h-9 rounded-xl bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] hidden sm:flex items-center justify-center shrink-0">
            <ChannelIcon className="w-4 h-4" aria-hidden="true" />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-sm sm:text-base font-bold text-[var(--theme-text)] truncate leading-tight">
                {currentChannelObj.name}
              </h1>
              <span
                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--theme-text-muted)] shrink-0"
                title={connectionStatus === 'online' ? 'Terhubung secara real-time' : 'Menghubungkan...'}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    connectionStatus === 'online' ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                  aria-hidden="true"
                />
                <span className="hidden xs:inline">{onlineCount} online</span>
              </span>
            </div>
            <p className="hidden sm:block text-xs text-[var(--theme-text-muted)] truncate leading-tight mt-0.5">
              {currentChannelObj.desc}
            </p>
          </div>
        </div>

        {/* Right: compact, purposeful controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {onOpenSearch && (
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Cari pesan"
              className="h-10 px-2.5 sm:px-3 inline-flex items-center gap-2 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface-elevated)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] transition-colors"
              title="Cari pesan (Ctrl+F)"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              <span className="hidden md:inline text-xs font-medium">Cari</span>
              <kbd className="hidden xl:inline-block px-1.5 py-0.5 rounded bg-[var(--theme-surface)] border border-[var(--theme-border)] text-[10px] font-mono text-[var(--theme-text-muted)]">
                Ctrl+F
              </kbd>
            </button>
          )}

          {onOpenSummarizer && (
            <button
              type="button"
              onClick={onOpenSummarizer}
              aria-label="Rangkum percakapan dengan AI"
              className="hidden sm:inline-flex h-10 px-3 items-center gap-1.5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface-elevated)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] transition-colors text-xs font-medium"
              title="Rangkum diskusi di channel ini"
            >
              <Sparkles className="w-4 h-4 text-[var(--theme-accent-text)]" aria-hidden="true" />
              <span className="hidden md:inline">Rangkum</span>
            </button>
          )}

          {user && (
            <button
              type="button"
              onClick={() => setShowMembers(true)}
              aria-label="Daftar anggota"
              className="w-10 h-10 inline-flex items-center justify-center rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface-elevated)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] transition-colors"
              title={`Daftar anggota (${onlineCount} online)`}
            >
              <UsersIcon className="w-4 h-4" aria-hidden="true" />
            </button>
          )}

          {user && (
            <NotificationCenter
              unreadCount={unreadMentions}
              onOpen={() => {
                setShowNotifications(true);
                setUnreadMentions(0);
              }}
            />
          )}

          {/* Guest action on mobile/desktop */}
          {!user && (
            <button
              type="button"
              onClick={handleAuthAction}
              className="h-10 px-4 inline-flex items-center gap-1.5 rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-white text-xs sm:text-sm font-semibold transition-colors"
            >
              <UserCircle className="w-4 h-4" aria-hidden="true" />
              <span>Masuk</span>
            </button>
          )}

          {/* User avatar quick button on tablet/mobile (desktop uses sidebar) */}
          {user && (
            <button
              type="button"
              onClick={() => setShowMobileMenu(true)}
              aria-label="Menu akun"
              className="lg:hidden w-10 h-10 rounded-xl bg-[var(--theme-accent)] text-white font-bold text-sm flex items-center justify-center shrink-0"
              title={user.username}
            >
              {user.username?.[0]?.toUpperCase() || 'U'}
            </button>
          )}
        </div>
      </header>

      {/* Mobile / Tablet Slide-Over Navigation Sheet */}
      <AnimatePresence>
        {showMobileMenu && (
          <div className="fixed inset-0 z-[100] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu navigasi">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowMobileMenu(false)}
              className="absolute inset-0 bg-[var(--theme-overlay)]"
            />

            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
              className="absolute top-0 left-0 bottom-0 w-[85vw] max-w-[320px] bg-[var(--theme-surface)] border-r border-[var(--theme-border)] flex flex-col shadow-2xl"
            >
              {/* Drawer Header */}
              <div className="h-16 px-4 border-b border-[var(--theme-border)] flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[var(--theme-accent)] text-white flex items-center justify-center">
                    <MessageCircle className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[var(--theme-text)] leading-tight">Live Discussion</p>
                    <p className="text-[11px] text-[var(--theme-text-muted)] leading-tight">
                      {onlineCount} anggota online
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMobileMenu(false)}
                  aria-label="Tutup menu"
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)]"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-6">
                {/* Channels */}
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--theme-text-muted)] px-2 mb-2">
                    Channel
                  </p>
                  <div className="space-y-1">
                    {channels.map((ch) => {
                      const Icon = ch.icon;
                      const isActive = activeChannel === ch.id;
                      const count = channelCounts[ch.id] || 0;
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => {
                            onSelectChannel?.(ch.id);
                            setShowMobileMenu(false);
                          }}
                          className={`w-full min-h-[44px] px-3 rounded-xl flex items-center justify-between text-sm font-medium transition-colors ${
                            isActive
                              ? 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] font-semibold'
                              : 'text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface-hover)] hover:text-[var(--theme-text)]'
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <Icon className="w-4 h-4" aria-hidden="true" />
                            <span>{ch.name}</span>
                          </span>
                          {count > 0 && (
                            <span className="text-xs font-semibold px-1.5 py-0.5 rounded-md bg-[var(--theme-surface-elevated)] text-[var(--theme-text-muted)]">
                              {count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Tools */}
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--theme-text-muted)] px-2 mb-2">
                    Fitur
                  </p>
                  <div className="space-y-1">
                    {onOpenSummarizer && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowMobileMenu(false);
                          onOpenSummarizer();
                        }}
                        className="w-full min-h-[44px] px-3 rounded-xl flex items-center justify-between text-sm font-medium text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface-hover)] hover:text-[var(--theme-text)]"
                      >
                        <span className="flex items-center gap-2.5">
                          <Sparkles className="w-4 h-4" aria-hidden="true" />
                          <span>Rangkum AI</span>
                        </span>
                        <ChevronRight className="w-4 h-4 opacity-60" aria-hidden="true" />
                      </button>
                    )}

                    {onOpenLeaderboard && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowMobileMenu(false);
                          onOpenLeaderboard();
                        }}
                        className="w-full min-h-[44px] px-3 rounded-xl flex items-center justify-between text-sm font-medium text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface-hover)] hover:text-[var(--theme-text)]"
                      >
                        <span className="flex items-center gap-2.5">
                          <Trophy className="w-4 h-4" aria-hidden="true" />
                          <span>Papan Peringkat</span>
                        </span>
                        <ChevronRight className="w-4 h-4 opacity-60" aria-hidden="true" />
                      </button>
                    )}

                    {onOpenPollModal && user && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowMobileMenu(false);
                          onOpenPollModal();
                        }}
                        className="w-full min-h-[44px] px-3 rounded-xl flex items-center justify-between text-sm font-medium text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface-hover)] hover:text-[var(--theme-text)]"
                      >
                        <span className="flex items-center gap-2.5">
                          <BarChart3 className="w-4 h-4" aria-hidden="true" />
                          <span>Buat Polling</span>
                        </span>
                        <ChevronRight className="w-4 h-4 opacity-60" aria-hidden="true" />
                      </button>
                    )}

                    {isAdminOrMod && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowMobileMenu(false);
                          goToDashboard();
                        }}
                        className="w-full min-h-[44px] px-3 rounded-xl flex items-center justify-between text-sm font-semibold text-[var(--theme-accent-text)] bg-[var(--theme-accent-soft)]"
                      >
                        <span className="flex items-center gap-2.5">
                          <LayoutDashboard className="w-4 h-4" aria-hidden="true" />
                          <span>Dashboard Admin</span>
                        </span>
                        <ChevronRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Preferences */}
                <div className="space-y-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--theme-text-muted)] px-2">
                    Preferensi
                  </p>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)]">
                    {[
                      { id: 'default', label: 'Default', Icon: Monitor },
                      { id: 'dark', label: 'Gelap', Icon: Moon },
                      { id: 'light', label: 'Terang', Icon: Sun }
                    ].map(({ id, label, Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setTheme(id)}
                        className={`min-h-[38px] rounded-lg text-xs font-medium flex items-center justify-center gap-1 transition-colors ${
                          theme === id
                            ? 'bg-[var(--theme-surface)] text-[var(--theme-accent-text)] border border-[var(--theme-border)]'
                            : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>

                  {onToggleSound && (
                    <button
                      type="button"
                      onClick={onToggleSound}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface-elevated)] flex items-center justify-between text-sm font-medium text-[var(--theme-text)]"
                    >
                      <span className="flex items-center gap-2.5">
                        {soundEnabled ? (
                          <Volume2 className="w-4 h-4 text-[var(--theme-accent-text)]" aria-hidden="true" />
                        ) : (
                          <VolumeX className="w-4 h-4 text-[var(--theme-text-muted)]" aria-hidden="true" />
                        )}
                        <span>Suara notifikasi</span>
                      </span>
                      <span className="text-xs text-[var(--theme-text-muted)]">
                        {soundEnabled ? 'Aktif' : 'Senyap'}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Drawer Footer: User */}
              <div className="p-4 border-t border-[var(--theme-border)] bg-[var(--theme-surface-elevated)] shrink-0">
                {user ? (
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => {
                        setShowMobileMenu(false);
                        if (goToProfile) {
                          goToProfile();
                        } else {
                          openProfileEditor(user);
                        }
                      }}
                      className="w-full flex items-center gap-3 p-2 -m-2 rounded-xl hover:bg-[var(--theme-surface-hover)] text-left transition-colors cursor-pointer"
                      aria-label="Buka halaman profil saya"
                    >
                      <div className="w-10 h-10 rounded-xl bg-[var(--theme-accent)] text-white font-bold flex items-center justify-center shrink-0">
                        {user.username?.[0]?.toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[var(--theme-text)] truncate">
                          {user.username}
                        </p>
                        <div className="mt-0.5">{getRoleBadge(user.role)}</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowMobileMenu(false);
                        handleAuthAction();
                      }}
                      className="w-full min-h-[44px] rounded-xl bg-[var(--theme-danger-soft)] text-[var(--theme-danger)] text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
                    >
                      <LogOut className="w-4 h-4" aria-hidden="true" />
                      <span>Keluar</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setShowMobileMenu(false);
                      handleAuthAction();
                    }}
                    className="w-full min-h-[44px] rounded-xl bg-[var(--theme-accent)] text-white text-sm font-semibold flex items-center justify-center gap-2"
                  >
                    <UserCircle className="w-4 h-4" aria-hidden="true" />
                    <span>Masuk ke Akun</span>
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
