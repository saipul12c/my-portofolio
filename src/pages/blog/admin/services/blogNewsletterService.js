/**
 * 📬 blogNewsletterService.js
 * Service manajemen Newsletter/Subscriber, Broadcast Campaign, serta Generator RSS & Sitemap XML.
 */

import { supabase, isSupabaseConfigured } from '../../../../lib/supabaseClient';
import { getAdminSession } from './blogAdminAuth';

const SUBSCRIBERS_KEY = 'blog_newsletter_subscribers';
const CAMPAIGNS_KEY = 'blog_newsletter_campaigns';

const DEFAULT_SUBSCRIBERS = [
  {
    id: 'sub_1',
    email: 'pembaca.setia@example.com',
    name: 'Pembaca Pertama',
    status: 'active',
    source: 'blog_footer',
    subscribedAt: '2026-02-20T09:00:00Z'
  }
];

export const getSubscribers = async () => {
  let localList = [];
  try {
    const raw = localStorage.getItem(SUBSCRIBERS_KEY);
    localList = raw ? JSON.parse(raw) : DEFAULT_SUBSCRIBERS;
  } catch {
    localList = DEFAULT_SUBSCRIBERS;
  }

  if (isSupabaseConfigured && supabase && getAdminSession()?.authMode === 'supabase') {
    try {
      const { data, error } = await supabase
        .from('blog_subscribers')
        .select('*')
        .order('subscribed_at', { ascending: false });
      if (!error && Array.isArray(data) && data.length > 0) {
        const mapped = data.map(s => ({
          id: s.id,
          email: s.email,
          name: s.name || '',
          status: s.status || 'active',
          source: s.source || 'web',
          subscribedAt: s.subscribed_at
        }));
        localStorage.setItem(SUBSCRIBERS_KEY, JSON.stringify(mapped));
        return mapped;
      }
    } catch {
      // fallback
    }
  }
  return localList;
};

export const addSubscriber = async ({ email, name = '', source = 'admin_manual' }) => {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Alamat email tidak valid.');
  }

  const list = await getSubscribers();
  if (list.some(s => s.email.toLowerCase() === cleanEmail)) {
    throw new Error('Email sudah terdaftar sebagai subscriber.');
  }

  const newSub = {
    id: `sub_${Date.now()}`,
    email: cleanEmail,
    name: String(name || '').trim(),
    status: 'active',
    source,
    subscribedAt: new Date().toISOString()
  };

  const updated = [newSub, ...list];
  localStorage.setItem(SUBSCRIBERS_KEY, JSON.stringify(updated));

  if (isSupabaseConfigured && supabase && getAdminSession()?.authMode === 'supabase') {
    await supabase.from('blog_subscribers').upsert({
      id: newSub.id,
      email: newSub.email,
      name: newSub.name,
      status: newSub.status,
      source: newSub.source,
      subscribed_at: newSub.subscribedAt
    }).catch(() => {});
  }

  return newSub;
};

export const toggleSubscriberStatus = async (subscriberId) => {
  const list = await getSubscribers();
  let updatedItem = null;
  const updated = list.map(s => {
    if (s.id === subscriberId) {
      updatedItem = { ...s, status: s.status === 'active' ? 'unsubscribed' : 'active' };
      return updatedItem;
    }
    return s;
  });

  localStorage.setItem(SUBSCRIBERS_KEY, JSON.stringify(updated));

  if (updatedItem && isSupabaseConfigured && supabase && getAdminSession()?.authMode === 'supabase') {
    await supabase
      .from('blog_subscribers')
      .update({ status: updatedItem.status })
      .eq('id', subscriberId)
      .catch(() => {});
  }

  return updatedItem;
};

export const deleteSubscriber = async (subscriberId) => {
  const list = await getSubscribers();
  const filtered = list.filter(s => s.id !== subscriberId);
  localStorage.setItem(SUBSCRIBERS_KEY, JSON.stringify(filtered));

  if (isSupabaseConfigured && supabase && getAdminSession()?.authMode === 'supabase') {
    await supabase.from('blog_subscribers').delete().eq('id', subscriberId).catch(() => {});
  }
  return true;
};

export const exportSubscribersCSV = (subscribers = []) => {
  const header = 'id,name,email,status,source,subscribedAt\n';
  const rows = subscribers
    .map(s => `"${s.id}","${(s.name || '').replace(/"/g, '""')}","${s.email}","${s.status}","${s.source || ''}","${s.subscribedAt || ''}"`)
    .join('\n');
  const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `blog-subscribers-${new Date().toISOString().split('T')[0]}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const getCampaigns = async () => {
  let localList = [];
  try {
    const raw = localStorage.getItem(CAMPAIGNS_KEY);
    localList = raw ? JSON.parse(raw) : [];
  } catch {
    localList = [];
  }

  if (isSupabaseConfigured && supabase && getAdminSession()?.authMode === 'supabase') {
    try {
      const { data, error } = await supabase
        .from('blog_newsletter_campaigns')
        .select('*')
        .order('sent_at', { ascending: false });
      if (!error && Array.isArray(data)) {
        const mapped = data.map(c => ({
          id: c.id,
          subject: c.subject,
          previewText: c.preview_text,
          content: c.content,
          recipientCount: c.recipient_count,
          status: c.status,
          sentAt: c.sent_at
        }));
        localStorage.setItem(CAMPAIGNS_KEY, JSON.stringify(mapped));
        return mapped;
      }
    } catch {
      // fallback
    }
  }
  return localList;
};

const EMAILJS_SERVICE_ID = import.meta.env?.VITE_EMAILJS_SERVICE_ID;
const EMAILJS_TEMPLATE_ID = import.meta.env?.VITE_EMAILJS_NEWSLETTER_TEMPLATE_ID || import.meta.env?.VITE_EMAILJS_TEMPLATE_ID;
const EMAILJS_PUBLIC_KEY = import.meta.env?.VITE_EMAILJS_PUBLIC_KEY;

/**
 * True jika integrasi EmailJS untuk newsletter tersedia di environment.
 */
export const isNewsletterEmailConfigured = () =>
  Boolean(EMAILJS_SERVICE_ID && EMAILJS_TEMPLATE_ID && EMAILJS_PUBLIC_KEY);

/**
 * Kirim kampanye newsletter.
 * - Jika `sendToSubscribers` true DAN EmailJS dikonfigurasi: email benar-benar dikirim
 *   satu per satu ke subscriber aktif, lalu status kampanye dicatat sesuai hasilnya.
 * - Jika tidak: kampanye hanya dicatat sebagai `queued` (belum terkirim) agar tidak
 *   menyesatkan admin dengan label "terkirim".
 */
export const sendNewsletterCampaign = async ({ subject, previewText = '', content, sendToSubscribers = false }) => {
  if (!String(subject || '').trim() || !String(content || '').trim()) {
    throw new Error('Subjek dan konten newsletter wajib diisi.');
  }
  const subscribers = await getSubscribers();
  const activeSubs = subscribers.filter(s => s.status === 'active');

  let status = 'queued';
  let deliveredCount = 0;
  let failedCount = 0;
  const failures = [];
  const useEmailProvider = Boolean(sendToSubscribers && isNewsletterEmailConfigured() && activeSubs.length > 0);

  if (useEmailProvider) {
    const emailjsModule = await import('emailjs-com');
    const emailjs = emailjsModule.default || emailjsModule;

    for (const sub of activeSubs) {
      try {
        await emailjs.send(
          EMAILJS_SERVICE_ID,
          EMAILJS_TEMPLATE_ID,
          {
            to_email: sub.email,
            to_name: sub.name || sub.email,
            subject: subject.trim(),
            preview_text: previewText.trim(),
            message: content.trim(),
            timestamp: new Date().toISOString()
          },
          EMAILJS_PUBLIC_KEY
        );
        deliveredCount++;
      } catch (err) {
        failedCount++;
        failures.push({ email: sub.email, error: err?.text || err?.message || 'Gagal mengirim' });
      }
    }

    status = failedCount === 0 ? 'sent' : (deliveredCount > 0 ? 'partial' : 'failed');
  }

  const campaign = {
    id: `camp_${Date.now()}`,
    subject: subject.trim(),
    previewText: previewText.trim(),
    content: content.trim(),
    recipientCount: activeSubs.length,
    deliveredCount,
    failedCount,
    failures: failures.slice(0, 10),
    status,
    provider: useEmailProvider ? 'emailjs' : 'none',
    sentAt: new Date().toISOString()
  };

  const current = await getCampaigns();
  localStorage.setItem(CAMPAIGNS_KEY, JSON.stringify([campaign, ...current]));

  if (isSupabaseConfigured && supabase && getAdminSession()?.authMode === 'supabase') {
    await supabase.from('blog_newsletter_campaigns').upsert({
      id: campaign.id,
      subject: campaign.subject,
      preview_text: campaign.previewText,
      content: campaign.content,
      recipient_count: campaign.recipientCount,
      status: campaign.status,
      sent_at: campaign.sentAt
    }).catch(() => {});
  }

  return campaign;
};

/**
 * Generator RSS 2.0 XML dari daftar artikel terbit
 */
const escapeXml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

export const generateBlogRssXml = (posts = [], siteUrl = '') => {
  const origin = siteUrl || (typeof window !== 'undefined' ? window.location.origin : 'https://example.com');
  const published = posts.filter(p => (p.status || 'published') === 'published');

  const itemsXml = published
    .map(p => {
      const link = `${origin}/blog/${p.slug}`;
      const pubDate = p.date ? new Date(p.date).toUTCString() : new Date().toUTCString();
      return `    <item>
      <title>${escapeXml(p.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${pubDate}</pubDate>
      <category>${escapeXml(p.category || 'Umum')}</category>
      <description>${escapeXml(p.metaDescription || p.excerpt || '')}</description>
    </item>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Blog Feed</title>
    <link>${escapeXml(origin)}/blog</link>
    <description>Kumpulan artikel terbaru dari Blog Control Hub</description>
    <language>id</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${itemsXml}
  </channel>
</rss>`;
};

/**
 * Generator Sitemap XML khusus halaman blog
 */
export const generateBlogSitemapXml = (posts = [], siteUrl = '') => {
  const origin = siteUrl || (typeof window !== 'undefined' ? window.location.origin : 'https://example.com');
  const published = posts.filter(p => (p.status || 'published') === 'published');

  const urlsXml = published
    .map(p => {
      const loc = `${origin}/blog/${p.slug}`;
      const lastmod = (p.updatedAt || p.date || new Date().toISOString()).split('T')[0];
      return `  <url>
    <loc>${escapeXml(loc)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${p.featured ? '0.9' : '0.8'}</priority>
  </url>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${escapeXml(origin)}/blog</loc>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
${urlsXml}
</urlset>`;
};
