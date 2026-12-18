import { useState, useMemo, memo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Loader2,
  Mail,
  Inbox,
  RefreshCw,
  Calendar,
  MessageSquare,
  AlertCircle,
  ShieldAlert,
  ShieldCheck,
  CornerDownRight,
} from "lucide-react";
import { useContacts } from "../hooks/useContacts";
import { formatSheetDBDateToHuman } from "../utils/formatDate";
import { getEmailSecurityBadge } from "../utils/emailValidator";
import { analyzePriority } from "../utils/analyzePriority";

const getInitialColor = (name) => {
  const colors = [
    'from-purple-500 to-pink-500',
    'from-blue-500 to-cyan-500',
    'from-green-500 to-emerald-500',
    'from-orange-500 to-red-500',
    'from-indigo-500 to-purple-500'
  ];
  const index = name ? name.charCodeAt(0) % colors.length : 0;
  return colors[index];
};

const getEmailVerification = (email) => {
  if (!email) {
    return {
      icon: <ShieldAlert size={12} className="text-gray-400 shrink-0" />,
      color: 'text-gray-400',
      text: 'Email tidak tersedia',
    };
  }
  
  const badge = getEmailSecurityBadge(email);
  const { verification } = badge;
  
  if (verification.securityLevel === 'high') {
    return {
      icon: <ShieldCheck size={12} className="text-green-500 shrink-0" />,
      color: 'text-green-500',
      text: 'Email terverifikasi',
    };
  } else if (verification.securityLevel === 'medium') {
    return {
      icon: <ShieldCheck size={12} className="text-blue-500 shrink-0" />,
      color: 'text-blue-500',
      text: verification.isCorporate ? 'Email korporat' : 'Email valid',
    };
  } else {
    return {
      icon: <ShieldAlert size={12} className="text-orange-500 shrink-0" />,
      color: 'text-orange-500',
      text: verification.isSpam ? 'Disposable/Spam' : 'Belum terverifikasi',
    };
  }
};

const parseTimestamp = (contact) => {
  const timestamp = contact.timestamp || contact.date || contact.created_at || contact.createdAt;
  if (!timestamp) return 0;
  const date = new Date(timestamp);
  return isNaN(date.getTime()) ? 0 : date.getTime();
};

const getAdminReply = (contact) => {
  if (!contact || typeof contact !== 'object') return null;

  const text = String(
    contact.admin_reply ??
    contact.reply ??
    contact.balasan ??
    contact.balasan_admin ??
    contact.adminReply ??
    contact.response ??
    contact.tanggapan ??
    ""
  ).trim();

  if (!text) return null;

  const date = String(
    contact.reply_date ??
    contact.replied_at ??
    contact.admin_reply_date ??
    contact.tanggal_balasan ??
    ""
  ).trim();

  const author = String(
    contact.replied_by ??
    contact.admin_name ??
    "Admin"
  ).trim() || "Admin";

  return { text, date, author };
};

// Memoized Card Item to avoid unnecessary re-renders during state changes
const ContactCard = memo(({ contact }) => {
  const analysis = contact.analysis;
  const emailStatus = contact.emailStatus;
  const adminReply = getAdminReply(contact);

  return (
    <div
      className="bg-slate-800/40 border border-white/5 rounded-xl sm:rounded-2xl p-3 sm:p-4 transition-all duration-200 group hover:border-cyan-500/30 hover:ring-1 hover:ring-cyan-500/30 hover:shadow-lg hover:bg-slate-800/60"
    >
      <div className="flex flex-col gap-2.5">
        {/* Header: User Info & Time */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={`w-8 h-8 sm:w-9 sm:h-9 shrink-0 bg-gradient-to-br ${getInitialColor(contact.name)} rounded-lg flex items-center justify-center text-white text-xs font-bold shadow-sm`}>
              {contact.name ? contact.name.charAt(0).toUpperCase() : "?"}
            </div>
            <div className="min-w-0">
              <h3 className="font-semibold text-white text-xs sm:text-sm truncate">
                {contact.name || "Anonymous"}
              </h3>
              <div className="flex items-center gap-1.5 text-[10px] sm:text-xs text-gray-400">
                <Mail size={11} className="shrink-0 text-cyan-400" />
                <span className="truncate">{contact.email || "No email"}</span>
              </div>
            </div>
          </div>
          
          <div className="flex flex-col items-end gap-1 shrink-0">
            <div className="flex items-center gap-1 text-[10px] text-gray-400">
              <Calendar size={10} />
              <span>{contact.date ? formatSheetDBDateToHuman(contact.date) : "N/A"}</span>
            </div>
            <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold border ${
              analysis.level === 'high' 
                ? 'bg-red-500/20 text-red-400 border-red-500/30' 
                : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30'
            }`}>
              {analysis.level.toUpperCase()}
            </span>
          </div>
        </div>
        
        {/* Message Body */}
        <div className="bg-slate-900/60 rounded-lg p-2.5 sm:p-3 border border-white/5">
          <p className="text-[12px] sm:text-[13px] text-gray-300 line-clamp-3 leading-relaxed break-words">
            {contact.message || "No message available"}
          </p>
        </div>

        {/* Admin Reply (if any) */}
        {adminReply && (
          <div className="bg-cyan-950/30 border border-cyan-500/25 rounded-lg p-2.5 sm:p-3 ml-2 sm:ml-3">
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-cyan-300">
                <CornerDownRight size={12} className="text-cyan-400 shrink-0" />
                <span>Balasan {adminReply.author}</span>
                <span className="text-[9px] px-1.5 py-0.5 bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 rounded-full leading-none">
                  Admin
                </span>
              </div>
              {adminReply.date && (
                <span className="text-[10px] text-gray-400 shrink-0">
                  {formatSheetDBDateToHuman(adminReply.date)}
                </span>
              )}
            </div>
            <p className="text-[12px] sm:text-[13px] text-cyan-100/90 leading-relaxed break-words">
              {adminReply.text}
            </p>
          </div>
        )}
        
        {/* Footer: Verification status */}
        <div className="flex items-center justify-between text-[10px]">
          <div className={`flex items-center gap-1 ${emailStatus.color} font-medium`}>
            {emailStatus.icon}
            <span className="truncate max-w-[160px] sm:max-w-none">{emailStatus.text}</span>
          </div>
          <span className="text-gray-400 italic text-[10px]">
            {contact.message?.length > 100 ? 'Detail' : 'Singkat'}
          </span>
        </div>
      </div>
    </div>
  );
});

ContactCard.displayName = "ContactCard";

const ContactList = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("recent");
  
  const {
    contacts,
    totalContacts,
    loadingContacts,
    refreshLoading,
    error,
    handleRefreshContacts,
  } = useContacts();

  // Optimized memoized contacts filter & sorting: runs priority analysis ONCE per contact
  const displayContacts = useMemo(() => {
    const safeContacts = Array.isArray(contacts) ? contacts : [];
    if (safeContacts.length === 0) return [];

    // Pre-calculate once per contact
    const enriched = safeContacts.map(contact => {
      const analysis = analyzePriority(contact.message, contact.email);
      const emailStatus = getEmailVerification(contact.email);
      const time = parseTimestamp(contact);
      return {
        ...contact,
        _time: time,
        _score: analysis.score,
        analysis,
        emailStatus
      };
    });

    if (activeTab === "recent") {
      return [...enriched].sort((a, b) => b._time - a._time).slice(0, 5);
    }
    if (activeTab === "priority") {
      return enriched
        .filter(c => c.analysis.level === 'high')
        .sort((a, b) => (b._score !== a._score ? b._score - a._score : b._time - a._time))
        .slice(0, 5);
    }
    return enriched.slice(0, 5);
  }, [contacts, activeTab]);

  const displayedCount = Array.isArray(contacts) ? contacts.length : 0;
  const totalCount = totalContacts || 0;

  return (
    <div className="space-y-4 sm:space-y-5 w-full">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-1 gap-3">
        <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
          <div className="relative flex-shrink-0">
            <div className="p-2.5 bg-[#131c31] border border-white/10 rounded-xl">
              <Inbox className="text-cyan-400" size={20} aria-hidden="true" />
            </div>
          </div>
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
              Pesan Terbaru
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 truncate">
              5 pesan masuk terakhir
            </p>
          </div>
        </div>
        
        <button
          type="button"
          onClick={handleRefreshContacts}
          disabled={refreshLoading}
          className="min-h-[44px] min-w-[44px] p-2.5 bg-[#131c31] border border-white/10 rounded-xl hover:border-cyan-400/40 transition-colors disabled:opacity-50 flex-shrink-0 inline-flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          title="Refresh pesan"
          aria-label="Refresh pesan masuk"
        >
          <RefreshCw 
            size={16} 
            className={`text-cyan-400 ${refreshLoading ? 'animate-spin' : ''}`} 
            aria-hidden="true"
          />
        </button>
      </div>

      <div 
        className="bg-[#131c31] border border-white/10 rounded-2xl p-4 sm:p-5 max-h-[640px] overflow-hidden flex flex-col"
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 mb-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              {[
                { id: "all", label: "Semua" },
                { id: "recent", label: "Terbaru" },
                { id: "priority", label: "Prioritas" }
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                    activeTab === tab.id
                      ? "bg-cyan-500 text-slate-950 font-semibold"
                      : "bg-[#0f172a] text-slate-300 hover:text-white border border-white/10"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
              
              <div className="relative ml-auto sm:ml-1">
                <button
                  type="button"
                  onClick={() => navigate("/Live-Discussion")}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/5 hover:bg-cyan-500/15 text-cyan-300 border border-white/10 hover:border-cyan-400/40 transition-colors flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  <MessageSquare size={13} aria-hidden="true" />
                  <span>Room Chat</span>
                </button>
              </div>
            </div>
          </div>
          <div className="text-right flex-shrink-0 self-end sm:self-center">
            <div className="text-base sm:text-lg font-bold text-cyan-400 leading-tight">
              {displayContacts.length}
            </div>
            <div className="text-[11px] text-slate-400">
              dari {totalCount} Pesan
            </div>
          </div>
        </div>

        <div className="space-y-2.5 sm:space-y-3 flex-1 overflow-y-auto pr-1.5 sm:pr-2.5 custom-scrollbar">
          {loadingContacts ? (
            <div className="flex flex-col items-center justify-center h-44 space-y-3">
              <Loader2 className="text-cyan-400 animate-spin" size={32} />
              <div className="text-center">
                <p className="text-gray-300 font-medium text-xs sm:text-sm">Memuat Pesan</p>
                <p className="text-[11px] text-gray-500 mt-0.5">Menyiapkan kotak masuk...</p>
              </div>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center h-44 space-y-3">
              <AlertCircle className="text-red-400" size={32} />
              <div className="text-center">
                <p className="text-red-400 font-medium text-xs sm:text-sm">Gagal Memuat Pesan</p>
                <p className="text-[11px] text-gray-400 mt-1 max-w-xs">{error}</p>
                <button
                  onClick={handleRefreshContacts}
                  className="mt-3 px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white text-xs rounded-lg transition-colors flex items-center gap-1.5 mx-auto active:scale-95"
                >
                  <RefreshCw size={12} />
                  Coba Lagi
                </button>
              </div>
            </div>
          ) : displayContacts.length > 0 ? (
            displayContacts.map((contact, idx) => (
              <ContactCard key={contact.id || `contact-${idx}`} contact={contact} />
            ))
          ) : (
            <div className="text-center py-10 sm:py-12 text-gray-400 px-2">
              <Inbox size={44} className="mx-auto mb-3 opacity-30" />
              <p className="text-base sm:text-lg font-medium mb-1.5 text-gray-300">Kotak Masuk Kosong</p>
              <p className="text-xs text-gray-400 max-w-sm mx-auto">
                {displayedCount === 0 && totalCount === 0
                  ? "Belum ada pesan yang diterima. Jadilah yang pertama mengirim pesan!"
                  : "Tidak ada pesan yang sesuai dengan filter ini."}
              </p>
            </div>
          )}
        </div>

        {/* Footer info */}
        <div className="pt-3 sm:pt-4 mt-3 sm:mt-4 border-t border-white/10">
          <div className="flex items-center justify-between text-[11px] text-slate-400 flex-wrap gap-2">
            <p>
              Menampilkan <span className="font-semibold text-cyan-400">{displayContacts.length}</span> dari{' '}
              <span className="font-semibold text-slate-200">{displayedCount}</span> pesan valid
            </p>
            <div className="flex items-center gap-1.5 text-emerald-400">
              <div className="w-1.5 h-1.5 bg-emerald-400 rounded-full" />
              <span>Sinkronisasi aktif</span>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: rgba(0, 0, 0, 0.1);
          border-radius: 8px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(6, 182, 212, 0.4);
          border-radius: 8px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(6, 182, 212, 0.6);
        }
      `}</style>
    </div>
  );
};

export default memo(ContactList);
