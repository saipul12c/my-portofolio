import { memo } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { useSocialMedia } from "../../../context/useSocialMedia";
import SocialIcon from "../../../components/social/SocialIcon";

const SocialLinks = memo(({ contactAnim }) => {
  const { getLinksForPlacement } = useSocialMedia();
  const socialLinks = getLinksForPlacement("contact");

  if (socialLinks.length === 0) return null;

  return (
    <motion.section
      {...contactAnim}
      aria-label="Kanal komunikasi lainnya"
      className="w-full max-w-7xl mt-14 sm:mt-16 pt-10 sm:pt-12 border-t border-white/10"
      style={{ contentVisibility: "auto", containIntrinsicSize: "0 240px" }}
    >
      <div className="mb-6 sm:mb-8 max-w-xl">
        <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
          Kanal Lainnya
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mt-1">
          Pilih platform yang paling nyaman untuk terhubung atau berdiskusi lebih lanjut.
        </p>
      </div>

      <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {socialLinks.map((item) => {
          const isExternal = /^https?:\/\//i.test(item.url);
          return (
            <a
              key={item.id}
              href={item.url}
              target={isExternal ? "_blank" : undefined}
              rel={isExternal ? "noopener noreferrer" : undefined}
              aria-label={`Hubungi lewat ${item.label}`}
              className="min-h-[44px] rounded-2xl bg-[#131c31] border border-white/10 hover:border-cyan-400/50 p-4 flex items-center justify-between gap-3 group transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f172a]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 shrink-0 rounded-xl bg-[#0f172a] border border-white/10 flex items-center justify-center text-cyan-400 group-hover:border-cyan-400/40 transition-colors">
                  <SocialIcon platform={item.platform} className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-white text-sm truncate group-hover:text-cyan-300 transition-colors">
                    {item.label}
                  </div>
                  <div className="text-xs text-slate-400 truncate">
                    {item.description || item.username || item.label}
                  </div>
                </div>
              </div>
              <ArrowUpRight
                className="w-4 h-4 text-slate-500 group-hover:text-cyan-400 shrink-0 transition-colors"
                aria-hidden="true"
              />
            </a>
          );
        })}
      </div>
    </motion.section>
  );
});

SocialLinks.displayName = "SocialLinks";

export default SocialLinks;
