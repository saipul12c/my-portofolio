import React, { useState, useEffect, useRef, useMemo } from 'react';
import { MessageSquare, Send, ThumbsUp, Trash2 } from 'lucide-react';
import api from '../../lib/api';
import { supabase, isSupabaseConfigured } from '../../../../lib/supabaseClient';
import { useAuth } from '../../../../context/useAuth';
import { useReadOnlyControl } from '../../../../hooks/useReadOnlyControl';

const formatRelativeTime = (value) => {
  if (!value) return 'Baru saja';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Baru saja';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} menit lalu`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} jam lalu`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)} hari lalu`;
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
};

const CommentSection = ({ videoId, onCountChange }) => {
  const { user } = useAuth();
  const isStreamingReadOnly = useReadOnlyControl('streamingDisabled');

  const [commentText, setCommentText] = useState('');
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [likedIds, setLikedIds] = useState(() => new Set());
  const [replyOpenId, setReplyOpenId] = useState(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [replySubmitting, setReplySubmitting] = useState(false);
  const commentsRef = useRef([]);
  const PER_PAGE = 20;

  useEffect(() => {
    commentsRef.current = comments;
    if (typeof onCountChange === 'function') {
      onCountChange(comments.length);
    }
  }, [comments, onCountChange]);

  useEffect(() => {
    if (!videoId) return;
    let mounted = true;
    setPage(1);
    setErrorMsg('');
    setLoading(true);

    const loadInitial = async () => {
      try {
        const res = await api.videos.comments(videoId, 1, PER_PAGE);
        if (!mounted) return;
        const rows = Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : []);
        setComments(rows);
        setHasMore(rows.length >= PER_PAGE);
      } catch {
        if (!mounted) return;
        setComments([]);
        setHasMore(false);
      } finally {
        if (mounted) setLoading(false);
      }

      if (user?.id) {
        try {
          const likedRows = await api.videos.listMyCommentLikes(user.id);
          if (mounted) setLikedIds(new Set(likedRows));
        } catch {
          // Table video_comment_likes may not be migrated yet
        }
      }
    };

    loadInitial();

    if (!isSupabaseConfigured || !supabase) {
      return () => {
        mounted = false;
      };
    }

    const channel = supabase
      .channel(`video-comments-${videoId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'video_comments',
          filter: `video_id=eq.${videoId}`
        },
        (payload) => {
          if (mounted && payload.new) {
            setComments((prev) =>
              prev.some((c) => String(c.id) === String(payload.new.id))
                ? prev
                : [payload.new, ...prev]
            );
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'video_comments',
          filter: `video_id=eq.${videoId}`
        },
        (payload) => {
          if (mounted && payload.old?.id) {
            setComments((prev) => prev.filter((c) => String(c.id) !== String(payload.old.id)));
          }
        }
      )
      .subscribe();

    return () => {
      mounted = false;
      supabase.removeChannel(channel);
    };
  }, [videoId, user?.id]);

  const authorLabel = user?.display_name || user?.username || user?.email || 'Anda';

  const handleSubmit = async (e) => {
    e.preventDefault();
    const text = commentText.trim();
    if (isStreamingReadOnly || !text || !videoId || submitting) return;

    setSubmitting(true);
    setErrorMsg('');
    setCommentText('');

    try {
      const created = await api.videos.postComment(videoId, authorLabel, text, null, user?.id || null);
      if (created) {
        setComments((prev) =>
          prev.some((c) => String(c.id) === String(created.id))
            ? prev
            : [created, ...prev]
        );
      }
    } catch {
      const localItem = {
        id: `local-${Date.now()}`,
        user_id: user?.id || null,
        author_name: authorLabel,
        content: text,
        created_at: new Date().toISOString(),
        likes: 0,
        localOnly: true
      };
      setComments((prev) => [localItem, ...prev]);
      setErrorMsg('Komentar gagal disimpan ke database dan hanya tampil sementara.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoadMore = async () => {
    if (loadingMore || !videoId) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      const res = await api.videos.comments(videoId, nextPage, PER_PAGE);
      const rows = Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : []);
      if (rows.length > 0) {
        setComments((prev) => {
          const existing = new Set(prev.map((c) => String(c.id)));
          const merged = rows.filter((c) => !existing.has(String(c.id)));
          return [...prev, ...merged];
        });
        setPage(nextPage);
      }
      setHasMore(rows.length >= PER_PAGE);
    } catch {
      setHasMore(false);
    } finally {
      setLoadingMore(false);
    }
  };

  const handleToggleLike = async (commentItem) => {
    const id = commentItem?.id;
    if (!id || String(id).startsWith('local-')) return;
    if (!user?.id) {
      setErrorMsg('Masuk terlebih dahulu untuk menyukai komentar.');
      return;
    }

    const wasLiked = likedIds.has(String(id));
    setLikedIds((prev) => {
      const next = new Set(prev);
      if (wasLiked) next.delete(String(id));
      else next.add(String(id));
      return next;
    });
    setComments((prev) =>
      prev.map((c) =>
        String(c.id) === String(id)
          ? { ...c, likes: Math.max(0, Number(c.likes || 0) + (wasLiked ? -1 : 1)) }
          : c
      )
    );

    try {
      const res = await api.videos.toggleCommentLike(id);
      if (res && typeof res.liked === 'boolean') {
        setLikedIds((prev) => {
          const next = new Set(prev);
          if (res.liked) next.add(String(id));
          else next.delete(String(id));
          return next;
        });
        setComments((prev) =>
          prev.map((c) =>
            String(c.id) === String(id)
              ? { ...c, likes: Number(res.likes ?? c.likes ?? 0) }
              : c
          )
        );
      }
    } catch {
      // Revert optimistic state on failure
      setLikedIds((prev) => {
        const next = new Set(prev);
        if (wasLiked) next.add(String(id));
        else next.delete(String(id));
        return next;
      });
      setComments((prev) =>
        prev.map((c) =>
          String(c.id) === String(id)
            ? { ...c, likes: Math.max(0, Number(c.likes || 0) + (wasLiked ? 1 : -1)) }
            : c
        )
      );
      setErrorMsg('Like komentar belum tersimpan (jalankan migrasi SQL streaming).');
    }
  };

  const handleReplySubmit = async (e, parentCommentId) => {
    e.preventDefault();
    const text = replyDraft.trim();
    if (!text || replySubmitting || isStreamingReadOnly) return;

    setReplySubmitting(true);
    setErrorMsg('');
    try {
      const created = await api.videos.postComment(
        videoId,
        authorLabel,
        text,
        parentCommentId,
        user?.id || null
      );
      if (created) {
        setComments((prev) =>
          prev.some((c) => String(c.id) === String(created.id))
            ? prev
            : [created, ...prev]
        );
      }
      setReplyDraft('');
      setReplyOpenId(null);
    } catch {
      setComments((prev) => [
        {
          id: `local-${Date.now()}`,
          parent_id: parentCommentId,
          user_id: user?.id || null,
          author_name: authorLabel,
          content: text,
          created_at: new Date().toISOString(),
          likes: 0,
          localOnly: true
        },
        ...prev
      ]);
      setReplyDraft('');
      setReplyOpenId(null);
      setErrorMsg('Balasan gagal disimpan ke database (jalankan migrasi SQL untuk kolom parent_id).');
    } finally {
      setReplySubmitting(false);
    }
  };

  const handleDeleteComment = async (commentId) => {
    if (!commentId) return;
    if (String(commentId).startsWith('local-')) {
      setComments((prev) => prev.filter((c) => String(c.id) !== String(commentId)));
      return;
    }
    try {
      await api.videos.deleteComment(commentId);
      setComments((prev) =>
        prev.filter((c) => String(c.id) !== String(commentId) && String(c.parent_id) !== String(commentId))
      );
    } catch {
      setErrorMsg('Gagal menghapus komentar dari database.');
    }
  };

  const { topLevelComments, repliesMap } = useMemo(() => {
    const map = new Map();
    const top = [];
    comments.forEach((item) => {
      if (item.parent_id) {
        const key = String(item.parent_id);
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(item);
      } else {
        top.push(item);
      }
    });

    if (sortBy === 'oldest') {
      top.sort((a, b) => new Date(a.created_at || 0) - new Date(b.created_at || 0));
    } else if (sortBy === 'top') {
      top.sort((a, b) => Number(b.likes || 0) - Number(a.likes || 0));
    } else {
      top.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
    }

    map.forEach((list) => {
      list.sort((a, b) => new Date(a.created_at || 0) - new Date(b.created_at || 0));
    });

    return { topLevelComments: top, repliesMap: map };
  }, [comments, sortBy]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-white">
          Komentar ({comments.length})
        </h3>
        <label className="sr-only" htmlFor="comment-sort">
          Urutkan komentar
        </label>
        <select
          id="comment-sort"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="h-8 px-2.5 rounded-lg text-xs bg-slate-900 border border-slate-700 text-slate-200 outline-none focus:border-cyan-500"
        >
          <option value="newest">Terbaru</option>
          <option value="oldest">Terlama</option>
          <option value="top">Paling disukai</option>
        </select>
      </div>

      <form onSubmit={handleSubmit} className="flex items-start gap-3">
        <span
          className="w-9 h-9 rounded-full bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center text-xs font-semibold shrink-0"
          aria-hidden="true"
        >
          {String(authorLabel).charAt(0).toUpperCase()}
        </span>
        <div className="flex-1 flex flex-col gap-2">
          <label htmlFor="new-comment-input" className="sr-only">
            Tulis komentar
          </label>
          <div className="flex items-center gap-2">
            <input
              id="new-comment-input"
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              disabled={isStreamingReadOnly || submitting}
              placeholder={
                isStreamingReadOnly
                  ? 'Komentar dinonaktifkan sementara'
                  : 'Tulis komentar...'
              }
              className="flex-1 h-10 px-3.5 rounded-lg text-sm bg-slate-900 border border-slate-700 text-white placeholder-slate-400 outline-none focus:border-cyan-500 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={isStreamingReadOnly || submitting || !commentText.trim()}
              aria-label="Kirim komentar"
              className="h-10 px-4 rounded-lg text-sm font-medium inline-flex items-center gap-1.5 bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0"
            >
              <Send size={14} aria-hidden="true" />
              <span className="hidden sm:inline">Kirim</span>
            </button>
          </div>
          {errorMsg && (
            <p className="text-xs text-amber-300">{errorMsg}</p>
          )}
        </div>
      </form>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((idx) => (
            <div key={idx} className="flex gap-3 animate-pulse">
              <div className="w-9 h-9 rounded-full bg-slate-800 shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-32 rounded bg-slate-800" />
                <div className="h-3 w-3/4 rounded bg-slate-800" />
              </div>
            </div>
          ))}
        </div>
      ) : topLevelComments.length === 0 ? (
        <div className="py-8 text-center rounded-xl border border-slate-800 bg-slate-900/50">
          <MessageSquare size={22} className="mx-auto mb-2 text-slate-500" aria-hidden="true" />
          <p className="text-sm text-slate-400">Belum ada komentar. Jadilah yang pertama berkomentar.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {topLevelComments.map((item, idx) => {
            const key = item.id ?? `comment-${idx}`;
            const author = item.author_name || item.user?.name || item.author || item.username || 'Pengguna';
            const body = item.content || item.text || item.message || item.body || '';
            const createdAt = item.created_at || item.time;
            const liked = likedIds.has(String(key));
            const likeCount = Number(item.likes || 0);
            const isOwner = Boolean(user?.id && item.user_id && String(user.id) === String(item.user_id));
            const replies = repliesMap.get(String(key)) || [];

            return (
              <div key={key} className="flex items-start gap-3">
                <span
                  className="w-9 h-9 rounded-full bg-slate-800 text-slate-200 flex items-center justify-center text-xs font-semibold shrink-0"
                  aria-hidden="true"
                >
                  {String(author).charAt(0).toUpperCase()}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-white">{author}</span>
                    <span className="text-slate-400">{formatRelativeTime(createdAt)}</span>
                    {item.localOnly && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-amber-300">
                        Lokal
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-200 whitespace-pre-wrap break-words">{body}</p>

                  <div className="mt-2 flex items-center gap-4 text-xs">
                    <button
                      type="button"
                      onClick={() => handleToggleLike(item)}
                      disabled={isStreamingReadOnly || Boolean(item.localOnly)}
                      className={`inline-flex items-center gap-1.5 transition-colors disabled:opacity-40 ${
                        liked ? 'text-cyan-400 font-medium' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <ThumbsUp size={13} aria-hidden="true" />
                      <span className="tabular-nums">{likeCount}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setReplyOpenId((prev) => (prev === key ? null : key));
                        setReplyDraft('');
                      }}
                      disabled={isStreamingReadOnly || Boolean(item.localOnly)}
                      className="text-slate-400 hover:text-white transition-colors disabled:opacity-40"
                    >
                      Balas
                    </button>
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => handleDeleteComment(key)}
                        aria-label="Hapus komentar"
                        className="text-slate-500 hover:text-rose-400 transition-colors inline-flex items-center gap-1"
                      >
                        <Trash2 size={12} aria-hidden="true" />
                        <span>Hapus</span>
                      </button>
                    )}
                  </div>

                  {replyOpenId === key && (
                    <form
                      onSubmit={(e) => handleReplySubmit(e, key)}
                      className="mt-2.5 flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={replyDraft}
                        onChange={(e) => setReplyDraft(e.target.value)}
                        placeholder={`Balas ${author}...`}
                        className="flex-1 h-9 px-3 rounded-lg text-xs bg-slate-900 border border-slate-700 text-white placeholder-slate-400 outline-none focus:border-cyan-500"
                        autoFocus
                      />
                      <button
                        type="submit"
                        disabled={replySubmitting || !replyDraft.trim()}
                        className="h-9 px-3 rounded-lg text-xs font-medium bg-cyan-500 text-slate-950 disabled:opacity-40"
                      >
                        Kirim
                      </button>
                    </form>
                  )}

                  {replies.length > 0 && (
                    <div className="mt-3 pl-3 border-l border-slate-700 space-y-2.5">
                      {replies.map((reply) => {
                        const rAuthor = reply.author_name || reply.author || 'Pengguna';
                        const rBody = reply.content || reply.text || '';
                        const rIsOwner = Boolean(user?.id && reply.user_id && String(user.id) === String(reply.user_id));
                        return (
                          <div key={reply.id} className="text-xs">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-white">{rAuthor}</span>
                              <span className="text-slate-400">{formatRelativeTime(reply.created_at || reply.createdAt)}</span>
                              {reply.localOnly && (
                                <span className="text-[10px] px-1 py-0.5 rounded bg-slate-800 text-amber-300">
                                  Lokal
                                </span>
                              )}
                              {rIsOwner && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteComment(reply.id)}
                                  className="text-slate-500 hover:text-rose-400 ml-auto"
                                  aria-label="Hapus balasan"
                                >
                                  Hapus
                                </button>
                              )}
                            </div>
                            <p className="mt-0.5 text-slate-300 whitespace-pre-wrap break-words">{rBody}</p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {hasMore && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={handleLoadMore}
            disabled={loadingMore}
            className="h-9 px-5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 disabled:opacity-50"
          >
            {loadingMore ? 'Memuat...' : 'Muat komentar lainnya'}
          </button>
        </div>
      )}
    </div>
  );
};

export default CommentSection;
