import React, { memo } from "react";
import { Rocket, Smartphone, BookOpen, Users, User } from "lucide-react";
import { Link } from "react-router-dom";

const connections = [
  {
    id: 1,
    title: "Lihat Proyek",
    description: "Implementasi nyata dari bahasa dan teknologi yang saya kuasai",
    link: "/projects",
    Icon: Rocket,
    color: "from-blue-500/15 to-cyan-500/15",
    borderColor: "border-blue-500/30",
    textColor: "text-blue-300",
  },
  {
    id: 2,
    title: "Daftar Aplikasi",
    description: "Katalog seluruh aplikasi, website interaktif, dan tools inovatif",
    link: "/daftar-aplikasi",
    Icon: Smartphone,
    color: "from-cyan-500/15 to-blue-500/15",
    borderColor: "border-cyan-500/30",
    textColor: "text-cyan-300",
  },
  {
    id: 3,
    title: "Baca Blog",
    description: "Tutorial, tips, dan insight seputar software dan bahasa pemrograman",
    link: "/blog",
    Icon: BookOpen,
    color: "from-purple-500/15 to-blue-500/15",
    borderColor: "border-purple-500/30",
    textColor: "text-purple-300",
  },
  {
    id: 4,
    title: "Soft Skills",
    description: "Kemampuan interpersonal yang menunjang kepemimpinan dan kolaborasi",
    link: "/SoftSkills",
    Icon: Users,
    color: "from-purple-500/15 to-cyan-500/15",
    borderColor: "border-purple-500/30",
    textColor: "text-purple-300",
  },
  {
    id: 5,
    title: "Tentang Saya",
    description: "Pelajari lebih lanjut tentang perjalanan karir dan latar belakang saya",
    link: "/about",
    Icon: User,
    color: "from-blue-500/15 to-purple-500/15",
    borderColor: "border-blue-500/30",
    textColor: "text-blue-300",
  },
];

export const PageConnections = memo(() => {
  return (
    <section
      className="mt-12 sm:mt-16 mb-8"
      style={{ contentVisibility: "auto", containIntrinsicSize: "0 240px" }}
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-cyan-400 via-blue-400 to-purple-400 bg-clip-text text-transparent">
            Jelajahi Lebih Lanjut
          </h2>
          <p className="text-gray-300 text-xs sm:text-sm mt-1">
            Temukan implementasi kemampuan bahasa dan teknologi ini di bagian lain portofolio.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4">
        {connections.map((item) => {
          const IconComp = item.Icon;
          return (
            <Link
              key={item.id}
              to={item.link}
              className="block h-full group rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <div
                className={`h-full bg-gradient-to-br ${item.color} rounded-2xl p-4 sm:p-5 border ${item.borderColor} hover:border-cyan-400/50 transition-colors duration-200 flex flex-col justify-between`}
              >
                <div>
                  <div className="mb-3" aria-hidden="true">
                    <IconComp className={`w-6 h-6 ${item.textColor}`} />
                  </div>
                  <h3
                    className={`text-base font-bold ${item.textColor} mb-1 group-hover:text-white transition-colors`}
                  >
                    {item.title}
                  </h3>
                  <p className="text-xs text-gray-300 line-clamp-2 leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <div className="text-xs font-semibold text-cyan-300 group-hover:text-white transition-colors mt-3">
                  Buka Halaman
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
});

PageConnections.displayName = "PageConnections";
