import { memo } from "react";
import { useNavigate } from "react-router-dom";
import { Image, BookOpen, Lightbulb } from "lucide-react";

const RELATED_CONTENT = [
  {
    id: 1,
    icon: Image,
    title: "Galeri Kenangan",
    description: "Koleksi album, video, dan shorts eksklusif dari petualangan saya.",
    color: "from-blue-600/20 to-cyan-600/20",
    borderColor: "border-blue-400/30",
    textColor: "text-blue-300",
    hoverBg: "hover:bg-blue-500/10",
    route: "/gallery",
  },
  {
    id: 2,
    icon: BookOpen,
    title: "Blog & Cerita",
    description: "Refleksi, insight, dan cerita di balik setiap momen fotografi.",
    color: "from-purple-600/20 to-pink-600/20",
    borderColor: "border-purple-400/30",
    textColor: "text-purple-300",
    hoverBg: "hover:bg-purple-500/10",
    route: "/blog",
  },
  {
    id: 3,
    icon: Lightbulb,
    title: "Proyek & Portfolio",
    description: "Karya-karya berbasis teknologi yang menggabungkan seni dan inovasi.",
    color: "from-green-600/20 to-emerald-600/20",
    borderColor: "border-green-400/30",
    textColor: "text-green-300",
    hoverBg: "hover:bg-green-500/10",
    route: "/projects",
  },
];

function PhotoRelatedContent() {
  const navigate = useNavigate();

  return (
    <section className="w-full py-12 md:py-16 px-4 sm:px-6 md:px-8 relative z-10">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8 md:mb-12 text-center px-2">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold bg-gradient-to-r from-cyan-300 via-blue-300 to-purple-300 bg-clip-text text-transparent mb-3">
            Jelajahi Dunia Saya
          </h2>
          <p className="text-gray-400 text-sm md:text-base max-w-2xl mx-auto">
            Fotografi adalah jendela ke cerita yang lebih besar. Temukan konten terkait yang akan memperkaya pengalaman Anda.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
          {RELATED_CONTENT.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.route)}
                className={`group relative overflow-hidden rounded-xl sm:rounded-2xl p-4 sm:p-6 border bg-slate-900/75 transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.01] active:scale-[0.99] ${item.borderColor} ${item.hoverBg} text-left h-full cursor-pointer`}
              >
                <div className={`absolute inset-0 bg-gradient-to-br ${item.color} opacity-0 group-hover:opacity-100 transition-opacity duration-200 -z-10`} />

                <div className="flex flex-col h-full gap-3 sm:gap-4">
                  <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-white/5 flex items-center justify-center border ${item.borderColor} group-hover:bg-white/10 transition-colors flex-shrink-0`}>
                    <Icon size={20} className={item.textColor} />
                  </div>

                  <div className="flex-1">
                    <h3 className={`text-base sm:text-lg font-semibold ${item.textColor} mb-2`}>
                      {item.title}
                    </h3>
                    <p className="text-gray-300 text-xs sm:text-sm leading-relaxed">
                      {item.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 text-xs font-medium text-gray-400 group-hover:text-gray-200 transition-colors mt-2">
                    <span>Jelajahi</span>
                    <span className="inline-block transition-transform duration-200 group-hover:translate-x-1">
                      →
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-8 md:mt-12 flex items-center gap-3 sm:gap-4 px-4">
          <div className="flex-1 h-px bg-gradient-to-r from-transparent via-cyan-400/20 to-transparent" />
          <span className="text-gray-400 text-xs">Lebih banyak konten</span>
          <div className="flex-1 h-px bg-gradient-to-r from-transparent via-cyan-400/20 to-transparent" />
        </div>
      </div>
    </section>
  );
}

export default memo(PhotoRelatedContent);
