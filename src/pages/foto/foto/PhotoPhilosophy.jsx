import { Sparkles, Camera, Heart, Eye } from "lucide-react";
import { memo } from "react";

const PHILOSOPHY_POINTS = [
  {
    icon: Camera,
    text: "Setiap foto adalah bentuk komunikasi — tanpa kata, namun penuh makna.",
  },
  {
    icon: Heart,
    text: "Momen yang tertangkap adalah cerita yang abadi, terukir dalam waktu.",
  },
  {
    icon: Eye,
    text: "Cahaya bukan sekadar alat teknis, tapi bahasa spiritual yang menuntun emosi.",
  },
];

function PhotoPhilosophy() {
  return (
    <section className="mt-12 md:mt-16 lg:mt-24 max-w-4xl mx-auto text-center space-y-8 px-4 w-full">
      <div className="relative">
        <Sparkles className="w-10 h-10 sm:w-12 sm:h-12 text-cyan-300 mx-auto" />
      </div>

      <h3 className="text-2xl sm:text-3xl md:text-4xl font-bold bg-gradient-to-r from-cyan-400 via-purple-400 to-cyan-300 bg-clip-text text-transparent">
        Filosofi di Balik Lensa
      </h3>

      <div className="space-y-4 sm:space-y-6 mt-8">
        {PHILOSOPHY_POINTS.map((point, index) => {
          const IconComponent = point.icon;
          return (
            <div
              key={index}
              className="flex items-center justify-start gap-4 p-4 rounded-lg bg-white/5 hover:bg-white/[0.08] border border-white/10 transition-colors duration-200"
            >
              <div className="flex-shrink-0">
                <IconComponent className="w-6 h-6 sm:w-8 sm:h-8 text-cyan-400" />
              </div>
              <p className="text-gray-300 leading-relaxed text-left text-sm sm:text-base md:text-lg">
                {point.text}
              </p>
            </div>
          );
        })}
      </div>

      <div className="pt-6">
        <p className="text-gray-400 italic text-sm sm:text-base md:text-lg">
          &quot;Dalam setiap bidikan, tersimpan jiwa yang berbicara melalui cahaya dan bayangan.&quot;
        </p>
      </div>

      <div className="flex justify-center gap-4 mt-8" aria-hidden="true">
        <span className="w-2 h-2 bg-cyan-400/70 rounded-full" />
        <span className="w-2 h-2 bg-cyan-400 rounded-full" />
        <span className="w-2 h-2 bg-cyan-400/70 rounded-full" />
      </div>
    </section>
  );
}

export default memo(PhotoPhilosophy);
