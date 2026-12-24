/**
 * Unified NLP Core Utilities
 * Sentralisasi tokenisasi, stop-words, sinonim, dan intent detection
 * untuk seluruh AI di proyek my-porto (SaipulAI, Blog AI, Project AI, SoftSkills AI, FAQ AI).
 */

// Daftar stop-words terpadu (Bahasa Indonesia & English)
export const STOP_WORDS = new Set([
  // Kata hubung & depan
  'yang', 'dan', 'di', 'ke', 'dari', 'pada', 'dalam', 'untuk', 'dengan', 'oleh',
  'tentang', 'seperti', 'sebagai', 'atau', 'serta', 'namun', 'tetapi', 'karena',
  'sehingga', 'jika', 'bila', 'agar', 'supaya', 'meski', 'walau', 'tanpa',
  
  // Kata ganti & penunjuk
  'ini', 'itu', 'tersebut', 'dia', 'ia', 'mereka', 'kita', 'kami', 'saya', 'aku',
  'kamu', 'anda', 'kalian', 'siapa', 'apa', 'mana', 'kapan', 'bagaimana', 'mengapa',
  'kenapa', 'apakah', 'adakah', 'adalah', 'ialah', 'yaitu', 'merupakan',
  
  // Kata bantu & partikel
  'ada', 'bisa', 'dapat', 'akan', 'telah', 'sudah', 'sedang', 'lagi', 'masih',
  'belum', 'jangan', 'bukan', 'tidak', 'tak', 'hanya', 'cuma', 'saja', 'pun',
  'lah', 'kah', 'tah', 'sih', 'dong', 'deh', 'ya', 'kan', 'kok', 'banget', 'sangat',
  'paling', 'lebih', 'kurang', 'terlalu', 'pula', 'juga',
  
  // English common stop words
  'the', 'is', 'at', 'which', 'on', 'a', 'an', 'and', 'or', 'in', 'with', 'for', 'to', 'of'
]);

// Kamus sinonim & istilah terpadu
export const SYNONYM_MAP = {
  // Skill & Keahlian
  'kemampuan': 'skill',
  'keahlian': 'skill',
  'kompetensi': 'skill',
  'kecakapan': 'skill',
  'kemahiran': 'experience',
  'penguasaan': 'experience',
  'jam terbang': 'experience',
  'tingkat': 'level',
  'level': 'level',
  'lvl': 'level',

  // Proyek & Portofolio
  'proyek': 'project',
  'project': 'project',
  'portofolio': 'project',
  'portfolio': 'project',
  'karya': 'project',
  'aplikasi': 'project',
  'website': 'project',
  'web': 'project',
  'sistem': 'project',

  // Artikel & Blog
  'artikel': 'blog',
  'tulisan': 'blog',
  'bacaan': 'blog',
  'posting': 'blog',
  'post': 'blog',
  'postingan': 'blog',

  // Sertifikat & Prestasi
  'sertifikat': 'certificate',
  'sertifikasi': 'certificate',
  'lisensi': 'certificate',
  'piagam': 'certificate',
  'ijazah': 'certificate',
  'penghargaan': 'certificate',
  'award': 'certificate',

  // Testimoni & Review
  'testimoni': 'testimonial',
  'testimonial': 'testimonial',
  'ulasan': 'testimonial',
  'review': 'testimonial',
  'rekomendasi': 'testimonial',
  'pendapat': 'testimonial',
  'kata orang': 'testimonial',

  // Pemilik / Author
  'saipul': 'owner',
  'syaiful': 'owner',
  'mukmin': 'owner',
  'pembuat': 'owner',
  'pemilik': 'owner',
  'author': 'owner',
  'penulis': 'owner',
  'profil': 'profile',
  'biodata': 'profile',
  'tentang': 'profile',
  'biografi': 'profile',

  // Fotografi
  'foto': 'photography',
  'fotografi': 'photography',
  'gambar': 'photography',
  'kamera': 'photography',
  'jepretan': 'photography',

  // Kontak
  'kontak': 'contact',
  'hubungi': 'contact',
  'email': 'contact',
  'whatsapp': 'contact',
  'wa': 'contact'
};

/**
 * Membersihkan teks dari karakter non-alfanumerik berlebih
 */
export const cleanText = (text = '') => {
  if (typeof text !== 'string') return '';
  return text
    .toLowerCase()
    .replace(/[^\w\s\d-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

/**
 * Mengubah kalimat menjadi token kata individual
 */
export const tokenize = (text = '') => {
  const cleaned = cleanText(text);
  if (!cleaned) return [];
  return cleaned.split(/\s+/).filter(word => word.length > 1);
};

/**
 * Mengekstraksi kata kunci bermakna (membuang stop-words & duplikat)
 */
export const extractKeywords = (text = '') => {
  const tokens = tokenize(text);
  const keywords = tokens.filter(word => !STOP_WORDS.has(word));
  return [...new Set(keywords)];
};

// Penanda pertanyaan pengetahuan umum / tugas generik yang tidak boleh dibajak
// oleh entri nama entitas portofolio (mis. "Indonesia" pada kartu bahasa).
const GENERAL_KNOWLEDGE_PATTERN = /\b(presiden|wakil presiden|ibukota|ibu kota|kenapa|mengapa|sejarah|dimana|di mana|kapan|warna|langit|planet|gravitasi|fotosintesis|hukum|teori|rumus|dunia|piala dunia|kurs|saham|cuaca|olahraga|film|resep)\b/i;

// Konteks yang menandakan query memang tentang portofolio/Syaiful/SaipulAI.
const PORTFOLIO_CONTEXT_PATTERN = /\b(syaiful|saipul|mukmin|portofolio|portfolio|profil|profile|kamu|anda|bot|saipulai|website|web ini|halaman|kontak|contact|hobi|skill|keahlian|sertifikat|bahasa pemrograman|tech stack|proyek|project|aplikasi)\b/i;

/**
 * True bila query adalah pertanyaan pengetahuan umum murni (bukan tentang
 * portofolio/Syaiful/SaipulAI). Dipakai untuk mencegah pencarian entitas KB
 * membajak jawaban, contoh: "Siapa presiden pertama Indonesia?" tidak boleh
 * dijawab dengan kartu "Bahasa Indonesia".
 */
export const isGeneralKnowledgeQuestion = (text = '') => {
  const query = String(text || '').toLowerCase();
  if (!query) return false;
  return GENERAL_KNOWLEDGE_PATTERN.test(query) && !PORTFOLIO_CONTEXT_PATTERN.test(query);
};

export default {
  STOP_WORDS,
  SYNONYM_MAP,
  cleanText,
  tokenize,
  extractKeywords,
  isGeneralKnowledgeQuestion
};

