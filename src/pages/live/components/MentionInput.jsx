import React, { useState, useRef, useEffect, useCallback } from 'react';
import { AtSign, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase, isSupabaseConfigured } from '../../../lib/supabaseClient';

export const MentionInput = ({ value, onChange, onMention }) => {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);
  const containerRef = useRef(null);
  const debounceTimerRef = useRef(null);

  const searchUsers = useCallback(async (query) => {
    if (!query || !isSupabaseConfigured || !supabase) {
      setSuggestions([]);
      return;
    }
    setLoading(true);
    try {
      let { data, error } = await supabase
        .rpc('get_public_profiles')
        .ilike('nama', `%${query}%`)
        .limit(5);

      if (error) {
        const fallback = await supabase
          .from('profiles')
          .select('id, nama, role')
          .ilike('nama', `%${query}%`)
          .limit(5);
        data = fallback.data;
        error = fallback.error;
      }

      if (!error) setSuggestions(data || []);
    } catch (err) {
      console.error('Mention search failed:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, []);

  const handleInputChange = (e) => {
    const text = e.target.value;
    onChange(text);

    const lastAtIndex = text.lastIndexOf('@');
    if (lastAtIndex !== -1) {
      const charBeforeAt = lastAtIndex === 0 ? '' : text[lastAtIndex - 1];
      if (charBeforeAt === '' || /\s/.test(charBeforeAt)) {
        const afterAt = text.substring(lastAtIndex + 1);
        if (/^[a-zA-Z0-9_]*$/.test(afterAt)) {
          setShowSuggestions(true);
          if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
          debounceTimerRef.current = setTimeout(() => {
            searchUsers(afterAt);
          }, 180);
          return;
        }
      }
    }
    setShowSuggestions(false);
  };

  const handleSelectUser = (user) => {
    const lastAtIndex = value.lastIndexOf('@');
    const beforeAt = value.substring(0, lastAtIndex);
    const newValue = beforeAt + `@${user.nama} `;

    onChange(newValue);
    setShowSuggestions(false);

    if (onMention) onMention(user);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      setShowSuggestions(false);
      return;
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (showSuggestions && suggestions.length > 0) {
        handleSelectUser(suggestions[0]);
      } else {
        const form = e.target.closest('form');
        if (form) {
          form.requestSubmit();
        }
      }
    }
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <textarea
        ref={inputRef}
        value={value}
        onChange={handleInputChange}
        onKeyDown={handleKeyDown}
        aria-label="Tulis pesan diskusi"
        placeholder="Tulis pesan... ketik @ untuk mention"
        className="w-full bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] rounded-xl pl-11 pr-14 py-3 text-sm text-[var(--theme-text)] placeholder:text-[var(--theme-text-muted)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]/20 focus:border-[var(--theme-accent)] transition-colors resize-none min-h-[46px] max-h-[140px] leading-relaxed custom-scrollbar"
        rows="1"
      />

      <AnimatePresence>
        {showSuggestions && (suggestions.length > 0 || loading) && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            className="absolute bottom-full left-0 right-0 mb-2 bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-2xl shadow-xl overflow-hidden z-[100]"
          >
            <div className="px-3.5 py-2.5 border-b border-[var(--theme-border)] bg-[var(--theme-surface-elevated)] flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-accent-text)]">
                <AtSign className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sebut anggota</span>
              </div>
              {loading && (
                <div className="w-3.5 h-3.5 border-2 border-[var(--theme-border)] border-t-[var(--theme-accent)] rounded-full animate-spin" />
              )}
            </div>

            <div className="max-h-56 overflow-y-auto p-1.5 custom-scrollbar">
              {suggestions.map((user) => (
                <button
                  type="button"
                  key={user.id}
                  onClick={() => handleSelectUser(user)}
                  className="w-full p-2.5 flex items-center gap-3 hover:bg-[var(--theme-surface-hover)] rounded-xl transition-colors text-left"
                >
                  <div className="w-9 h-9 rounded-lg bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] flex items-center justify-center font-bold text-sm shrink-0">
                    {user.nama?.[0]?.toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[var(--theme-text)] truncate">
                      {user.nama}
                    </p>
                    <p className="text-xs text-[var(--theme-text-muted)]">{user.role}</p>
                  </div>
                  <Check className="w-4 h-4 text-[var(--theme-accent-text)] shrink-0 opacity-60" aria-hidden="true" />
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
