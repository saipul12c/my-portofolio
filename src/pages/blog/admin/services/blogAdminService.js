/**
 * 📦 blogAdminService.js
 * Service utama manajemen data blog (CRUD, Moderasi Komentar, Kategori, Export/Import, & Metrik).
 * Mendukung penyimpanan lokal persisten instan + sinkronisasi dua arah ke Supabase.
 */

import { supabase, isSupabaseConfigured } from '../../../../lib/supabaseClient';
import { getDynamicMetrics, setDynamicMetrics } from '../../services/blogSupabase';
import { getAdminSession } from './blogAdminAuth';

const canSyncCloudWrite = async () => {
  if (!isSupabaseConfigured || !supabase) return false;
  if (getAdminSession()?.authMode !== 'supabase') return false;
  try {
    const { data, error } = await supabase.auth.getUser();
    return !error && Boolean(data?.user);
  } catch {
    return false;
  }
};

const STORAGE_POSTS_KEY = 'blog_custom_posts';
const STORAGE_CATEGORIES_KEY = 'blog_custom_categories';
const STORAGE_COMMENTS_KEY = 'blog_admin_all_comments';
const STORAGE_TRASH_KEY = 'blog_deleted_posts';
const AUTO_BACKUP_PREFIX = 'blog_auto_backup_';
const AUTO_BACKUP_MAX = 7;

// 📚 Data bawaan awal (Seed Data Berisi Konten Berkualitas)
export const DEFAULT_SEED_POSTS = [
  {
    id: "post_1",
    slug: "tips-fotografi-pemula-komposisi-cahaya",
    url: "/blog/tips-fotografi-pemula-komposisi-cahaya",
    title: "Tips Fotografi Pemula: Memahami Komposisi dan Pencahayaan Natural",
    metaTitle: "Tips Fotografi Pemula | Panduan Komposisi & Cahaya",
    metaDescription: "Pelajari teknik dasar fotografi seperti rule of thirds, leading lines, dan cara memanfaatkan golden hour secara maksimal.",
    author: "M. Syaiful Mukmin",
    authorAvatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80",
    authorBio: "Software Engineer, Creator, dan Penggemar Fotografi.",
    authorLink: "/about",
    date: "2026-02-15",
    updatedAt: "2026-02-16",
    status: "published",
    scheduledAt: null,
    revisions: [
      {
        id: "rev_seed_1",
        savedAt: "2026-02-15T08:00:00Z",
        title: "Tips Fotografi Pemula: Memahami Komposisi dan Pencahayaan Natural",
        content: "Fotografi adalah seni melukis dengan cahaya...",
        wordCount: 820,
        summary: "Versi rilis orisinal"
      }
    ],
    thumbnail: "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=800&auto=format&fit=crop&q=80",
    imageFull: "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=1200&auto=format&fit=crop&q=80",
    category: "Fotografi",
    tags: ["fotografi", "kamera", "pencahayaan", "komposisi", "visual"],
    readTime: "6 menit",
    wordCount: 820,
    readingLevel: "mudah",
    views: 1840,
    likes: 312,
    shares: 88,
    rating: 4.9,
    totalRatings: 34,
    featured: true,
    excerpt: "Fotografi bukan semata soal mahalnya alat, melainkan kepekaan menangkap momen melalui komposisi yang seimbang dan pencahayaan yang tepat.",
    content: `## Memulai Perjalanan Fotografi Anda

Fotografi adalah seni melukis dengan cahaya. Banyak pemula mengira bahwa foto yang memukau hanya bisa dihasilkan oleh kamera seharga puluhan juta. Kenyataannya, **pemahaman tentang komposisi dan arah datangnya cahaya** jauh lebih berpengaruh terhadap hasil akhir foto Anda.

---

### 1. Rule of Thirds (Aturan Sepertiga)
Bayangkan bingkai foto Anda terbagi menjadi 9 kotak sama besar melalui 2 garis vertikal dan 2 garis horizontal. Letakkan objek utama (focal point) di salah satu dari empat titik temu garis tersebut.

> "Komposisi yang baik memandu mata pemirsa langsung ke cerita yang ingin Anda sampaikan."

\`\`\`
  +---+---+---+
  |   | o |   |   <- Letakkan objek pada titik temu (o)
  +---+---+---+
  | o |   |   |
  +---+---+---+
\`\`\`

---

### 2. Memanfaatkan Golden Hour
Waktu terbaik untuk memotret dengan cahaya natural adalah sekitar 1 jam setelah matahari terbit dan 1 jam sebelum matahari terbenam:
- **Cahaya hangat (warm tone)** yang lembut.
- **Bayangan panjang (soft shadow)** yang memberi dimensi dramatis pada subjek.
- Tidak menimbulkan kontras berlebihan pada wajah subjek.

---

### Kesimpulan
Eksperimenlah sesering mungkin. Gunakan perangkat apa pun yang Anda miliki saat ini, dan mulailah memperhatikan bagaimana cahaya berinteraksi dengan benda-benda di sekitar Anda!`,
    gallery: [
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=800&auto=format&fit=crop&q=80"
    ]
  },
  {
    id: "post_2",
    slug: "arsitektur-frontend-modern-react-clean-code",
    url: "/blog/arsitektur-frontend-modern-react-clean-code",
    title: "Membangun Arsitektur Frontend Modern dengan React dan Clean Code",
    metaTitle: "Arsitektur Frontend React Bersih & Terukur",
    metaDescription: "Panduan praktis menyusun folder, modularisasi hooks, dan menjaga performa aplikasi React di skala enterprise.",
    author: "M. Syaiful Mukmin",
    authorAvatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80",
    authorBio: "Software Engineer, Creator, dan Penggemar Fotografi.",
    authorLink: "/about",
    date: "2026-03-01",
    updatedAt: "2026-03-02",
    status: "published",
    scheduledAt: null,
    revisions: [],
    thumbnail: "https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=800&auto=format&fit=crop&q=80",
    imageFull: "https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=1200&auto=format&fit=crop&q=80",
    category: "Teknologi",
    tags: ["react", "frontend", "javascript", "clean code", "arsitektur"],
    readTime: "8 menit",
    wordCount: 1150,
    readingLevel: "menengah",
    views: 2650,
    likes: 489,
    shares: 142,
    rating: 5.0,
    totalRatings: 52,
    featured: true,
    excerpt: "Ketika aplikasi bertumbuh, menjaga struktur kode tetap bersih, modular, dan mudah di-maintain adalah kunci utama kebahagiaan developer.",
    content: `## Mengapa Arsitektur Itu Penting?

Banyak proyek React dimulai dengan cepat tanpa aturan folder yang ketat. Namun ketika komponen telah mencapai puluhan hingga ratusan, bug misterius dan *re-render* yang tidak terkontrol mulai bermunculan.

### Prinsip Single Responsibility
Pastikan setiap komponen hanya menangani satu tugas utama:
1. **Container Component**: Mengatur state dan fetching data.
2. **Presentational Component**: Murni menerima props dan merender tampilan UI.

\`\`\`jsx
// Contoh pemisahan logika ke custom hook
export function useArticleList() {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchArticles().then(data => {
      setArticles(data);
      setLoading(false);
    });
  }, []);

  return { articles, loading };
}
\`\`\`

Dengan memisahkan state ke dalam custom hook, komponen tampilan menjadi sangat ringan dan mudah diuji (*testable*).`,
    gallery: []
  },
  {
    id: "post_3",
    slug: "strategi-branding-digital-di-era-kecerdasan-buatan",
    url: "/blog/strategi-branding-digital-di-era-kecerdasan-buatan",
    title: "Strategi Branding Digital dan Pembuatan Konten di Era AI",
    metaTitle: "Strategi Branding Digital di Era AI | Portofolio Modern",
    metaDescription: "Bagaimana personal branding tetap autentik dan bernilai tinggi di tengah banjirnya konten generatif AI.",
    author: "M. Syaiful Mukmin",
    authorAvatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80",
    authorBio: "Software Engineer, Creator, dan Penggemar Fotografi.",
    authorLink: "/about",
    date: "2026-03-10",
    updatedAt: "2026-03-11",
    status: "published",
    scheduledAt: null,
    revisions: [],
    thumbnail: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=800&auto=format&fit=crop&q=80",
    imageFull: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1200&auto=format&fit=crop&q=80",
    category: "Desain & Kreatif",
    tags: ["branding", "ai", "desain", "kreativitas", "karir"],
    readTime: "5 menit",
    wordCount: 740,
    readingLevel: "mudah",
    views: 1290,
    likes: 215,
    shares: 47,
    rating: 4.8,
    totalRatings: 18,
    featured: false,
    excerpt: "Di saat AI dapat memproduksi ratusan artikel dalam hitungan detik, apa yang membuat pembaca tetap memilih karya Anda? Jawabannya adalah sentuhan emosi manusiawi.",
    content: `## Nilai Keaslian di Tengah Konten Masal

Kehadiran alat AI generatif mengubah lansekap produksi konten secara radikal. Namun, semakin mudah konten diproduksi secara instan, semakin tinggi pula apresiasi audiens terhadap **kisah nyata, kegagalan berharga, dan perspektif personal**.

### Tiga Pilar Branding Autentik
- **Transparansi**: Bagikan perjalanan di balik layar, bukan hanya kesuksesan semata.
- **Konsistensi Suara**: Miliki ciri khas gaya tulisan yang unik dan hangat.
- **Koneksi Dua Arah**: Dengarkan komunitas Anda dan balas pesan atau diskusi dengan tulus.`,
    gallery: []
  }
];

export const DEFAULT_SEED_CATEGORIES = [
  { id: "cat_1", name: "Fotografi", color: "#06b6d4", icon: "Camera", description: "Tips kamera, teknik angle, lighting, dan editing visual" },
  { id: "cat_2", name: "Teknologi", color: "#3b82f6", icon: "Code", description: "Web development, React, JavaScript, arsitektur software" },
  { id: "cat_3", name: "Desain & Kreatif", color: "#8b5cf6", icon: "Palette", description: "UI/UX, branding, estetika grafis, dan ide kreatif" },
  { id: "cat_4", name: "Pendidikan", color: "#10b981", icon: "BookOpen", description: "Wawasan edukasi, metode belajar, dan literasi digital" },
  { id: "cat_5", name: "Opini & Cerita", color: "#f59e0b", icon: "Coffee", description: "Refleksi pribadi, catatan harian, dan pandangan hidup" },
  { id: "cat_6", name: "Seni & Budaya", color: "#ec4899", icon: "Music", description: "Teater, tari kolosal, budaya Banjar, dan pagelaran seni tradisi" },
  { id: "cat_7", name: "Manajemen Event", color: "#eab308", icon: "Briefcase", description: "Organisasi panggung, logistik, rapat evaluasi, dan krisis manajemen" },
  { id: "cat_8", name: "Musik & Audio", color: "#6366f1", icon: "Volume2", description: "Aransemen akustik, sound engineering, dan vokal panggung" },
  { id: "cat_9", name: "Fotografi & Media", color: "#14b8a6", icon: "Film", description: "Stage photography live, dokumentasi visual, dan arsip momen" },
  { id: "cat_10", name: "Seni Pertunjukan", color: "#f43f5e", icon: "Award", description: "Dramaturgi, refleksi aktor, penjiwaan karakter, dan katarsis seni" }
];

/**
 * 🛠️ Helpers Slug & ReadTime
 */
export const generateSlug = (text) => {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
};

export const calculateReadTime = (content) => {
  if (!content) return "1 menit";
  const words = content.trim().split(/\s+/).length;
  const minutes = Math.max(1, Math.ceil(words / 180));
  return `${minutes} menit`;
};

/**
 * Baca artikel mentah dari localStorage (tanpa seed & tanpa hidrasi metrik).
 */
const readStoredPosts = () => {
  try {
    const raw = localStorage.getItem(STORAGE_POSTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

/**
 * Satu sumber kebenaran untuk penerbitan artikel terjadwal yang sudah jatuh tempo.
 * Dipakai oleh pembacaan data (agar blog publik langsung konsisten) sekaligus oleh
 * scheduler dashboard, sehingga logikanya tidak pernah menyimpang.
 */
const applyDueScheduledPosts = (posts = []) => {
  const now = Date.now();
  const today = new Date().toISOString().split('T')[0];
  const duePosts = [];

  const updated = posts.map(p => {
    if (p.status !== 'scheduled' || !p.scheduledAt) return p;
    const targetTime = new Date(p.scheduledAt).getTime();
    if (Number.isNaN(targetTime) || targetTime > now) return p;

    duePosts.push(p);
    return { ...p, status: 'published', date: today, updatedAt: today };
  });

  return { posts: updated, duePosts };
};

/**
 * 1. Ambil Semua Artikel untuk Admin (Published + Drafts)
 */
export const getAdminPosts = async () => {
  let posts = [];

  // 1. Cek LocalStorage terlebih dahulu (Instant responsiveness)
  let hasStoredPosts = false;
  try {
    const raw = localStorage.getItem(STORAGE_POSTS_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        posts = parsed;
        hasStoredPosts = true;
      }
    }
  } catch (e) {
    console.warn('Error reading local posts:', e);
  }

  // Inisialisasi seed hanya saat belum pernah ada data tersimpan.
  // Jika admin sengaja menghapus semua artikel, daftar kosong tidak boleh ter-seed ulang.
  if (!hasStoredPosts) {
    posts = [...DEFAULT_SEED_POSTS];
    try {
      localStorage.setItem(STORAGE_POSTS_KEY, JSON.stringify(posts));
    } catch {
      // ignore
    }
  }

  // 2. Jika Supabase aktif, coba sinkronkan data terbaru dari server
  try {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('blog_posts')
        .select('*')
        .order('date', { ascending: false });

      if (!error && Array.isArray(data) && data.length > 0) {
        // Format post dari Supabase
        const supabasePosts = data.map(p => ({
          id: String(p.id),
          slug: p.slug,
          url: p.url || `/blog/${p.slug}`,
          title: p.title,
          metaTitle: p.meta_title || p.title,
          metaDescription: p.meta_description || p.excerpt,
          excerpt: p.excerpt,
          content: p.content,
          author: p.author,
          authorAvatar: p.author_avatar,
          authorBio: p.author_bio,
          authorLink: p.author_link || '',
          date: p.date,
          updatedAt: p.updated_at,
          status: p.status || 'published',
          scheduledAt: p.scheduled_at || null,
          revisions: Array.isArray(p.revisions) ? p.revisions : [],
          thumbnail: p.thumbnail,
          imageFull: p.image_full || p.thumbnail,
          category: p.category,
          tags: Array.isArray(p.tags) ? p.tags : [],
          readTime: p.read_time || '5 menit',
          wordCount: p.word_count || 0,
          readingLevel: p.reading_level || 'mudah',
          views: p.views || 0,
          likes: p.likes || 0,
          shares: p.shares || 0,
          rating: Number(p.rating || 5.0),
          totalRatings: p.total_ratings || 1,
          featured: Boolean(p.featured),
          coverVideo: p.cover_video || '',
          gallery: Array.isArray(p.gallery) ? p.gallery : []
        }));

        // Gabungkan: jika ada post lokal yang belum ada di supabase, pertahankan
        const existingSlugs = new Set(supabasePosts.map(p => p.slug));
        const merged = [...supabasePosts];
        posts.forEach(lp => {
          if (!existingSlugs.has(lp.slug)) {
            merged.push(lp);
          }
        });

        posts = merged;
        localStorage.setItem(STORAGE_POSTS_KEY, JSON.stringify(posts));
      }
    }
  } catch (err) {
    console.warn('Supabase offline or table missing, using local storage:', err);
  }

  // ⚡ Auto-Publisher: Periksa apakah ada artikel terjadwal yang sudah waktunya terbit
  const autoPublishResult = applyDueScheduledPosts(posts);
  posts = autoPublishResult.posts;
  if (autoPublishResult.duePosts.length > 0) {
    try {
      localStorage.setItem(STORAGE_POSTS_KEY, JSON.stringify(posts));
    } catch {
      // ignore
    }
  }

  // Hydrate dengan dynamic metrics per artikel
  return posts.map(p => {
    const dyn = getDynamicMetrics(p.slug, {
      views: p.views,
      likes: p.likes,
      shares: p.shares,
      rating: p.rating,
      totalRatings: p.totalRatings
    });
    return {
      ...p,
      views: dyn.views,
      likes: dyn.likes,
      shares: dyn.shares,
      rating: dyn.rating,
      totalRatings: dyn.totalRatings
    };
  });
};

/**
 * 2. Ambil Hanya Artikel Published (Untuk Tampilan Publik /blog)
 */
export const getPublicPosts = async () => {
  const all = await getAdminPosts();
  return all.filter(p => p.status === 'published');
};

/**
 * Sinkronkan satu artikel ke Supabase (hanya jika sesi admin Supabase aktif).
 * Dipakai oleh createPost dan restore dari sampah agar tidak ada duplikasi payload.
 */
const insertPostToCloud = async (post) => {
  if (!(await canSyncCloudWrite())) return;

  const { error } = await supabase.from('blog_posts').insert({
    slug: post.slug,
    title: post.title,
    meta_title: post.metaTitle,
    meta_description: post.metaDescription,
    excerpt: post.excerpt,
    content: post.content,
    author: post.author,
    author_avatar: post.authorAvatar,
    author_bio: post.authorBio,
    author_link: post.authorLink,
    date: post.date,
    updated_at: post.updatedAt,
    status: post.status,
    thumbnail: post.thumbnail,
    image_full: post.imageFull,
    category: post.category,
    tags: post.tags,
    read_time: post.readTime,
    word_count: post.wordCount,
    reading_level: post.readingLevel,
    views: post.views,
    likes: post.likes,
    shares: post.shares,
    rating: post.rating,
    total_ratings: post.totalRatings,
    featured: post.featured,
    cover_video: post.coverVideo || null,
    gallery: Array.isArray(post.gallery) ? post.gallery : []
  });

  if (error) {
    console.warn('⚠️ Gagal simpan post ke Supabase:', error.message);
    throw new Error(`Tersimpan di lokal, namun gagal sinkron ke Supabase: ${error.message}`);
  }
};

/**
 * 3. Simpan / Buat Artikel Baru (Create)
 */
export const createPost = async (postData) => {
  const slug = postData.slug?.trim() || generateSlug(postData.title);
  const now = new Date().toISOString().split('T')[0];
  const words = (postData.content || '').trim().split(/\s+/).filter(Boolean).length;
  const readTime = postData.readTime || calculateReadTime(postData.content);

  const newPost = {
    id: 'post_' + Date.now(),
    slug,
    url: `/blog/${slug}`,
    title: postData.title?.trim() || 'Tanpa Judul',
    metaTitle: postData.metaTitle?.trim() || postData.title?.trim() || 'Artikel Blog',
    metaDescription: postData.metaDescription?.trim() || postData.excerpt?.trim() || '',
    excerpt: postData.excerpt?.trim() || '',
    content: postData.content || '',
    author: postData.author?.trim() || 'M. Syaiful Mukmin',
    authorAvatar: postData.authorAvatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    authorBio: postData.authorBio || 'Software Engineer, Creator, dan Penggemar Fotografi.',
    authorLink: postData.authorLink || '/about',
    date: postData.date || now,
    updatedAt: now,
    status: postData.status || 'published', // 'published' | 'draft' | 'scheduled'
    scheduledAt: postData.scheduledAt || null,
    revisions: [
      {
        id: 'rev_' + Date.now(),
        savedAt: new Date().toISOString(),
        title: postData.title?.trim() || 'Tanpa Judul',
        content: postData.content || '',
        excerpt: postData.excerpt?.trim() || '',
        wordCount: words,
        summary: postData.status === 'scheduled' 
          ? `Dijadwalkan terbit pada ${postData.scheduledAt}` 
          : (postData.status === 'published' ? 'Diterbitkan pertama kali' : 'Draf awal dibuat')
      }
    ],
    thumbnail: postData.thumbnail || 'https://images.unsplash.com/photo-1499750310107-5fef28a66643?w=800&auto=format&fit=crop&q=80',
    imageFull: postData.imageFull || postData.thumbnail || 'https://images.unsplash.com/photo-1499750310107-5fef28a66643?w=1200&auto=format&fit=crop&q=80',
    category: postData.category || 'Teknologi',
    tags: Array.isArray(postData.tags) ? postData.tags : (postData.tags ? postData.tags.split(',').map(t => t.trim().toLowerCase()) : []),
    readTime,
    wordCount: words,
    readingLevel: postData.readingLevel || 'mudah',
    views: Number(postData.views || 0),
    likes: Number(postData.likes || 0),
    shares: Number(postData.shares || 0),
    rating: Number(postData.rating || 5.0),
    totalRatings: Number(postData.totalRatings || 1),
    featured: Boolean(postData.featured),
    gallery: Array.isArray(postData.gallery) ? postData.gallery : []
  };

  // 1. Simpan ke Local Storage
  const posts = await getAdminPosts();
  // Pastikan slug unik
  if (posts.some(p => p.slug === newPost.slug)) {
    newPost.slug = `${newPost.slug}-${Date.now().toString().slice(-4)}`;
    newPost.url = `/blog/${newPost.slug}`;
  }
  const updatedList = [newPost, ...posts];
  localStorage.setItem(STORAGE_POSTS_KEY, JSON.stringify(updatedList));

  // Inisialisasi dynamic metrics
  setDynamicMetrics(newPost.slug, {
    views: newPost.views,
    likes: newPost.likes,
    shares: newPost.shares,
    rating: newPost.rating,
    totalRatings: newPost.totalRatings
  });

  // 2. Simpan ke Supabase hanya jika sesi Admin Supabase terautentikasi
  await insertPostToCloud(newPost);

  return newPost;
};

/**
 * 4. Update Artikel
 */
export const updatePost = async (identifier, updatedFields) => {
  const posts = await getAdminPosts();
  const index = posts.findIndex(p => p.id === identifier || p.slug === identifier);

  if (index === -1) {
    throw new Error('Artikel tidak ditemukan.');
  }

  const current = posts[index];
  const now = new Date().toISOString().split('T')[0];
  const content = updatedFields.content !== undefined ? updatedFields.content : current.content;
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  const readTime = updatedFields.readTime || calculateReadTime(content);

  // Simpan riwayat revisi (maksimal 20 snapshot terakhir)
  const existingRevisions = Array.isArray(current.revisions) ? current.revisions : [];
  const revisionSnapshot = {
    id: 'rev_' + Date.now(),
    savedAt: new Date().toISOString(),
    title: updatedFields.title || current.title,
    content: content,
    excerpt: updatedFields.excerpt || current.excerpt,
    wordCount: words,
    summary: updatedFields.revisionSummary || 
      (updatedFields.status === 'scheduled' 
        ? `Dijadwalkan untuk ${updatedFields.scheduledAt || current.scheduledAt}`
        : (updatedFields.status === 'published' ? 'Pembaruan artikel rilis' : 'Pembaruan draf tersimpan'))
  };

  const merged = {
    ...current,
    ...updatedFields,
    updatedAt: now,
    wordCount: words,
    readTime,
    revisions: [revisionSnapshot, ...existingRevisions].slice(0, 20)
  };

  posts[index] = merged;
  localStorage.setItem(STORAGE_POSTS_KEY, JSON.stringify(posts));

  // Update metrik jika ada perubahan
  if (updatedFields.views !== undefined || updatedFields.likes !== undefined) {
    setDynamicMetrics(merged.slug, {
      views: merged.views,
      likes: merged.likes,
      shares: merged.shares,
      rating: merged.rating,
      totalRatings: merged.totalRatings
    });
  }

  // Sync ke Supabase jika sesi Admin Supabase terautentikasi
  if (await canSyncCloudWrite()) {
    const { error } = await supabase
      .from('blog_posts')
      .update({
        title: merged.title,
        slug: merged.slug,
        meta_title: merged.metaTitle,
        meta_description: merged.metaDescription,
        excerpt: merged.excerpt,
        content: merged.content,
        author: merged.author,
        author_avatar: merged.authorAvatar,
        author_bio: merged.authorBio,
        author_link: merged.authorLink,
        updated_at: merged.updatedAt,
        status: merged.status,
        thumbnail: merged.thumbnail,
        image_full: merged.imageFull,
        category: merged.category,
        tags: merged.tags,
        read_time: merged.readTime,
        word_count: merged.wordCount,
        reading_level: merged.readingLevel,
        featured: merged.featured,
        cover_video: merged.coverVideo || null,
        gallery: Array.isArray(merged.gallery) ? merged.gallery : []
      })
      .eq('slug', current.slug);

    if (error) {
      console.warn('⚠️ Gagal update post ke Supabase:', error.message);
      throw new Error(`Tersimpan di lokal, namun gagal sinkron update ke Supabase: ${error.message}`);
    }
  }

  return merged;
};

/**
 * 5a. Sampah (Trash) - hapus lunak agar artikel bisa dipulihkan
 */
export const getTrashedPosts = () => {
  try {
    const raw = localStorage.getItem(STORAGE_TRASH_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const saveTrashedPosts = (list) => {
  try {
    localStorage.setItem(STORAGE_TRASH_KEY, JSON.stringify(list));
  } catch {
    // ignore quota errors
  }
};

const archiveToTrash = (post, reason = 'manual') => {
  if (!post) return;
  const trash = getTrashedPosts().filter(t => t.id !== post.id);
  trash.unshift({ ...post, deletedAt: new Date().toISOString(), deleteReason: reason });
  saveTrashedPosts(trash.slice(0, 100));
};

export const restoreTrashedPost = async (identifier) => {
  const trash = getTrashedPosts();
  const target = trash.find(p => p.id === identifier || p.slug === identifier);
  if (!target) throw new Error('Artikel tidak ditemukan di sampah.');

  const postData = { ...target };
  delete postData.deletedAt;
  delete postData.deleteReason;
  const posts = await getAdminPosts();

  let slug = postData.slug;
  if (posts.some(p => p.slug === slug)) {
    slug = `${slug}-pulih-${Date.now().toString().slice(-4)}`;
  }

  const restored = {
    ...postData,
    slug,
    url: `/blog/${slug}`,
    updatedAt: new Date().toISOString().split('T')[0]
  };

  localStorage.setItem(STORAGE_POSTS_KEY, JSON.stringify([restored, ...posts]));
  saveTrashedPosts(trash.filter(p => p.id !== target.id));

  await insertPostToCloud(restored);
  return restored;
};

export const deleteTrashedPostPermanently = (identifier) => {
  const trash = getTrashedPosts();
  saveTrashedPosts(trash.filter(p => p.id !== identifier && p.slug !== identifier));
  return true;
};

export const emptyTrash = () => {
  saveTrashedPosts([]);
  return true;
};

/**
 * 5. Hapus Artikel (Delete)
 */
export const deletePost = async (identifier) => {
  const posts = await getAdminPosts();
  const target = posts.find(p => p.id === identifier || p.slug === identifier);
  if (!target) return false;

  archiveToTrash(target, 'single');

  const filtered = posts.filter(p => p.id !== identifier && p.slug !== identifier);
  localStorage.setItem(STORAGE_POSTS_KEY, JSON.stringify(filtered));

  // Sync delete ke Supabase jika sesi Admin Supabase terautentikasi
  if (await canSyncCloudWrite()) {
    const { error } = await supabase
      .from('blog_posts')
      .delete()
      .eq('slug', target.slug);

    if (error) {
      console.warn('⚠️ Gagal delete post dari Supabase:', error.message);
      throw new Error(`Dihapus dari lokal, namun gagal hapus di Supabase: ${error.message}`);
    }
  }

  return true;
};

/**
 * 6. Duplikasi Artikel (Duplicate as Draft)
 */
export const duplicatePost = async (identifier) => {
  const posts = await getAdminPosts();
  const source = posts.find(p => p.id === identifier || p.slug === identifier);
  if (!source) throw new Error('Artikel sumber tidak ditemukan.');

  const duplicatedData = {
    ...source,
    id: 'post_' + Date.now(),
    title: `${source.title} (Salinan)`,
    slug: `${source.slug}-salinan-${Date.now().toString().slice(-4)}`,
    status: 'draft',
    views: 0,
    likes: 0,
    shares: 0,
    rating: 5.0,
    totalRatings: 1,
    featured: false
  };

  return await createPost(duplicatedData);
};

/**
 * 7. Toggle Cepat Status (Published <-> Draft)
 */
export const togglePostStatus = async (identifier) => {
  const posts = await getAdminPosts();
  const target = posts.find(p => p.id === identifier || p.slug === identifier);
  if (!target) return null;

  const nextStatus = target.status === 'published' ? 'draft' : 'published';
  return await updatePost(identifier, { status: nextStatus });
};

/**
 * 8. Toggle Cepat Unggulan (Featured)
 */
export const togglePostFeatured = async (identifier) => {
  const posts = await getAdminPosts();
  const target = posts.find(p => p.id === identifier || p.slug === identifier);
  if (!target) return null;

  return await updatePost(identifier, { featured: !target.featured });
};

/**
 * 9. Manajemen Komentar Seluruh Blog (Moderasi)
 */
export const getAllComments = async () => {
  let comments = [];
  try {
    const raw = localStorage.getItem(STORAGE_COMMENTS_KEY);
    if (raw) comments = JSON.parse(raw);
  } catch {
    comments = [];
  }

  // Tarik juga komentar per-slug yang disimpan oleh sistem komentar public
  const posts = await getAdminPosts();
  posts.forEach(p => {
    try {
      const perSlugRaw = localStorage.getItem(`blog_comments_${p.slug}`);
      if (perSlugRaw) {
        const parsed = JSON.parse(perSlugRaw);
        if (Array.isArray(parsed)) {
          parsed.forEach(c => {
            if (!comments.some(item => item.id === c.id)) {
              comments.push({
                ...c,
                postSlug: p.slug,
                postTitle: p.title,
                status: c.status || 'approved'
              });
            }
          });
        }
      }
    } catch {
      // ignore
    }
  });

  // Jika Supabase aktif, ambil juga dari tabel blog_comments
  try {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('blog_comments')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && Array.isArray(data)) {
        data.forEach(c => {
          if (!comments.some(item => item.id === c.id)) {
            const matchedPost = posts.find(p => p.slug === c.post_slug);
            comments.push({
              id: c.id,
              postSlug: c.post_slug,
              postTitle: matchedPost?.title || c.post_slug,
              name: c.name,
              email: c.email,
              message: c.message,
              avatar: c.avatar,
              date: c.created_at,
              status: c.status || 'approved',
              adminReply: c.admin_reply || null,
              spamScore: c.spam_score || 0
            });
          }
        });
      }
    }
  } catch (err) {
    console.warn('Supabase comments fetch error:', err);
  }

  return comments.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
};

/**
 * 9b. Deteksi Spam Otomatis pada Komentar
 */
const SPAM_PATTERNS = [
  /https?:\/\/[^\s]+/gi,
  /\b(casino|judol|slot\s*gacor|viagra|crypto\s*giveaway|free\s*money|click\s*here|whatsapp\s*me|telegram\s*@)\b/i,
  /(.)\1{6,}/
];

export const detectSpamComment = (comment = {}) => {
  const text = `${comment.name || ''} ${comment.message || ''} ${comment.email || ''}`;
  let score = 0;
  const reasons = [];

  const urlMatches = text.match(/https?:\/\/[^\s]+/gi) || [];
  if (urlMatches.length >= 2) {
    score += 60;
    reasons.push(`${urlMatches.length} tautan eksternal`);
  } else if (urlMatches.length === 1) {
    score += 25;
    reasons.push('Mengandung tautan');
  }

  if (SPAM_PATTERNS[1].test(text)) {
    score += 70;
    reasons.push('Kata kunci promosi/spam terdeteksi');
  }

  if (SPAM_PATTERNS[2].test(text)) {
    score += 30;
    reasons.push('Karakter berulang mencurigakan');
  }

  if ((comment.message || '').trim().length < 3) {
    score += 20;
    reasons.push('Pesan terlalu singkat');
  }

  return {
    isSpam: score >= 60,
    score: Math.min(100, score),
    reasons
  };
};

export const scanCommentsForSpam = async () => {
  const all = await getAllComments();
  let flaggedCount = 0;
  const updated = all.map(c => {
    const check = detectSpamComment(c);
    if (check.isSpam && c.status !== 'spam') {
      flaggedCount++;
      return { ...c, status: 'spam', spamScore: check.score, spamReasons: check.reasons };
    }
    return { ...c, spamScore: check.score };
  });

  localStorage.setItem(STORAGE_COMMENTS_KEY, JSON.stringify(updated));
  return { flaggedCount, comments: updated };
};

/**
 * 9c. Balas Komentar oleh Admin
 */
export const replyToComment = async (commentId, postSlug, replyText, adminSession = null) => {
  const cleanReply = String(replyText || '').trim();
  if (!cleanReply) throw new Error('Isi balasan tidak boleh kosong.');

  const adminReply = {
    author: adminSession?.displayName || 'Admin Blog',
    role: adminSession?.role || 'Super Admin',
    avatar: adminSession?.avatar || '',
    message: cleanReply,
    repliedAt: new Date().toISOString()
  };

  const all = await getAllComments();
  const updated = all.map(c => (c.id === commentId ? { ...c, adminReply, status: 'approved' } : c));
  localStorage.setItem(STORAGE_COMMENTS_KEY, JSON.stringify(updated));

  if (postSlug) {
    const key = `blog_comments_${postSlug}`;
    const slugRaw = localStorage.getItem(key);
    if (slugRaw) {
      const list = JSON.parse(slugRaw);
      localStorage.setItem(
        key,
        JSON.stringify(list.map(c => (c.id === commentId ? { ...c, adminReply, status: 'approved' } : c)))
      );
    }
  }

  if (await canSyncCloudWrite() && commentId && !String(commentId).startsWith('local_')) {
    await supabase
      .from('blog_comments')
      .update({ admin_reply: adminReply, status: 'approved' })
      .eq('id', commentId)
      .catch(err => console.warn('Supabase reply sync warning:', err));
  }

  return adminReply;
};

export const deleteAdminComment = async (commentId, postSlug) => {
  // 1. Hapus dari general comments storage
  try {
    const all = await getAllComments();
    const filtered = all.filter(c => c.id !== commentId);
    localStorage.setItem(STORAGE_COMMENTS_KEY, JSON.stringify(filtered));

    // 2. Hapus dari per-slug storage
    if (postSlug) {
      const key = `blog_comments_${postSlug}`;
      const slugRaw = localStorage.getItem(key);
      if (slugRaw) {
        const list = JSON.parse(slugRaw);
        localStorage.setItem(key, JSON.stringify(list.filter(c => c.id !== commentId)));
      }
    }

    // 3. Sync Supabase jika sesi Admin Supabase terautentikasi dan ID valid (bukan ID lokal sementara)
    if (await canSyncCloudWrite() && commentId && !String(commentId).startsWith('local_')) {
      const { error } = await supabase.from('blog_comments').delete().eq('id', commentId);
      if (error) {
        console.warn('Error deleting comment from Supabase:', error.message);
        return false;
      }
    }
    return true;
  } catch (e) {
    console.warn('Error deleting comment:', e);
    return false;
  }
};

export const updateCommentStatus = async (commentId, postSlug, newStatus) => {
  try {
    const all = await getAllComments();
    const updated = all.map(c => c.id === commentId ? { ...c, status: newStatus } : c);
    localStorage.setItem(STORAGE_COMMENTS_KEY, JSON.stringify(updated));

    if (postSlug) {
      const key = `blog_comments_${postSlug}`;
      const slugRaw = localStorage.getItem(key);
      if (slugRaw) {
        const list = JSON.parse(slugRaw);
        localStorage.setItem(key, JSON.stringify(list.map(c => c.id === commentId ? { ...c, status: newStatus } : c)));
      }
    }

    if (await canSyncCloudWrite() && commentId && !String(commentId).startsWith('local_')) {
      await supabase
        .from('blog_comments')
        .update({ status: newStatus })
        .eq('id', commentId)
        .catch(err => console.warn('Supabase comment status sync warning:', err));
    }
    return true;
  } catch {
    return false;
  }
};

/**
 * 10. Manajemen Kategori & Tag (dengan sinkronisasi Supabase)
 */
export const getAdminCategories = () => {
  try {
    const raw = localStorage.getItem(STORAGE_CATEGORIES_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // fallback
  }
  return DEFAULT_SEED_CATEGORIES;
};

export const saveAdminCategories = (categories) => {
  try {
    localStorage.setItem(STORAGE_CATEGORIES_KEY, JSON.stringify(categories));
    canSyncCloudWrite().then(async (canSync) => {
      if (!canSync) return;
      const rows = (categories || []).map((cat, idx) => ({
        id: cat.id || `cat_${idx}_${generateSlug(cat.name || cat)}`,
        name: typeof cat === 'string' ? cat : cat.name,
        slug: generateSlug(typeof cat === 'string' ? cat : (cat.slug || cat.name)),
        description: cat.description || '',
        color: cat.color || '#06b6d4'
      }));
      if (rows.length > 0) {
        await supabase.from('blog_categories').upsert(rows).catch(() => {});
      }
    });
    return true;
  } catch {
    return false;
  }
};

/**
 * 11. Statistik Keseluruhan (Analytics & Metrics)
 */
export const getOverallBlogStats = async () => {
  const posts = await getAdminPosts();
  const comments = await getAllComments();

  const totalPosts = posts.length;
  const publishedPosts = posts.filter(p => p.status === 'published').length;
  const scheduledPosts = posts.filter(p => p.status === 'scheduled').length;
  const draftPosts = posts.filter(p => p.status === 'draft').length;
  const featuredPosts = posts.filter(p => p.featured).length;

  const totalViews = posts.reduce((sum, p) => sum + (Number(p.views) || 0), 0);
  const totalLikes = posts.reduce((sum, p) => sum + (Number(p.likes) || 0), 0);
  const totalShares = posts.reduce((sum, p) => sum + (Number(p.shares) || 0), 0);
  const avgRating = totalPosts > 0 
    ? (posts.reduce((sum, p) => sum + (Number(p.rating) || 5.0), 0) / totalPosts).toFixed(1)
    : "5.0";

  // Hitung postingan teratas berdasarkan views
  const topPosts = [...posts]
    .sort((a, b) => (b.views || 0) - (a.views || 0))
    .slice(0, 5);

  // Grouping kategori beserta jumlah artikel
  const categories = getAdminCategories();
  const categoryStats = categories.map(cat => ({
    ...cat,
    count: posts.filter(p => p.category?.toLowerCase() === cat.name.toLowerCase()).length
  }));

  // Metrik grafik tren 6 bulan terakhir - dihitung dari tanggal terbit artikel nyata
  const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const now = new Date();
  const monthlyData = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const prefix = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const monthPosts = posts.filter(p => String(p.date || '').startsWith(prefix));
    monthlyData.push({
      month: monthLabels[d.getMonth()],
      views: monthPosts.reduce((sum, p) => sum + (Number(p.views) || 0), 0),
      posts: monthPosts.length
    });
  }

  return {
    totalPosts,
    publishedPosts,
    scheduledPosts,
    draftPosts,
    featuredPosts,
    totalViews,
    totalLikes,
    totalShares,
    avgRating,
    totalComments: comments.length,
    topPosts,
    categoryStats,
    monthlyData,
    recentComments: comments.slice(0, 5)
  };
};

/**
 * 12. Backup & Restore Data Blog (Export / Import JSON)
 */
export const exportBlogBackup = async () => {
  const posts = await getAdminPosts();
  const comments = await getAllComments();
  const categories = getAdminCategories();

  const backupData = {
    version: "1.0",
    exportDate: new Date().toISOString(),
    blogTitle: "M. Syaiful Mukmin Blog",
    posts,
    comments,
    categories
  };

  const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `backup-blog-syaiful-${new Date().toISOString().split('T')[0]}.json`;
  a.click();
  URL.revokeObjectURL(url);
  return true;
};

export const importBlogBackup = async (jsonString, mode = 'merge') => {
  try {
    const data = JSON.parse(jsonString);
    if (!data.posts || !Array.isArray(data.posts)) {
      throw new Error("Format file JSON tidak valid. Properti 'posts' tidak ditemukan.");
    }

    if (mode === 'overwrite') {
      localStorage.setItem(STORAGE_POSTS_KEY, JSON.stringify(data.posts));
      if (Array.isArray(data.categories)) {
        localStorage.setItem(STORAGE_CATEGORIES_KEY, JSON.stringify(data.categories));
      }
    } else {
      // Merge mode
      const currentPosts = await getAdminPosts();
      const existingSlugs = new Set(currentPosts.map(p => p.slug));
      const merged = [...currentPosts];
      
      data.posts.forEach(p => {
        if (!existingSlugs.has(p.slug)) {
          merged.push(p);
        }
      });
      localStorage.setItem(STORAGE_POSTS_KEY, JSON.stringify(merged));
    }
    return { success: true, count: data.posts.length };
  } catch (err) {
    return { success: false, message: err.message };
  }
};

export const resetBlogToSeed = () => {
  localStorage.setItem(STORAGE_POSTS_KEY, JSON.stringify(DEFAULT_SEED_POSTS));
  localStorage.setItem(STORAGE_CATEGORIES_KEY, JSON.stringify(DEFAULT_SEED_CATEGORIES));
  return true;
};

/**
 * 12b. Cadangan Otomatis Harian (rotasi 7 snapshot terakhir)
 */
const listAutoBackupKeys = () => {
  try {
    return Object.keys(localStorage)
      .filter(k => k.startsWith(AUTO_BACKUP_PREFIX))
      .sort();
  } catch {
    return [];
  }
};

export const runAutoBackupIfDue = async () => {
  try {
    const todayKey = AUTO_BACKUP_PREFIX + new Date().toISOString().split('T')[0];
    const keys = listAutoBackupKeys();
    if (keys.includes(todayKey)) return null;

    const snapshot = {
      version: '1.0-auto',
      exportDate: new Date().toISOString(),
      posts: await getAdminPosts(),
      comments: await getAllComments(),
      categories: getAdminCategories()
    };
    localStorage.setItem(todayKey, JSON.stringify(snapshot));

    // Rotasi: simpan hanya AUTO_BACKUP_MAX snapshot terbaru
    const allKeys = listAutoBackupKeys();
    allKeys.slice(0, Math.max(0, allKeys.length - AUTO_BACKUP_MAX)).forEach(k => localStorage.removeItem(k));

    return todayKey;
  } catch {
    return null;
  }
};

export const getAutoBackups = () =>
  listAutoBackupKeys()
    .reverse()
    .map(key => {
      const raw = localStorage.getItem(key) || '';
      return {
        key,
        date: key.replace(AUTO_BACKUP_PREFIX, ''),
        sizeKb: Number(((raw.length * 2) / 1024).toFixed(1))
      };
    });

export const downloadAutoBackup = (key) => {
  const raw = localStorage.getItem(key);
  if (!raw) return false;
  const blob = new Blob([raw], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `auto-backup-${key.replace(AUTO_BACKUP_PREFIX, '')}.json`;
  a.click();
  URL.revokeObjectURL(url);
  return true;
};

/**
 * 13. Operasi Massal (Bulk / Batch Actions)
 */
export const bulkDeletePosts = async (identifiers = []) => {
  if (!Array.isArray(identifiers) || identifiers.length === 0) return 0;
  const posts = await getAdminPosts();
  const idSet = new Set(identifiers.map(String));
  
  const toDelete = posts.filter(p => idSet.has(String(p.id)) || idSet.has(String(p.slug)));
  const remaining = posts.filter(p => !idSet.has(String(p.id)) && !idSet.has(String(p.slug)));

  toDelete.forEach(p => archiveToTrash(p, 'bulk'));

  localStorage.setItem(STORAGE_POSTS_KEY, JSON.stringify(remaining));

  if (toDelete.length > 0 && await canSyncCloudWrite()) {
    const slugs = toDelete.map(p => p.slug);
    const { error } = await supabase.from('blog_posts').delete().in('slug', slugs);
    if (error) {
      console.warn('Gagal bulk delete dari Supabase:', error.message);
      throw new Error(`Dihapus dari lokal, namun gagal bulk delete di Supabase: ${error.message}`);
    }
  }

  return toDelete.length;
};

export const bulkUpdatePostStatus = async (identifiers = [], newStatus = 'published') => {
  if (!Array.isArray(identifiers) || identifiers.length === 0) return 0;
  const posts = await getAdminPosts();
  const idSet = new Set(identifiers.map(String));
  let count = 0;

  const updated = posts.map(p => {
    if (idSet.has(String(p.id)) || idSet.has(String(p.slug))) {
      count++;
      return {
        ...p,
        status: newStatus,
        updatedAt: new Date().toISOString().split('T')[0]
      };
    }
    return p;
  });

  localStorage.setItem(STORAGE_POSTS_KEY, JSON.stringify(updated));

  if (await canSyncCloudWrite()) {
    const slugs = posts.filter(p => idSet.has(String(p.id)) || idSet.has(String(p.slug))).map(p => p.slug);
    if (slugs.length > 0) {
      const { error } = await supabase.from('blog_posts').update({ status: newStatus }).in('slug', slugs);
      if (error) {
        console.warn('Gagal bulk update status ke Supabase:', error.message);
        throw new Error(`Tersimpan di lokal, namun gagal bulk update status di Supabase: ${error.message}`);
      }
    }
  }

  return count;
};

export const bulkUpdatePostCategory = async (identifiers = [], newCategory) => {
  if (!Array.isArray(identifiers) || identifiers.length === 0 || !newCategory) return 0;
  const posts = await getAdminPosts();
  const idSet = new Set(identifiers.map(String));
  let count = 0;

  const updated = posts.map(p => {
    if (idSet.has(String(p.id)) || idSet.has(String(p.slug))) {
      count++;
      return {
        ...p,
        category: newCategory,
        updatedAt: new Date().toISOString().split('T')[0]
      };
    }
    return p;
  });

  localStorage.setItem(STORAGE_POSTS_KEY, JSON.stringify(updated));

  if (await canSyncCloudWrite()) {
    const slugs = posts.filter(p => idSet.has(String(p.id)) || idSet.has(String(p.slug))).map(p => p.slug);
    if (slugs.length > 0) {
      const { error } = await supabase.from('blog_posts').update({ category: newCategory }).in('slug', slugs);
      if (error) {
        console.warn('Gagal bulk update category ke Supabase:', error.message);
        throw new Error(`Tersimpan di lokal, namun gagal bulk update kategori di Supabase: ${error.message}`);
      }
    }
  }

  return count;
};

/**
 * 13b. Tambah Tagar Massal (bulk add tags)
 */
export const bulkAddPostTags = async (identifiers = [], tagsToAdd = []) => {
  if (!Array.isArray(identifiers) || identifiers.length === 0) return 0;
  const cleanTags = (Array.isArray(tagsToAdd) ? tagsToAdd : String(tagsToAdd || '').split(','))
    .map(t => String(t || '').trim().toLowerCase())
    .filter(Boolean);
  if (cleanTags.length === 0) return 0;

  const posts = await getAdminPosts();
  const idSet = new Set(identifiers.map(String));
  let count = 0;
  const changed = [];

  const updated = posts.map(p => {
    if (idSet.has(String(p.id)) || idSet.has(String(p.slug))) {
      const currentTags = Array.isArray(p.tags) ? p.tags : [];
      const merged = Array.from(new Set([...currentTags, ...cleanTags]));
      if (merged.length !== currentTags.length) count++;
      changed.push({ slug: p.slug, tags: merged });
      return { ...p, tags: merged, updatedAt: new Date().toISOString().split('T')[0] };
    }
    return p;
  });

  localStorage.setItem(STORAGE_POSTS_KEY, JSON.stringify(updated));

  if (await canSyncCloudWrite()) {
    for (const item of changed) {
      const { error } = await supabase.from('blog_posts').update({ tags: item.tags }).eq('slug', item.slug);
      if (error) {
        console.warn('Gagal bulk tag update ke Supabase:', error.message);
        throw new Error(`Tersimpan di lokal, namun gagal sinkron tag ke Supabase: ${error.message}`);
      }
    }
  }

  return count;
};

/**
 * 13c. Ubah Penulis Massal (bulk change author)
 */
export const bulkUpdatePostAuthor = async (identifiers = [], newAuthor) => {
  if (!Array.isArray(identifiers) || identifiers.length === 0 || !String(newAuthor || '').trim()) return 0;
  const posts = await getAdminPosts();
  const idSet = new Set(identifiers.map(String));
  let count = 0;

  const updated = posts.map(p => {
    if (idSet.has(String(p.id)) || idSet.has(String(p.slug))) {
      count++;
      return {
        ...p,
        author: String(newAuthor).trim(),
        updatedAt: new Date().toISOString().split('T')[0]
      };
    }
    return p;
  });

  localStorage.setItem(STORAGE_POSTS_KEY, JSON.stringify(updated));

  if (await canSyncCloudWrite()) {
    const slugs = posts.filter(p => idSet.has(String(p.id)) || idSet.has(String(p.slug))).map(p => p.slug);
    if (slugs.length > 0) {
      const { error } = await supabase.from('blog_posts').update({ author: String(newAuthor).trim() }).in('slug', slugs);
      if (error) {
        console.warn('Gagal bulk update author ke Supabase:', error.message);
        throw new Error(`Tersimpan di lokal, namun gagal sinkron penulis ke Supabase: ${error.message}`);
      }
    }
  }

  return count;
};

/**
 * 14. Quick Ideas / Memo Ide Artikel Cepat
 */
const STORAGE_QUICK_IDEAS_KEY = 'blog_quick_ideas';

export const getQuickIdeas = () => {
  try {
    const raw = localStorage.getItem(STORAGE_QUICK_IDEAS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // fallback
  }
  return [
    {
      id: 'idea_1',
      title: 'Strategi Optimasi Core Web Vitals pada Single Page App',
      category: 'Teknologi',
      notes: 'Bahas LCP, CLS, FID/INP dan lazy loading gambar.',
      createdAt: new Date().toISOString()
    },
    {
      id: 'idea_2',
      title: 'Dokumentasi Visual Pertunjukan Teater Tradisi',
      category: 'Seni & Budaya',
      notes: 'Rangkuman persiapan panggung, tata cahaya panggung, dan wawancara aktor.',
      createdAt: new Date().toISOString()
    }
  ];
};

export const saveQuickIdea = (idea) => {
  try {
    const current = getQuickIdeas();
    const newIdea = {
      id: 'idea_' + Date.now(),
      title: idea.title.trim(),
      category: idea.category || 'Teknologi',
      notes: idea.notes?.trim() || '',
      createdAt: new Date().toISOString()
    };
    const updated = [newIdea, ...current];
    localStorage.setItem(STORAGE_QUICK_IDEAS_KEY, JSON.stringify(updated));

    canSyncCloudWrite().then(async (canSync) => {
      if (!canSync) return;
      await supabase.from('blog_quick_ideas').upsert({
        id: newIdea.id,
        title: newIdea.title,
        category: newIdea.category,
        notes: newIdea.notes,
        created_at: newIdea.createdAt
      }).catch(() => {});
    });

    return newIdea;
  } catch {
    return null;
  }
};

export const deleteQuickIdea = (id) => {
  try {
    const current = getQuickIdeas();
    const filtered = current.filter(i => i.id !== id);
    localStorage.setItem(STORAGE_QUICK_IDEAS_KEY, JSON.stringify(filtered));

    canSyncCloudWrite().then(async (canSync) => {
      if (!canSync) return;
      await supabase.from('blog_quick_ideas').delete().eq('id', id).catch(() => {});
    });

    return true;
  } catch {
    return false;
  }
};

/**
 * 16. Auto-Publish Scheduler untuk Artikel Terjadwal
 * Memeriksa artikel berstatus 'scheduled' yang waktunya sudah tiba dan menerbitkannya otomatis.
 */
export const runScheduledAutoPublish = async () => {
  // Baca data mentah (bukan getAdminPosts) karena pembacaan data juga menerbitkan
  // artikel jatuh tempo secara in-memory; scheduler ini yang menuliskannya + sinkron ke cloud.
  const stored = readStoredPosts();
  if (stored.length === 0) return [];

  const { posts: updatedPosts, duePosts } = applyDueScheduledPosts(stored);
  if (duePosts.length === 0) return [];

  localStorage.setItem(STORAGE_POSTS_KEY, JSON.stringify(updatedPosts));

  const today = new Date().toISOString().split('T')[0];
  if (await canSyncCloudWrite()) {
    const slugs = duePosts.map(p => p.slug).filter(Boolean);
    if (slugs.length > 0) {
      await supabase
        .from('blog_posts')
        .update({ status: 'published', date: today, updated_at: today })
        .in('slug', slugs)
        .catch(err => console.warn('Auto-publish Supabase sync warning:', err));
    }
  }

  return duePosts;
};

/**
 * 15. Content & SEO Quality Audit Metrics
 */
export const getContentAudit = (posts = []) => {
  if (!Array.isArray(posts) || posts.length === 0) {
    return {
      healthScore: 100,
      hasMetaDescPct: 100,
      hasThumbPct: 100,
      hasTagsPct: 100,
      avgWords: 0,
      needsImprovement: []
    };
  }

  let totalScore = 0;
  let hasMetaCount = 0;
  let hasThumbCount = 0;
  let hasTagsCount = 0;
  let totalWords = 0;
  const needsImprovement = [];

  posts.forEach(p => {
    let postScore = 0;
    const words = p.wordCount || (p.content ? p.content.trim().split(/\s+/).length : 0);
    totalWords += words;

    // Check criteria
    const hasMeta = Boolean(p.metaDescription && p.metaDescription.length >= 30);
    const hasThumb = Boolean(p.thumbnail && p.thumbnail.startsWith('http'));
    const hasTags = Boolean(Array.isArray(p.tags) && p.tags.length >= 2);
    const goodLength = words >= 300;

    if (hasMeta) { postScore += 25; hasMetaCount++; }
    if (hasThumb) { postScore += 25; hasThumbCount++; }
    if (hasTags) { postScore += 25; hasTagsCount++; }
    if (goodLength) { postScore += 25; }

    totalScore += postScore;

    if (postScore < 75) {
      needsImprovement.push({
        id: p.id,
        slug: p.slug,
        title: p.title,
        score: postScore,
        issues: [
          !hasMeta ? 'Meta Deskripsi Kurang' : null,
          !hasThumb ? 'Belum Ada Cover' : null,
          !hasTags ? 'Tagar < 2' : null,
          !goodLength ? 'Konten < 300 kata' : null
        ].filter(Boolean)
      });
    }
  });

  const count = posts.length;
  return {
    healthScore: Math.round(totalScore / count),
    hasMetaDescPct: Math.round((hasMetaCount / count) * 100),
    hasThumbPct: Math.round((hasThumbCount / count) * 100),
    hasTagsPct: Math.round((hasTagsCount / count) * 100),
    avgWords: Math.round(totalWords / count),
    needsImprovement: needsImprovement.slice(0, 5)
  };
};
