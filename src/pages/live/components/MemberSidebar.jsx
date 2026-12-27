import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Users, Search, ShieldCheck, X, MessageCircle } from 'lucide-react';

export const MemberSidebar = ({
  isOpen,
  onClose,
  onlineUsers = [],
  allProfiles = [],
  messages = [],
  currentUser,
  onSelectMember,
  onSelectMessage,
  onDirectMessage
}) => {
  const [search, setSearch] = useState('');
  const [searchMode, setSearchMode] = useState('members');

  const filteredMembers = React.useMemo(() => {
    if (!isOpen) return [];
    const q = search.toLowerCase();
    return allProfiles.filter(
      (profile) =>
        profile.username?.toLowerCase().includes(q) ||
        profile.nama?.toLowerCase().includes(q)
    );
  }, [isOpen, allProfiles, search]);

  const filteredMessages = React.useMemo(() => {
    if (!isOpen) return [];
    const q = search.toLowerCase();
    return messages
      .filter(
        (msg) =>
          msg.content?.toLowerCase().includes(q) ||
          msg.username?.toLowerCase().includes(q)
      )
      .slice(0, 50);
  }, [isOpen, messages, search]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[90]"
          role="dialog"
          aria-modal="true"
          aria-label="Daftar anggota dan pencarian pesan"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-[var(--theme-overlay)]"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            className="absolute top-0 right-0 h-full w-full sm:w-[360px] max-w-full bg-[var(--theme-surface)] border-l border-[var(--theme-border)] flex flex-col shadow-2xl"
          >
            {/* Header */}
            <div className="h-16 px-5 border-b border-[var(--theme-border)] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <Users className="w-5 h-5 text-[var(--theme-accent-text)]" aria-hidden="true" />
                <div>
                  <h2 className="text-sm font-bold text-[var(--theme-text)] leading-tight">
                    Komunitas
                  </h2>
                  <p className="text-xs text-[var(--theme-text-muted)] leading-tight">
                    {onlineUsers.length} anggota online
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup panel komunitas"
                className="w-10 h-10 flex items-center justify-center rounded-xl text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] transition-colors"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Tabs */}
            <div className="px-4 pt-4">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)]">
                <button
                  type="button"
                  onClick={() => setSearchMode('members')}
                  className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
                    searchMode === 'members'
                      ? 'bg-[var(--theme-surface)] text-[var(--theme-text)] border border-[var(--theme-border)]'
                      : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                  }`}
                >
                  Anggota ({filteredMembers.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSearchMode('messages')}
                  className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
                    searchMode === 'messages'
                      ? 'bg-[var(--theme-surface)] text-[var(--theme-text)] border border-[var(--theme-border)]'
                      : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                  }`}
                >
                  Pesan ({filteredMessages.length})
                </button>
              </div>
            </div>

            {/* Search */}
            <div className="p-4">
              <div className="relative">
                <Search
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--theme-text-muted)] pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label={searchMode === 'members' ? 'Cari anggota' : 'Cari pesan'}
                  placeholder={searchMode === 'members' ? 'Cari nama anggota...' : 'Cari isi pesan...'}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full min-h-[42px] pl-10 pr-4 bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] rounded-xl text-sm text-[var(--theme-text)] placeholder:text-[var(--theme-text-muted)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]/20 focus:border-[var(--theme-accent)] transition-colors"
                />
              </div>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto custom-scrollbar px-3 pb-6 space-y-1.5">
              {searchMode === 'members' ? (
                filteredMembers.length === 0 ? (
                  <p className="text-center py-12 text-sm text-[var(--theme-text-muted)]">
                    Tidak ada anggota yang cocok.
                  </p>
                ) : (
                  filteredMembers.map((member) => {
                    const presenceEntry = onlineUsers.find((u) => u.id === member.id);
                    const isOnline = Boolean(presenceEntry);
                    const isBusy = presenceEntry?.presenceStatus === 'busy';
                    const isMe = currentUser?.id === member.id;
                    return (
                      <div key={member.id} className={`flex items-center gap-1 rounded-xl hover:bg-[var(--theme-surface-hover)] transition-colors ${isMe ? '' : ''}`}>
                      <button
                        type="button"
                        onClick={() => onSelectMember?.(member)}
                        className="flex-1 min-w-0 flex items-center gap-3 p-2.5 rounded-xl transition-colors text-left"
                      >
                        <div className="relative shrink-0">
                          {member.avatar_url ? (
                            <img src={member.avatar_url} alt="" className="w-10 h-10 rounded-full object-cover" loading="lazy" />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] flex items-center justify-center text-sm font-bold">
                              {member.nama?.[0]?.toUpperCase()}
                            </div>
                          )}
                          <span
                            className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-[var(--theme-surface)] ${
                              isBusy ? 'bg-amber-500' : isOnline ? 'bg-emerald-500' : 'bg-slate-400/50'
                            }`}
                            aria-label={isBusy ? 'Sibuk' : isOnline ? 'Online' : 'Offline'}
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`text-sm font-semibold truncate ${
                                isMe
                                  ? 'text-[var(--theme-accent-text)]'
                                  : 'text-[var(--theme-text)]'
                              }`}
                            >
                              {member.nama} {isMe && '(Anda)'}
                            </span>
                            {['SUPER_ADMIN', 'ADMIN'].includes(member.role) && (
                              <ShieldCheck
                                className="w-3.5 h-3.5 text-[var(--theme-accent-text)] shrink-0"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                          <p className="text-xs text-[var(--theme-text-muted)]">
                            {member.role} {isBusy ? '• Sibuk' : isOnline ? '• Online' : ''}
                          </p>
                        </div>
                      </button>
                      {!isMe && onDirectMessage && (
                        <button
                          type="button"
                          onClick={() => onDirectMessage(member)}
                          aria-label={`Kirim DM ke ${member.nama}`}
                          title="Kirim pesan langsung"
                          className="shrink-0 w-9 h-9 mr-1.5 rounded-lg flex items-center justify-center text-[var(--theme-text-muted)] hover:text-[var(--theme-accent-text)] hover:bg-[var(--theme-accent-soft)] transition-colors"
                        >
                          <MessageCircle className="w-4 h-4" aria-hidden="true" />
                        </button>
                      )}
                      </div>
                    );
                  })
                )
              ) : filteredMessages.length === 0 ? (
                <p className="text-center py-12 text-sm text-[var(--theme-text-muted)]">
                  Tidak ada pesan yang cocok.
                </p>
              ) : (
                filteredMessages.map((msg) => (
                  <button
                    type="button"
                    key={msg.id}
                    onClick={() => onSelectMessage?.(msg)}
                    className="w-full p-3 bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] rounded-xl hover:border-[var(--theme-border-strong)] transition-colors text-left"
                  >
                    <div className="flex justify-between items-center gap-2 mb-1">
                      <span className="text-xs font-semibold text-[var(--theme-accent-text)] truncate">
                        @{msg.username}
                      </span>
                      <span className="text-[11px] text-[var(--theme-text-muted)] shrink-0">
                        {new Date(msg.created_at).toLocaleTimeString('id-ID', {
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--theme-text-muted)] line-clamp-2 leading-relaxed">
                      {msg.content}
                    </p>
                  </button>
                ))
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
