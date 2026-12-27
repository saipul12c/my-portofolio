import React, { useState, memo } from 'react';
import { motion } from 'framer-motion';
import {
  Reply,
  Copy,
  Edit2,
  Trash2,
  AlertTriangle,
  CheckCircle,
  Check,
  Smile,
  ExternalLink,
  MoreHorizontal,
  Pin,
  FileText,
  MessagesSquare,
  History,
  CheckCheck,
  Bookmark,
  Timer,
  ThumbsUp,
  ThumbsDown,
  RotateCcw
} from 'lucide-react';
import { NAME_STYLE_CSS } from '../utils/roleUtils';
import { MarkdownRenderer } from './MarkdownRenderer';
import { PollCard } from './PollCard';
import { ReactionPicker, MessageReactions } from './ReactionPicker';
import { LinkPreview } from './LinkPreview';

export const MessageItem = memo(
  ({
    message,
    showDateDivider,
    currentDate,
    isOwnMessage,
    alignRight,
    replyData,
    user,
    userRoles,
    reactions,
    activeReactionPicker,
    isHighlighted,
    onReply,
    onStartEdit,
    onDelete,
    onCopy,
    onReport,
    onToggleBestAnswer,
    onTogglePin,
    replyCount = 0,
    onOpenThread,
    readCount = 0,
    onViewEditHistory,
    isSaved = false,
    onToggleSave,
    onWarnUser,
    onTimeoutUser,
    authorAvatarUrl,
    authorCustomStatus,
    authorNameStyle = '',
    aiFeedback = 0,
    onAiFeedback,
    onReportFeedback,
    onRegenerateAi,
    canRegenerateAi = false,
    aiSuggestions = [],
    onAiSuggestionClick,
    onToggleReaction,
    onSetActiveReactionPicker,
    onVotePoll,
    onOpenLightbox,
    formatTime
  }) => {
    const [showMobileActions, setShowMobileActions] = useState(false);
    const [showFbReasons, setShowFbReasons] = useState(false);
    const [fbCategory, setFbCategory] = useState('WRONG');
    const [fbComment, setFbComment] = useState('');

    const handleDragEnd = (event, info) => {
      if (info.offset.x > 45 && onReply) {
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          navigator.vibrate(15);
        }
        onReply(message);
      }
    };

    const mediaExt = (message.media_url || '').split('?')[0].split('.').pop()?.toLowerCase() || '';
    const isImageMedia = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'svg'].includes(mediaExt);
    // webm ambigu (bisa video/audio): nama file voice/note/audio dari perekam diperlakukan audio.
    const isVoiceWebm = mediaExt === 'webm' && /(voice|audio|note)/i.test(message.media_url || '');
    const isVideoMedia = ['mp4', 'mov', 'm4v'].includes(mediaExt) || (mediaExt === 'webm' && !isVoiceWebm);
    const isAudioMedia = ['mp3', 'wav', 'ogg', 'm4a'].includes(mediaExt) || isVoiceWebm;
    const isStaff = ['SUPER_ADMIN', 'ADMIN', 'MODERATOR'].includes(user?.role);

    const roleConfig = userRoles[message.role || 'USER'] || userRoles.USER;
    const isSpecialRole = ['SUPER_ADMIN', 'ADMIN', 'MODERATOR', 'PREMIUM', 'VERIFIED'].includes(
      message.role
    );

    return (
      <React.Fragment>
        {showDateDivider && (
          <div className="flex items-center gap-3 my-4">
            <div className="flex-1 h-px bg-[var(--theme-border)]" />
            <span className="px-3 py-1 rounded-full bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] text-[11px] font-medium text-[var(--theme-text-muted)] shrink-0">
              {currentDate}
            </span>
            <div className="flex-1 h-px bg-[var(--theme-border)]" />
          </div>
        )}

        <motion.div
          id={`msg-${message.id}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16 }}
          className={`flex w-full ${alignRight ? 'justify-end' : 'justify-start'} ${
            isHighlighted
              ? 'ring-2 ring-[var(--theme-accent)] rounded-2xl p-1 -m-1 bg-[var(--theme-accent-soft)] transition-all'
              : ''
          }`}
        >
          <div
            className={`group flex flex-col max-w-[88%] sm:max-w-[78%] lg:max-w-[72%] ${
              alignRight ? 'items-end' : 'items-start'
            }`}
          >
            {/* Sender Header (only for others) */}
            {!alignRight && (
              <div className="flex items-center gap-2 mb-1.5 ml-1">
                {authorAvatarUrl ? (
                  <img src={authorAvatarUrl} alt="" className={`w-6 h-6 rounded-full object-cover shrink-0 ${authorNameStyle === 'gold' ? 'ring-2 ring-amber-300' : ''}`} loading="lazy" />
                ) : (
                  <div className="w-6 h-6 rounded-full bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] flex items-center justify-center text-[11px] font-bold shrink-0">
                    {message.username?.[0]?.toUpperCase()}
                  </div>
                )}
                <span className="text-xs font-semibold text-[var(--theme-text)]" style={NAME_STYLE_CSS[authorNameStyle]}>
                  {message.username}
                </span>
                {isSpecialRole && (
                  <span className="px-1.5 py-0.5 rounded-md bg-[var(--theme-surface-elevated)] border border-[var(--theme-border)] text-[10px] font-medium text-[var(--theme-text-muted)]">
                    {roleConfig?.name}
                  </span>
                )}
                {authorCustomStatus && (
                  <span className="text-[10px] italic text-[var(--theme-text-muted)] truncate max-w-[140px]" title={authorCustomStatus}>
                    {authorCustomStatus}
                  </span>
                )}
              </div>
            )}

            <div className="relative group/bubble flex items-end gap-1.5 max-w-full">
              {/* Own message action bar */}
              {isOwnMessage && user && (
                <div
                  className={`${
                    showMobileActions ? 'flex opacity-100' : 'hidden'
                  } sm:flex sm:opacity-0 sm:group-hover/bubble:opacity-100 sm:focus-within:opacity-100 transition-opacity items-center gap-0.5 bg-[var(--theme-surface)] rounded-xl p-1 border border-[var(--theme-border)] order-first shrink-0 shadow-sm`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onCopy(message.content);
                      setShowMobileActions(false);
                    }}
                    aria-label="Salin pesan"
                    className="w-7 h-7 flex items-center justify-center hover:bg-[var(--theme-surface-hover)] rounded-lg text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] transition-colors"
                    title="Salin"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onStartEdit(message);
                      setShowMobileActions(false);
                    }}
                    aria-label="Edit pesan"
                    className="w-7 h-7 flex items-center justify-center hover:bg-[var(--theme-accent-soft)] rounded-lg text-[var(--theme-accent-text)] transition-colors"
                    title="Edit"
                  >
                    <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  {isStaff && onTogglePin && (
                    <button
                      type="button"
                      onClick={() => { onTogglePin(message); setShowMobileActions(false); }}
                      aria-label={message.is_pinned ? 'Lepas pin pesan' : 'Sematkan pesan'}
                      className={`w-7 h-7 flex items-center justify-center rounded-lg transition-colors ${message.is_pinned ? 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)]' : 'hover:bg-[var(--theme-accent-soft)] hover:text-[var(--theme-accent-text)]'}`}
                      title={message.is_pinned ? 'Lepas pin' : 'Sematkan'}
                    >
                      <Pin className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(message);
                      setShowMobileActions(false);
                    }}
                    aria-label="Hapus pesan"
                    className="w-7 h-7 flex items-center justify-center hover:bg-[var(--theme-danger-soft)] rounded-lg text-[var(--theme-danger)] transition-colors"
                    title="Hapus"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              {/* Swipe-to-reply wrapper */}
              <motion.div
                drag={!alignRight ? 'x' : false}
                dragConstraints={{ left: 0, right: 60 }}
                dragElastic={0.15}
                onDragEnd={handleDragEnd}
                className="relative group/bubble-content max-w-full"
              >
                <div
                  className={`px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-2xl transition-colors ${
                    alignRight
                      ? 'bg-[var(--theme-bubble-own)] text-[var(--theme-bubble-own-text)] rounded-tr-sm'
                      : 'bg-[var(--theme-surface)] border border-[var(--theme-border)] text-[var(--theme-text)] rounded-tl-sm'
                  }`}
                >
                  {/* Best Answer Badge */}
                  {message.is_best_answer && (
                    <div
                      className={`inline-flex items-center gap-1.5 mb-2 px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                        alignRight
                          ? 'bg-white/15 text-white'
                          : 'bg-[var(--theme-success-soft)] text-[var(--theme-success)]'
                      }`}
                    >
                      <CheckCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Solusi terverifikasi</span>
                    </div>
                  )}

                  {message.is_pinned && (
                    <div
                      className={`inline-flex items-center gap-1.5 mb-2 px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                        alignRight
                          ? 'bg-white/15 text-white'
                          : 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)]'
                      }`}
                    >
                      <Pin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Disematkan</span>
                    </div>
                  )}

                  {/* Media */}
                  {message.media_url &&
                    /^https?:\/\//i.test(message.media_url) &&
                    !/javascript:/i.test(message.media_url) && (
                      isImageMedia ? (
                        <div
                          onClick={() => onOpenLightbox(message.media_url)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onOpenLightbox(message.media_url);
                            }
                          }}
                          className="mb-2.5 rounded-xl overflow-hidden border border-black/10 bg-black/10 cursor-pointer group/media relative"
                        >
                          <img
                            src={message.media_url}
                            alt="Lampiran gambar"
                            loading="lazy"
                            className="w-full h-auto max-h-[300px] object-contain"
                          />
                          <div className="absolute inset-0 bg-black/30 opacity-0 group-hover/media:opacity-100 transition-opacity flex items-center justify-center">
                            <span className="px-3 py-1.5 rounded-lg bg-black/75 text-white text-xs font-medium flex items-center gap-1.5">
                              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" /> Perbesar
                            </span>
                          </div>
                        </div>
                      ) : isVideoMedia ? (
                        <video
                          src={message.media_url}
                          controls
                          preload="metadata"
                          className="mb-2.5 w-full max-h-[300px] rounded-xl border border-black/10 bg-black"
                        />
                      ) : isAudioMedia ? (
                        <audio src={message.media_url} controls preload="metadata" className="mb-2.5 w-full" />
                      ) : (
                        <a
                          href={message.media_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mb-2.5 flex items-center gap-2 rounded-xl border border-black/10 bg-black/5 px-3 py-2.5 text-xs font-semibold hover:opacity-80"
                        >
                          <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span className="truncate">Lampiran{mediaExt ? ` .${mediaExt.toUpperCase()}` : ''} — buka/unduh</span>
                        </a>
                      )
                    )}

                  {/* Reply Context */}
                  {replyData && (
                    <div
                      className={`mb-2 px-3 py-2 rounded-xl border-l-2 text-xs ${
                        alignRight
                          ? 'bg-black/15 border-white/50 text-white/90'
                          : 'bg-[var(--theme-surface-elevated)] border-[var(--theme-accent)] text-[var(--theme-text-muted)]'
                      }`}
                    >
                      <p className="font-semibold text-[11px]">{replyData.username}</p>
                      <p className="line-clamp-1 mt-0.5 opacity-90">{replyData.content}</p>
                    </div>
                  )}

                  {/* Content */}
                  <div className="text-sm leading-relaxed break-words">
                    <MarkdownRenderer
                      content={message.content}
                      alignRight={alignRight}
                      currentUsername={user?.username}
                    />
                    {message.is_edited && (
                      onViewEditHistory ? (
                        <button
                          type="button"
                          onClick={() => onViewEditHistory(message)}
                          className="text-[11px] italic opacity-70 ml-1.5 underline-offset-2 hover:underline inline-flex items-center gap-0.5"
                          title="Lihat riwayat edit"
                        >
                          <History className="w-3 h-3" aria-hidden="true" /> (diedit)
                        </button>
                      ) : (
                        <span className="text-[11px] italic opacity-70 ml-1.5">(diedit)</span>
                      )
                    )}
                  </div>

                  <LinkPreview content={message.content} />

                  {/* Poll */}
                  {message.poll_data && (
                    <PollCard
                      poll={message.poll_data}
                      onVote={onVotePoll}
                      currentUser={user}
                      alignRight={alignRight}
                    />
                  )}

                  {/* Footer meta */}
                  <div
                    className={`mt-1.5 flex items-center justify-end gap-1.5 text-[11px] ${
                      alignRight ? 'text-white/75' : 'text-[var(--theme-text-muted)]'
                    }`}
                  >
                    <span>{formatTime(message.timestamp || message.created_at)}</span>

                    {user && onToggleSave && (
                      <button
                        type="button"
                        onClick={() => onToggleSave(message)}
                        aria-label={isSaved ? 'Hapus dari tersimpan' : 'Simpan pesan'}
                        title={isSaved ? 'Hapus dari tersimpan' : 'Simpan pesan'}
                        className={isSaved ? 'text-[var(--theme-accent-text)]' : 'opacity-60 hover:opacity-100'}
                      >
                        <Bookmark className="w-3.5 h-3.5" fill={isSaved ? 'currentColor' : 'none'} aria-hidden="true" />
                      </button>
                    )}

                    {replyCount > 0 && onOpenThread && (
                      <button
                        type="button"
                        onClick={() => onOpenThread(message)}
                        className="inline-flex items-center gap-1 font-semibold text-[var(--theme-accent-text)] hover:underline underline-offset-2"
                        title="Buka thread"
                      >
                        <MessagesSquare className="w-3.5 h-3.5" aria-hidden="true" />
                        {replyCount} balasan
                      </button>
                    )}

                    {alignRight && readCount > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-[var(--theme-accent-text)]" title={`Dibaca ${readCount} anggota`}>
                        <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        {readCount}
                      </span>
                    )}

                    {alignRight && (
                      <span className="inline-flex items-center">
                        {message.status === 'sending' ? (
                          <span className="w-2.5 h-2.5 border border-white/40 border-t-white rounded-full animate-spin" />
                        ) : message.status === 'sent' ? (
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <span className="inline-flex items-center" title="Terkirim">
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <Check className="w-3.5 h-3.5 -ml-2" aria-hidden="true" />
                          </span>
                        )}
                      </span>
                    )}

                    {user && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowMobileActions((prev) => !prev);
                        }}
                        aria-label="Opsi pesan"
                        className="sm:hidden p-1 -mr-1 rounded-md opacity-80 hover:opacity-100"
                      >
                        <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  {/* Reactions */}
                  <MessageReactions
                    reactions={reactions}
                    onReact={(emoji) => onToggleReaction(message.id, emoji)}
                    currentUser={user}
                  />

                  {/* Feedback & regenerate khusus balasan AI */}
                  {message.username === 'Saipul AI' && user && (
                    <div className="mt-2 flex items-center gap-1.5 border-t border-black/10 pt-2">
                      <span className="text-[10px] font-medium opacity-70 mr-0.5">Balasan AI membantu?</span>
                      {(message.ai_via || message.ai_source) && (
                        typeof message.ai_source === 'string' && message.ai_source.startsWith('/') ? (
                          <a href={message.ai_source} target="_blank" rel="noopener noreferrer" className="text-[10px] opacity-70 underline underline-offset-2 hover:opacity-100" title={`Sumber: ${message.ai_source}`}>
                            via {message.ai_via === 'edge' ? 'Edge' : message.ai_via === 'sse' ? 'Server' : 'Lokal'}
                            {message.ai_confidence !== null && message.ai_confidence !== undefined && ` · ${Math.round(Number(message.ai_confidence) * 100)}%`}
                          </a>
                        ) : (
                          <span className="text-[10px] opacity-50" title={typeof message.ai_source === 'string' && message.ai_source ? `Sumber: ${message.ai_source}` : undefined}>
                            via {message.ai_via === 'edge' ? 'Edge' : message.ai_via === 'sse' ? 'Server' : 'Lokal'}
                            {message.ai_confidence !== null && message.ai_confidence !== undefined && ` · ${Math.round(Number(message.ai_confidence) * 100)}%`}
                          </span>
                        )
                      )}
                      {aiSuggestions.length > 0 && (
                        <span className="flex flex-wrap gap-1.5 ml-auto">
                          {aiSuggestions.map((item) => (
                            <button
                              key={item}
                              type="button"
                              onClick={() => onAiSuggestionClick?.(item)}
                              className="text-[11px] font-semibold px-2.5 py-1 rounded-full border border-purple-400/40 text-purple-400 hover:bg-purple-500/10 transition-colors"
                            >
                              {item}
                            </button>
                          ))}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => onAiFeedback?.(message, 1)}
                        aria-pressed={aiFeedback === 1}
                        aria-label="Balasan AI membantu"
                        title="Membantu"
                        className={`p-1.5 rounded-lg transition-colors ${aiFeedback === 1 ? 'bg-emerald-500/20 text-emerald-500' : 'opacity-60 hover:opacity-100 hover:bg-black/5'}`}
                      >
                        <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (aiFeedback === -1) {
                            setShowFbReasons(false);
                            onAiFeedback?.(message, -1);
                          } else {
                            setShowFbReasons((v) => !v);
                          }
                        }}
                        aria-pressed={aiFeedback === -1}
                        aria-label="Balasan AI tidak membantu"
                        title="Tidak membantu"
                        className={`p-1.5 rounded-lg transition-colors ${aiFeedback === -1 ? 'bg-red-500/20 text-red-500' : 'opacity-60 hover:opacity-100 hover:bg-black/5'}`}
                      >
                        <ThumbsDown className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      {canRegenerateAi && onRegenerateAi && (
                        <button
                          type="button"
                          onClick={() => onRegenerateAi(message)}
                          className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold opacity-70 hover:opacity-100"
                          title="Buat ulang jawaban AI untuk pertanyaan ini"
                        >
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Buat ulang
                        </button>
                      )}
                    </div>
                  )}

                  {/* Alasan downvote + jembatan ke laporan */}
                  {showFbReasons && message.username === 'Saipul AI' && (
                    <div className="mt-2 w-full max-w-md rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface-elevated)] p-3 space-y-2.5">
                      <p className="text-[11px] font-bold text-[var(--theme-text)]">Kenapa jawaban ini kurang membantu?</p>
                      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Alasan tidak membantu">
                        {[
                          ['WRONG', 'Jawaban salah'],
                          ['IRRELEVANT', 'Tidak relevan'],
                          ['TOO_SHORT', 'Terlalu singkat'],
                          ['TOO_LONG', 'Terlalu panjang'],
                          ['RUDE', 'Tidak sopan'],
                          ['OTHER', 'Lainnya'],
                        ].map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            role="radio"
                            aria-checked={fbCategory === id}
                            onClick={() => setFbCategory(id)}
                            className={`px-2.5 py-1.5 min-h-[32px] rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${fbCategory === id ? 'bg-red-500/20 border-red-400/50 text-red-300' : 'border-[var(--theme-border)] text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface-hover)]'}`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      <input
                        value={fbComment}
                        onChange={(e) => setFbComment(e.target.value)}
                        maxLength={300}
                        placeholder="Komentar opsional…"
                        aria-label="Komentar feedback"
                        className="w-full min-h-[38px] px-3 rounded-lg bg-[var(--theme-surface)] border border-[var(--theme-border)] text-xs text-[var(--theme-text)] focus:outline-none focus:border-red-400/60"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => { onAiFeedback?.(message, -1, { category: fbCategory, comment: fbComment }); setShowFbReasons(false); }}
                          className="px-3 py-2 min-h-[36px] rounded-lg bg-red-500 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Kirim Feedback
                        </button>
                        {onReportFeedback && (
                          <button
                            type="button"
                            onClick={() => { onReportFeedback(message, { category: fbCategory, comment: fbComment }); setShowFbReasons(false); }}
                            className="px-3 py-2 min-h-[36px] rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[11px] font-bold cursor-pointer"
                          >
                            Laporkan Balasan Ini
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setShowFbReasons(false)}
                          className="px-3 py-2 min-h-[36px] rounded-lg text-[11px] font-semibold text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface-hover)] cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Reaction Trigger */}
                {user && (
                  <div
                    className={`absolute -bottom-2.5 ${
                      alignRight ? '-left-2' : '-right-2'
                    } opacity-90 sm:opacity-0 sm:group-hover/bubble-content:opacity-100 sm:focus-within:opacity-100 transition-opacity z-10`}
                  >
                    <button
                      type="button"
                      onClick={() => onSetActiveReactionPicker(message.id)}
                      aria-label="Tambah reaksi"
                      className="w-7 h-7 flex items-center justify-center bg-[var(--theme-surface)] hover:bg-[var(--theme-surface-hover)] border border-[var(--theme-border)] rounded-full text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] shadow-sm transition-colors"
                      title="Beri reaksi"
                    >
                      <Smile className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <ReactionPicker
                      isOpen={activeReactionPicker === message.id}
                      onClose={() => onSetActiveReactionPicker(null)}
                      onSelect={(emoji) => onToggleReaction(message.id, emoji)}
                      position={alignRight ? 'left' : 'right'}
                    />
                  </div>
                )}
              </motion.div>

              {/* Other message action bar */}
              {!isOwnMessage && user && (
                <div
                  className={`${
                    showMobileActions ? 'flex opacity-100' : 'hidden'
                  } sm:flex sm:opacity-0 sm:group-hover/bubble:opacity-100 sm:focus-within:opacity-100 transition-opacity items-center gap-0.5 bg-[var(--theme-surface)] rounded-xl p-1 border border-[var(--theme-border)] shrink-0 shadow-sm`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onReply(message);
                      setShowMobileActions(false);
                    }}
                    aria-label="Balas pesan"
                    className="w-7 h-7 flex items-center justify-center hover:bg-[var(--theme-accent-soft)] rounded-lg text-[var(--theme-accent-text)] transition-colors"
                    title="Balas"
                  >
                    <Reply className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onCopy(message.content);
                      setShowMobileActions(false);
                    }}
                    aria-label="Salin pesan"
                    className="w-7 h-7 flex items-center justify-center hover:bg-[var(--theme-surface-hover)] rounded-lg text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] transition-colors"
                    title="Salin"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onToggleBestAnswer(message);
                      setShowMobileActions(false);
                    }}
                    aria-label={
                      message.is_best_answer
                        ? 'Batalkan solusi terbaik'
                        : 'Tandai solusi terbaik'
                    }
                    className={`w-7 h-7 flex items-center justify-center rounded-lg transition-colors ${
                      message.is_best_answer
                        ? 'bg-[var(--theme-success-soft)] text-[var(--theme-success)]'
                        : 'hover:bg-[var(--theme-success-soft)] text-[var(--theme-text-muted)] hover:text-[var(--theme-success)]'
                    }`}
                    title={message.is_best_answer ? 'Batalkan solusi' : 'Solusi terbaik'}
                  >
                    <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  {isStaff && onTogglePin && (
                    <button
                      type="button"
                      onClick={() => { onTogglePin(message); setShowMobileActions(false); }}
                      aria-label={message.is_pinned ? 'Lepas pin pesan' : 'Sematkan pesan'}
                      className={`w-7 h-7 flex items-center justify-center rounded-lg transition-colors ${message.is_pinned ? 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)]' : 'hover:bg-[var(--theme-accent-soft)] hover:text-[var(--theme-accent-text)]'}`}
                      title={message.is_pinned ? 'Lepas pin' : 'Sematkan'}
                    >
                      <Pin className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                  {isStaff && onWarnUser && (
                    <button
                      type="button"
                      onClick={() => { onWarnUser(message); setShowMobileActions(false); }}
                      aria-label="Beri peringatan ke penulis"
                      className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-amber-500/15 text-amber-500 transition-colors"
                      title="Beri peringatan (strike)"
                    >
                      <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                  {isStaff && onTimeoutUser && (
                    <button
                      type="button"
                      onClick={() => { onTimeoutUser(message); setShowMobileActions(false); }}
                      aria-label="Mute penulis pesan"
                      className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-red-500/15 text-red-500 transition-colors"
                      title="Mute penulis (timeout)"
                    >
                      <Timer className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onReport(message);
                      setShowMobileActions(false);
                    }}
                    aria-label="Laporkan pesan"
                    className="w-7 h-7 flex items-center justify-center hover:bg-[var(--theme-warning-soft)] rounded-lg text-[var(--theme-warning)] transition-colors"
                    title="Laporkan"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  {(user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN') && (
                    <button
                      type="button"
                      onClick={() => {
                        onDelete(message);
                        setShowMobileActions(false);
                      }}
                      aria-label="Hapus pesan"
                      className="w-7 h-7 flex items-center justify-center hover:bg-[var(--theme-danger-soft)] rounded-lg text-[var(--theme-danger)] transition-colors"
                      title="Hapus (Admin)"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </React.Fragment>
    );
  },
  (prevProps, nextProps) => {
    return (
      prevProps.message.id === nextProps.message.id &&
      prevProps.message.content === nextProps.message.content &&
      prevProps.message.status === nextProps.message.status &&
      prevProps.message.is_edited === nextProps.message.is_edited &&
      prevProps.message.is_best_answer === nextProps.message.is_best_answer &&
      prevProps.message.is_pinned === nextProps.message.is_pinned &&
      prevProps.replyCount === nextProps.replyCount &&
      prevProps.readCount === nextProps.readCount &&
      prevProps.isSaved === nextProps.isSaved &&
      prevProps.authorNameStyle === nextProps.authorNameStyle &&
      prevProps.authorAvatarUrl === nextProps.authorAvatarUrl &&
      prevProps.authorCustomStatus === nextProps.authorCustomStatus &&
      prevProps.message.poll_data === nextProps.message.poll_data &&
      prevProps.isHighlighted === nextProps.isHighlighted &&
      prevProps.activeReactionPicker === nextProps.activeReactionPicker &&
      prevProps.reactions === nextProps.reactions &&
      prevProps.showDateDivider === nextProps.showDateDivider &&
      prevProps.alignRight === nextProps.alignRight &&
      prevProps.isOwnMessage === nextProps.isOwnMessage &&
      prevProps.replyData === nextProps.replyData &&
      prevProps.user?.id === nextProps.user?.id &&
      prevProps.user?.role === nextProps.user?.role
    );
  }
);
