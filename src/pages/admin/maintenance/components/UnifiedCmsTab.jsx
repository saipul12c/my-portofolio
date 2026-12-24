import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  MessageSquare,
  Mail,
  Users,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { fetchUnifiedCmsCounts } from '../../../../services/maintenanceEnterpriseService';

export default function UnifiedCmsTab({ onNavigateTab }) {
  const [counts, setCounts] = useState({
    contacts: null,
    maintenanceLogs: null,
    users: null,
    source: 'local',
  });
  const [loading, setLoading] = useState(true);

  const loadCounts = async () => {
    setLoading(true);
    const data = await fetchUnifiedCmsCounts();
    setCounts(data);
    setLoading(false);
  };

  useEffect(() => {
    loadCounts();
  }, []);

  const modules = [
    {
      id: 'blog',
      title: 'Blog Admin',
      description: 'Kelola artikel, penulis, draft publikasi, dan moderasi komentar blog.',
      to: '/blog-admin',
      icon: FileText,
      statLabel: 'Panel Terpisah',
      statValue: 'Aktif',
    },
    {
      id: 'live',
      title: 'Live Discussion',
      description: 'Moderasi ruang obrolan, status lockdown pesan, dan manajemen peserta.',
      to: '/Live-Discussion/dashboard',
      icon: MessageSquare,
      statLabel: 'Panel Terpisah',
      statValue: 'Aktif',
    },
    {
      id: 'contacts',
      title: 'Kotak Masuk Kontak',
      description: 'Baca dan balas pesan masuk dari pengunjung langsung di dalam konsol ini.',
      actionTab: 'contacts',
      icon: Mail,
      statLabel: 'Total Pesan',
      statValue: counts.contacts !== null ? String(counts.contacts) : '-',
    },
    {
      id: 'users',
      title: 'Akun & Hak Akses',
      description: 'Daftar pengguna terdaftar di Supabase untuk pengaturan bypass dan role tim.',
      actionTab: 'access',
      icon: Users,
      statLabel: 'Total Akun',
      statValue: counts.users !== null ? String(counts.users) : '-',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white">Hub Manajemen Konten Terpadu</h2>
          <p className="text-xs text-gray-400 mt-0.5">
            Akses cepat seluruh modul admin situs dari satu tempat. Ringkasan data ditarik langsung dari API & Supabase.
          </p>
        </div>
        <button
          type="button"
          onClick={loadCounts}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-200 cursor-pointer min-h-[40px]"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          Segarkan Ringkasan
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {modules.map((mod) => {
          const Icon = mod.icon;
          return (
            <div
              key={mod.id}
              className="p-6 rounded-2xl bg-slate-900 border border-white/10 flex flex-col justify-between gap-5"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-xl bg-teal-500/15 text-teal-300">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <h3 className="text-sm font-bold text-white">{mod.title}</h3>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-gray-400">{mod.statLabel}</p>
                    <p className="text-sm font-bold text-teal-300">{mod.statValue}</p>
                  </div>
                </div>
                <p className="text-xs text-gray-400 leading-relaxed">{mod.description}</p>
              </div>

              {mod.to ? (
                <Link
                  to={mod.to}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-white min-h-[40px]"
                >
                  <span>Buka {mod.title}</span>
                  <ExternalLink className="w-3.5 h-3.5 text-gray-400" aria-hidden="true" />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigateTab?.(mod.actionTab)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-500/15 hover:bg-teal-500/25 border border-teal-400/30 text-xs font-semibold text-teal-200 cursor-pointer min-h-[40px]"
                >
                  Kelola di Tab Terkait
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
