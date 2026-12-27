/**
 * Corpus Builder untuk SaipulAI Generative Language Model
 * Menggunakan extractKBRecords() (Single Source of Truth) dari kbRecords.js
 * sehingga seluruh bahan bacaan & referensi selalu sinkron dan bebas duplikasi.
 */

import { extractKBRecords } from './kbRecords.js';

/**
 * Mengumpulkan seluruh teks bahan bacaan dari objek knowledge base.
 * @param {object} kb - Knowledge base (dari knowledgeBase.js atau file JSON)
 * @returns {{ documents: string[], qaPairs: Array<{q: string, a: string, source: string}>, stats: object }}
 */
export function buildTrainingCorpus(kb = {}) {
  const records = extractKBRecords(kb, {
    stripRedactionPlaceholders: true,
    maxContentChars: 2500,
    minContentLen: 12,
  });

  const documents = [];
  const qaPairs = [];
  const sourceCounts = {};

  for (const r of records) {
    if (r.kind === 'qa' && r.title) {
      qaPairs.push({ q: r.title, a: r.content, source: r.source });
      documents.push(`<Q> ${r.title} <A> ${r.content}`);
    } else {
      const text = r.title ? `${r.title}: ${r.content}` : r.content;
      documents.push(text);
    }
    sourceCounts[r.source] = (sourceCounts[r.source] || 0) + 1;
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
