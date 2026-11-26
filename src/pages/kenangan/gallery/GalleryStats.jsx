import { memo, useMemo } from "react";
import { BarChart3, Eye, Heart, MessageCircle, Users } from "lucide-react";

function GalleryStats({ mediaList = [] }) {
  const stats = useMemo(() => {
    const total = mediaList.length;
    let totalViews = 0;
    let totalLikes = 0;
    let totalComments = 0;
    const creators = new Set();

    for (let i = 0; i < total; i++) {
      const item = mediaList[i];
      const eng = item.engagement;
      if (eng) {
        totalViews += eng.views || 0;
        totalLikes += eng.likes || 0;
        totalComments += eng.comments || 0;
      }
      if (item.creator?.username) {
        creators.add(item.creator.username);
      }
    }

    return {
      total,
      totalViews,
      totalLikes,
      totalComments,
      creators: creators.size,
      avgEngagement: total > 0 ? Math.round((totalViews + totalLikes) / total) : 0,
    };
  }, [mediaList]);

  const statCards = useMemo(
    () => [
      {
        label: "Total Media",
        value: stats.total,
        icon: BarChart3,
        color: "from-cyan-500 to-blue-500",
      },
      {
        label: "Total Views",
        value: stats.totalViews.toLocaleString(),
        icon: Eye,
        color: "from-purple-500 to-pink-500",
      },
      {
        label: "Total Likes",
        value: stats.totalLikes.toLocaleString(),
        icon: Heart,
        color: "from-red-500 to-pink-500",
      },
      {
        label: "Komentar",
        value: stats.totalComments.toLocaleString(),
        icon: MessageCircle,
        color: "from-green-500 to-emerald-500",
      },
      {
        label: "Kreator",
        value: stats.creators,
        icon: Users,
        color: "from-orange-500 to-yellow-500",
      },
    ],
    [stats]
  );

  return (
    <section className="w-full max-w-7xl mx-auto mb-24">
      <h2 className="text-2xl font-semibold mb-6 text-white flex items-center gap-2">
        <BarChart3 className="w-6 h-6 text-yellow-400" /> Statistik Gallery
      </h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className={`relative overflow-hidden rounded-xl bg-gradient-to-br ${card.color} p-px group transition-transform duration-200 hover:-translate-y-0.5 hover:scale-[1.02]`}
            >
              <div className="relative bg-[#0f172a] rounded-[10px] p-4 h-full flex flex-col justify-between">
                <div className="flex items-center justify-between mb-2">
                  <Icon className="w-5 h-5 text-white/60 group-hover:text-white transition-colors" />
                  <span className="text-xs text-white/40 font-medium">{card.label}</span>
                </div>

                <div className="flex items-baseline gap-1">
                  <span className="text-2xl sm:text-3xl font-bold text-white">
                    {typeof card.value === "number" && card.value > 1000
                      ? (card.value / 1000).toFixed(1)
                      : card.value}
                  </span>
                  {typeof card.value === "number" && card.value > 1000 && (
                    <span className="text-xs text-white/60">K</span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="text-center text-gray-400 text-sm mt-6 space-y-2">
        <p>📊 Statistik diperbarui berdasarkan data hasil pencarian & filter</p>
        {stats.total > 0 && (
          <p className="text-xs text-gray-500">
            Total {stats.total} konten ditemukan • Rata-rata engagement{" "}
            {stats.avgEngagement.toLocaleString()} per konten
          </p>
        )}
      </div>
    </section>
  );
}

export default memo(GalleryStats);
