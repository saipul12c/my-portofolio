import { Lightbulb, ChevronRight, User } from "lucide-react";
import { useMemo, memo } from "react";
import { Link } from "react-router-dom";
import { getMediaRoute } from "../utils/routeHelpers";
import { getMediaPoster } from "../utils/mediaEmbed";
import OptimizedImage from "../components/OptimizedImage";

const GalleryRecommendations = memo(function GalleryRecommendations({
  allMedia = [],
  currentMedia = null,
}) {
  const recommendations = useMemo(() => {
    if (!currentMedia || !allMedia.length) return [];

    const currentTags = new Set(currentMedia.tags || []);
    const currentId = String(currentMedia.id);
    const currentCategory = currentMedia.category;
    const currentUser = currentMedia.creator?.username;

    const scored = [];
    for (let i = 0; i < allMedia.length; i++) {
      const item = allMedia[i];
      if (String(item.id) === currentId) continue;

      let tagMatches = 0;
      const tags = item.tags;
      if (tags && currentTags.size > 0) {
        for (let j = 0; j < tags.length; j++) {
          if (currentTags.has(tags[j])) tagMatches++;
        }
      }

      const categoryMatch = item.category === currentCategory ? 10 : 0;
      const creatorMatch = currentUser && item.creator?.username === currentUser ? 15 : 0;
      const score = tagMatches * 5 + categoryMatch + creatorMatch;

      if (score > 0) {
        scored.push({ item, score });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 4).map((x) => x.item);
  }, [allMedia, currentMedia]);

  if (!recommendations.length) return null;

  return (
    <aside className="w-full bg-gradient-to-br from-cyan-500/10 to-purple-500/10 border border-cyan-400/20 rounded-2xl p-6 mt-8">
      <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
        <Lightbulb className="w-5 h-5 text-yellow-400" /> Rekomendasi Terkait untuk Anda
      </h3>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {recommendations.map((item) => {
          const thumbSrc =
            item.type === "album"
              ? Array.isArray(item.src)
                ? item.src[0]
                : item.src
              : getMediaPoster(item);

          return (
            <Link
              key={`${item.type}-${item.id}`}
              to={getMediaRoute(item.type, item.id)}
              className="block"
            >
              <div className="group bg-white/5 hover:bg-white/10 border border-white/10 hover:border-cyan-400/40 rounded-xl p-3 transition-[transform,background-color,border-color] duration-150 hover:scale-[1.01] h-full">
                <div className="flex items-start gap-3">
                  <div className="w-14 h-14 rounded-lg overflow-hidden flex-shrink-0 bg-black/40">
                    <OptimizedImage
                      src={thumbSrc}
                      alt={item.title}
                      width={56}
                      height={56}
                      sizes="56px"
                      className="w-full h-full object-cover opacity-85 group-hover:opacity-100 transition-opacity"
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-medium text-white line-clamp-1 group-hover:text-cyan-300 transition-colors">
                      {item.title}
                    </h4>
                    <div className="flex items-center gap-2 text-xs text-gray-400 mt-1">
                      <span className="inline-block px-2 py-0.5 bg-cyan-500/10 border border-cyan-400/20 rounded text-cyan-300 capitalize text-[11px]">
                        {item.type}
                      </span>
                      {item.creator && (
                        <span className="flex items-center gap-1 truncate text-gray-300">
                          <User size={12} className="text-gray-400 flex-shrink-0" />
                          <span className="truncate">{item.creator.display_name}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-cyan-400 transition-colors flex-shrink-0 self-center" />
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      <p className="text-xs text-gray-500 mt-4 pt-4 border-t border-white/10">
        💡 Rekomendasi berdasarkan tag, kategori, dan kreator yang relevan
      </p>
    </aside>
  );
});

export default GalleryRecommendations;
