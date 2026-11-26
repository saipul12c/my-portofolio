// Import React untuk penggunaan JSX dan hooks jika diperlukan
import React from "react";
// Import ikon dari paket `lucide-react` yang digunakan di UI
import {
  ExternalLink,
  FileText,
  Info,
  BookOpen,
  ShieldCheck,
  MessageCircle,
  Wrench,
  CheckCircle2,
} from "lucide-react";
// Mengimpor data dokumentasi statis untuk ditampilkan pada badge versi
import docsData from "../../data/helpbutton/docs/docsSections.json";
// Mengimpor utilitas untuk mengambil informasi versi terbaru dari data docs
import { getLatestVersionInfo } from "./docs/lib/versionUtils";
import { useMaintenance } from "../../context/useMaintenance";
import {
  MAINTENANCE_PAGE_CATALOG,
  SYSTEM_STATUS_PATH,
  resolveRouteMaintenance,
} from "../../config/maintenanceRoutes";

// Komponen kecil untuk item dalam menu bantuan yang dapat menjadi tautan internal atau eksternal
function HelpMenuItem({ title, subtitle, icon: Icon, to, external = false, disabled = false, label = null, disabledMessage = null }) {
  const [showTooltip, setShowTooltip] = React.useState(false);
  
  // Handler klik untuk navigasi atau membuka tab baru saat eksternal
  const handleClick = (e) => {
    // Mencegah perilaku default tombol/anchor
    e.preventDefault();
    // Jika disabled, jangan lakukan navigasi
    if (disabled) return;

    // Jika tautan eksternal, buka di tab baru dengan atribut keamanan
    if (external) {
      window.open(to, "_blank", "noopener,noreferrer");
      return;
    }
    // Coba gunakan assign untuk navigasi SPA; fallback ke href
    try {
      window.location.assign(to);
    } catch {
      window.location.href = to;
    }
  };

  // Render tombol/menu item dengan ikon, judul, dan subtitle jika ada
  return (
    <div className="relative">
      <button
        onClick={handleClick}
        onMouseEnter={() => setShowTooltip(true)}
        onMouseLeave={() => setShowTooltip(false)}
        className={`flex items-start gap-3 px-3 py-2 rounded-lg transition-colors text-left w-full
          ${disabled ? "opacity-50 cursor-not-allowed" : "hover:bg-white/5"}`}
        aria-label={title}
        aria-disabled={disabled}
        disabled={disabled}
      >
        {/* Kontainer ikon */}
        <div className="w-9 h-9 flex items-center justify-center rounded-md bg-white/5 shrink-0">
          {/* Tampilkan ikon yang diberikan atau fallback ke FileText */}
          {Icon ? (
            <Icon size={18} className="text-cyan-300" />
          ) : (
            <FileText size={18} />
          )}
        </div>
        {/* Kontainer teks judul + subtitle */}
        <div className="flex-1">
          {/* Judul menu */}
          <div className="text-sm font-medium text-white/90 leading-tight">
            {title}
          </div>
          {/* Subtitle jika tersedia */}
          {subtitle && (
            <div className="text-xs text-gray-400 mt-0.5">{subtitle}</div>
          )}
        </div>
        {/* Ikon eksternal bila benar */}
        {external && !disabled && (
          <ExternalLink size={14} className="text-gray-400 mt-1" />
        )}

        {/* Label custom, LIVE badge, MAINTENANCE badge, atau OFF bila dinonaktifkan */}
        {(disabled || label === "LIVE" || label === "MAINTENANCE") && (
          <div className={`text-[10px] mt-1 px-2.5 py-1 rounded-full font-medium ${
            label === "COMING SOON" 
              ? "bg-amber-500/20 text-amber-300 border border-amber-400/40"
              : label === "MAINTENANCE"
              ? "bg-amber-500/20 text-amber-300 border border-amber-400/40"
              : label === "SEDANG DIPERBAIKI"
              ? "bg-blue-500/20 text-blue-300 border border-blue-400/40"
              : "bg-gray-800/40 text-gray-400"
          }`}>
            {label || "OFF"}
          </div>
        )}
      </button>

      {/* Tooltip untuk pesan penjelasan */}
      {showTooltip && (
        <div className={`absolute bottom-full left-0 mb-2 w-48 rounded-lg px-3 py-2 text-xs z-50 shadow-lg ${
          disabled 
            ? "bg-blue-900/80 border border-blue-400/50 text-blue-100" 
            : "bg-gray-900 border border-cyan-400/30 text-gray-200"
        }`}>
          {disabled ? (disabledMessage || `${label || "Fitur"} tidak tersedia saat ini`) : subtitle}
          <div className={`absolute top-full left-3 w-2 h-2 transform rotate-45 ${
            disabled 
              ? "bg-blue-900/80 border-r border-b border-blue-400/50" 
              : "bg-gray-900 border-r border-b border-cyan-400/30"
          }`}></div>
        </div>
      )}
    </div>
  );
}

// Komponen badge yang menampilkan versi aplikasi berdasarkan data docs
function VersionBadge() {
  // Ambil info versi terbaru dari data dokumentasi
  const latest = getLatestVersionInfo(docsData);
  // Pilih properti versi yang tersedia
  const version = latest?.version || latest?.versiWebsite;
  const [showTooltip, setShowTooltip] = React.useState(false);

  // Handler untuk membuka halaman detail versi
  const handleOpenVersionPage = (e) => {
    e.preventDefault();
    window.location.assign("/help/version");
  };

  // Render badge versi dengan tombol untuk melihat detail
  return (
    <div className="relative">
      <div 
        className="flex items-center justify-between gap-3"
        onMouseEnter={() => setShowTooltip(true)}
        onMouseLeave={() => setShowTooltip(false)}
      >
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-md bg-white/5 flex items-center justify-center">
            <Info size={16} className="text-cyan-300" />
          </div>
          <div>
            <div className="text-xs text-gray-300">Versi Aplikasi</div>
            <div className="text-sm text-white/90 font-medium">{version}</div>
          </div>
        </div>
        <button
          onClick={handleOpenVersionPage}
          className="text-xs font-semibold px-3 py-1.5 rounded-md
            bg-cyan-500/10 border border-cyan-500/30 text-cyan-400
            hover:bg-cyan-500/20 hover:border-cyan-500/50 
            transition-all duration-300 active:scale-95
            shadow-[0_0_10px_rgba(34,211,238,0.1)]"
          aria-label="Lihat detail versi"
        >
          Detail
        </button>
      </div>
      
      {/* Tooltip untuk versi badge */}
      {showTooltip && (
        <div className="absolute bottom-full left-0 mb-2 w-48 bg-gray-900 border border-cyan-400/30 rounded-lg px-3 py-2 text-xs text-gray-200 z-50 shadow-lg">
          Klik Detail untuk melihat changelog dan informasi versi lengkap
          <div className="absolute top-full left-3 w-2 h-2 bg-gray-900 border-r border-b border-cyan-400/30 transform rotate-45"></div>
        </div>
      )}
    </div>
  );
}

// Komponen untuk tombol chatbot di dalam menu
// Tombol khusus dalam menu untuk membuka chatbot; dapat dinonaktifkan lewat prop
function HelpChatbotButton({ onOpenChat, enabled = true }) {
  const [showTooltip, setShowTooltip] = React.useState(false);
  
  // Handler klik yang menghentikan aksi bila fitur dinonaktifkan
  const handleClick = (e) => {
    if (!enabled) {
      e.preventDefault();
      return;
    }
    onOpenChat();
  };

  // Render tombol chatbot dengan state enabled/disabled styling
  return (
    <div className="relative">
      <button
        onClick={handleClick}
        onMouseEnter={() => setShowTooltip(true)}
        onMouseLeave={() => setShowTooltip(false)}
        className={`flex items-start gap-3 px-3 py-2 rounded-lg transition-colors text-left w-full
          ${enabled 
            ? "hover:bg-white/5 cursor-pointer" 
            : "opacity-50 cursor-not-allowed"
          }`}
        aria-label={enabled ? "Buka Chatbot SaipulAI" : "Chatbot SaipulAI sedang diperbaiki"}
        disabled={!enabled}
      >
        {/* Ikon chatbot */}
        <div className={`w-9 h-9 flex items-center justify-center rounded-md shrink-0
          ${enabled ? "bg-white/5" : "bg-gray-700/30"}`}>
          <MessageCircle 
            size={18} 
            className={enabled ? "text-cyan-300" : "text-gray-500"} 
          />
        </div>
        {/* Konten teks tombol */}
        <div className="flex-1">
          <div className={`text-sm font-medium leading-tight
            ${enabled ? "text-white/90" : "text-gray-500"}`}>
            Chatbot SaipulAI
          </div>
          <div className={`text-xs mt-0.5 ${enabled ? "text-gray-400" : "text-gray-500"}`}>
            {enabled ? "Tanya apa saja ke AI" : "Fitur sedang diperbaiki"}
          </div>
        </div>
        {/* Label menempel SEDANG DIPERBAIKI */}
        {!enabled && (
          <div className="text-[10px] mt-1 px-2.5 py-1 rounded-full font-medium bg-blue-500/20 text-blue-300 border border-blue-400/40">
            SEDANG DIPERBAIKI
          </div>
        )}
      </button>

      {/* Tooltip untuk pesan penjelasan/disabled */}
      {showTooltip && (
        <div className={`absolute bottom-full right-0 mb-2 w-48 rounded-lg px-3 py-2 text-xs z-50 shadow-lg ${
          enabled 
            ? "bg-gray-900 border border-cyan-400/30 text-gray-200" 
            : "bg-blue-900/80 border border-blue-400/50 text-blue-100"
        }`}>
          {enabled ? "🤖 Tanya AI tentang apapun yang ingin diketahui" : "⚙️ Chatbot sedang dalam perbaikan, akan segera aktif"}
          <div className={`absolute top-full right-3 w-2 h-2 transform rotate-45 ${
            enabled 
              ? "bg-gray-900 border-r border-b border-cyan-400/30" 
              : "bg-blue-900/80 border-r border-b border-blue-400/50"
          }`}></div>
        </div>
      )}
    </div>
  );
}

// Komponen status maintenance ringkas (sejajar dengan VersionBadge)
function MaintenanceStatusBadge() {
  const { config, scheduleState, liveChatMaintenance } = useMaintenance();
  const [showList, setShowList] = React.useState(false);

  const pageOverrides = scheduleState?.effectivePageOverrides || config?.pageOverrides || {};
  const activePages = MAINTENANCE_PAGE_CATALOG.filter((p) => pageOverrides[p.key] === true);
  const customActive = (config?.customPaths || []).filter((p) => pageOverrides[p] === true);
  const totalAffected = activePages.length + customActive.length;
  const globalActive = Boolean(scheduleState?.effectiveGlobalEnabled);
  const hasAny = Boolean(globalActive || totalAffected > 0 || liveChatMaintenance || config?.chatbotEnabled === false);

  return (
    <div className="mb-3 pb-3 border-b border-gray-700/40">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 ${hasAny ? "bg-amber-500/15" : "bg-emerald-500/10"}`}>
            {hasAny ? (
              <Wrench size={15} className="text-amber-300" />
            ) : (
              <CheckCircle2 size={15} className="text-emerald-400" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-[11px] text-gray-400">Status Layanan</div>
            <div className={`text-xs font-semibold truncate ${hasAny ? "text-amber-300" : "text-emerald-300"}`}>
              {globalActive
                ? "Maintenance Global"
                : totalAffected > 0
                  ? `${totalAffected} Halaman Maintenance`
                  : liveChatMaintenance
                    ? "Chat Diskusi Terkunci"
                    : config?.chatbotEnabled === false
                      ? "Chatbot SaipulAI Nonaktif"
                      : "Semua Halaman Online"}
            </div>
          </div>
        </div>
        {hasAny && (totalAffected > 0 || liveChatMaintenance) && (
          <button
            type="button"
            onClick={() => setShowList((prev) => !prev)}
            className="text-[11px] font-semibold px-2.5 py-1 rounded-md bg-amber-500/10 border border-amber-400/30 text-amber-300 hover:bg-amber-500/20 cursor-pointer shrink-0"
          >
            {showList ? "Tutup" : "Detail"}
          </button>
        )}
      </div>

      {showList && hasAny && (
        <div className="mt-2 p-2 rounded-lg bg-black/30 border border-white/10 space-y-1 text-[11px] max-h-32 overflow-y-auto">
          {activePages.map((p) => (
            <div key={p.key} className="flex items-center justify-between gap-2 text-amber-200">
              <span className="truncate">{p.label}</span>
              <span className="font-mono text-[10px] text-gray-400">{p.key}</span>
            </div>
          ))}
          {customActive.map((p) => (
            <div key={p} className="flex items-center justify-between gap-2 text-amber-200">
              <span className="truncate">{p}</span>
              <span className="font-mono text-[10px] text-gray-400">Kustom</span>
            </div>
          ))}
          {liveChatMaintenance && (
            <div className="text-rose-300">• Chat Live Discussion dikunci sementara</div>
          )}
          {config?.statusPageEnabled !== false && (
            <button
              type="button"
              onClick={() => window.location.assign(SYSTEM_STATUS_PATH)}
              className="mt-1 text-[10px] text-teal-300 hover:underline cursor-pointer block"
            >
              Lihat Halaman Status Layanan →
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// Komponen utama menu bantuan yang merangkum item, tombol chatbot, dan badge versi
export default function HelpMenu({ onOpenChat, chatbotEnabled = false, roomEnabled = false }) {
  const { config: maintenanceConfig, liveChatMaintenance } = useMaintenance();
  const isMaint = (path) => resolveRouteMaintenance(path, maintenanceConfig).isUnderMaintenance;

  const faqMaint = isMaint("/help/faq");
  const docsMaint = isMaint("/help/docs");
  const roomMaint = isMaint("/Live-Discussion") || liveChatMaintenance;
  const commitMaint = isMaint("/help/commitment");

  // Render kontainer dialog menu bantuan dengan styling dan aksesibilitas
  return (
    <div
      className="w-72 md:w-96 rounded-2xl border border-white/10 shadow-[0_0_25px_rgba(56,189,248,0.2)]
        bg-gradient-to-br from-gray-900/95 via-gray-800/95 to-gray-900/95
        backdrop-blur-2xl p-4 animate-fadeIn transition-all duration-300 max-h-[80vh] overflow-y-auto"
      role="dialog"
      aria-label="Menu Bantuan"
    >
      {/* Judul menu kecil */}
      <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3 pl-1">
        Menu Bantuan
      </div>

      {/* Daftar item menu */}
      <div className="flex flex-col gap-2">
        <HelpMenuItem
          title="FAQ (Pertanyaan Umum)"
          subtitle={faqMaint ? "Halaman sedang dalam pemeliharaan" : "Panduan cepat & jawaban umum"}
          icon={BookOpen}
          to="/help/faq"
          label={faqMaint ? "MAINTENANCE" : null}
        />
        <HelpMenuItem
          title="Dokumentasi"
          subtitle={docsMaint ? "Halaman sedang dalam pemeliharaan" : "Halaman dokumentasi lengkap"}
          icon={FileText}
          to="/help/docs"
          label={docsMaint ? "MAINTENANCE" : null}
        />
        <HelpMenuItem
          title="Room Diskusi"
          subtitle={roomMaint ? "Room diskusi sedang pemeliharaan" : "Hubungi Agent & Diskusi Langsung"}
          icon={MessageCircle}
          to="/Live-Discussion"
          disabled={!roomEnabled}
          label={roomMaint ? "MAINTENANCE" : "LIVE"}
          disabledMessage={roomEnabled ? "Fitur ini sedang aktif" : "Room diskusi sedang dinonaktifkan"}
        />
        <HelpMenuItem
          title="Komitmen / Kebijakan"
          subtitle={commitMaint ? "Halaman sedang dalam pemeliharaan" : "Janji layanan & kebijakan"}
          icon={ShieldCheck}
          to="/help/commitment"
          label={commitMaint ? "MAINTENANCE" : null}
        />
        
        {/* Seksi khusus tombol chatbot */}
        <div className="mt-2 border-t border-gray-700/40 pt-3">
          <HelpChatbotButton 
            onOpenChat={onOpenChat} 
            enabled={chatbotEnabled} 
          />
        </div>
      </div>
      
      {/* Bagian footer dengan status layanan & badge versi */}
      <div className="mt-4 pt-3 border-t border-gray-700/40">
        <MaintenanceStatusBadge />
        <VersionBadge />
      </div>

      {/* Copyright kecil di bawah */}
      <div className="text-[10px] text-gray-500 text-center mt-3">
        © {new Date().getFullYear()} {" "}
        <span className="text-cyan-400">Project Portofolio</span>
      </div>
    </div>
  );
}