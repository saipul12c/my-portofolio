import React, { useState, useEffect, useMemo } from 'react';
import {
  Mail,
  Users,
  Send,
  Rss,
  FileCode2,
  Plus,
  Trash2,
  Download,
  Copy,
  Check,
  Search,
  CheckCircle2,
  XCircle
} from 'lucide-react';
import {
  getSubscribers,
  addSubscriber,
  toggleSubscriberStatus,
  deleteSubscriber,
  exportSubscribersCSV,
  getCampaigns,
  sendNewsletterCampaign,
  isNewsletterEmailConfigured,
  generateBlogRssXml,
  generateBlogSitemapXml
} from '../../services/blogNewsletterService';

export default function NewsletterTab({ posts = [], setToast }) {
  const [subTab, setSubTab] = useState('subscribers'); // 'subscribers' | 'broadcast' | 'feeds'
  const [subscribers, setSubscribers] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');

  // Add subscriber form
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');

  // Campaign form
  const [subject, setSubject] = useState('');
  const [previewText, setPreviewText] = useState('');
  const [content, setContent] = useState('');
  const [sendEmail, setSendEmail] = useState(isNewsletterEmailConfigured());
  const emailConfigured = isNewsletterEmailConfigured();

  // Feed copy state
  const [copiedFeed, setCopiedFeed] = useState(null);

  const loadData = async () => {
    const [subs, camps] = await Promise.all([getSubscribers(), getCampaigns()]);
    setSubscribers(subs);
    setCampaigns(camps);
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredSubscribers = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    if (!q) return subscribers;
    return subscribers.filter(
      s => s.email?.toLowerCase().includes(q) || s.name?.toLowerCase().includes(q)
    );
  }, [subscribers, searchTerm]);

  const activeCount = useMemo(
    () => subscribers.filter(s => s.status === 'active').length,
    [subscribers]
  );

  const rssXml = useMemo(() => generateBlogRssXml(posts), [posts]);
  const sitemapXml = useMemo(() => generateBlogSitemapXml(posts), [posts]);

  const handleAddSubscriber = async (e) => {
    e.preventDefault();
    try {
      await addSubscriber({ email: newEmail, name: newName, source: 'admin_manual' });
      setNewName('');
      setNewEmail('');
      await loadData();
      setToast?.({ type: 'success', message: 'Subscriber baru berhasil ditambahkan!' });
    } catch (err) {
      setToast?.({ type: 'error', message: err.message });
    }
  };

  const handleToggleSub = async (id) => {
    await toggleSubscriberStatus(id);
    await loadData();
    setToast?.({ type: 'success', message: 'Status subscriber diperbarui.' });
  };

  const handleDeleteSub = async (id) => {
    await deleteSubscriber(id);
    await loadData();
    setToast?.({ type: 'success', message: 'Subscriber dihapus.' });
  };

  const handleSendCampaign = async (e) => {
    e.preventDefault();
    try {
      const camp = await sendNewsletterCampaign({ subject, previewText, content, sendToSubscribers: sendEmail });
      setSubject('');
      setPreviewText('');
      setContent('');
      await loadData();

      if (camp.status === 'sent') {
        setToast?.({ type: 'success', message: `Newsletter berhasil dikirim ke ${camp.deliveredCount}/${camp.recipientCount} subscriber.` });
      } else if (camp.status === 'partial' || camp.status === 'failed') {
        setToast?.({ type: 'error', message: `Pengiriman tidak tuntas: ${camp.deliveredCount} terkirim, ${camp.failedCount} gagal.` });
      } else {
        setToast?.({ type: 'success', message: `Kampanye disimpan sebagai antrean (${camp.recipientCount} penerima). Email belum dikirim karena EmailJS belum dikonfigurasi.` });
      }
    } catch (err) {
      setToast?.({ type: 'error', message: err.message });
    }
  };

  const handleInsertDigestTemplate = () => {
    const latest = posts.filter(p => (p.status || 'published') === 'published').slice(0, 3);
    const listText = latest
      .map((p, idx) => `${idx + 1}. ${p.title}\n   Baca: /blog/${p.slug}`)
      .join('\n\n');
    setSubject('Rangkuman Artikel Terbaru Minggu Ini');
    setPreviewText('Jangan lewatkan tulisan pilihan terbaru di blog.');
    setContent(`Halo Pembaca Setia,\n\nBerikut artikel terbaru yang baru saja terbit:\n\n${listText}\n\nSelamat membaca!`);
  };

  const handleCopyXml = (type, xml) => {
    navigator.clipboard.writeText(xml);
    setCopiedFeed(type);
    setTimeout(() => setCopiedFeed(null), 2000);
    setToast?.({ type: 'success', message: `${type.toUpperCase()} XML disalin ke clipboard!` });
  };

  const handleDownloadXml = (filename, xml) => {
    const blob = new Blob([xml], { type: 'application/xml;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-900/60 border border-white/10 rounded-2xl p-4">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setSubTab('subscribers')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
              subTab === 'subscribers' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' : 'text-gray-400 hover:text-white bg-white/5'
            }`}
          >
            <Users className="w-4 h-4" />
            Subscriber ({subscribers.length})
          </button>
          <button
            onClick={() => setSubTab('broadcast')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
              subTab === 'broadcast' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' : 'text-gray-400 hover:text-white bg-white/5'
            }`}
          >
            <Mail className="w-4 h-4" />
            Broadcast Newsletter ({campaigns.length})
          </button>
          <button
            onClick={() => setSubTab('feeds')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
              subTab === 'feeds' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' : 'text-gray-400 hover:text-white bg-white/5'
            }`}
          >
            <Rss className="w-4 h-4" />
            Generator RSS & Sitemap XML
          </button>
        </div>
        <span className="text-xs font-mono text-cyan-400">{activeCount} Subscriber Aktif</span>
      </div>

      {/* 1. SUBSCRIBERS */}
      {subTab === 'subscribers' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleAddSubscriber} className="p-5 rounded-2xl bg-slate-900/60 border border-white/10 space-y-4 h-fit">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-cyan-400" />
              Tambah Subscriber
            </h3>
            <div>
              <label className="block text-[11px] text-gray-400 mb-1">Nama (Opsional)</label>
              <input
                type="text"
                value={newName}
                onChange={e => setNewName(e.target.value)}
                placeholder="Nama pembaca"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white focus:border-cyan-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-gray-400 mb-1">Alamat Email *</label>
              <input
                type="email"
                required
                value={newEmail}
                onChange={e => setNewEmail(e.target.value)}
                placeholder="pembaca@email.com"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white focus:border-cyan-500 outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-xs font-semibold text-white cursor-pointer"
            >
              Simpan Subscriber
            </button>
          </form>

          <div className="lg:col-span-2 p-5 rounded-2xl bg-slate-900/60 border border-white/10 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  placeholder="Cari nama atau email subscriber..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white focus:border-cyan-500 outline-none"
                />
              </div>
              <button
                onClick={() => exportSubscribersCSV(subscribers)}
                className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-200 flex items-center gap-2 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-cyan-400" />
                Ekspor CSV
              </button>
            </div>

            <div className="space-y-2 max-h-96 overflow-y-auto">
              {filteredSubscribers.length === 0 ? (
                <p className="text-xs text-gray-500 py-8 text-center">Belum ada subscriber yang cocok.</p>
              ) : (
                filteredSubscribers.map(sub => (
                  <div key={sub.id} className="p-3 rounded-xl bg-white/[0.03] border border-white/5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">{sub.name || sub.email}</p>
                      <p className="text-[11px] text-gray-400 truncate">{sub.email} &bull; {sub.source}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => handleToggleSub(sub.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 cursor-pointer ${
                          sub.status === 'active'
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : 'bg-gray-500/15 text-gray-400 border border-white/10'
                        }`}
                      >
                        {sub.status === 'active' ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                        {sub.status === 'active' ? 'Aktif' : 'Nonaktif'}
                      </button>
                      <button
                        onClick={() => handleDeleteSub(sub.id)}
                        className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/10 cursor-pointer"
                        title="Hapus subscriber"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. BROADCAST CAMPAIGN */}
      {subTab === 'broadcast' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={handleSendCampaign} className="p-5 rounded-2xl bg-slate-900/60 border border-white/10 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Susun Newsletter</h3>
              <button
                type="button"
                onClick={handleInsertDigestTemplate}
                className="text-[11px] text-cyan-400 hover:text-cyan-300 underline cursor-pointer"
              >
                Isi dari 3 Artikel Terbaru
              </button>
            </div>
            <div>
              <label className="block text-[11px] text-gray-400 mb-1">Subjek Email *</label>
              <input
                type="text"
                required
                value={subject}
                onChange={e => setSubject(e.target.value)}
                placeholder="Contoh: Rangkuman Artikel Pilihan Minggu Ini"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white focus:border-cyan-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-gray-400 mb-1">Teks Pratinjau</label>
              <input
                type="text"
                value={previewText}
                onChange={e => setPreviewText(e.target.value)}
                placeholder="Cuplikan singkat di kotak masuk pembaca"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white focus:border-cyan-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-gray-400 mb-1">Isi Newsletter *</label>
              <textarea
                rows={7}
                required
                value={content}
                onChange={e => setContent(e.target.value)}
                placeholder="Tulis isi newsletter untuk dikirim ke subscriber..."
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white focus:border-cyan-500 outline-none"
              />
            </div>
            <label className={`flex items-start gap-2 text-[11px] rounded-xl border px-3 py-2 cursor-pointer ${
              emailConfigured
                ? 'bg-slate-950 border-white/10 text-gray-300'
                : 'bg-amber-500/5 border-amber-500/20 text-amber-300/80 cursor-not-allowed'
            }`}>
              <input
                type="checkbox"
                checked={sendEmail && emailConfigured}
                disabled={!emailConfigured}
                onChange={e => setSendEmail(e.target.checked)}
                className="mt-0.5 rounded bg-slate-950 border-white/20 text-cyan-500 focus:ring-0"
              />
              <span>
                Kirim email sungguhan ke {activeCount} subscriber aktif via EmailJS.
                {!emailConfigured && ' Belum aktif: lengkapi VITE_EMAILJS_SERVICE_ID, VITE_EMAILJS_NEWSLETTER_TEMPLATE_ID, dan VITE_EMAILJS_PUBLIC_KEY.'}
              </span>
            </label>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-xs font-semibold text-white flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {sendEmail && emailConfigured ? `Kirim Broadcast (${activeCount} Penerima)` : `Simpan Kampanye ke Antrean (${activeCount} Penerima)`}
            </button>
          </form>

          <div className="p-5 rounded-2xl bg-slate-900/60 border border-white/10 space-y-3">
            <h3 className="text-sm font-semibold text-white">Riwayat Kampanye Terkirim</h3>
            {campaigns.length === 0 ? (
              <p className="text-xs text-gray-500 py-8 text-center">Belum ada riwayat broadcast newsletter.</p>
            ) : (
              campaigns.map(c => (
                <div key={c.id} className="p-3.5 rounded-xl bg-white/[0.03] border border-white/5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-white">{c.subject}</p>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] border ${
                      c.status === 'sent'
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/20'
                        : c.status === 'partial'
                          ? 'bg-amber-500/15 text-amber-300 border-amber-500/20'
                          : c.status === 'failed'
                            ? 'bg-red-500/15 text-red-300 border-red-500/20'
                            : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/20'
                    }`}>
                      {c.status === 'sent' ? 'Terkirim' : c.status === 'partial' ? 'Sebagian' : c.status === 'failed' ? 'Gagal' : 'Antrean'}
                      {' • '}{c.deliveredCount ?? 0}/{c.recipientCount} terkirim
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-400 line-clamp-2">{c.content}</p>
                  <p className="text-[10px] text-gray-500 font-mono">
                    {new Date(c.sentAt).toLocaleString('id-ID')}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 3. RSS & SITEMAP XML */}
      {subTab === 'feeds' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-5 rounded-2xl bg-slate-900/60 border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Rss className="w-4 h-4 text-orange-400" />
                RSS 2.0 Feed (rss.xml)
              </h3>
              <div className="flex gap-2">
                <button
                  onClick={() => handleCopyXml('rss', rssXml)}
                  className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] text-gray-200 flex items-center gap-1 cursor-pointer"
                >
                  {copiedFeed === 'rss' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  Salin
                </button>
                <button
                  onClick={() => handleDownloadXml('rss.xml', rssXml)}
                  className="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-300 text-[11px] flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh
                </button>
              </div>
            </div>
            <pre className="p-3 rounded-xl bg-slate-950 border border-white/10 text-[11px] font-mono text-gray-300 max-h-80 overflow-auto whitespace-pre-wrap">
              {rssXml}
            </pre>
          </div>

          <div className="p-5 rounded-2xl bg-slate-900/60 border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <FileCode2 className="w-4 h-4 text-cyan-400" />
                Sitemap Blog (sitemap-blog.xml)
              </h3>
              <div className="flex gap-2">
                <button
                  onClick={() => handleCopyXml('sitemap', sitemapXml)}
                  className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] text-gray-200 flex items-center gap-1 cursor-pointer"
                >
                  {copiedFeed === 'sitemap' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  Salin
                </button>
                <button
                  onClick={() => handleDownloadXml('sitemap-blog.xml', sitemapXml)}
                  className="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-300 text-[11px] flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh
                </button>
              </div>
            </div>
            <pre className="p-3 rounded-xl bg-slate-950 border border-white/10 text-[11px] font-mono text-gray-300 max-h-80 overflow-auto whitespace-pre-wrap">
              {sitemapXml}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
