import { Share2, Copy, Check, Download } from "lucide-react";
import { useState, memo } from "react";
import { GALLERY_CONFIG } from "../utils/constants";
import { sanitizeFilename, sanitizeExtension, isSafeOrigin } from "../utils/sanitizers";

function GalleryShareBar({ media, currentIndex = 0 }) {
  const [copied, setCopied] = useState(false);

  const mediaUrl = `${window.location.origin}/gallery?media=${media?.id || ""}&type=${media?.type || ""}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(mediaUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), GALLERY_CONFIG.COPY_FEEDBACK_MS);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  const handleDownload = async () => {
    const targetSrc = Array.isArray(media?.src)
      ? media.src[currentIndex] || media.src[0]
      : media?.src || media?.thumbnail || media?.poster;

    if (!targetSrc) {
      console.error("No media source available for download");
      return;
    }

    try {
      const url = new URL(targetSrc, window.location.origin);

      if (url.protocol !== "http:" && url.protocol !== "https:") {
        console.error("Invalid protocol for download:", url.protocol);
        alert("Tidak dapat mengunduh: protokol tidak didukung");
        return;
      }

      const safeFilename = sanitizeFilename(media.title || "gallery-media");
      const extMatch = url.pathname.match(/\.([a-z0-9]+)$/i);
      let ext = extMatch ? sanitizeExtension(extMatch[1]) : null;
      if (!ext) {
        ext = media?.type === "video" || media?.type === "short" ? "mp4" : "jpg";
      }

      const filename = `${safeFilename}${Array.isArray(media?.src) ? `-${currentIndex + 1}` : ""}.${ext}`;
      const isSafe = isSafeOrigin(url.href);

      if (isSafe) {
        try {
          const response = await fetch(url.href, { mode: "cors" });
          if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

          const blob = await response.blob();
          const blobUrl = URL.createObjectURL(blob);

          const link = document.createElement("a");
          link.href = blobUrl;
          link.download = filename;
          link.rel = "noopener noreferrer";
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);

          setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
          return;
        } catch (fetchErr) {
          console.warn("Fetch blob download failed, falling back to direct anchor:", fetchErr);
        }
      }

      const link = document.createElement("a");
      link.href = url.href;
      link.download = filename;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error("Download failed:", err);
      alert("Gagal mengunduh file. Silakan coba lagi.");
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: media?.title || "Gallery Media",
          text: media?.desc || "Check out this media from my gallery!",
          url: mediaUrl,
        });
      } catch (err) {
        if (err.name !== "AbortError") {
          console.error("Share failed:", err);
        }
      }
    }
  };

  const shareToTwitter = () => {
    const text = `Lihat "${media?.title}" di Gallery saya! 🎨\n`;
    window.open(
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(mediaUrl)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const shareToFacebook = () => {
    window.open(
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(mediaUrl)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <button
        type="button"
        onClick={handleCopy}
        className="flex items-center gap-1 bg-cyan-500/20 hover:bg-cyan-500/40 border border-cyan-400/30 text-cyan-300 px-3 py-2 rounded-lg transition text-sm cursor-pointer"
        title="Copy link"
      >
        {copied ? <Check size={16} /> : <Copy size={16} />}
        {copied ? "Copied!" : "Copy"}
      </button>

      {typeof navigator !== "undefined" && navigator.share && (
        <button
          type="button"
          onClick={handleNativeShare}
          className="flex items-center gap-1 bg-purple-500/20 hover:bg-purple-500/40 border border-purple-400/30 text-purple-300 px-3 py-2 rounded-lg transition text-sm cursor-pointer"
          title="Share via..."
        >
          <Share2 size={16} />
          Share
        </button>
      )}

      <button
        type="button"
        onClick={shareToTwitter}
        className="flex items-center gap-1 bg-blue-500/20 hover:bg-blue-500/40 border border-blue-400/30 text-blue-300 px-3 py-2 rounded-lg transition text-sm cursor-pointer"
        title="Share to Twitter"
      >
        <Share2 size={16} />
        Twitter
      </button>

      <button
        type="button"
        onClick={shareToFacebook}
        className="flex items-center gap-1 bg-blue-600/20 hover:bg-blue-600/40 border border-blue-500/30 text-blue-400 px-3 py-2 rounded-lg transition text-sm cursor-pointer"
        title="Share to Facebook"
      >
        <Share2 size={16} />
        Facebook
      </button>

      {media?.type !== "short" && (
        <button
          type="button"
          onClick={handleDownload}
          className="flex items-center gap-1 bg-green-500/20 hover:bg-green-500/40 border border-green-400/30 text-green-300 px-3 py-2 rounded-lg transition text-sm cursor-pointer"
          title="Download media"
        >
          <Download size={16} />
          Download
        </button>
      )}
    </div>
  );
}

export default memo(GalleryShareBar);
