import React, { useState, useEffect, useCallback } from 'react';
import {
  BarChart3,
  Eye,
  Users,
  Clock,
  TrendingUp,
  Smartphone,
  Monitor,
  Tablet,
  Globe,
  RefreshCw,
  Heart,
  Share2
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid
} from 'recharts';
import { getBlogAnalyticsSummary } from '../../services/blogAnalyticsService';

const DEVICE_COLORS = ['#06b6d4', '#3b82f6', '#8b5cf6'];

export default function AnalyticsTab({ posts = [] }) {
  const [summary, setSummary] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadAnalytics = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await getBlogAnalyticsSummary(posts);
      setSummary(data);
    } finally {
      setIsLoading(false);
    }
  }, [posts]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const formatDuration = (sec) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return mins > 0 ? `${mins}m ${rem}d` : `${rem}d`;
  };

  if (isLoading || !summary) {
    return (
      <div className="py-20 flex flex-col items-center justify-center gap-3">
        <div className="w-8 h-8 border-4 border-cyan-500/30 border-t-cyan-400 rounded-full animate-spin" />
        <p className="text-xs font-mono text-gray-400">Menghitung Analitik Trafik...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/60 border border-white/10 rounded-2xl p-5">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-cyan-400" />
            Analitik Trafik & Performa Pembaca
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            {summary.hasTrackedEvents
              ? `Menampilkan ${summary.trackedEventsCount} event kunjungan terekam secara real-time.`
              : 'Belum ada event kunjungan terekam. Grafik perangkat, referrer, dan tren harian akan terisi otomatis saat artikel dibuka pembaca.'}
          </p>
        </div>
        <button
          onClick={loadAnalytics}
          className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-200 flex items-center gap-2 self-start cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5 text-cyan-400" />
          Muat Ulang Analitik
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-slate-900/60 border border-white/10">
          <div className="flex items-center justify-between text-gray-400 text-xs mb-2">
            <span>Total Tayangan</span>
            <Eye className="w-4 h-4 text-cyan-400" />
          </div>
          <p className="text-2xl font-bold text-white">{summary.totalViews.toLocaleString('id-ID')}</p>
          <p className="text-[11px] text-cyan-400 mt-1">Akumulasi pembaca artikel</p>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900/60 border border-white/10">
          <div className="flex items-center justify-between text-gray-400 text-xs mb-2">
            <span>Pengunjung Unik</span>
            <Users className="w-4 h-4 text-blue-400" />
          </div>
          <p className="text-2xl font-bold text-white">{summary.uniqueVisitorsCount.toLocaleString('id-ID')}</p>
          <p className="text-[11px] text-gray-400 mt-1">Berdasarkan device ID unik</p>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900/60 border border-white/10">
          <div className="flex items-center justify-between text-gray-400 text-xs mb-2">
            <span>Rata-rata Durasi Baca</span>
            <Clock className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-bold text-white">{formatDuration(summary.avgReadSeconds)}</p>
          <p className="text-[11px] text-emerald-400 mt-1">Waktu keterlibatan per sesi</p>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900/60 border border-white/10">
          <div className="flex items-center justify-between text-gray-400 text-xs mb-2">
            <span>Engagement Rate</span>
            <TrendingUp className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-bold text-white">{summary.engagementRate}%</p>
          <p className="text-[11px] text-gray-400 mt-1">
            {summary.totalLikes} suka &bull; {summary.totalShares} bagikan
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Daily Trend Area Chart */}
        <div className="lg:col-span-2 p-5 rounded-2xl bg-slate-900/60 border border-white/10">
          <h3 className="text-sm font-semibold text-white mb-4">Tren Kunjungan 7 Hari Terakhir</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={summary.dailyTrend}>
                <defs>
                  <linearGradient id="analyticsViews" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '12px', fontSize: '12px' }}
                />
                <Area type="monotone" dataKey="views" name="Kunjungan" stroke="#06b6d4" fill="url(#analyticsViews)" strokeWidth={2} />
                <Area type="monotone" dataKey="interactions" name="Interaksi" stroke="#8b5cf6" fill="transparent" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Device Breakdown Pie Chart */}
        <div className="p-5 rounded-2xl bg-slate-900/60 border border-white/10">
          <h3 className="text-sm font-semibold text-white mb-4">Distribusi Perangkat</h3>
          <div className="h-48">
            {summary.deviceBreakdown.length === 0 ? (
              <div className="h-full flex items-center justify-center text-center text-xs text-gray-500 px-4">
                Belum ada data perangkat tersimpan.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={summary.deviceBreakdown}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={70}
                    paddingAngle={4}
                  >
                    {summary.deviceBreakdown.map((_, idx) => (
                      <Cell key={idx} fill={DEVICE_COLORS[idx % DEVICE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '12px', fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="space-y-2 mt-2">
            {summary.deviceBreakdown.map((d, idx) => {
              const Icon = d.name === 'Mobile' ? Smartphone : d.name === 'Tablet' ? Tablet : Monitor;
              return (
                <div key={d.name} className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 text-gray-300">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: DEVICE_COLORS[idx % DEVICE_COLORS.length] }} />
                    <Icon className="w-3.5 h-3.5 text-gray-400" />
                    {d.name}
                  </span>
                  <span className="font-mono text-white">{d.value}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Referrer & Top Posts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Referrers */}
        <div className="p-5 rounded-2xl bg-slate-900/60 border border-white/10">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2 mb-4">
            <Globe className="w-4 h-4 text-cyan-400" />
            Sumber Trafik (Referrer)
          </h3>
          <div className="h-56">
            {summary.referrerBreakdown.length === 0 ? (
              <div className="h-full flex items-center justify-center text-center text-xs text-gray-500 px-4">
                Belum ada data sumber trafik tersimpan.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.referrerBreakdown} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis type="number" stroke="#64748b" fontSize={11} />
                  <YAxis dataKey="name" type="category" stroke="#94a3b8" fontSize={11} width={105} />
                  <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '12px', fontSize: '12px' }} />
                  <Bar dataKey="visits" name="Kunjungan" fill="#3b82f6" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Top Performing Articles */}
        <div className="p-5 rounded-2xl bg-slate-900/60 border border-white/10">
          <h3 className="text-sm font-semibold text-white mb-4">Artikel Paling Populer</h3>
          <div className="space-y-3">
            {summary.topPosts.map((p, idx) => (
              <div key={p.id || p.slug} className="p-3 rounded-xl bg-white/[0.03] border border-white/5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-6 h-6 rounded-lg bg-cyan-500/15 text-cyan-300 font-mono text-xs flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-white truncate">{p.title}</p>
                    <p className="text-[11px] text-gray-400">{p.category} &bull; Eng: {p.engagement}%</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-gray-300 font-mono shrink-0">
                  <span className="flex items-center gap-1"><Eye className="w-3 h-3 text-cyan-400" /> {p.views}</span>
                  <span className="flex items-center gap-1"><Heart className="w-3 h-3 text-pink-400" /> {p.likes}</span>
                  <span className="flex items-center gap-1"><Share2 className="w-3 h-3 text-blue-400" /> {p.shares}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
