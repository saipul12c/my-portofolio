import { useState, useEffect, lazy, Suspense } from "react";
import { createPortal } from "react-dom";
import { HelpCircle, X, Wrench, Info } from "lucide-react";
import HelpMenu from "./helpbutton/HelpMenu";
import { ErrorBoundary } from "react-error-boundary";
import { useRecaptcha } from "../context/useRecaptcha";
import { useMaintenance } from "../context/useMaintenance";
import { useNavigate } from "react-router-dom";

// Dynamic imports untuk Chatbot & Settings agar bundle awal ringan di HP
const ChatbotWindow = lazy(() =>
  import("./helpbutton/chat/components/ChatbotWindow").then((m) => ({ default: m.ChatbotWindow }))
);
const ChatbotSettings = lazy(() =>
  import("./helpbutton/chat/components/ChatbotSettings").then((m) => ({ default: m.ChatbotSettings }))
);

// Cache memori lokal untuk KnowledgeBase
let cachedKB = null;
let cachedStats = null;
let kbLoadingPromise = null;

const loadKnowledgeBaseAsync = () => {
  if (cachedKB) return Promise.resolve({ kb: cachedKB, stats: cachedStats });
  if (kbLoadingPromise) return kbLoadingPromise;

  kbLoadingPromise = import("./helpbutton/utils/dataAggregator.js")
    .then(({ getUnifiedKnowledgeBase, getKnowledgeStats }) => {
      cachedKB = getUnifiedKnowledgeBase();
      cachedStats = getKnowledgeStats(cachedKB);
      // Panaskan indeks embedding 256-D di latar belakang (non-blocking),
      // agar query pertama tidak membeku.
      if (typeof window !== 'undefined') {
        import("../utils/ai/neural/deepNeuralPipeline")
          .then((pipeline) => {
            pipeline.warmUpNeuralIndex(cachedKB);
          })
          .catch(() => { /* jalur native tetap aktif */ });
      }
      return { kb: cachedKB, stats: cachedStats };
    })
    .catch((err) => {
      console.warn("Gagal memuat KnowledgeBase SaipulAI:", err);
      kbLoadingPromise = null;
      return { kb: {}, stats: {} };
    });

  return kbLoadingPromise;
};

// Predictive prefetch helper
const prefetchChatbotAssets = () => {
  import("./helpbutton/chat/components/ChatbotWindow");
  loadKnowledgeBaseAsync();
  // Panaskan mathjs di latar belakang dari intent yang sama; mathEngine
  // tetap bisa menjawab sinkron lewat evaluator bawaannya selama menunggu.
  import("./helpbutton/chat/components/logic/utils/mathEngine")
    .then((m) => m.preloadMathEngine())
    .catch(() => { /* jalur mini tetap aktif */ });
};

function ChatbotErrorFallback({ error, resetErrorBoundary }) {
  return (
    <div className="fixed bottom-24 right-6 z-[10001] bg-red-900/90 text-white p-4 rounded-xl shadow-lg max-w-xs">
      <p className="font-semibold">⚠️ Chatbot Error</p>
      <p className="text-sm mt-1 break-words">
        {error?.message ?? "Terjadi kesalahan"}
      </p>
      <button
        onClick={resetErrorBoundary}
        className="mt-2 text-xs bg-white/20 hover:bg-white/30 px-3 py-1 rounded-md transition-all"
      >
        Reload
      </button>
    </div>
  );
}

export default function HelpButton() {
  const [open, setOpen] = useState(false);
  const [showNotice, setShowNotice] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [showMainTooltip, setShowMainTooltip] = useState(false);
  const [kbData, setKbData] = useState({ kb: {}, stats: {} });
  const { isRecaptchaVisible } = useRecaptcha();
  const { config: maintenanceConfig } = useMaintenance();
  const navigate = useNavigate();

  // Prefetch aset chatbot hanya dari intent (hover/touch tombol, lihat
  // handleIntentPrefetch): prefetch idle mengunduh chunk ChatbotWindow +
  // KnowledgeBase di latar belakang dan berebut CPU/jaringan dengan konten
  // halaman (mis. video autoplay di homepage).

  // Listen for navigation events from chatbot components
  useEffect(() => {
    const handleNavigate = (e) => {
      const path = e?.detail?.path;
      if (path) {
        navigate(path);
        setIsChatOpen(false); // Otomatis tutup chat saat navigasi
      }
    };
    window.addEventListener('saipul_navigate', handleNavigate);
    return () => window.removeEventListener('saipul_navigate', handleNavigate);
  }, [navigate]);

  // Dikontrol dinamis dari Dashboard Maintenance (tersambung ke database)
  const isMaintenance = Boolean(maintenanceConfig?.helpButtonMaintenance);
  const isChatbotEnabled = maintenanceConfig?.chatbotEnabled !== false;
  const isRoomDiscussionEnabled = maintenanceConfig?.roomDiscussionEnabled !== false;

  const handleClick = () => {
    if (isMaintenance) {
      setShowNotice(true);
      setTimeout(() => setShowNotice(false), 5000);
      return;
    }
    setOpen((s) => !s);
  };

  const openChat = () => {
    // Hanya buka chatbot jika diaktifkan
    if (!isChatbotEnabled) return;

    setOpen(false); // Tutup menu bantuan utama
    // Buka jendela segera; KB dimuat di latar belakang lalu disinkronkan
    // useChatbot lewat prop knowledgeBase (efek sync di useChatbot).
    setIsChatOpen(true);
    loadKnowledgeBaseAsync().then(setKbData);
  };

  const closeChat = () => setIsChatOpen(false);

  const openSettings = () => {
    closeChat();
    if (!kbData?.kb || Object.keys(kbData.kb).length === 0) {
      loadKnowledgeBaseAsync().then(setKbData);
    }
    setIsSettingsOpen(true);
  };

  const closeSettings = () => setIsSettingsOpen(false);

  // Intent prefetching saat kursor mendekat atau jari menyentuh tombol
  const handleIntentPrefetch = () => {
    prefetchChatbotAssets();
  };

  return (
    <div
      className="fixed right-6 z-[9999] transition-all duration-300"
      style={{ bottom: isRecaptchaVisible ? '110px' : '20px' }}
      onMouseEnter={handleIntentPrefetch}
      onTouchStart={handleIntentPrefetch}
    >
      <div className="relative group">
        {/* Efek cahaya di sekitar tombol */}
        <div className="absolute inset-0 rounded-full bg-cyan-500/30 blur-2xl opacity-0 group-hover:opacity-100 transition-all duration-700" />

        {/* Tombol utama */}
        <button
          onClick={handleClick}
          onMouseEnter={() => setShowMainTooltip(true)}
          onMouseLeave={() => setShowMainTooltip(false)}
          aria-label="Buka Menu Bantuan"
          className={`relative flex items-center justify-center w-12 h-12 md:w-16 md:h-16 rounded-full
            bg-gradient-to-br from-cyan-400/40 to-blue-600/50
            backdrop-blur-xl border border-white/20 text-white
            shadow-[0_0_25px_rgba(56,189,248,0.5)]
            transition-all duration-500 ease-out
            hover:scale-110 hover:shadow-[0_0_35px_rgba(56,189,248,0.7)]
            active:scale-95
            ${open ? "rotate-90" : "rotate-0"}
          `}
        >
          {isMaintenance ? (
            <Wrench
              size={20}
              className="md:w-6 md:h-6 animate-spin-slow text-cyan-300 drop-shadow-[0_0_6px_#22d3ee]"
            />
          ) : open ? (
            <X
              size={22}
              className="md:w-7 md:h-7 text-cyan-200 drop-shadow-[0_0_6px_#22d3ee]"
            />
          ) : (
            <HelpCircle
              size={22}
              className="md:w-7 md:h-7 text-cyan-200 drop-shadow-[0_0_6px_#22d3ee]"
            />
          )}
        </button>

        {/* Tooltip untuk tombol utama */}
        {showMainTooltip && !open && !isMaintenance && (
          <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-3 w-max bg-gray-900 border border-cyan-400/30 rounded-lg px-3 py-2 text-xs text-gray-200 z-50 whitespace-nowrap shadow-lg">
            📚 Menu Bantuan & Support - Akses FAQ, Docs, dan AI Chatbot
            <div className="absolute top-full left-1/2 transform -translate-x-1/2 w-2 h-2 bg-gray-900 border-r border-b border-cyan-400/30 rotate-45"></div>
          </div>
        )}

        {/* Tooltip untuk maintenance */}
        {showMainTooltip && !open && isMaintenance && (
          <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-3 w-max bg-yellow-900/80 border border-yellow-400/50 rounded-lg px-3 py-2 text-xs text-yellow-100 z-50 whitespace-nowrap shadow-lg">
            🔧 Sistem sedang perbaikan - Kembali lagi sebentar
            <div className="absolute top-full left-1/2 transform -translate-x-1/2 w-2 h-2 bg-yellow-900/80 border-r border-b border-yellow-400/50 rotate-45"></div>
          </div>
        )}

        {/* Notifikasi maintenance */}
        {isMaintenance && (
          <span className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-gradient-to-r from-yellow-400 to-amber-500 border border-white shadow-lg animate-pulse" />
        )}
      </div>

      {/* Popup Menu Bantuan */}
      {!isMaintenance && open && createPortal(
        <div
          className="fixed z-[10000] animate-fade-up-slow"
          style={{
            bottom: `calc(${isRecaptchaVisible ? '110px' : '20px'} + 5rem)`,
            right: '3rem',
          }}
        >
          <ErrorBoundary FallbackComponent={ChatbotErrorFallback}>
            <HelpMenu
              onOpenChat={openChat}
              chatbotEnabled={isChatbotEnabled}
              roomEnabled={isRoomDiscussionEnabled}
              isMaintenance={isMaintenance}
            />
          </ErrorBoundary>
        </div>,
        document.body
      )}

      {/* Popup Chatbot - TERPISAH dari menu bantuan */}
      {isChatOpen && (
        <div className="z-[10000]">
          <ErrorBoundary FallbackComponent={ChatbotErrorFallback}>
            <Suspense fallback={(
              <div className="fixed bottom-24 right-6 z-[10000] bg-gray-900/95 border border-white/10 rounded-2xl px-5 py-4 text-sm text-gray-300 shadow-2xl" role="status">
                Memuat SaipulAI…
              </div>
            )}>
              <ChatbotWindow
                onClose={closeChat}
                onOpenSettings={openSettings}
                knowledgeBase={kbData.kb}
                knowledgeStats={kbData.stats}
              />
            </Suspense>
          </ErrorBoundary>
        </div>
      )}

      {/* Popup Settings */}
      {isSettingsOpen && (
        <div className="z-[10000]">
          <ErrorBoundary FallbackComponent={ChatbotErrorFallback}>
            <Suspense fallback={null}>
              <ChatbotSettings
                onClose={closeSettings}
                knowledgeBase={kbData.kb}
                knowledgeStats={kbData.stats}
              />
            </Suspense>
          </ErrorBoundary>
        </div>
      )}

      {/* Pesan pemberitahuan saat maintenance aktif */}
      {showNotice && (
        <div
          className="absolute bottom-24 right-0 w-[360px] flex items-start gap-3
          px-5 py-4 rounded-2xl border border-white/20 
          bg-gradient-to-r from-[#0f172a]/80 to-[#1e293b]/80 
          backdrop-blur-2xl text-white shadow-[0_8px_35px_rgba(0,0,0,0.45)]
          animate-slide-left-fade"
        >
          <div className="flex items-center justify-center w-11 h-11 rounded-full bg-gradient-to-br from-yellow-400 to-amber-500 shadow-[0_0_20px_rgba(251,191,36,0.6)]">
            <Info size={22} className="text-white" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-semibold text-white/90">
              Fitur Dalam Pengembangan 🚧
            </p>
            <p className="text-[13px] text-gray-300/90 leading-snug mt-0.5">
              Sistem bantuan sedang dalam tahap penyempurnaan agar lebih stabil
              dan interaktif.
            </p>
          </div>
        </div>
      )}

      {/* Efek hiasan cahaya */}
      <div className="absolute -bottom-10 -right-10 w-28 h-28 bg-cyan-500/10 blur-3xl rounded-full pointer-events-none" />
      <div className="absolute -bottom-5 right-20 w-16 h-16 bg-blue-500/10 blur-2xl rounded-full pointer-events-none" />
    </div>
  );
}