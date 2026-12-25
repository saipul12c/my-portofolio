import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Menu, Play, X } from 'lucide-react';
import { navSections } from './sidebarData.jsx';
import AuthButtons from '../AuthButtons';

const Sidebar = ({
  isCollapsed,
  isMobileOpen,
  onToggleDesktop,
  onCloseMobile,
  activeView,
  onSelectView,
  counts = {},
  subscribedChannels = []
}) => {
  useEffect(() => {
    if (!isMobileOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isMobileOpen, onCloseMobile]);

  const handleSelect = (viewId) => {
    onSelectView(viewId);
    onCloseMobile();
  };

  const renderContent = (mobile = false) => {
    const compact = !mobile && isCollapsed;
    return (
      <div className="flex flex-col h-full">
        {/* Top brand row */}
        <div
          className={`h-16 px-4 flex items-center shrink-0 border-b ${
            compact ? 'justify-center' : 'justify-between'
          }`}
          style={{ borderColor: 'var(--theme-border)' }}
        >
          {!compact && (
            <button
              type="button"
              onClick={() => handleSelect('home')}
              className="flex items-center gap-2.5 text-left"
              aria-label="Kembali ke beranda streaming"
            >
              <span
                className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--theme-accent)', color: '#041219' }}
              >
                <Play size={16} fill="currentColor" aria-hidden="true" />
              </span>
              <span
                className="text-base font-semibold tracking-tight whitespace-nowrap"
                style={{ color: 'var(--theme-text)' }}
              >
                JasPro Tubs
              </span>
            </button>
          )}

          {mobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Tutup menu navigasi"
              className="w-10 h-10 rounded-lg flex items-center justify-center transition-colors"
              style={{ color: 'var(--theme-text-muted)' }}
            >
              <X size={20} aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleDesktop}
              aria-label={isCollapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
              aria-expanded={!isCollapsed}
              className="w-10 h-10 rounded-lg flex items-center justify-center transition-colors hover:bg-[var(--theme-surface-hover)]"
              style={{ color: 'var(--theme-text-muted)' }}
            >
              <Menu size={20} aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Navigation groups */}
        <nav aria-label="Navigasi streaming" className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          {navSections.map((section) => (
            <div key={section.id}>
              {!compact && (
                <div
                  className="px-3 mb-2 text-xs font-semibold tracking-wide"
                  style={{ color: 'var(--theme-text-muted)' }}
                >
                  {section.title}
                </div>
              )}
              <div className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeView === item.id;
                  const count = counts[item.id];
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelect(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      aria-label={compact ? item.label : undefined}
                      title={compact ? item.label : undefined}
                      className={`w-full min-h-[44px] flex items-center rounded-lg text-sm transition-colors ${
                        compact ? 'justify-center px-0' : 'gap-3 px-3'
                      }`}
                      style={{
                        backgroundColor: isActive ? 'var(--theme-accent-soft)' : 'transparent',
                        color: isActive ? 'var(--theme-accent-text)' : 'var(--theme-text)',
                        fontWeight: isActive ? 600 : 500
                      }}
                    >
                      <Icon size={18} aria-hidden="true" className="shrink-0" />
                      {!compact && (
                        <>
                          <span className="flex-1 text-left truncate">{item.label}</span>
                          {typeof count === 'number' && count > 0 && (
                            <span
                              className="text-xs px-1.5 py-0.5 rounded-md tabular-nums"
                              style={{
                                backgroundColor: 'var(--theme-surface-elevated)',
                                color: 'var(--theme-text-muted)'
                              }}
                            >
                              {count}
                            </span>
                          )}
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Subscribed channels (real localStorage state only) */}
          {!compact && subscribedChannels.length > 0 && (
            <div>
              <div
                className="px-3 mb-2 text-xs font-semibold tracking-wide"
                style={{ color: 'var(--theme-text-muted)' }}
              >
                Channel Diikuti
              </div>
              <div className="space-y-1">
                {subscribedChannels.map((channel) => (
                  <button
                    key={channel}
                    type="button"
                    onClick={() => handleSelect(`channel:${channel}`)}
                    className="w-full min-h-[40px] flex items-center gap-2.5 px-3 rounded-lg text-sm transition-colors hover:bg-[var(--theme-surface-hover)]"
                    style={{
                      color: activeView === `channel:${channel}` ? 'var(--theme-accent-text)' : 'var(--theme-text)'
                    }}
                  >
                    <span
                      className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold shrink-0"
                      style={{
                        backgroundColor: 'var(--theme-surface-elevated)',
                        color: 'var(--theme-text)'
                      }}
                      aria-hidden="true"
                    >
                      {String(channel).charAt(0).toUpperCase()}
                    </span>
                    <span className="truncate">{channel}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </nav>

        {/* Bottom area */}
        <div
          className="p-3 shrink-0 border-t space-y-2"
          style={{ borderColor: 'var(--theme-border)' }}
        >
          {mobile && (
            <div className="pb-2 mb-2 border-b" style={{ borderColor: 'var(--theme-border)' }}>
              <AuthButtons compact />
            </div>
          )}
          <Link
            to="/"
            aria-label={compact ? 'Kembali ke Portofolio' : undefined}
            title={compact ? 'Kembali ke Portofolio' : undefined}
            className={`w-full min-h-[44px] flex items-center rounded-lg text-sm font-medium transition-colors hover:bg-[var(--theme-surface-hover)] ${
              compact ? 'justify-center px-0' : 'gap-2.5 px-3'
            }`}
            style={{ color: 'var(--theme-text-muted)' }}
          >
            <ArrowLeft size={17} aria-hidden="true" className="shrink-0" />
            {!compact && <span className="truncate">Kembali ke Portofolio</span>}
          </Link>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop rail */}
      <aside
        className={`hidden lg:block sticky top-0 h-screen shrink-0 border-r transition-[width] duration-200 ${
          isCollapsed ? 'w-20' : 'w-60'
        }`}
        style={{
          backgroundColor: 'var(--theme-surface)',
          borderColor: 'var(--theme-border)'
        }}
      >
        {renderContent(false)}
      </aside>

      {/* Mobile slide-over drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true" aria-label="Menu navigasi">
          <div
            className="fixed inset-0"
            style={{ backgroundColor: 'var(--theme-overlay)' }}
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            className="relative z-10 w-72 max-w-[85vw] h-full border-r shadow-xl"
            style={{
              backgroundColor: 'var(--theme-surface)',
              borderColor: 'var(--theme-border)'
            }}
          >
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
};

export default Sidebar;
