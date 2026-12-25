/**
 * Corpus Builder untuk SaipulAI Generative Language Model
 * Mengumpulkan seluruh bahan bacaan & referensi dari knowledge base lokal
 * menjadi dokumen teks terstruktur untuk pelatihan tokenizer & model bahasa.
 */

function toArray(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  if (typeof val === 'object') return [val];
  return [];
}

function cleanText(s) {
  return String(s || '').replace(/\s+/g, ' ').trim();
}

/**
 * Mengumpulkan seluruh teks bahan bacaan dari objek knowledge base.
 * @param {object} kb - Knowledge base (dari knowledgeBase.js atau file JSON)
 * @returns {{ documents: string[], qaPairs: Array<{q: string, a: string, source: string}>, stats: object }}
 */
export function buildTrainingCorpus(kb = {}) {
  const documents = [];
  const qaPairs = [];
  const sourceCounts = {};

  const addDoc = (text, source) => {
    const clean = cleanText(text);
    if (!clean || clean.length < 12) return;
    documents.push(clean);
    sourceCounts[source] = (sourceCounts[source] || 0) + 1;
  };

  const addQA = (q, a, source) => {
    const cq = cleanText(q);
    const ca = cleanText(a);
    if (!cq || !ca || ca.length < 12) return;
    qaPairs.push({ q: cq, a: ca, source });
    addDoc(`<Q> ${cq} <A> ${ca}`, source);
  };

  // 1. AI-base.json
  const aiBaseObj = kb.aiBase || kb.AI || null;
  if (aiBaseObj && typeof aiBaseObj === 'object' && !Array.isArray(aiBaseObj)) {
    for (const [q, a] of Object.entries(aiBaseObj)) {
      if (typeof a === 'string') addQA(q, a, 'aiBase');
    }
  }

  // 2. FAQs
  for (const item of toArray(kb.faq || kb.faqs)) {
    if (item && (item.question || item.answer)) {
      addQA(item.question, item.answer, 'faq');
    }
  }

  // 3. Projects
  for (const p of toArray(kb.projects)) {
    if (!p) continue;
    const title = cleanText(p.title || p.name);
    const tech = Array.isArray(p.tech || p.technologies || p.techStack)
      ? (p.tech || p.technologies || p.techStack).join(', ')
      : '';
    const desc = cleanText(p.description || p.desc || p.summary);
    if (title && desc) {
      addDoc(`Proyek ${title}: ${desc}${tech ? ` Teknologi yang digunakan adalah ${tech}.` : ''}`, 'projects');
    }
  }

  // 4. Blogs (sertakan isi artikel penuh jika tersedia, tidak hanya excerpt)
  for (const b of toArray(kb.blogs)) {
    if (!b) continue;
    const title = cleanText(b.title);
    const body = cleanText(b.content || b.excerpt || b.summary || b.description);
    if (title && body) {
      addDoc(`Artikel ${title}. ${body.slice(0, 4000)}`, 'blogs');
    }
  }

  // 5. Experiences
  for (const e of toArray(kb.experiences)) {
    if (!e) continue;
    const role = cleanText(e.role || e.title || e.position);
    const org = cleanText(e.company || e.organization);
    const desc = cleanText(e.description || e.summary || (Array.isArray(e.responsibilities) ? e.responsibilities.join('. ') : ''));
    if (desc) {
      addDoc(`Pengalaman ${role}${org ? ` di ${org}` : ''}: ${desc}`, 'experiences');
    }
  }

  // 6. Soft skills & specializations
  for (const s of toArray(kb.softskills || kb.skills)) {
    if (!s) continue;
    const name = cleanText(s.name || s.title || s.nama);
    const desc = cleanText(s.description || s.deskripsi || s.desc);
    if (name && desc) addDoc(`Keahlian ${name}: ${desc}`, 'softskills');
  }
  for (const s of toArray(kb.specializations)) {
    if (!s) continue;
    const name = cleanText(s.name || s.title);
    const desc = cleanText(s.description || s.desc);
    if (name && desc) addDoc(`Spesialisasi ${name}: ${desc}`, 'specializations');
  }

  // 7. Certificates
  for (const c of toArray(kb.certificates)) {
    if (!c) continue;
    const title = cleanText(c.title || c.name);
    const issuer = cleanText(c.issuer || c.organizer);
    const desc = cleanText(c.description || c.desc);
    if (title) {
      addDoc(`Sertifikat ${title}${issuer ? ` dari ${issuer}` : ''}.${desc ? ` ${desc}` : ''}`, 'certificates');
    }
  }

  // 8. Languages / Tech stack
  for (const l of toArray(kb.languages)) {
    if (!l) continue;
    const name = cleanText(l.nama || l.name || l.title);
    const desc = cleanText(l.deskripsi || l.description || l.penjelasan);
    if (name && desc) addDoc(`${name}: ${desc}`, 'languages');
  }

  // 9. Hobbies, interests, cards
  for (const h of toArray(kb.hobbies)) {
    if (!h) continue;
    const title = cleanText(h.title || h.name);
    const desc = cleanText(h.description || h.desc);
    const skills = Array.isArray(h.skills) ? `Keterampilan terkait meliputi ${h.skills.join(', ')}.` : '';
    if (title && desc) addDoc(`Hobi ${title}: ${desc} ${skills}`, 'hobbies');
  }
  for (const it of toArray(kb.interests)) {
    if (!it) continue;
    const title = cleanText(it.title || it.name);
    const desc = cleanText(it.description || it.desc);
    if (title && desc) addDoc(`Minat ${title}: ${desc}`, 'interests');
  }
  for (const c of toArray(kb.cards)) {
    if (!c) continue;
    const title = cleanText(c.title || c.name);
    const desc = cleanText(c.description || c.desc || c.text);
    if (title && desc) addDoc(`${title}: ${desc}`, 'cards');
  }

  // 10. Education, profile, visiMisi, KKN
  for (const ed of toArray(kb.education)) {
    if (!ed) continue;
    const title = cleanText(ed.title || ed.name || ed.institution);
    const desc = cleanText(ed.description || ed.desc || ed.degree);
    if (title || desc) addDoc(`Pendidikan ${title}: ${desc}`, 'education');
  }

  if (kb.profile && typeof kb.profile === 'object') {
    const p = kb.profile;
    const text = [p.name, p.bio, p.description, p.summary, p.about].filter(Boolean).join('. ');
    addDoc(text, 'profile');
  }

  if (kb.visiMisi && typeof kb.visiMisi === 'object') {
    if (kb.visiMisi.visi) addDoc(`Visi utama: ${kb.visiMisi.visi}`, 'visiMisi');
    if (Array.isArray(kb.visiMisi.misi)) {
      addDoc(`Misi strategis: ${kb.visiMisi.misi.join(' ')}`, 'visiMisi');
    }
  }

  if (kb.kkn && typeof kb.kkn === 'object') {
    const k = kb.kkn;
    addDoc([k.title, k.subtitle, k.location, k.period, k.duration].filter(Boolean).join('. '), 'academic_kkn');
  }

  // 11. Dokumentasi, Komitmen, Testimoni & Galeri (bahan bacaan tambahan)
  for (const sec of toArray(kb.docsSections)) {
    if (!sec) continue;
    const title = cleanText(sec.title || sec.heading);
    const body = cleanText(sec.content || sec.description || sec.summary);
    if (title && body) addDoc(`Dokumentasi ${title}: ${body.slice(0, 2000)}`, 'docsSections');
  }
  if (kb.aiDoc && typeof kb.aiDoc === 'object') {
    if (kb.aiDoc.ringkasan_singkat) addDoc(kb.aiDoc.ringkasan_singkat, 'aiDoc');
    if (Array.isArray(kb.aiDoc.fitur_utama)) {
      addDoc(`Fitur utama SaipulAI: ${kb.aiDoc.fitur_utama.join('. ')}`, 'aiDoc');
    }
  }
  const commitList = Array.isArray(kb.commitments?.commitments)
    ? kb.commitments.commitments
    : toArray(kb.commitments);
  for (const cm of commitList) {
    if (!cm) continue;
    const title = cleanText(cm.title || cm.name);
    const desc = cleanText(cm.description || cm.desc || cm.summary);
    if (title && desc) addDoc(`Komitmen ${title}: ${desc}`, 'commitments');
  }
  for (const tm of toArray(kb.testimonials)) {
    if (!tm) continue;
    const quote = cleanText(tm.quote || tm.message || tm.content || tm.text);
    const name = cleanText(tm.name || tm.author);
    if (quote) addDoc(`Testimoni${name ? ` dari ${name}` : ''}: ${quote}`, 'testimonials');
  }
  for (const al of toArray(kb.galleryAlbums)) {
    if (!al) continue;
    const title = cleanText(al.title || al.name);
    const desc = cleanText(al.description || al.desc);
    if (title && desc) addDoc(`Album ${title}: ${desc}`, 'galleryAlbums');
  }

  // 12. Uploaded documents
  for (const u of toArray(kb.uploadedData)) {
    if (!u) continue;
    const text = cleanText(u.text || u.content || u.plainText || u.extractedText || u.preview);
    if (text) addDoc(text.slice(0, 3000), 'uploadedData');
  }

  const totalChars = documents.reduce((sum, d) => sum + d.length, 0);
  const totalWords = documents.reduce((sum, d) => sum + d.split(/\s+/).filter(Boolean).length, 0);

  return {
    documents,
    qaPairs,
    stats: {
      totalDocuments: documents.length,
      totalQAPairs: qaPairs.length,
      totalCharacters: totalChars,
      totalWords,
      sourceCounts,
    },
  };
}

export default buildTrainingCorpus;
