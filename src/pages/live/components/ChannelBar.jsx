import React from 'react';
import { Plus } from 'lucide-react';
import { LIVE_CHANNELS } from './channels';

export const ChannelBar = ({
  activeChannel,
  onSelectChannel,
  channelCounts = {},
  channels = LIVE_CHANNELS,
  canCreateChannel = false,
  onCreateChannel,
}) => {
  const handleCreate = async () => {
    const name = window.prompt('Nama channel baru:');
    if (!name?.trim()) return;
    const visibilityInput = window.prompt('Visibilitas channel: public / premium / staff (default public):', 'public');
    const visibility = ['premium', 'staff'].includes(String(visibilityInput || '').toLowerCase().trim())
      ? String(visibilityInput).toLowerCase().trim()
      : 'public';
    await onCreateChannel?.(name.trim(), visibility);
  };

  return (
    <nav
      aria-label="Channel diskusi"
      className="lg:hidden w-full border-b border-[var(--theme-border)] bg-[var(--theme-surface)] px-3 py-2 shrink-0"
    >
      <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none [touch-action:pan-x]">
        {channels.map((ch) => {
          const Icon = ch.icon;
          const isActive = activeChannel === ch.id;
          const count = channelCounts[ch.id] || 0;

          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => onSelectChannel(ch.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`shrink-0 inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl text-xs font-semibold transition-colors border ${
                isActive
                  ? 'bg-[var(--theme-accent)] text-white border-transparent'
                  : 'bg-[var(--theme-surface-elevated)] text-[var(--theme-text-muted)] border-[var(--theme-border)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)]'
              }`}
              title={ch.desc}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{ch.name}</span>
              {count > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold leading-none ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)]'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
        {canCreateChannel && (
          <button
            type="button"
            onClick={handleCreate}
            aria-label="Buat channel baru"
            title="Buat channel baru"
            className="shrink-0 inline-flex items-center justify-center w-[38px] h-[38px] rounded-xl border border-dashed border-[var(--theme-border)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-hover)] transition-colors"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </nav>
  );
};
