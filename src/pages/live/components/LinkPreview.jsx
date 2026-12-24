import React, { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';

const previewCache = new Map();

function extractFirstUrl(content) {
  if (!content || typeof content !== 'string') return '';
  const match = content.match(/https?:\/\/[^\s<>"')\]]+/i);
  if (!match) return '';
  const url = match[0].replace(/[.,!?;]+$/, '');
  // Lewati lampiran storage sendiri (sudah dirender sebagai media).
  if (url.includes('/live_discussion_media/')) return '';
  return url;
}

/**
 * Kartu pratinjau tautan pertama dalam pesan via Microlink API.
 * Kegagalan jaringan/timeout menghasilkan null (tidak menampilkan apa pun).
 */
export const LinkPreview = ({ content }) => {
  const url = extractFirstUrl(content);
  const [preview, setPreview] = useState(() => (url ? previewCache.get(url) || null : null));

  useEffect(() => {
    if (!url) return undefined;
    if (previewCache.has(url)) {
      setPreview(previewCache.get(url));
      return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    fetch(`https://api.microlink.io?url=${encodeURIComponent(url)}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        clearTimeout(timer);
        const data = json?.data;
        const normalized = data && (data.title || data.description || data.image?.url)
          ? {
              title: data.title || url,
              description: data.description || '',
              image: data.image?.url || '',
            }
          : null;
        previewCache.set(url, normalized);
        setPreview(normalized);
      })
      .catch(() => {
        clearTimeout(timer);
      });
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [url]);

  if (!url || !preview) return null;

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer sponsored nofollow"
      className="mt-2 flex items-stretch gap-0 overflow-hidden rounded-xl border border-black/10 bg-black/5 hover:opacity-90 transition-opacity text-left"
    >
      {preview.image && (
        <img src={preview.image} alt="" loading="lazy" className="w-16 sm:w-20 shrink-0 object-cover bg-black/10" />
      )}
      <span className="min-w-0 px-3 py-2">
        <span className="flex items-center gap-1 text-xs font-bold leading-snug line-clamp-1">
          <span className="truncate">{preview.title}</span>
          <ExternalLink className="w-3 h-3 shrink-0 opacity-60" aria-hidden="true" />
        </span>
        {preview.description && (
          <span className="block text-[11px] opacity-75 leading-snug line-clamp-2 mt-0.5">{preview.description}</span>
        )}
        <span className="block text-[10px] opacity-50 mt-0.5 truncate">{new URL(url).hostname}</span>
      </span>
    </a>
  );
};
