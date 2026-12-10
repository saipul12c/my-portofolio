/**
 * faqIntegration.js
 * Bridge for sharing FAQ data and logic with Live Chat system.
 */
import { faqsData, commitmentsData, softskillsData } from "#kb-datasets";
import { extractKeywords } from "../../../../../../utils/ai/nlpCore.js";

const faqCache = new Map();

export { extractKeywords };

export function clearFAQCache() {
  faqCache.clear();
}

/**
 * Preprocess FAQ data with keywords and categories for efficient matching
 */
export const preprocessFAQData = () => {
  if (faqCache.has('preprocessed')) return faqCache.get('preprocessed');

  const processed = faqsData.map((item, index) => {
    const question = item.question.toLowerCase();
    const answer = item.answer.toLowerCase();

    const questionKeywords = extractKeywords(question);
    const answerKeywords = extractKeywords(answer);

    const categories = [];
    const lowerText = `${question} ${answer}`;
    if (lowerText.includes('teknologi')) categories.push('teknologi');
    if (lowerText.includes('pendidikan')) categories.push('pendidikan');
    if (lowerText.includes('kreatif')) categories.push('kreativitas');
    if (lowerText.includes('fotografi')) categories.push('fotografi');
    if (lowerText.includes('digital')) categories.push('digital');
    if (lowerText.includes('guru')) categories.push('guru');
    if (lowerText.includes('belajar')) categories.push('belajar');
    if (lowerText.includes('komitmen') || lowerText.includes('janji')) categories.push('komitmen');

    return {
      ...item,
      id: `faq-${index}`,
      questionKeywords,
      answerKeywords,
      categories,
      questionLength: question.length,
      answerLength: answer.length,
      fullText: `${question} ${answer}`,
      source: 'faq'
    };
  });

  // Normalize and add commitments data
  if (commitmentsData && commitmentsData.commitments) {
    commitmentsData.commitments.forEach((item, index) => {
      const title = item.title || "";
      const question = `Komitmen Syaiful: ${title}`;
      const pointsText = item.key_points ? item.key_points.join(", ") : "";
      const answer = `${item.desc || ""}${item.key_points && item.key_points.length > 0 ? '\n\n📌 **Poin Utama:**\n' + item.key_points.map(p => `• ${p}`).join('\n') : ''}`;

      const questionKeywords = extractKeywords(`${question} syaiful komitmen kometmin komitment`);
      const answerKeywords = extractKeywords(`${item.desc || ""} ${pointsText}`);

      const categories = ['komitmen'];
      const lowerText = `${question} ${answer}`.toLowerCase();
      if (lowerText.includes('teknologi')) categories.push('teknologi');
      if (lowerText.includes('pendidikan')) categories.push('pendidikan');
      if (lowerText.includes('kreatif')) categories.push('kreativitas');

      processed.push({
        question,
        answer,
        id: `komit-${item.id || index}`,
        questionKeywords: [...new Set([...questionKeywords, 'syaiful', 'komitmen', 'kometmin', 'komitment', 'dedikasi'])],
        answerKeywords,
        categories,
        questionLength: question.length,
        answerLength: answer.length,
        fullText: `${question} ${answer}`,
        source: 'commitment'
      });
    });
  }

  // Soft skills sebagai entri FAQ (dipakai Bot.jsx halaman FAQ untuk jawaban
  // skill kaya metadata; jalur chat utama melewatkannya ke handler skills KB).
  const skillList = Array.isArray(softskillsData) ? softskillsData : (softskillsData?.skills || []);
  skillList.forEach((skill, index) => {
    if (!skill?.name) return;
    const question = skill.name.toLowerCase();
    const answer = `${skill.description || ''} Level: ${skill.level ?? ''} (${skill.experience ?? ''}%). Tags: ${(skill.tags || []).join(', ')}`.toLowerCase();
    processed.push({
      question: `Skill: ${skill.name}`,
      answer: skill.description || '',
      id: `skill-${index}`,
      questionKeywords: extractKeywords(question),
      answerKeywords: extractKeywords(answer),
      categories: ['softskill', String(skill.category || '').toLowerCase()].filter(Boolean),
      questionLength: question.length,
      answerLength: answer.length,
      fullText: `${question} ${answer}`,
      source: 'softskill',
      metadata: skill
    });
  });

  faqCache.set('preprocessed', processed);
  return processed;
};

/**
 * Advanced scoring logic for matching query with FAQ items
 */
export const calculateMatchScore = (query, faqItem) => {
  const q = query.toLowerCase().trim();
  let score = 0;

  // Exact matches bonus
  if (faqItem.question.toLowerCase().includes(q)) score += 150;
  if (faqItem.answer && faqItem.answer.toLowerCase().includes(q)) score += 100;

  const queryWords = q.split(/[^a-z0-9]+/).filter(word => word.length > 2);

  queryWords.forEach(word => {
    // Keyword matches
    if (faqItem.questionKeywords.includes(word)) score += 40;
    if (faqItem.answerKeywords.includes(word)) score += 20;

    // Partial matches
    if (word.length > 4) {
      const partial = word.substring(0, Math.floor(word.length * 0.7));
      faqItem.questionKeywords.forEach(kw => { if (kw.includes(partial)) score += 15; });
      faqItem.answerKeywords.forEach(kw => { if (kw.includes(partial)) score += 10; });
    }
  });

  // Synonym & Typo handling for all core portfolio areas
  const synonymGroups = {
    'belajar': ['pelajari', 'studi', 'pembelajaran', 'mengajar'],
    'guru': ['pendidik', 'pengajar', 'dosen'],
    'teknologi': ['digital', 'komputer', 'software', 'aplikasi'],
    'kreatif': ['inovasi', 'kreativitas', 'imajinasi'],
    'fotografi': ['foto', 'kamera', 'visual', 'gambar'],
    'komitmen': ['kometmin', 'komitmen', 'komitment', 'komit', 'janji', 'visi', 'dedikasi', 'prinsip', 'nilai', 'fondasi', 'misi'],
    'projek': ['proyek', 'projek', 'project', 'projects', 'aplikasi', 'karya', 'portofolio', 'portfolio', 'coding', 'web'],
    'sertifikat': ['sertif', 'sertifikat', 'sertipikat', 'sertifikasi', 'certificate', 'lisensi', 'piagam', 'kursus'],
    'galeri': ['gallery', 'galeri', 'kenangan', 'momen', 'foto', 'photo', 'album', 'shorts', 'video'],
    'pendidikan': ['kuliah', 'kampus', 'sarjana', 's1', 'sekolah', 'pendidikan', 'kkn', 'wisuda', 'skripsi', 'sidang', 'sempro', 'pgmi'],
    'kontak': ['hubungi', 'kontak', 'contact', 'email', 'sosmed', 'sosial', 'linkedin', 'github', 'instagram', 'telepon', 'wa', 'pesan'],
    'pengalaman': ['testimoni', 'testi', 'ulasan', 'review', 'pengalaman', 'klien']
  };

  Object.entries(synonymGroups).forEach(([mainWord, synonyms]) => {
    if (faqItem.categories.includes(mainWord) || (mainWord === 'komitmen' && faqItem.source === 'commitment')) {
      synonyms.forEach(synonym => {
        if (queryWords.includes(synonym)) score += 40;
        if (q.includes(synonym)) score += 50;
      });
    }
  });

  // Educational context bonus
  const educationTerms = ['pendidikan', 'sekolah', 'kelas', 'murid', 'siswa', 'kurikulum'];
  educationTerms.forEach(term => {
    if (q.includes(term) && faqItem.categories.includes('pendidikan')) score += 35;
  });

  // Brief query bonus for concise answers
  if (queryWords.length <= 3 && faqItem.answerLength < 500) score += 20;

  return score;
};

/**
 * Find best matching FAQ item for a given query
 */
export const findBestFAQMatch = (query) => {
  const q = query.toLowerCase().trim();
  if (!q || q.length < 2) return null;

  const processedFAQs = preprocessFAQData();

  // First pass: direct matches
  const directMatches = processedFAQs.filter(item =>
    item.question.toLowerCase().includes(q) ||
    item.answer.toLowerCase().includes(q)
  );

  if (directMatches.length > 0) {
    const bestDirect = directMatches.reduce((best, current) =>
      current.answerLength < best.answerLength ? current : best
    );
    return { item: bestDirect, score: 200, matchType: 'direct' };
  }

  // Second pass: advanced scoring
  const FAQ_STOPWORDS = new Set(['apa', 'bagaimana', 'gimana', 'cara', 'kenapa', 'mengapa', 'siapa', 'kapan', 'dimana', 'yang', 'dan', 'adalah', 'itu', 'ini', 'untuk', 'dengan', 'tentang', 'syaiful']);
  const allWords = q.split(/[^a-z0-9]+/).filter(word => word.length > 2);
  const contentWords = allWords.filter(word => !FAQ_STOPWORDS.has(word));
  const scoredFAQs = processedFAQs.map(item => {
    const matchedWords = contentWords.filter(word =>
      item.questionKeywords.includes(word) || item.answerKeywords.includes(word)
    ).length;
    return { item, score: calculateMatchScore(q, item), matchedWords };
  }).filter(result => result.score > 45)
    // Cegah satu kata generik (mis. nama "syaiful") membajak kueri yang jauh lebih
    // spesifik (mis. "kontak syaiful linkedin instagram"): kata konten (di luar
    // stopword & nama entitas) wajib mayoritas cocok dengan FAQ.
    // Kueri 2 kata konten wajib keduanya cocok (mis. "belajar react" tidak boleh
    // dibajak FAQ yang hanya memuat kata "belajar"); kueri 1 kata dikecualikan.
    .filter(result => {
      if (contentWords.length <= 1) return true;
      if (contentWords.length === 2) return result.matchedWords === 2;
      return result.matchedWords > contentWords.length / 2;
    });

  if (scoredFAQs.length === 0) return null;

  scoredFAQs.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.item.answerLength - b.item.answerLength;
  });

  return { ...scoredFAQs[0], matchType: 'semantic' };
};
