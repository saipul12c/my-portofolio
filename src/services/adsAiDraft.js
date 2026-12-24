/**
 * Pembantu draft iklan untuk dashboard admin (Fase 0 integrasi SaipulAI ↔ iklan).
 *
 * SaipulAI adalah mesin berbasis pengetahuan lokal (bukan LLM generatif),
 * jadi draft disusun deterministik dari topik: kata kunci topik dipetakan
 * ke intent/tag SaipulAI dan templat judul/deskripsi/CTA yang singkat.
 * Bila jawaban generateResponse() kebetulan berisi baris "Judul:/Deskripsi:/
 * CTA:", parseAdDraftFromAiReply() memakainya; selain itu pakai builder ini.
 */

const TOPIC_RULES = [
  {
    test: /(kelas|kursus|pelatihan|belajar|bootcamp|workshop|training)/i,
    intents: ['education'],
    tags: ['kelas', 'belajar'],
    cta: 'Ikuti Kelasnya',
    description: (topic) => `Pelajari ${topic} dengan materi praktis dan pendampingan langsung. Cocok untuk pemula sampai menengah.`,
  },
  {
    test: /(web|website|situs|aplikasi|software|landing)/i,
    intents: ['projects', 'web_tech'],
    tags: ['proyek', 'web'],
    cta: 'Lihat Portofolio',
    description: (topic) => `${topic} dibangun cepat, responsif, dan mudah dirawat. Konsultasi kebutuhanmu hari ini.`,
  },
  {
    test: /(jasa|layanan|hire|freelance|konsultan|konsultasi)/i,
    intents: ['contact', 'projects'],
    tags: ['jasa', 'kontak'],
    cta: 'Hubungi Sekarang',
    description: (topic) => `${topic} profesional dengan komunikasi jelas dan pengerjaan tepat waktu. Mulai dari konsultasi gratis.`,
  },
  {
    test: /(diskon|promo|potongan|gratis|murah|sale)/i,
    intents: ['suggestion'],
    tags: ['promo'],
    cta: 'Ambil Promonya',
    description: (topic) => `${topic} dalam waktu terbatas. Jangan sampai terlewat — klaim sekarang sebelum periode berakhir.`,
  },
  {
    test: /(skill|desain|ui|ux|programming|coding|react|javascript)/i,
    intents: ['skills'],
    tags: ['skill'],
    cta: 'Jelajahi Skill',
    description: (topic) => `Bukti nyata penguasaan ${topic} lewat proyek dan proses pengerjaan yang terdokumentasi.`,
  },
];

function titleCaseTopic(topic) {
  const cleaned = String(topic || '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.!?]+$/, '');
  if (!cleaned) return 'Penawaran Spesial untukmu';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

/**
 * Susun draft iklan dari topik bebas. Hasil mengikuti skema ad yang sama
 * dengan adsService (title/description/ctaLabel/tags/intents).
 */
export function buildAdDraft(topic) {
  const cleanTopic = String(topic || '').trim().replace(/\s+/g, ' ');
  const rule = TOPIC_RULES.find((r) => cleanTopic && r.test.test(cleanTopic));
  return {
    title: titleCaseTopic(cleanTopic),
    description: rule
      ? rule.description(cleanTopic.toLowerCase())
      : `${cleanTopic || 'Penawaran ini'} — informasi singkat, jelas, dan mudah ditindaklanjuti. Klik untuk detail selengkapnya.`,
    ctaLabel: rule?.cta || 'Selengkapnya',
    tags: rule?.tags ? [...rule.tags] : [],
    intents: rule?.intents ? [...rule.intents] : [],
  };
}

/**
 * Coba ambil draft dari teks jawaban AI berformat baris
 * "Judul: ... / Deskripsi: ... / CTA: ...". Return null bila tidak cocok.
 */
export function parseAdDraftFromAiReply(text) {
  if (typeof text !== 'string' || !text.trim()) return null;
  const pick = (label) => {
    const match = text.match(new RegExp(`${label}\\s*:\\s*(.+)`, 'i'));
    return match ? match[1].trim().slice(0, 200) : '';
  };
  const title = pick('Judul');
  if (!title) return null;
  return {
    title,
    description: pick('Deskripsi') || pick('DeskripsI'),
    ctaLabel: pick('CTA') || 'Selengkapnya',
    tags: [],
    intents: [],
  };
}

/**
 * Hasilkan draft: coba jawaban SaipulAI (generateResponse) dulu bila caller
 * menyediakan fungsi pembangkit, lalu fallback ke builder deterministik.
 */
export async function generateAdDraft(topic, generateWithAi) {
  const cleanTopic = String(topic || '').trim();
  if (typeof generateWithAi === 'function' && cleanTopic) {
    try {
      const prompt = `Buatkan draft iklan singkat untuk "${cleanTopic}". Balas persis dalam format baris:\nJudul: ...\nDeskripsi: ...\nCTA: ...`;
      const result = await generateWithAi(prompt);
      const replyText = typeof result === 'string' ? result : result?.reply || result?.text || '';
      const parsed = parseAdDraftFromAiReply(replyText);
      if (parsed) return { ...parsed, source: 'saipul-ai' };
    } catch {
      // Abaikan: fallback ke builder deterministik di bawah.
    }
  }
  return { ...buildAdDraft(cleanTopic), source: 'template' };
}
