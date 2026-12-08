import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { 
  Rocket, 
  Calendar, 
  Users, 
  Cpu, 
  TrendingUp,
  Layers,
  ChevronRight,
  ExternalLink,
  Clock,
  Tag,
  Zap,
  Package,
  AlertCircle,
  CheckCircle,
  XCircle,
  Clock4,
  Flame
} from "lucide-react";
import docsData from "../../../data/helpbutton/docs/docsSections.json";
import { 
  getLatestVersionInfo
} from "../docs/lib/versionUtils";

import plannedVersions from "../../../data/helpbutton/docs/plannedVersions.json";
import HelpSubNav from "../HelpSubNav";
import SEO from "../../SEO";
const PLANNED_VERSIONS = plannedVersions;

export default function HelpVersionInfo() {
  const [activeTab, setActiveTab] = useState("all");
  const [versions, setVersions] = useState([]);
  
  // Ambil data dari JSON dan utils
  const latest = getLatestVersionInfo(docsData);
  
  // Ekstrak semua versi unik dari data
  useEffect(() => {
    const extractVersions = () => {
      const versionMap = new Map();
      // Normalisasi versi terbaru untuk perbandingan (selalu dengan leading 'v')
      const latestNormalized = latest?.versiWebsite ? (latest.versiWebsite.startsWith('v') ? latest.versiWebsite : `v${latest.versiWebsite}`) : 'v0.0.0';
      
      // Tambahkan versi dari dokumen
      docsData.forEach(doc => {
        if (doc.version) {
          // Normalisasi ke format 'vX.Y.Z'
          const normVersion = doc.version.startsWith('v') ? doc.version : `v${doc.version}`;
          if (!versionMap.has(normVersion)) {
            // Bangun slug: tambahkan suffix versi ke slug dokumen kecuali jika
            // versi tersebut adalah versi terbaru (jangan ubah route terbaru)
            const baseSlug = doc.slug || (doc.title ? doc.title.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-') : normVersion.toLowerCase().replace(/\./g, '-'));
            const isLatest = normVersion === latestNormalized;
            const versionSuffix = doc.version && doc.version.toString().startsWith('v') ? doc.version : `v${doc.version}`;
            // Gunakan slug dengan suffix versi untuk semua versi agar routing konsisten
            // (menghindari kasus detail gagal karena slug "bersih" untuk release terbaru)
            const slugValue = `${baseSlug}-${versionSuffix}`;

            // Last updated fallback: doc.lastUpdated -> versionHistory[0].date -> latest.lastUpdated
            const lastUpdated = doc.lastUpdated || doc.versionHistory?.[0]?.date || latest.lastUpdated || 'Belum ada data';

            versionMap.set(normVersion, {
              version: normVersion,
              versionCode: doc.versionCode,
              versionType: doc.versionType,
              releaseChannel: doc.releaseChannel,
              lastUpdated,
              title: doc.title,
              slug: slugValue,
              isLatest,
              author: doc.author,
              status: doc.versionHistory?.[0]?.status || "CURRENT",
              breakingChanges: doc.versionHistory?.[0]?.breakingChanges || false,
              migrationRequired: doc.versionHistory?.[0]?.migrationRequired || false,
              estimatedReadTime: doc.estimatedReadTime,
              tags: doc.tags || [],
              content: doc.content,
              changelog: doc.changelog || [],
              changelogSummary: doc.changelog?.[0]?.changes || '',
              changelogCount: doc.changelog?.length || 0,
              versionHistory: doc.versionHistory || [],
              visual: doc.visual || {},
              visualSummary: doc.visual?.summary || '',
              compatibility: doc.compatibility || {},
              relatedDocs: doc.relatedDocs || [],
              resources: doc.resources || [],
              docsReadTime: doc.estimatedReadTime || ''
            });
          }
        }
      });
      
      // Tambahkan versi planned
      PLANNED_VERSIONS.forEach(planned => {
        // Pastikan versi planned disimpan konsisten (norm dengan leading 'v')
        const normPlannedVersion = planned.version.startsWith('v') ? planned.version : `v${planned.version}`;
        const vDash = normPlannedVersion.toLowerCase().replace(/\./g, '-').replace(/^v/, 'v');
        const comingSlug = `comingsoon-${vDash}`;
        const plannedLastUpdated = planned.date || 'Coming Soon — Akan segera dirilis dan digunakan oleh semua orang';

        versionMap.set(normPlannedVersion, {
          ...planned,
          version: normPlannedVersion,
          versionCode: "build-planned",
          releaseChannel: "Roadmap",
          versionType: planned.type.toLowerCase(),
          lastUpdated: plannedLastUpdated,
          slug: comingSlug,
          author: planned.author || 'Tim Produk',
          changelog: [],
          versionHistory: [],
          visual: {
            summary: planned.description,
            badge: "PLANNED",
            color: planned.iconColor
          }
        });
      });
      
      // Sortir versi (terbaru ke terlama)
      return Array.from(versionMap.values()).sort((a, b) => {
        const parseVersion = (v) => {
          const match = v.version.match(/v?(\d+)\.(\d+)\.(\d+)/);
          return match ? [parseInt(match[1]), parseInt(match[2]), parseInt(match[3])] : [0, 0, 0];
        };
        
        const aVer = parseVersion(a);
        const bVer = parseVersion(b);
        
        for (let i = 0; i < 3; i++) {
          if (aVer[i] !== bVer[i]) {
            return bVer[i] - aVer[i]; // Descending
          }
        }
        return 0;
      });
    };
    
    setVersions(extractVersions());
  }, [latest.versiWebsite, latest.lastUpdated]);

  // Filter versi berdasarkan tab aktif
  const filteredVersions = versions.filter(ver => {
    switch (activeTab) {
      case "current":
        return ver.status === "CURRENT" || ver.releaseChannel === "Production";
      case "planned":
        return ver.status === "PLANNED";
      case "major":
        return ver.versionType === "major";
      case "stable":
        return ver.versionType === "stable";
      case "breaking":
        return ver.breakingChanges === true;
      default:
        return true;
    }
  });

  // Helper untuk mendapatkan warna berdasarkan status
  const getStatusColor = (status) => {
    switch (status) {
      case "CURRENT":
        return "bg-green-500/20 text-green-400 border-green-500/30";
      case "SUPPORTED":
        return "bg-blue-500/20 text-blue-400 border-blue-500/30";
      case "PLANNED":
        return "bg-purple-500/20 text-purple-400 border-purple-500/30";
      case "DEPRECATED":
        return "bg-yellow-500/20 text-yellow-400 border-yellow-500/30";
      case "ARCHIVED":
        return "bg-gray-500/20 text-gray-400 border-gray-500/30";
      default:
        return "bg-gray-500/20 text-gray-400 border-gray-500/30";
    }
  };

  // Helper untuk mendapatkan warna berdasarkan tipe versi
  const getTypeColor = (type) => {
    switch (type) {
      case "major":
        return "bg-red-500/20 text-red-400";
      case "stable":
        return "bg-green-500/20 text-green-400";
      case "minor":
        return "bg-blue-500/20 text-blue-400";
      default:
        return "bg-gray-500/20 text-gray-400";
    }
  };

  // Helper untuk label tambahan
  const getExtraLabels = (version) => {
    const labels = [];
    // Coming Soon
    if (version.status === "PLANNED") {
      labels.push({ text: "Coming Soon", color: "bg-gradient-to-r from-purple-500 to-purple-600 text-white" });
    }
    // Baru (new) jika versi adalah yang terbaru
    const latestNorm = latest?.versiWebsite ? (latest.versiWebsite.startsWith('v') ? latest.versiWebsite : `v${latest.versiWebsite}`) : null;
    if (latestNorm && version.version === latestNorm) {
      labels.push({ text: "Baru", color: "bg-gradient-to-r from-green-500 to-green-600 text-white" });
    }
    // Last Update
    if (version.lastUpdated === latest.lastUpdated && version.version !== latestNorm) {
      labels.push({ text: "Last Update", color: "bg-gradient-to-r from-blue-500 to-blue-600 text-white" });
    }
    // Peluncuran pertama
    if (version.version === "v1.0.0") {
      labels.push({ text: "Peluncuran Pertama", color: "bg-gradient-to-r from-yellow-500 to-yellow-600 text-white" });
    }
    return labels;
  };

  // Colorful tag palette
  const tagColors = [
    "bg-pink-500/30 text-pink-400",
    "bg-blue-500/30 text-blue-400",
    "bg-green-500/30 text-green-400",
    "bg-yellow-500/30 text-yellow-400",
    "bg-purple-500/30 text-purple-400",
    "bg-cyan-500/30 text-cyan-400",
    "bg-orange-500/30 text-orange-400",
    "bg-red-500/30 text-red-400",
    "bg-teal-500/30 text-teal-400",
    "bg-indigo-500/30 text-indigo-400"
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-[var(--color-gray-900)] via-[#0f1d32] to-[var(--color-gray-900)] text-white p-4 md:p-6 relative overflow-hidden">
      <SEO
        title="Riwayat Versi Website"
        description="Catatan rilis, changelog, pembaruan fitur, dan roadmap pengembangan website portofolio Syaiful Mukmin."
        keywords="Changelog, Versi Website, Release History, Syaiful Mukmin"
        canonicalPath="/help/version"
      />
      {/* Header */}
      <div className="max-w-7xl mx-auto mb-8">
        <HelpSubNav active="version" />
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-6 gap-4">
          <div>
            <h1 className="text-3xl md:text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-blue-400 to-purple-400 mb-2">
              Website Versions & Release History
            </h1>
            <p className="text-gray-400">
              Track all versions of your portfolio website, from current releases to upcoming features
            </p>
          </div>
          <div className="flex items-center gap-3 w-full md:w-auto">
            <div className="w-full md:w-auto p-3 bg-slate-900/80 backdrop-blur-xl rounded-2xl border border-white/10">
              <div className="flex items-center gap-2">
                <Rocket className="text-cyan-400" size={20} />
                <div>
                  <p className="text-xs text-gray-400">Latest Version</p>
                  <p className="text-lg font-bold text-white">{latest.versiWebsite}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="bg-slate-900/80 backdrop-blur-xl rounded-2xl p-6 border border-white/10 hover:border-cyan-500/30 transition-all">
            <div className="flex items-center justify-between mb-4">
              <Package className="text-cyan-400" size={24} />
              <span className="text-xs px-3 py-1 bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 rounded-full">
                {versions.length} Total
              </span>
            </div>
            <h3 className="text-2xl font-bold text-white mb-1">{versions.length}</h3>
            <p className="text-gray-400 text-sm">Total Versions</p>
          </div>

          <div className="bg-slate-900/80 backdrop-blur-xl rounded-2xl p-6 border border-white/10 hover:border-green-500/30 transition-all">
            <div className="flex items-center justify-between mb-4">
              <Zap className="text-green-400" size={24} />
              <span className="text-xs px-3 py-1 bg-green-500/20 text-green-400 border border-green-500/30 rounded-full">
                Current
              </span>
            </div>
            <h3 className="text-2xl font-bold text-white mb-1">
              {versions.filter(v => v.status === "CURRENT").length}
            </h3>
            <p className="text-gray-400 text-sm">Active Versions</p>
          </div>

          <div className="bg-slate-900/80 backdrop-blur-xl rounded-2xl p-6 border border-white/10 hover:border-purple-500/30 transition-all">
            <div className="flex items-center justify-between mb-4">
              <Clock4 className="text-purple-400" size={24} />
              <span className="text-xs px-3 py-1 bg-purple-500/20 text-purple-400 border border-purple-500/30 rounded-full">
                Upcoming
              </span>
            </div>
            <h3 className="text-2xl font-bold text-white mb-1">
              {versions.filter(v => v.status === "PLANNED").length}
            </h3>
            <p className="text-gray-400 text-sm">Planned Releases</p>
          </div>

          <div className="bg-slate-900/80 backdrop-blur-xl rounded-2xl p-6 border border-white/10 hover:border-red-500/30 transition-all">
            <div className="flex items-center justify-between mb-4">
              <Flame className="text-red-400" size={24} />
              <span className="text-xs px-3 py-1 bg-red-500/20 text-red-400 border border-red-500/30 rounded-full">
                Breaking
              </span>
            </div>
            <h3 className="text-2xl font-bold text-white mb-1">
              {versions.filter(v => v.breakingChanges).length}
            </h3>
            <p className="text-gray-400 text-sm">Breaking Changes</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 mb-6">
          <button
            onClick={() => setActiveTab("all")}
            className={`px-4 py-2 rounded-xl transition-all ${activeTab === "all" 
              ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/25" 
              : "bg-slate-800/80 border border-white/10 text-gray-300 hover:text-white hover:border-cyan-500/30 w-full sm:w-auto"}`}
          >
            All Versions
          </button>
          <button
            onClick={() => setActiveTab("current")}
            className={`px-4 py-2 rounded-xl transition-all ${activeTab === "current" 
              ? "bg-gradient-to-r from-green-500 to-green-600 text-white shadow-lg shadow-green-500/25" 
              : "bg-slate-800/80 border border-white/10 text-gray-300 hover:text-white hover:border-green-500/30 w-full sm:w-auto"}`}
          >
            Current
          </button>
          <button
            onClick={() => setActiveTab("planned")}
            className={`px-4 py-2 rounded-xl transition-all ${activeTab === "planned" 
              ? "bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg shadow-blue-500/25" 
              : "bg-slate-800/80 border border-white/10 text-gray-300 hover:text-white hover:border-blue-500/30 w-full sm:w-auto"}`}
          >
            Planned
          </button>
          <button
            onClick={() => setActiveTab("major")}
            className={`px-4 py-2 rounded-xl transition-all ${activeTab === "major" 
              ? "bg-gradient-to-r from-red-500 to-red-600 text-white shadow-lg shadow-red-500/25" 
              : "bg-slate-800/80 border border-white/10 text-gray-300 hover:text-white hover:border-red-500/30 w-full sm:w-auto"}`}
          >
            Major
          </button>
          <button
              onClick={() => setActiveTab("breaking")}
              className={`px-4 py-2 rounded-xl transition-all ${activeTab === "breaking" 
                ? "bg-gradient-to-r from-orange-500 to-orange-600 text-white shadow-lg shadow-orange-500/25" 
                : "bg-slate-800/80 border border-white/10 text-gray-300 hover:text-white hover:border-orange-500/30 w-full sm:w-auto"}`}
            >
              Breaking Changes
            </button>
        </div>

        {/* Versions List */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filteredVersions.map((version, index) => (
            <Link
              key={index}
              to={`/help/version/${version.slug}`}
              className="group block"
            >
              <div className="bg-slate-900/70 backdrop-blur-xl rounded-2xl p-4 sm:p-6 border border-white/10 hover:border-cyan-500/40 hover:shadow-lg hover:shadow-cyan-500/10 transition-all duration-300 hover:scale-[1.01]">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <div className="flex items-center gap-3 mb-2 flex-wrap">
                      <h3 className="text-xl font-bold text-white group-hover:text-cyan-300 transition-colors">
                        {version.version}
                      </h3>
                      <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(version.status)}`}>
                        {version.status}
                      </span>
                      <span className={`px-3 py-1 rounded-full text-xs font-medium ${getTypeColor(version.versionType)}`}>
                        {version.versionType}
                      </span>
                      {/* Extra labels */}
                      {getExtraLabels(version).map((label, i) => (
                        <span key={i} className={`px-3 py-1 rounded-full text-xs font-medium ml-1 ${label.color}`}>{label.text}</span>
                      ))}
                    </div>
                    <p className="text-gray-300 mb-1">{version.title || version.description}</p>
                    <p className="text-sm text-gray-400">{version.versionCode}</p>
                  </div>
                  <ChevronRight className="text-gray-400 group-hover:text-cyan-400 transition-colors" size={20} />
                </div>

                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mt-4 pt-4 border-t border-white/10 gap-3">
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                      <Calendar className="text-gray-400" size={16} />
                      <span className="text-sm text-gray-400">{version.lastUpdated}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Users className="text-gray-400" size={16} />
                      <span className="text-sm text-gray-400">{version.author}</span>
                    </div>
                  </div>

                  {version.breakingChanges && (
                    <div className="flex items-center gap-2">
                      <AlertCircle className="text-red-400" size={16} />
                      <span className="text-sm text-red-400">Breaking Changes</span>
                    </div>
                  )}

                  {version.migrationRequired && (
                    <div className="flex items-center gap-2">
                      <XCircle className="text-yellow-400" size={16} />
                      <span className="text-sm text-yellow-400">Migration Required</span>
                    </div>
                  )}
                </div>

                {/* Tags - colorful */}
                {version.tags && version.tags.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-4">
                    {version.tags.slice(0, 3).map((tag, tagIndex) => (
                      <span 
                        key={tagIndex}
                        className={`px-3 py-1 rounded-full text-xs font-semibold ${tagColors[tagIndex % tagColors.length]} select-none`}
                      >
                        {tag}
                      </span>
                    ))}
                    {version.tags.length > 3 && (
                      <span className="px-3 py-1 bg-white/10 text-gray-300 rounded-full text-xs">
                        +{version.tags.length - 3} more
                      </span>
                    )}
                  </div>
                )}
              </div>
            </Link>
          ))}
        </div>

        {/* Empty State */}
        {filteredVersions.length === 0 && (
          <div className="text-center py-12">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-white/5 border border-white/10 mb-4">
              <Package className="text-gray-400" size={32} />
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">
              No versions found
            </h3>
            <p className="text-gray-400 max-w-md mx-auto">
              No versions match your current filter. Try selecting a different category.
            </p>
          </div>
        )}

        {/* Footer Info */}
        <div className="mt-8 p-6 bg-slate-900/80 backdrop-blur-xl rounded-2xl border border-white/10">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-lg font-semibold text-white mb-2">Version Information</h4>
              <p className="text-gray-400 text-sm">
                All website versions follow semantic versioning. Click on any version to view detailed release notes, 
                changelog, migration guides, and compatibility information.
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-400 mb-1">Last Updated</p>
              <p className="text-lg font-bold text-white">{latest.lastUpdated}</p>
              <p className="text-xs text-gray-400 mt-1">by {latest.author}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}