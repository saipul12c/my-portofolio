import { useMemo, memo } from "react";
import { Camera, Image as ImageIcon, MapPin, Heart } from "lucide-react";

const COLOR_CLASSES = {
  cyan: "from-cyan-500/20 to-cyan-600/10 border-cyan-400/30 text-cyan-300",
  purple: "from-purple-500/20 to-purple-600/10 border-purple-400/30 text-purple-300",
  blue: "from-blue-500/20 to-blue-600/10 border-blue-400/30 text-blue-300",
  pink: "from-pink-500/20 to-pink-600/10 border-pink-400/30 text-pink-300",
};

function PhotoStats({ photos }) {
  const stats = useMemo(() => {
    const categories = new Set();
    const locations = new Set();
    let featured = 0;

    for (let i = 0; i < photos.length; i++) {
      const p = photos[i];
      if (p.category) categories.add(p.category);
      if (p.location) locations.add(p.location);
      if (p.featured) featured++;
    }

    return {
      total: photos.length,
      categories: categories.size,
      locations: locations.size,
      featured,
    };
  }, [photos]);

  const statItems = useMemo(
    () => [
      { icon: ImageIcon, label: "Total Foto", value: stats.total, color: "cyan" },
      { icon: Camera, label: "Kategori", value: stats.categories, color: "purple" },
      { icon: MapPin, label: "Lokasi", value: stats.locations, color: "blue" },
      { icon: Heart, label: "Featured", value: stats.featured, color: "pink" },
    ],
    [stats]
  );

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mb-8 w-full max-w-4xl mx-auto">
      {statItems.map((stat) => {
        const Icon = stat.icon;
        return (
          <div
            key={stat.label}
            className={`relative overflow-hidden rounded-xl bg-gradient-to-br ${COLOR_CLASSES[stat.color]} border p-4 text-center transition-transform duration-200 hover:-translate-y-0.5 hover:scale-[1.02]`}
          >
            <Icon className="w-6 h-6 mx-auto mb-2 opacity-80" />
            <div className="text-2xl sm:text-3xl font-bold mb-1">{stat.value}</div>
            <div className="text-xs text-gray-300 opacity-80">{stat.label}</div>
            <div className="absolute top-0 right-0 w-16 h-16 bg-white/5 rounded-bl-full pointer-events-none" />
          </div>
        );
      })}
    </div>
  );
}

export default memo(PhotoStats);
