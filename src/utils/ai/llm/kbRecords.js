/**
 * Shared Knowledge Base Record Extractor (Single Source of Truth)
 * Digunakan bersama oleh corpusBuilder.js (training SaipulLM) dan
 * reasoningSynthesizer.js (referensi penalaran multi-sumber) agar tidak ada
 * duplikasi logika pembacaan dataset maupun ketidaksesuaian nama field.
 */

import {
  sanitizeForAIReference,
  extractSafeObjectSummary,
  isSafeCommunityMessage,
} from './safeTextSanitizer.js';

export const KB_SOURCE_LABELS = {
  aiBase: 'AI-base',
  faq: 'FAQ',
  projects: 'Proyek',
  blogs: 'Blog',
  experiences: 'Pengalaman',
  skills: 'Keahlian & Soft Skills',
  softskills: 'Soft Skills',
  specializations: 'Spesialisasi',
  certificates: 'Sertifikat',
  collaborations: 'Kolaborasi',
  languages: 'Tech Stack / Bahasa',
  education: 'Pendidikan',
  hobbies: 'Hobi',
  interests: 'Minat',
  profile: 'Profil',
  authorProfiles: 'Profil Penulis',
  cards: 'Kartu Keahlian',
  visiMisi: 'Visi & Misi',
  academic_kkn: 'Laporan KKN',
  documents: 'Dokumentasi',
  plannedVersions: 'Roadmap Versi',
  riwayat: 'Riwayat SaipulAI',
  aiDoc: 'Dokumentasi SaipulAI',
  commitments: 'Komitmen',
  testimonials: 'Testimoni',
  galleryAlbums: 'Album Galeri',
  photos: 'Fotografi',
  streamingVideos: 'Video Streaming',
  streamingShorts: 'Short Video',
  portalPlatforms: 'Platform & Sosial',
  sitePages: 'Navigasi Halaman',
  comingsoon: 'Fitur Mendatang',
  maintenance: 'Status Sistem',
  qodam: 'Qodam',
  zodiac: 'Zodiak',
  discussionRoom: 'Diskusi Komunitas',
  benchmarkLearner: 'Q&A Terverifikasi',
  uploadedData: 'Dokumen Unggahan',
};

function toArray(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  if (typeof val === 'object') return [val];
  return [];
}

/**
 * Mengekstrak seluruh record teks aman dari Knowledge Base.
 * @param {object} kb
 * @param {object} options
 * @param {boolean} options.stripRedactionPlaceholders - Hapus [REDACTED_*] untuk korpus BPE/LM
 * @param {number} options.maxContentChars - Batas karakter per konten (default 2500)
 * @param {number} options.minContentLen - Panjang minimal konten (default 12)
 */
export function extractKBRecords(kb = {}, options = {}) {
  const {
    stripRedactionPlaceholders = false,
    maxContentChars = 2500,
    minContentLen = 12,
  } = options;

  const clean = (s, cap = maxContentChars) =>
    sanitizeForAIReference(s, { maxChars: cap, stripRedactionPlaceholders });

  const records = [];
  const push = (kind, source, title, content, meta = {}) => {
    const cleanContent = clean(content, meta.maxChars || maxContentChars);
    if (!cleanContent || cleanContent.length < minContentLen) return;
    const cleanTitle = clean(title || '', 260);
    records.push({
      kind, // 'qa' | 'doc'
      source,
      sourceLabel: KB_SOURCE_LABELS[source] || source,
      title: cleanTitle,
      content: cleanContent,
      meta,
    });
  };

  // 1. AI-base.json
  const aiBaseObj = kb.aiBase || kb.AI || null;
  if (aiBaseObj && typeof aiBaseObj === 'object' && !Array.isArray(aiBaseObj)) {
    for (const [q, a] of Object.entries(aiBaseObj)) {
      if (typeof a === 'string') push('qa', 'aiBase', q, a);
    }
  }

  // 2. FAQs
  for (const item of toArray(kb.faq || kb.faqs)) {
    if (item && (item.question || item.answer)) {
      push('qa', 'faq', item.question || 'FAQ', item.answer || '');
    }
  }

  // 3. Projects
  for (const p of toArray(kb.projects)) {
    if (!p) continue;
    const title = p.title || p.name || 'Proyek';
    const tech = Array.isArray(p.tech || p.technologies || p.techStack)
      ? (p.tech || p.technologies || p.techStack).join(', ')
      : '';
    const desc = [p.description || p.desc || p.summary || '', tech ? `Teknologi yang digunakan adalah ${tech}.` : '']
      .filter(Boolean)
      .join(' ');
    push('doc', 'projects', title, desc, { url: p.demoUrl || p.link || '/projects' });
  }

  // 4. Blogs (mendukung isi penuh dari Supabase runtime maupun JSON lokal)
  for (const b of toArray(kb.blogs)) {
    if (!b) continue;
    const title = b.title || 'Artikel Blog';
    const body = b.content || b.body || b.excerpt || b.summary || b.description || '';
    const tags = Array.isArray(b.tags) && b.tags.length ? `Topik: ${b.tags.join(', ')}.` : '';
    push('doc', 'blogs', title, [body, tags].filter(Boolean).join(' '), {
      url: b.slug ? `/blog/${b.slug}` : '/blog',
      maxChars: Math.max(maxContentChars, 4000),
    });
  }

  // 5. Experiences
  for (const e of toArray(kb.experiences)) {
    if (!e) continue;
    const title = [e.role || e.title || e.position, e.company || e.organization].filter(Boolean).join(' — ');
    const desc = e.description || e.summary || (Array.isArray(e.responsibilities) ? e.responsibilities.join('. ') : '');
    push('doc', 'experiences', title || 'Pengalaman', desc);
  }

  // 6. Soft skills (`skills` di knowledgeBase.js, fallback `softskills`) & specializations
  for (const s of toArray(kb.skills || kb.softskills)) {
    if (!s) continue;
    push('doc', 'skills', s.name || s.title || s.nama || 'Keahlian', s.description || s.deskripsi || s.desc || '');
  }
  for (const s of toArray(kb.specializations)) {
    if (!s) continue;
    push('doc', 'specializations', s.name || s.title || 'Spesialisasi', s.description || s.desc || '');
  }

  // 7. Certificates & Collaborations
  for (const c of toArray(kb.certificates)) {
    if (!c) continue;
    const desc = [c.issuer || c.organizer || '', c.description || c.desc || '', c.date || c.year || '']
      .filter(Boolean)
      .join(' — ');
    push('doc', 'certificates', c.title || c.name || 'Sertifikat', desc);
  }
  for (const col of toArray(kb.collaborations)) {
    if (!col) continue;
    push('doc', 'collaborations', col.title || col.name || col.organization || 'Kolaborasi',
      col.description || col.desc || extractSafeObjectSummary(col, { maxChars: 600 }));
  }

  // 8. Languages / Tech stack
  for (const l of toArray(kb.languages)) {
    if (!l) continue;
    push('doc', 'languages', l.nama || l.name || l.title || 'Bahasa/Teknologi',
      [l.deskripsi || l.description || '', l.penjelasan || ''].filter(Boolean).join(' '));
  }

  // 9. Hobbies, interests, cards
  for (const h of toArray(kb.hobbies)) {
    if (!h) continue;
    const skills = Array.isArray(h.skills) ? `Keterampilan terkait meliputi ${h.skills.join(', ')}.` : '';
    push('doc', 'hobbies', h.title || h.name || 'Hobi', `${h.description || h.desc || ''} ${skills}`.trim());
  }
  if (kb.interests) {
    if (Array.isArray(kb.interests)) {
      for (const it of kb.interests) {
        if (!it) continue;
        push('doc', 'interests', it.title || it.name || 'Minat',
          it.description || it.desc || extractSafeObjectSummary(it, { maxChars: 500 }));
      }
    } else if (typeof kb.interests === 'object') {
      const summary = extractSafeObjectSummary(kb.interests, { maxChars: 1200 });
      if (summary) push('doc', 'interests', 'Minat dan Ketertarikan', summary);
    }
  }
  for (const c of toArray(kb.cards)) {
    if (!c) continue;
    push('doc', 'cards', c.title || c.name || 'Kartu Keahlian', c.description || c.desc || c.text || '');
  }

  // 10. Education, profile, authorProfiles, visiMisi, academic/KKN
  for (const ed of toArray(kb.education)) {
    if (!ed) continue;
    push('doc', 'education', ed.title || ed.name || ed.institution || 'Pendidikan',
      ed.description || ed.desc || ed.degree || '');
  }
  if (kb.profile && typeof kb.profile === 'object') {
    const p = kb.profile;
    push('doc', 'profile', p.name || 'Profil Muhammad Syaiful Mukmin',
      [p.bio, p.description, p.summary, p.about].filter(Boolean).join(' '));
  }
  for (const a of toArray(kb.authorProfiles)) {
    if (!a) continue;
    push('doc', 'authorProfiles', a.name || 'Penulis Blog',
      [a.bio, a.expertise, a.location, a.company].filter(Boolean).join('. '));
  }
  if (kb.visiMisi && typeof kb.visiMisi === 'object') {
    if (kb.visiMisi.visi) push('doc', 'visiMisi', 'Visi Utama', kb.visiMisi.visi);
    if (Array.isArray(kb.visiMisi.misi) && kb.visiMisi.misi.length) {
      push('doc', 'visiMisi', 'Misi Strategis', kb.visiMisi.misi.join(' '));
    }
    if (Array.isArray(kb.visiMisi.minatBakat)) {
      for (const mb of kb.visiMisi.minatBakat) {
        if (mb && (mb.title || mb.desc)) push('doc', 'visiMisi', `Minat Bakat ${mb.title || ''}`, mb.desc || '');
      }
    }
  }
  const kkn = kb.academic?.overview || kb.kkn || null;
  if (kkn && typeof kkn === 'object') {
    push('doc', 'academic_kkn', kkn.title || 'Laporan KKN Desa Kundan',
      [kkn.title, kkn.subtitle, kkn.location, kkn.period, kkn.duration, kkn.university, kkn.programStudy].filter(Boolean).join('. '));
  }
  for (const pillar of toArray(kb.academic?.pillars)) {
    const summary = extractSafeObjectSummary(pillar, { maxChars: 500 });
    if (summary) push('doc', 'academic_kkn', 'Pilar KKN', summary);
  }
  for (const out of toArray(kb.academic?.outputs)) {
    const summary = extractSafeObjectSummary(out, { maxChars: 500 });
    if (summary) push('doc', 'academic_kkn', 'Luaran KKN', summary);
  }

  // 11. Documentation (`documents` di knowledgeBase.js, fallback `docsSections`), roadmap, riwayat, aiDoc
  for (const sec of toArray(kb.documents || kb.docsSections)) {
    if (!sec) continue;
    push('doc', 'documents', sec.title || sec.heading || 'Dokumentasi',
      sec.content || sec.description || sec.summary || extractSafeObjectSummary(sec, { maxChars: 1400 }),
      { maxChars: 2000 });
  }
  for (const pv of toArray(kb.plannedVersions)) {
    if (!pv) continue;
    push('doc', 'plannedVersions', pv.version || 'Roadmap',
      [pv.description, Array.isArray(pv.details) ? pv.details.join(', ') : ''].filter(Boolean).join('. '));
  }
  for (const rv of toArray(kb.riwayat)) {
    if (!rv) continue;
    push('doc', 'riwayat', `Versi ${rv.version || ''}`.trim(), rv.summary || rv.description || '');
  }
  if (kb.aiDoc && typeof kb.aiDoc === 'object') {
    if (kb.aiDoc.ringkasan_singkat) push('doc', 'aiDoc', 'Ringkasan SaipulAI', kb.aiDoc.ringkasan_singkat);
    if (Array.isArray(kb.aiDoc.fitur_utama)) {
      push('doc', 'aiDoc', 'Fitur Utama SaipulAI', kb.aiDoc.fitur_utama.join('. '));
    }
  }

  // 12. Commitments, testimonials, gallery, photos, streaming, portal, navigation, comingsoon, qodam, zodiac
  const commitList = Array.isArray(kb.commitments?.commitments)
    ? kb.commitments.commitments
    : toArray(kb.commitments);
  for (const cm of commitList) {
    if (!cm) continue;
    push('doc', 'commitments', cm.title || cm.name || 'Komitmen',
      cm.description || cm.desc || cm.summary || extractSafeObjectSummary(cm, { maxChars: 600 }));
  }
  for (const tm of toArray(kb.testimonials)) {
    if (!tm) continue;
    push('doc', 'testimonials', tm.name || tm.author || 'Testimoni',
      tm.quote || tm.message || tm.content || tm.text || '');
  }
  for (const al of toArray(kb.galleryAlbums || kb.gallery?.albums)) {
    if (!al) continue;
    push('doc', 'galleryAlbums', al.title || al.name || 'Album Galeri', al.description || al.desc || '');
  }
  for (const ph of toArray(kb.photos)) {
    if (!ph) continue;
    push('doc', 'photos', ph.title || ph.caption || 'Foto', ph.description || ph.desc || '');
  }
  for (const sv of toArray(kb.streamingVideos)) {
    if (!sv) continue;
    push('doc', 'streamingVideos', sv.title || 'Video Streaming', sv.description || sv.desc || '');
  }
  for (const ss of toArray(kb.streamingShorts)) {
    if (!ss) continue;
    push('doc', 'streamingShorts', ss.title || 'Short Video', ss.description || ss.desc || '');
  }
  for (const pl of toArray(kb.portalPlatforms)) {
    if (!pl) continue;
    push('doc', 'portalPlatforms', pl.platform || 'Platform', `${pl.username || ''}: ${pl.desc || ''}`);
  }
  for (const sp of toArray(kb.sitePages)) {
    if (!sp) continue;
    push('doc', 'sitePages', sp.title || sp.path || 'Halaman', `${sp.path || ''} — ${sp.desc || ''}`);
  }
  for (const cs of toArray(kb.comingsoon)) {
    push('doc', 'comingsoon', cs?.title || cs?.name || 'Fitur Mendatang', extractSafeObjectSummary(cs, { maxChars: 400 }));
  }
  for (const qd of toArray(kb.qodam)) {
    push('doc', 'qodam', qd?.name || qd?.title || 'Qodam', extractSafeObjectSummary(qd, { maxChars: 350 }));
  }
  for (const zd of toArray(kb.zodiac)) {
    push('doc', 'zodiac', zd?.name || zd?.title || 'Zodiak', extractSafeObjectSummary(zd, { maxChars: 350 }));
  }

  // 13. Maintenance, verified benchmark Q&A, safe community discussion
  if (kb.maintenance && typeof kb.maintenance === 'object') {
    const statusText = kb.maintenance.globalEnabled
      ? `Mode maintenance global aktif: ${kb.maintenance.title || ''}`
      : 'Sistem website beroperasi normal online.';
    push('doc', 'maintenance', 'Status Sistem', statusText);
  }
  for (const qa of toArray(kb.benchmarkLearner?.verifiedQAPairs)) {
    if (qa && qa.q && qa.a) push('qa', 'benchmarkLearner', qa.q, qa.a);
  }
  for (const dm of toArray(kb.discussionRoom)) {
    if (!dm || typeof dm.content !== 'string' || !isSafeCommunityMessage(dm.content)) continue;
    push('doc', 'discussionRoom', 'Pesan Diskusi Komunitas', dm.content, { maxChars: 600 });
  }

  // 14. Uploaded documents
  for (const u of toArray(kb.uploadedData)) {
    if (!u) continue;
    const text = u.text || u.content || u.plainText || u.extractedText || u.preview || '';
    push('doc', 'uploadedData', u.fileName || u.source || 'Dokumen Unggahan', text, {
      fileName: u.fileName || null,
      maxChars: Math.max(maxContentChars, 3000),
    });
  }

  return records;
}

export default extractKBRecords;
