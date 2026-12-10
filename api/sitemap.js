import { createClient } from '@supabase/supabase-js';
// JSON import atribut ESM (bukan createRequire(import.meta.url)):
// di bundle CJS Netlify `import.meta.url` menjadi undefined dan
// createRequire melempar TypeError (502 di /.netlify/functions/sitemap).
// Import JSON di-inline oleh bundler sehingga bebas format modul.
import projectsRaw from '../src/data/projects.json' with { type: 'json' };
import localBlogRaw from '../src/data/blog/data.json' with { type: 'json' };

export const SITE_URL = 'https://syaiful-mukmin.netlify.app';
const TIMEZONE = 'Asia/Jakarta';
const SUPABASE_PAGE_SIZE = 1000;
const MAX_SUPABASE_PAGES = 20;

const dateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/**
 * Memformat tanggal ke YYYY-MM-DD pada zona waktu Asia/Jakarta.
 */
export function formatDate(input) {
  if (!input) return null;
  if (input instanceof Date) {
    return Number.isNaN(input.getTime()) ? null : dateFormatter.format(input);
  }
  const str = String(input).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? null : dateFormatter.format(parsed);
}

/**
 * Mengembalikan tanggal valid yang tidak melampaui tanggal lokal hari ini.
 */
export function formatPastOrTodayDate(input, todayLocal = formatDate(new Date())) {
  const formatted = formatDate(input);
  if (!formatted || (todayLocal && formatted > todayLocal)) return null;
  return formatted;
}

/**
 * Mengambil tanggal terbaru dari daftar kandidat tanggal.
 */
export function maxDate(candidates = [], todayLocal = formatDate(new Date())) {
  let latest = null;
  for (const item of candidates) {
    const formatted = formatPastOrTodayDate(item, todayLocal);
    if (formatted && (!latest || formatted > latest)) {
      latest = formatted;
    }
  }
  return latest;
}

function escapeXml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function normalizeAuthorSlug(slugOrName = '') {
  if (!slugOrName) return '';
  return String(slugOrName)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Daftar rute statis inti yang bernilai pencarian tinggi beserta tanggal baseline Git
 * dan daftar file sumber untuk pembaruan tanggal otomatis saat generate lokal.
 */
export const CORE_STATIC_ROUTES = [
  { path: '/', changefreq: 'daily', priority: '1.00', defaultLastmod: '2026-11-27', files: ['src/pages/Home.jsx'] },
  {
    path: '/about',
    changefreq: 'weekly',
    priority: '0.85',
    defaultLastmod: '2026-11-26',
    files: [
      'src/pages/tentang/About.jsx',
      'src/data/about/profile.json',
      'src/data/about/cards.json',
      'src/data/about/collaborations.json',
      'src/data/about/interests.json',
    ],
  },
  {
    path: '/projects',
    changefreq: 'weekly',
    priority: '0.90',
    defaultLastmod: '2026-11-27',
    files: ['src/pages/projek/Projects.jsx', 'src/data/projects.json'],
  },
  {
    path: '/blog',
    changefreq: 'daily',
    priority: '0.90',
    defaultLastmod: '2026-11-27',
    files: ['src/pages/blog/Blog.jsx'],
  },
  {
    path: '/apps',
    changefreq: 'weekly',
    priority: '0.80',
    defaultLastmod: '2026-11-20',
    files: ['src/pages/daftarlistApp/DaftarListApp.jsx', 'src/pages/daftarlistApp/data/appsData.js'],
  },
  {
    path: '/gallery',
    changefreq: 'weekly',
    priority: '0.80',
    defaultLastmod: '2026-11-27',
    files: ['src/pages/kenangan/Gallery.jsx', 'src/data/gallery/albums.json'],
  },
  {
    path: '/photography',
    changefreq: 'monthly',
    priority: '0.75',
    defaultLastmod: '2026-11-27',
    files: ['src/pages/foto/Photography.jsx', 'src/data/foto/photos.json'],
  },
  {
    path: '/cv-saya',
    changefreq: 'monthly',
    priority: '0.75',
    defaultLastmod: '2026-09-13',
    files: ['src/pages/cv/CVsaya.jsx'],
  },
  {
    path: '/contact',
    changefreq: 'monthly',
    priority: '0.70',
    defaultLastmod: '2026-11-26',
    files: ['src/pages/admin/Contact.jsx'],
  },
  {
    path: '/testimoni',
    changefreq: 'monthly',
    priority: '0.70',
    defaultLastmod: '2026-11-18',
    files: ['src/pages/pengalaman/Testimoni.jsx', 'src/data/testimoni/testimonials.json'],
  },
  {
    path: '/owner',
    changefreq: 'monthly',
    priority: '0.60',
    defaultLastmod: '2026-11-27',
    files: ['src/pages/owner/Profile_admin.jsx', 'src/pages/owner/utils/constants.js'],
  },
  {
    path: '/portal',
    changefreq: 'monthly',
    priority: '0.75',
    defaultLastmod: '2026-11-27',
    files: [
      'src/pages/portal/Portal.jsx',
      'src/pages/portal/modules/portalData.js',
      'src/pages/portal/modules/platformData.js',
    ],
  },
  {
    path: '/visi',
    changefreq: 'monthly',
    priority: '0.50',
    defaultLastmod: '2026-11-27',
    files: ['src/pages/visi/visi.jsx', 'src/data/visi/data.json'],
  },
  {
    path: '/hobbies',
    changefreq: 'monthly',
    priority: '0.55',
    defaultLastmod: '2026-11-27',
    files: ['src/pages/hub/Hobbies.jsx', 'src/data/hub/hobbiesData.json'],
  },
  {
    path: '/S1-PGMI',
    changefreq: 'monthly',
    priority: '0.80',
    defaultLastmod: '2026-11-20',
    files: ['src/pages/akademik/sarjana/S1.jsx'],
  },
  {
    path: '/kkn',
    changefreq: 'monthly',
    priority: '0.75',
    defaultLastmod: '2026-11-26',
    files: ['src/pages/akademik/sarjana/kkn/KKN.jsx'],
  },
  {
    path: '/sempro-skripsi',
    changefreq: 'monthly',
    priority: '0.75',
    defaultLastmod: '2026-11-20',
    files: ['src/pages/akademik/sarjana/sempro/Sempro.jsx'],
  },
  {
    path: '/sidang-skripsi',
    changefreq: 'monthly',
    priority: '0.75',
    defaultLastmod: '2026-11-20',
    files: ['src/pages/akademik/sarjana/sidang/Sidang.jsx'],
  },
  {
    path: '/wisuda',
    changefreq: 'monthly',
    priority: '0.75',
    defaultLastmod: '2026-11-20',
    files: ['src/pages/akademik/sarjana/wisuda/Wisuda.jsx'],
  },
  {
    path: '/education',
    changefreq: 'monthly',
    priority: '0.65',
    defaultLastmod: '2026-11-26',
    files: ['src/pages/sekolah/education.jsx', 'src/data/pendidikan/data.json'],
  },
  {
    path: '/certificates',
    changefreq: 'monthly',
    priority: '0.65',
    defaultLastmod: '2026-11-18',
    files: ['src/pages/sertif/Certificates.jsx', 'src/data/sertif/certificates.json'],
  },
  {
    path: '/softskills',
    changefreq: 'monthly',
    priority: '0.65',
    defaultLastmod: '2026-11-20',
    files: ['src/pages/skills/SoftSkills.jsx', 'src/data/skills/softskills.json'],
  },
  {
    path: '/help/docs',
    changefreq: 'weekly',
    priority: '0.80',
    defaultLastmod: '2026-11-27',
    files: ['src/components/helpbutton/docs/HelpDocsItem.jsx', 'src/data/helpbutton/docs/docsSections.json'],
  },
  {
    path: '/help/docs/ai',
    changefreq: 'weekly',
    priority: '0.85',
    defaultLastmod: '2026-11-18',
    files: ['src/pages/help/AI_Docs.jsx', 'src/data/AIDoc/data.json', 'src/data/AIDoc/riwayat/riwayat.json'],
  },
  {
    path: '/help/faq',
    changefreq: 'monthly',
    priority: '0.65',
    defaultLastmod: '2026-11-26',
    files: ['src/components/helpbutton/faq/HelpFAQItem.jsx', 'src/data/helpbutton/faq/faqs.json'],
  },
  {
    path: '/help/version',
    changefreq: 'weekly',
    priority: '0.75',
    defaultLastmod: '2026-11-27',
    files: [
      'src/components/helpbutton/versiWeb/HelpVersionInfo.jsx',
      'src/data/helpbutton/docs/docsSections.json',
      'src/data/helpbutton/docs/plannedVersions.json',
    ],
  },
  {
    path: '/help/commitment',
    changefreq: 'monthly',
    priority: '0.70',
    defaultLastmod: '2026-11-27',
    files: [
      'src/components/helpbutton/komit/HelpCommitmentItem.jsx',
      'src/data/helpbutton/komit/commitments.json',
    ],
  },
  {
    path: '/live-cs/security',
    changefreq: 'monthly',
    priority: '0.60',
    defaultLastmod: '2026-11-26',
    files: ['src/pages/help/panduan/Keamanan.jsx'],
  },
  {
    path: '/live-cs/privacy',
    changefreq: 'monthly',
    priority: '0.60',
    defaultLastmod: '2026-11-26',
    files: ['src/pages/help/panduan/Privasi.jsx'],
  },
  {
    path: '/qodam',
    changefreq: 'monthly',
    priority: '0.50',
    defaultLastmod: '2026-11-27',
    files: ['src/pages/website/qodam/Qodam.jsx', 'src/data/qodam/data.json'],
  },
  {
    path: '/zodiak',
    changefreq: 'monthly',
    priority: '0.50',
    defaultLastmod: '2026-11-27',
    files: ['src/pages/website/zodiak/Zodiak.jsx', 'src/pages/website/zodiak/data/zodiakData.js'],
  },
];

/**
 * Mengambil seluruh artikel blog berstatus published dari tabel Supabase `blog_posts`.
 */
export async function fetchPublishedBlogPosts(env = process.env) {
  const localPosts = Array.isArray(localBlogRaw?.blogs) ? localBlogRaw.blogs : [];
  const supabaseUrl = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').trim();
  const supabaseKey = (env.SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();

  if (!supabaseUrl || !supabaseKey || supabaseKey.startsWith('sb_secret_')) {
    return { posts: localPosts, fetchedFromSupabase: false };
  }

  try {
    const supabase = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (url, opts = {}) =>
          fetch(url, { ...opts, signal: opts.signal || AbortSignal.timeout(6000) }),
      },
    });

    const remotePosts = [];
    for (let page = 0; page < MAX_SUPABASE_PAGES; page++) {
      const from = page * SUPABASE_PAGE_SIZE;
      const to = from + SUPABASE_PAGE_SIZE - 1;
      const { data, error } = await supabase
        .from('blog_posts')
        .select('slug, author, date, updated_at, status')
        .eq('status', 'published')
        .order('date', { ascending: false })
        .range(from, to);

      if (error || !Array.isArray(data)) {
        console.warn(`⚠️ Gagal mengambil blog_posts dari Supabase: ${error?.message || 'respon kosong'}`);
        return { posts: localPosts, fetchedFromSupabase: false };
      }

      remotePosts.push(...data);
      if (data.length < SUPABASE_PAGE_SIZE) break;
    }

    const bySlug = new Map();
    for (const post of [...remotePosts, ...localPosts]) {
      if (!post?.slug) continue;
      if (post.status && post.status !== 'published') continue;
      if (!bySlug.has(post.slug)) {
        bySlug.set(post.slug, post);
      }
    }

    return { posts: Array.from(bySlug.values()), fetchedFromSupabase: true };
  } catch (err) {
    console.warn(`⚠️ Supabase tidak dapat dijangkau saat generate sitemap: ${err?.message || err}`);
    return { posts: localPosts, fetchedFromSupabase: false };
  }
}

/**
 * Menyusun XML sitemap terkurasi yang menggabungkan rute inti, proyek, dan blog Supabase.
 */
export async function generateSitemapXml({
  env = process.env,
  staticLastModOverrides = {},
  fallbackBlogEntries = [],
} = {}) {
  const todayLocal = formatDate(new Date());
  const projectsList = Array.isArray(projectsRaw?.projects)
    ? projectsRaw.projects
    : (Array.isArray(projectsRaw) ? projectsRaw : []);

  const { posts: blogPosts, fetchedFromSupabase } = await fetchPublishedBlogPosts(env);
  const effectiveFallbackBlogs = fetchedFromSupabase ? [] : fallbackBlogEntries;

  const latestProjectDate = maxDate(projectsList.map((p) => p?.date), todayLocal);
  const latestBlogDate = maxDate(
    [
      ...blogPosts.map((p) => p?.updated_at || p?.date),
      ...effectiveFallbackBlogs.map((e) => e?.lastmod),
    ],
    todayLocal
  );

  const entries = [];
  const seenPaths = new Set();

  const addUrl = (urlPath, { lastmod = todayLocal, changefreq = 'monthly', priority = '0.65' } = {}) => {
    const normalized = urlPath.startsWith('/') ? urlPath : `/${urlPath}`;
    if (seenPaths.has(normalized)) return;
    seenPaths.add(normalized);
    entries.push({
      path: normalized,
      lastmod: formatPastOrTodayDate(lastmod, todayLocal) || todayLocal,
      changefreq,
      priority,
    });
  };

  // 1. Rute Statis Inti Terkurasi
  for (const route of CORE_STATIC_ROUTES) {
    const baseLastmod = staticLastModOverrides[route.path] || route.defaultLastmod || todayLocal;
    let resolvedLastmod = baseLastmod;
    if (route.path === '/projects') {
      resolvedLastmod = maxDate([baseLastmod, latestProjectDate], todayLocal) || baseLastmod;
    } else if (route.path === '/blog') {
      resolvedLastmod = maxDate([baseLastmod, latestBlogDate], todayLocal) || baseLastmod;
    }

    addUrl(route.path, {
      lastmod: resolvedLastmod,
      changefreq: route.changefreq,
      priority: route.priority,
    });
  }

  // 2. Detail Proyek (src/data/projects.json)
  const projectsDefaultDate = staticLastModOverrides['/projects'] || '2026-11-27';
  for (const project of projectsList) {
    if (project?.id != null) {
      addUrl(`/project-detail/${encodeURIComponent(project.id)}`, {
        lastmod: formatPastOrTodayDate(project.date, todayLocal) || projectsDefaultDate,
        changefreq: 'monthly',
        priority: Number(project.id) <= 5 ? '0.70' : '0.65',
      });
    }
  }

  // 3. Artikel Blog & Profil Penulis Blog (real-time dari Supabase + fallback)
  if (blogPosts.length > 0) {
    const authorLatestMap = new Map();
    for (const post of blogPosts) {
      const postLastMod =
        formatPastOrTodayDate(post.updated_at || post.date, todayLocal) || latestBlogDate || todayLocal;
      addUrl(`/blog/${encodeURIComponent(String(post.slug).trim())}`, {
        lastmod: postLastMod,
        changefreq: 'weekly',
        priority: '0.80',
      });

      const authorSlug = normalizeAuthorSlug(post.author);
      if (authorSlug) {
        const prev = authorLatestMap.get(authorSlug);
        authorLatestMap.set(authorSlug, maxDate([prev, postLastMod], todayLocal));
      }
    }

    for (const [authorSlug, authorLastMod] of authorLatestMap.entries()) {
      addUrl(`/blog/authors/${encodeURIComponent(authorSlug)}`, {
        lastmod: authorLastMod || latestBlogDate || todayLocal,
        changefreq: 'weekly',
        priority: '0.60',
      });
    }
  } else if (effectiveFallbackBlogs.length > 0) {
    for (const item of effectiveFallbackBlogs) {
      addUrl(item.path, {
        lastmod: item.lastmod,
        changefreq: item.changefreq,
        priority: item.priority,
      });
    }
  }

  const xmlLines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries.map(
      (entry) => `  <url>
    <loc>${escapeXml(`${SITE_URL}${entry.path}`)}</loc>
    <lastmod>${entry.lastmod}</lastmod>
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`
    ),
    '</urlset>',
    '',
  ];

  return {
    xml: xmlLines.join('\n'),
    entriesCount: entries.length,
    blogCount: blogPosts.length,
    fetchedFromSupabase,
  };
}

/**
 * Netlify Function handler untuk menyajikan /sitemap.xml secara dinamis.
 */
export async function handler(event) {
  const method = String(event?.httpMethod || 'GET').toUpperCase();
  const headers = {
    'Content-Type': 'application/xml; charset=utf-8',
    'Cache-Control': 'public, max-age=60, s-maxage=60, must-revalidate',
    'X-Content-Type-Options': 'nosniff',
  };

  if (method === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }

  if (method !== 'GET' && method !== 'HEAD') {
    return {
      statusCode: 405,
      headers: { ...headers, 'Content-Type': 'text/plain; charset=utf-8' },
      body: 'Method Not Allowed',
    };
  }

  const { xml } = await generateSitemapXml({ env: process.env });

  return {
    statusCode: 200,
    headers,
    body: method === 'HEAD' ? '' : xml,
  };
}

export default handler;
