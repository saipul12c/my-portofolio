/**
 * Grounded Multi-Source Reasoning & Synthesis Engine (Client-Side)
 *
 * Memungkinkan SaipulAI menulis kalimat baru hasil penalaran yang
 * dirangkai dari beberapa referensi data lokal (AI-base, FAQ, proyek,
 * blog, profil, keahlian, pengalaman, KKN, dokumen unggahan, dll.)
 * TANPA memanggil LLM eksternal dan TANPA mengarang fakta di luar referensi.
 */

import { getSynonyms } from './lexicalDatabase.js';

const STOPWORDS = new Set([
  // Indonesia
  'apa', 'apakah', 'adakah', 'siapa', 'dimana', 'mana', 'bagaimana', 'gimana',
  'kenapa', 'mengapa', 'kapan', 'berapa', 'yang', 'dan', 'atau', 'tetapi', 'tapi',
  'namun', 'di', 'ke', 'dari', 'pada', 'dalam', 'untuk', 'buat', 'dengan', 'oleh',
  'sebagai', 'seperti', 'ini', 'itu', 'tersebut', 'ada', 'adalah', 'ialah', 'yaitu',
  'bisa', 'dapat', 'akan', 'sudah', 'telah', 'sedang', 'harus', 'perlu', 'mau',
  'ingin', 'tolong', 'coba', 'saja', 'aja', 'nih', 'dong', 'kan', 'deh', 'ya', 'sih',
  'kok', 'lah', 'pun', 'tentang', 'ttg', 'soal', 'seputar', 'cara', 'hal', 'suatu',
  'saya', 'aku', 'kamu', 'anda', 'dia', 'mereka', 'kita', 'kami', 'lebih', 'sangat',
  'juga', 'karena', 'sebab', 'jika', 'kalau', 'kalo', 'bila', 'maka', 'agar', 'supaya',
  'hingga', 'sampai', 'antara', 'beda', 'bedanya', 'perbedaan', 'perbandingan',
  'bandingkan', 'dibanding', 'hubungan', 'kaitan', 'kaitannya', 'pengaruh', 'dampak',
  'menurut', 'jelaskan', 'ceritakan', 'rangkum', 'ringkas', 'simpulkan', 'kesimpulan',
  'gabungan', 'gabungkan', 'kombinasi', 'hubungkan', 'tidak', 'bukan', 'gak', 'nggak',
  'tak', 'semua', 'banyak', 'beberapa', 'setiap', 'lain', 'sama', 'saat', 'ketika',
  'serta', 'menggunakan', 'memanfaatkan', 'melalui', 'menjadi', 'memiliki', 'punya',
  'bahwa', 'tersebut', 'terkait', 'berdasarkan', 'secara', 'selain', 'hanya', 'harus',
  'akan', 'sudah', 'belum', 'saling', 'masing', 'sendiri', 'cenderung', 'utama',
  'pertama', 'kedua', 'terakhir', 'sehingga', 'biasa', 'biasanya', 'sering', 'selalu',
  'bagi', 'paling', 'baik', 'kurang', 'cukup', 'sekitar', 'misalnya', 'contoh',
  'yakni', 'maupun', 'ataupun', 'meski', 'meskipun', 'walau', 'walaupun', 'sedangkan',
  'sementara', 'kemudian',
  // English
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'what', 'who',
  'where', 'how', 'when', 'why', 'which', 'can', 'could', 'would', 'should', 'will',
  'do', 'does', 'did', 'have', 'has', 'had', 'in', 'on', 'at', 'to', 'for', 'with',
  'about', 'of', 'and', 'or', 'but', 'if', 'then', 'than', 'that', 'this', 'these',
  'those', 'from', 'by', 'as', 'it', 'its', 'they', 'them', 'their', 'we', 'our',
  'you', 'your', 'i', 'my', 'me', 'vs', 'versus', 'compare', 'comparison',
  'difference', 'between', 'relationship', 'connect', 'connection', 'combine',
  'explain', 'summarize', 'summary', 'conclusion', 'impact', 'effect', 'reason',
]);

const SOURCE_LABELS = {
  aiBase: 'AI-base',
  faq: 'FAQ',
  projects: 'Proyek',
  blogs: 'Blog',
  experiences: 'Pengalaman',
  softskills: 'Soft Skills',
  specializations: 'Spesialisasi',
  certificates: 'Sertifikat',
  languages: 'Tech Stack / Bahasa',
  education: 'Pendidikan',
  hobbies: 'Hobi',
  interests: 'Minat',
  profile: 'Profil',
  cards: 'Kartu Keahlian',
  visiMisi: 'Visi & Misi',
  academic_kkn: 'Laporan KKN',
  uploadedData: 'Dokumen Unggahan',
};

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenizeContent(text) {
  const words = normalize(text).split(' ');
  const tokens = [];
  for (const w of words) {
    if (w.length < 2) continue;
    if (STOPWORDS.has(w)) continue;
    tokens.push(w);
  }
  return tokens;
}

function extractBigrams(tokens) {
  const bigrams = new Set();
  for (let i = 0; i < tokens.length - 1; i++) {
    bigrams.add(`${tokens[i]} ${tokens[i + 1]}`);
  }
  return bigrams;
}

function expandTokenWithSynonyms(token) {
  const expanded = new Set([token]);
  try {
    const syns = getSynonyms(token);
    if (Array.isArray(syns)) {
      for (const s of syns) {
        const clean = normalize(s);
        if (clean && !clean.includes(' ') && clean.length >= 2 && !STOPWORDS.has(clean)) {
          expanded.add(clean);
        }
      }
    }
  } catch {
    // ignore synonym lookup errors
  }
  return expanded;
}

function toArray(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  if (typeof val === 'object') return [val];
  return [];
}

/**
 * Mengubah seluruh isi KB menjadi kumpulan "passage" referensi seragam.
 */
function buildCorpusFromKB(kb = {}) {
  const passages = [];
  const push = (source, title, content, meta = {}) => {
    const cleanContent = String(content || '').replace(/\s+/g, ' ').trim();
    if (!cleanContent || cleanContent.length < 15) return;
    passages.push({
      source,
      sourceLabel: SOURCE_LABELS[source] || source,
      title: String(title || '').replace(/\s+/g, ' ').trim(),
      content: cleanContent,
      meta,
    });
  };

  // 1. AI-base.json (key -> answer)
  const aiBaseObj = kb.aiBase || kb.AI || null;
  if (aiBaseObj && typeof aiBaseObj === 'object' && !Array.isArray(aiBaseObj)) {
    for (const [q, a] of Object.entries(aiBaseObj)) {
      if (typeof a === 'string') push('aiBase', q, a);
    }
  }

  // 2. FAQ
  for (const item of toArray(kb.faq || kb.faqs)) {
    if (item && (item.question || item.answer)) {
      push('faq', item.question || 'FAQ', item.answer || '');
    }
  }

  // 3. Projects
  for (const p of toArray(kb.projects)) {
    if (!p) continue;
    const title = p.title || p.name || 'Proyek';
    const tech = Array.isArray(p.tech || p.technologies || p.techStack)
      ? (p.tech || p.technologies || p.techStack).join(', ')
      : '';
    const desc = [p.description || p.desc || p.summary || '', tech ? `Teknologi: ${tech}.` : '']
      .filter(Boolean)
      .join(' ');
    push('projects', title, desc, { url: p.demoUrl || p.link || '/projects' });
  }

  // 4. Blogs
  for (const b of toArray(kb.blogs)) {
    if (!b) continue;
    const title = b.title || 'Artikel Blog';
    const tags = Array.isArray(b.tags) ? b.tags.join(', ') : '';
    const desc = [b.excerpt || b.summary || b.description || '', tags ? `Topik: ${tags}.` : '']
      .filter(Boolean)
      .join(' ');
    push('blogs', title, desc, { url: b.slug ? `/blog/${b.slug}` : '/blog' });
  }

  // 5. Experiences
  for (const e of toArray(kb.experiences)) {
    if (!e) continue;
    const title = [e.role || e.title || e.position, e.company || e.organization].filter(Boolean).join(' — ');
    const desc = e.description || e.summary || (Array.isArray(e.responsibilities) ? e.responsibilities.join('. ') : '');
    push('experiences', title || 'Pengalaman', desc);
  }

  // 6. Soft skills & specializations
  for (const s of toArray(kb.softskills || kb.skills)) {
    if (!s) continue;
    push('softskills', s.name || s.title || s.nama || 'Keahlian', s.description || s.deskripsi || s.desc || '');
  }
  for (const s of toArray(kb.specializations)) {
    if (!s) continue;
    push('specializations', s.name || s.title || 'Spesialisasi', s.description || s.desc || '');
  }

  // 7. Certificates
  for (const c of toArray(kb.certificates)) {
    if (!c) continue;
    const title = c.title || c.name || 'Sertifikat';
    const desc = [c.issuer || c.organizer || '', c.description || c.desc || '', c.date || c.year || '']
      .filter(Boolean)
      .join(' — ');
    push('certificates', title, desc);
  }

  // 8. Tech stack / languages
  for (const l of toArray(kb.languages)) {
    if (!l) continue;
    const title = l.nama || l.name || l.title || 'Bahasa/Teknologi';
    const desc = [l.deskripsi || l.description || '', l.penjelasan || ''].filter(Boolean).join(' ');
    push('languages', title, desc);
  }

  // 9. Education
  for (const ed of toArray(kb.education)) {
    if (!ed) continue;
    const title = ed.title || ed.name || ed.institution || 'Pendidikan';
    const desc = ed.description || ed.desc || ed.degree || '';
    push('education', title, desc);
  }

  // 10. Hobbies, interests, cards
  for (const h of toArray(kb.hobbies)) {
    if (!h) continue;
    const skills = Array.isArray(h.skills) ? `Keterampilan terkait: ${h.skills.join(', ')}.` : '';
    push('hobbies', h.title || h.name || 'Hobi', `${h.description || h.desc || ''} ${skills}`.trim());
  }
  for (const it of toArray(kb.interests)) {
    if (!it) continue;
    push('interests', it.title || it.name || 'Minat', it.description || it.desc || '');
  }
  for (const c of toArray(kb.cards)) {
    if (!c) continue;
    push('cards', c.title || c.name || 'Profil Keahlian', c.description || c.desc || c.text || '');
  }

  // 11. Profile & Visi Misi & KKN
  if (kb.profile && typeof kb.profile === 'object') {
    const p = kb.profile;
    const desc = [p.bio, p.description, p.summary, p.about].filter(Boolean).join(' ');
    push('profile', p.name || 'Profil Muhammad Syaiful Mukmin', desc);
  }
  if (kb.visiMisi && typeof kb.visiMisi === 'object') {
    if (kb.visiMisi.visi) push('visiMisi', 'Visi Utama', kb.visiMisi.visi);
    if (Array.isArray(kb.visiMisi.misi) && kb.visiMisi.misi.length) {
      push('visiMisi', 'Misi Strategis', kb.visiMisi.misi.join(' '));
    }
  }
  if (kb.kkn && typeof kb.kkn === 'object') {
    const k = kb.kkn;
    const text = [k.title, k.subtitle, k.location, k.period, k.duration].filter(Boolean).join('. ');
    push('academic_kkn', k.title || 'Laporan KKN Desa Kundan', text);
  }

  // 12. Uploaded documents
  for (const u of toArray(kb.uploadedData)) {
    if (!u) continue;
    const text = u.text || u.content || u.plainText || u.extractedText || u.preview || '';
    push('uploadedData', u.fileName || u.source || 'Dokumen Unggahan', String(text).slice(0, 1800), {
      fileName: u.fileName || null,
    });
  }

  return passages;
}

/**
 * Deteksi pola penalaran dari pertanyaan pengguna.
 */
export function detectReasoningMode(query) {
  const q = normalize(query);
  if (/\b(beda|bedanya|perbedaan|perbandingan|bandingkan|dibanding|vs|versus|difference|compare|comparison)\b/.test(q)) {
    return 'comparison';
  }
  if (/\b(hubungan|kaitan|kaitannya|terkait|gabungan|gabungkan|kombinasi|padukan|dipadukan|hubungkan|relationship|connection|combine)\b/.test(q)) {
    return 'connection';
  }
  if (/\b(kenapa|mengapa|dampak|pengaruh|akibat|sebab|faktor|impact|effect|reason|why)\b/.test(q)) {
    return 'causal';
  }
  if (/\b(cara|bagaimana|gimana|langkah|tahap|strategi|tips|menerapkan|membuat|membangun|how|steps|strategy)\b/.test(q)) {
    return 'howto_plan';
  }
  return 'synthesis';
}

/**
 * Memecah kueri perbandingan/hubungan menjadi dua sub-topik jika memungkinkan.
 * Contoh: "apa hubungan AI dan pendidikan?" -> ["ai", "pendidikan"]
 */
function splitDualTopics(query) {
  const cleaned = String(query || '')
    .replace(/^(apa|apakah|bagaimana|jelaskan|ceritakan|bandingkan|sebutkan|tolong|coba)\s+/i, '')
    .replace(/^(perbedaan|beda|bedanya|perbandingan|hubungan|kaitan|kaitannya|kombinasi|gabungan)\s+(antara|dari)?\s*/i, '')
    .replace(/[?!.]+$/g, '')
    .trim();

  const parts = cleaned.split(/\s+(?:dan|dengan|vs|versus|dibanding|dibandingkan|serta|and|with)\s+/i);
  if (parts.length === 2) {
    const a = parts[0].trim();
    const b = parts[1].trim();
    if (a.length >= 2 && b.length >= 2) return [a, b];
  }
  return null;
}

/**
 * Menilai relevansi kumpulan passage menggunakan bobot token IDF sederhana,
 * sinonim, dan kecocokan frasa/bigram.
 */
function scorePassages(queryText, corpus) {
  const qTokens = [...new Set(tokenizeContent(queryText))];
  if (qTokens.length === 0 || corpus.length === 0) return [];

  const qBigrams = extractBigrams(tokenizeContent(queryText));
  const expandedQuery = qTokens.map((t) => ({
    raw: t,
    variants: expandTokenWithSynonyms(t),
  }));

  // Hitung Document Frequency sederhana untuk pembobotan IDF
  const df = new Map();
  const tokenizedDocs = corpus.map((p) => {
    const titleToks = new Set(tokenizeContent(p.title));
    const bodyToks = new Set(tokenizeContent(p.content));
    const allToks = new Set([...titleToks, ...bodyToks]);
    for (const tok of allToks) {
      df.set(tok, (df.get(tok) || 0) + 1);
    }
    return { p, titleToks, bodyToks, allToks, bigrams: extractBigrams(tokenizeContent(`${p.title} ${p.content}`)) };
  });

  const N = corpus.length;
  const maxPossibleWeight = expandedQuery.reduce((sum, qItem) => {
    const docFreq = df.get(qItem.raw) || 0;
    const idf = Math.log(1 + (N - docFreq + 0.5) / (docFreq + 0.5));
    return sum + Math.max(0.5, idf);
  }, 0);

  const scored = [];
  for (const doc of tokenizedDocs) {
    let matchedWeight = 0;
    let matchedCount = 0;
    let titleHitCount = 0;
    const matchedTerms = [];

    for (const qItem of expandedQuery) {
      const docFreq = df.get(qItem.raw) || 0;
      const idf = Math.max(0.5, Math.log(1 + (N - docFreq + 0.5) / (docFreq + 0.5)));

      let hitTitle = false;
      let hitBody = false;
      for (const v of qItem.variants) {
        if (doc.titleToks.has(v)) { hitTitle = true; break; }
        if (doc.bodyToks.has(v)) { hitBody = true; }
      }

      if (hitTitle || hitBody) {
        matchedCount++;
        matchedTerms.push(qItem.raw);
        if (hitTitle) {
          titleHitCount++;
          matchedWeight += idf * 1.15;
        } else {
          matchedWeight += idf * 0.9;
        }
      }
    }

    if (matchedCount === 0) continue;

    // Bonus bigram untuk frasa yang persis nyambung
    let bigramBonus = 0;
    for (const bg of qBigrams) {
      if (doc.bigrams.has(bg)) bigramBonus += 0.12;
    }

    const coverage = matchedCount / qTokens.length;
    const weightedScore = maxPossibleWeight > 0 ? matchedWeight / maxPossibleWeight : 0;
    const titleBonus = titleHitCount / qTokens.length * 0.12;
    const finalScore = Math.min(1, weightedScore * 0.65 + coverage * 0.25 + titleBonus + bigramBonus);

    if (finalScore >= 0.26) {
      scored.push({
        ...doc.p,
        score: Math.round(finalScore * 1000) / 1000,
        coverage: Math.round(coverage * 100) / 100,
        matchedTerms,
      });
    }
  }

  return scored.sort((a, b) => b.score - a.score);
}

/**
 * Mengambil referensi paling relevan dari seluruh KB (mendukung kueri 2 topik).
 */
export function retrieveReferencePassages(query, knowledgeBase = {}, maxResults = 4) {
  const corpus = buildCorpusFromKB(knowledgeBase);
  if (corpus.length === 0) return [];

  const mode = detectReasoningMode(query);
  const dual = (mode === 'comparison' || mode === 'connection') ? splitDualTopics(query) : null;

  let candidates = [];
  if (dual) {
    const hitsA = scorePassages(dual[0], corpus).slice(0, 2);
    const hitsB = scorePassages(dual[1], corpus).slice(0, 2);
    const combined = scorePassages(query, corpus).slice(0, 2);
    // Utamakan 1 referensi terbaik dari masing-masing sisi agar perbandingan/hubungan benar-benar seimbang
    candidates = [
      ...(hitsA[0] ? [hitsA[0]] : []),
      ...(hitsB[0] ? [hitsB[0]] : []),
      ...hitsA.slice(1),
      ...hitsB.slice(1),
      ...combined,
    ];
  } else {
    candidates = scorePassages(query, corpus).slice(0, maxResults * 2);
  }

  // Deduplikasi berdasarkan judul + potongan awal konten
  const seen = new Set();
  const deduped = [];
  for (const c of candidates) {
    const key = `${normalize(c.title).slice(0, 60)}::${normalize(c.content).slice(0, 60)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(c);
    if (deduped.length >= maxResults) break;
  }

  return deduped;
}

/**
 * Mengekstrak kalimat inti paling informatif dari sebuah teks referensi.
 */
function extractCoreSentence(text, maxLen = 240) {
  const sentences = String(text || '')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 18);
  const picked = sentences[0] || String(text || '').trim();
  if (picked.length <= maxLen) return picked.replace(/[.!?]*$/, '.');
  return picked.slice(0, maxLen).replace(/\s+\S*$/, '') + '...';
}

/**
 * Mencari kata kunci penghubung (bridge concepts) yang muncul di >= 2 referensi.
 */
function findSharedConcepts(passages = []) {
  if (passages.length < 2) return [];
  const docCount = new Map();
  for (const p of passages) {
    const uniqueToks = new Set(tokenizeContent(`${p.title} ${p.content}`));
    for (const t of uniqueToks) {
      if (t.length < 4) continue;
      docCount.set(t, (docCount.get(t) || 0) + 1);
    }
  }
  return [...docCount.entries()]
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([word]) => word);
}

function lowerLeadingIfSafe(sentence) {
  const s = String(sentence || '').trim();
  if (!s) return s;
  const firstWord = s.split(/\s+/)[0] || '';
  if (/^[A-Z0-9]{2,}/.test(firstWord) || /^(React|Vite|Tailwind|Supabase|JavaScript|TypeScript|Git|Docker|Google|UIN|PostgreSQL|Firebase|Syaiful|Muhammad|SaipulAI)\b/.test(firstWord)) {
    return s;
  }
  return s.charAt(0).toLowerCase() + s.slice(1);
}

/**
 * Membersihkan label judul agar enak dibaca di dalam kalimat penalaran baru.
 */
function shortLabel(title, fallback = 'topik terkait') {
  const clean = String(title || '')
    .replace(/^(apa itu|apa saja|apa perbedaan|apa kelebihan|apa manfaat|apa|apakah|bagaimana cara|bagaimana|kenapa|mengapa|siapa)\s+/i, '')
    .replace(/[?!.]+$/g, '')
    .trim();
  if (!clean) return fallback;
  return clean.length > 55 ? clean.slice(0, 52).replace(/\s+\S*$/, '') + '...' : clean;
}

/**
 * Merangkai kalimat penalaran baru berdasarkan referensi KB yang ditemukan.
 */
export function synthesizeReasonedAnswer(query, passages = [], options = {}) {
  if (!Array.isArray(passages) || passages.length === 0) return null;

  const lang = options.language === 'en' ? 'en' : 'id';
  const mode = options.mode || detectReasoningMode(query);
  const dual = (mode === 'comparison' || mode === 'connection') ? splitDualTopics(query) : null;
  const shared = findSharedConcepts(passages);

  const facts = passages.map((p) => ({
    label: shortLabel(p.title),
    core: extractCoreSentence(p.content, 240),
    sourceLabel: p.sourceLabel,
    title: p.title,
    score: p.score,
  }));

  const parts = [];

  if (lang === 'en') {
    if (mode === 'comparison' && facts.length >= 2) {
      parts.push(`Based on ${facts.length} references in the knowledge base, here is a reasoned comparison:`);
      parts.push(`• **${facts[0].label}**: ${facts[0].core}`);
      parts.push(`• **${facts[1].label}**: ${facts[1].core}`);
      const bridgeText = shared.length
        ? `Both concepts intersect around **${shared.join(', ')}**, yet they serve different roles depending on the goal described above.`
        : `Comparing both descriptions, each addresses a distinct need—choose the first when its core strength fits better, or the second for the complementary angle.`;
      parts.push(`**Synthesis:** ${bridgeText}`);
    } else if (mode === 'connection' && facts.length >= 2) {
      parts.push(`Connecting **${facts[0].label}** and **${facts[1].label}** from the local references:`);
      parts.push(`First, ${lowerLeadingIfSafe(facts[0].core)} On the other hand, ${lowerLeadingIfSafe(facts[1].core)}`);
      const bridgeText = shared.length
        ? `When combined, they reinforce each other through **${shared.join(', ')}**.`
        : `Putting both together creates a more complete workflow than using either concept alone.`;
      parts.push(`**Reasoned takeaway:** ${bridgeText}`);
    } else {
      parts.push(`From ${facts.length} relevant reference${facts.length > 1 ? 's' : ''}, this can be synthesized as follows:`);
      parts.push(facts.map((f) => f.core).join(' '));
      if (facts.length >= 2 && shared.length) {
        parts.push(`**Key connection:** These notes converge on **${shared.join(', ')}**.`);
      }
    }
    const refs = facts.map((f) => `${f.sourceLabel}: "${f.title}"`).join('; ');
    parts.push(`📚 **References:** ${refs}`);
  } else {
    if (mode === 'comparison' && facts.length >= 2) {
      const topicA = dual ? dual[0] : facts[0].label;
      const topicB = dual ? dual[1] : facts[1].label;
      parts.push(`Berdasarkan penelusuran ${facts.length} referensi lokal, berikut perbandingan antara **${topicA}** dan **${topicB}**:`);
      parts.push(`• **${facts[0].label}:** ${facts[0].core}`);
      parts.push(`• **${facts[1].label}:** ${facts[1].core}`);
      const extra = facts[2] ? ` Sebagai konteks tambahan terkait **${facts[2].label}**, ${facts[2].core}` : '';
      const conclusion = shared.length
        ? `Jika keduanya dihubungkan, titik temunya ada pada **${shared.join(', ')}**, namun fungsi dan fokus utamanya berbeda sesuai peran masing-masing di atas.${extra}`
        : `Dari dua referensi tersebut, keduanya saling melengkapi untuk tujuan yang berbeda—pilihan terbaik bergantung pada konteks kebutuhan yang ingin diselesaikan.${extra}`;
      parts.push(`**Kesimpulan penalaran:** ${conclusion}`);
    } else if (mode === 'connection' && facts.length >= 2) {
      const topicA = dual ? dual[0] : facts[0].label;
      const topicB = dual ? dual[1] : facts[1].label;
      parts.push(`Jika kita hubungkan **${topicA}** dan **${topicB}** berdasarkan referensi yang ada:`);
      parts.push(`Pertama, pada aspek **${facts[0].label}**, ${lowerLeadingIfSafe(facts[0].core)} Di sisi lain, pada aspek **${facts[1].label}**, ${lowerLeadingIfSafe(facts[1].core)}`);
      const bridgeText = shared.length
        ? `Keduanya saling menguatkan lewat konsep bersama yaitu **${shared.join(', ')}**, sehingga ketika dipadukan dapat menghasilkan pemahaman atau solusi yang lebih utuh.`
        : `Ketika kedua gagasan tersebut digabungkan, satu aspek memberi landasan sementara aspek lainnya memperkuat penerapan praktisnya.`;
      parts.push(`**Kesimpulan penalaran:** ${bridgeText}`);
    } else if (mode === 'causal') {
      parts.push(`Berdasarkan penalaran dari ${facts.length} referensi terkait:`);
      const lead = facts[0].core;
      const support = facts.slice(1).map((f) => `Selain itu, terkait **${f.label}**, ${lowerLeadingIfSafe(f.core)}`).join(' ');
      parts.push(`${lead}${support ? ' ' + support : ''}`);
      if (shared.length) {
        parts.push(`**Inti hubungan sebab-akibat:** Keterkaitan utamanya bertumpu pada **${shared.join(', ')}**.`);
      }
    } else if (mode === 'howto_plan') {
      parts.push(`Merangkum ${facts.length} referensi yang tersedia, berikut alur yang bisa diterapkan:`);
      facts.forEach((f, idx) => {
        parts.push(`${idx + 1}. **${f.label}:** ${f.core}`);
      });
      if (facts.length >= 2) {
        const tail = shared.length
          ? `Pastikan seluruh langkah tetap terhubung pada aspek **${shared.join(', ')}** agar hasilnya konsisten.`
          : `Dengan menjalankan poin-poin di atas secara berurutan, setiap konsep saling mendukung dalam satu alur kerja.`;
        parts.push(`**Ringkasan penerapan:** ${tail}`);
      }
    } else {
      parts.push(`Dari ${facts.length} referensi yang saya baca, berikut rangkuman hasil penalaran:`);
      if (facts.length === 1) {
        parts.push(facts[0].core);
      } else {
        const combined = facts.map((f, idx) => {
          if (idx === 0) return `Pertama, ${f.core}`;
          if (idx === facts.length - 1) return `Terakhir, terkait **${f.label}**, ${f.core}`;
          return `Selanjutnya, ${f.core}`;
        });
        parts.push(combined.join(' '));
        if (shared.length) {
          parts.push(`**Benang merah:** Keseluruhan referensi tersebut saling bertemu pada konsep **${shared.join(', ')}**.`);
        }
      }
    }

    const refs = facts.map((f) => `${f.sourceLabel}: "${f.title}"`).join(' · ');
    parts.push(`📚 **Referensi yang digunakan:** ${refs}`);
  }

  const avgScore = passages.reduce((sum, p) => sum + (p.score || 0), 0) / passages.length;
  const multiSourceBonus = new Set(passages.map((p) => p.source)).size >= 2 ? 0.08 : 0;
  const confidence = Math.max(0.45, Math.min(0.92, Math.round((avgScore + multiSourceBonus) * 100) / 100));

  return {
    text: parts.join('\n\n'),
    mode,
    sharedConcepts: shared,
    sources: passages.map((p) => ({
      source: p.source,
      sourceLabel: p.sourceLabel,
      title: p.title,
      score: p.score,
    })),
    confidence,
  };
}

/**
 * Entry point utama: mencari referensi lintas KB lalu menulis kalimat penalaran baru.
 * Mengembalikan null bila tidak ada cukup bukti referensi (mencegah halusinasi).
 */
export function generateReasonedResponse(query, knowledgeBase = {}, options = {}) {
  const q = String(query || '').trim();
  if (q.length < 4) return null;

  const qTokens = tokenizeContent(q);
  if (qTokens.length === 0) return null;

  const mode = detectReasoningMode(q);
  const passages = retrieveReferencePassages(q, knowledgeBase, options.maxResults || 4);
  if (passages.length === 0) return null;

  // Guard anti-halusinasi: harus ada setidaknya 1 referensi cukup kuat atau
  // 2 referensi komplementer dengan cakupan kata kunci yang nyata.
  const topScore = passages[0].score || 0;
  const topCoverage = passages[0].coverage || 0;
  const isDualStrong = (mode === 'comparison' || mode === 'connection')
    && passages.length >= 2
    && passages[0].score >= 0.32
    && passages[1].score >= 0.30;

  if (!isDualStrong && (topScore < 0.42 || topCoverage < 0.34)) {
    return null;
  }

  return synthesizeReasonedAnswer(q, passages, { ...options, mode });
}

export default {
  detectReasoningMode,
  retrieveReferencePassages,
  synthesizeReasonedAnswer,
  generateReasonedResponse,
};
