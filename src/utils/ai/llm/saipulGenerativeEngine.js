/**
 * SaipulAI Generative Engine Facade
 * Mengelola siklus hidup SaipulLM (lazy training, cache memori, tokenisasi,
 * dan generasi teks bebas berbasis referensi lokal / RAG-conditioned).
 */

import { SaipulGenerativeLM } from './generativeLM.js';
import { buildTrainingCorpus } from './corpusBuilder.js';
import { retrieveReferencePassages } from '../../../components/helpbutton/chat/components/logic/utils/reasoningSynthesizer.js';

let cachedLM = null;
let cachedSignature = null;

function simpleHash(str) {
  let h = 2166136261;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function sourceStamp(val) {
  if (!val) return '0';
  if (Array.isArray(val)) {
    const first = val[0];
    const last = val[val.length - 1];
    const sample = `${first?.title || first?.question || first?.name || first?.fileName || ''}|${last?.title || last?.question || last?.name || last?.fileName || ''}|${val.length}`;
    return `${val.length}:${simpleHash(sample)}`;
  }
  if (typeof val === 'object') {
    const keys = Object.keys(val);
    const firstVal = keys.length > 0 ? String(val[keys[0]] || '').slice(0, 40) : '';
    const lastVal = keys.length > 0 ? String(val[keys[keys.length - 1]] || '').slice(0, 40) : '';
    return `${keys.length}:${simpleHash(`${keys[0] || ''}|${keys[keys.length - 1] || ''}|${firstVal}|${lastVal}`)}`;
  }
  return simpleHash(String(val));
}

function computeKBSignature(kb = {}) {
  const parts = [
    sourceStamp(kb.aiBase || kb.AI),
    sourceStamp(kb.faq || kb.faqs),
    sourceStamp(kb.projects),
    sourceStamp(kb.blogs),
    sourceStamp(kb.docsSections),
    sourceStamp(kb.aiDoc),
    sourceStamp(kb.commitments),
    sourceStamp(kb.testimonials),
    sourceStamp(kb.galleryAlbums),
    sourceStamp(kb.experiences),
    sourceStamp(kb.softskills || kb.skills),
    sourceStamp(kb.specializations),
    sourceStamp(kb.certificates),
    sourceStamp(kb.languages),
    sourceStamp(kb.education),
    sourceStamp(kb.hobbies),
    sourceStamp(kb.interests),
    sourceStamp(kb.cards),
    sourceStamp(kb.uploadedData),
  ];
  return simpleHash(parts.join('||'));
}

function normalizeForDedup(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenJaccardSimilarity(a, b) {
  const toksA = new Set(String(a || '').split(' ').filter((w) => w.length > 2));
  const toksB = new Set(String(b || '').split(' ').filter((w) => w.length > 2));
  if (toksA.size === 0 || toksB.size === 0) return 0;
  let inter = 0;
  for (const w of toksA) if (toksB.has(w)) inter++;
  const union = toksA.size + toksB.size - inter;
  return union > 0 ? inter / union : 0;
}

/**
 * Memuat bobot model terlatih (hasil scripts/train-saipul-lm.mjs) ke runtime
 * agar tidak perlu cold-start training ulang di browser.
 */
export function setPretrainedModel(serializedData, knowledgeBase = null) {
  if (!serializedData || typeof serializedData !== 'object') return false;
  try {
    const lm = SaipulGenerativeLM.deserialize(serializedData);
    if (!lm.tokenizer.trained || !lm.E || lm.E.length === 0) return false;
    cachedLM = lm;
    cachedSignature = knowledgeBase ? computeKBSignature(knowledgeBase) : '__pretrained__';
    return true;
  } catch {
    return false;
  }
}

export async function loadPretrainedCheckpoint(url, knowledgeBase = null) {
  if (typeof fetch !== 'function' || !url) return false;
  try {
    const res = await fetch(url);
    if (!res.ok) return false;
    const data = await res.json();
    return setPretrainedModel(data, knowledgeBase);
  } catch {
    return false;
  }
}

function formatGeneratedSentence(raw) {
  const s = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!s) return '';
  let formatted = s.charAt(0).toUpperCase() + s.slice(1);
  if (!/[.!?]$/.test(formatted)) formatted += '.';
  return formatted;
}

/**
 * Memastikan model sudah dilatih terhadap korpus KB terkini (di-cache di memori).
 */
export function ensureModelTrained(knowledgeBase = {}, options = {}) {
  const sig = computeKBSignature(knowledgeBase);
  if (cachedLM && cachedSignature === sig && !options.forceRetrain) {
    return cachedLM;
  }

  const { documents } = buildTrainingCorpus(knowledgeBase);
  if (documents.length === 0) return null;

  const lm = new SaipulGenerativeLM({
    contextWindow: options.contextWindow || 5,
    embedDim: options.embedDim || 16,
    hiddenDim: options.hiddenDim || 32,
    maxNgramOrder: options.maxNgramOrder || 5,
  });

  // Ringan & cepat untuk runtime browser (default 2 epoch, sampel seimbang)
  lm.train(documents, {
    vocabSize: options.vocabSize || 1400,
    epochs: options.epochs || 2,
    learningRate: options.learningRate || 0.015,
    momentum: options.momentum ?? 0.80,
    maxNeuralSamplesPerEpoch: options.maxNeuralSamplesPerEpoch || 2200,
    retrainTokenizer: true,
    onEpochEnd: options.onEpochEnd || null,
  });

  cachedLM = lm;
  cachedSignature = sig;
  return cachedLM;
}

/**
 * Melakukan inspeksi tokenisasi BPE terhadap teks input.
 */
export function tokenizeText(text, knowledgeBase = {}) {
  const lm = ensureModelTrained(knowledgeBase);
  if (!lm) return null;
  return lm.tokenizer.inspect(text);
}

/**
 * Men-generate jawaban bebas secara autoregressive (token demi token)
 * berdasarkan referensi yang paling relevan di KB.
 */
export function generateFreeAnswer(prompt, knowledgeBase = {}, options = {}) {
  const lm = ensureModelTrained(knowledgeBase, options.trainOptions || {});
  if (!lm) return null;

  const passages = retrieveReferencePassages(prompt, knowledgeBase, options.maxReferences || 4);
  if (passages.length === 0) return null;

  // Guard anti-halusinasi: harus ada relevansi nyata dari bahan bacaan
  const topScore = passages[0].score || 0;
  const topCoverage = passages[0].coverage || 0;
  if (topScore < 0.36 || topCoverage < 0.30) {
    return null;
  }

  // Gate anti-hijack: passage teratas menengah dengan coverage rendah berarti
  // kata kunci hanya menumpang pada bacaan yang tidak benar-benar menjawab
  // pertanyaan (mis. "presiden pertama Indonesia" menempel pada FAQ
  // pendidikan, atau "langit" pada kapsyen foto). Lebih baik tidak menjawab
  // generatif dan membiarkan pemanggil memakai jalur jujur berikutnya,
  // daripada menghasilkan teks percaya diri dari referensi yang salah.
  if (topScore < 0.68 && topCoverage < 0.75) {
    return null;
  }

  let orderedPassages = [...passages];
  const repeatCount = Math.max(0, Number(options.repeatCount || 0));

  // Saat pertanyaan diulang terus-menerus, rotasi passages & refTexts bersamaan
  // agar daftar referensi di footer selalu selaras dengan referensi utama.
  if (repeatCount > 0 && orderedPassages.length > 1) {
    const shift = repeatCount % orderedPassages.length;
    orderedPassages = [...orderedPassages.slice(shift), ...orderedPassages.slice(0, shift)];
  }
  const refTexts = orderedPassages.map((p) => p.content);

  const baseTemp = options.temperature ?? 0.42;
  const baseTopK = options.topK ?? 8;
  const baseTopP = options.topP ?? 0.82;
  const baseRefBoost = options.referenceBoost ?? 0.80;
  const prevNorm = normalizeForDedup(options.previousText || '');

  // Coba hingga 3 percobaan agar hasil tidak identik dengan jawaban sebelumnya
  let bestGen = null;
  let cleanBody = '';
  const maxAttempts = prevNorm ? 3 : 1;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const effectiveRepeat = repeatCount + attempt;
    const effectiveTemp = effectiveRepeat > 0
      ? Math.min(0.95, Number((baseTemp + Math.min(effectiveRepeat, 4) * 0.12).toFixed(2)))
      : baseTemp;
    const effectiveTopK = effectiveRepeat > 0
      ? Math.min(28, baseTopK + Math.min(effectiveRepeat, 4) * 4)
      : baseTopK;
    const effectiveTopP = effectiveRepeat > 0
      ? Math.min(0.96, Number((baseTopP + Math.min(effectiveRepeat, 3) * 0.04).toFixed(2)))
      : baseTopP;
    const effectiveRefBoost = effectiveRepeat > 0
      ? Math.max(0.45, Number((baseRefBoost - Math.min(effectiveRepeat, 3) * 0.08).toFixed(2)))
      : baseRefBoost;

    const seedHint = `<Q> ${prompt} <A>`;
    const gen = lm.generate(seedHint, {
      references: refTexts,
      maxNewTokens: options.maxNewTokens || 68,
      temperature: effectiveTemp,
      topK: effectiveTopK,
      topP: effectiveTopP,
      repetitionPenalty: options.repetitionPenalty ?? 1.25,
      neuralWeight: options.neuralWeight ?? 0.12,
      referenceBoost: effectiveRefBoost,
      starterOffset: effectiveRepeat,
      seed: options.seed ?? null,
    });

    const candidate = formatGeneratedSentence(gen.text);
    if (!candidate || candidate.length < 18) continue;

    bestGen = gen;
    cleanBody = candidate;

    const candNorm = normalizeForDedup(candidate);
    if (!prevNorm || tokenJaccardSimilarity(prevNorm, candNorm) < 0.78) {
      break;
    }
  }

  if (!bestGen || !cleanBody) return null;

  const refs = orderedPassages.map((p) => `${p.sourceLabel}: "${p.title}"`).join(' · ');
  const lang = options.language === 'en' ? 'en' : 'id';
  const header = lang === 'en'
    ? `**Generated by SaipulLM** *(BPE · ${bestGen.tokenCount} tokens · PPL ${bestGen.perplexity})*:`
    : `**Jawaban generatif SaipulLM** *(BPE · ${bestGen.tokenCount} token · PPL ${bestGen.perplexity})*:`;
  const footer = lang === 'en'
    ? `📚 **References read:** ${refs}`
    : `📚 **Referensi bacaan:** ${refs}`;

  return {
    text: `${header}\n\n${cleanBody}\n\n${footer}`,
    rawGenerated: cleanBody,
    tokens: bestGen.tokens,
    tokenCount: bestGen.tokenCount,
    perplexity: bestGen.perplexity,
    stopReason: bestGen.stopReason,
    promptTokenCount: bestGen.promptTokenCount,
    sources: orderedPassages.map((p) => ({
      source: p.source,
      sourceLabel: p.sourceLabel,
      title: p.title,
      score: p.score,
    })),
    modelStats: lm.getStats(),
  };
}

/**
 * Pra-latih SaipulLM secara asinkron saat browser idle untuk mengurangi
 * jeda cold-start ketika pengguna pertama kali memicu mode generatif.
 */
export function prewarmModelAsync(knowledgeBase = {}, options = {}) {
  if (typeof window === 'undefined') return;
  const run = () => {
    try { ensureModelTrained(knowledgeBase, options); } catch { /* ignore */ }
  };
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(run, { timeout: 4000 });
  } else {
    setTimeout(run, 1500);
  }
}

/**
 * Mengambil statistik model generatif aktif.
 */
export function getGenerativeModelStats(knowledgeBase = null) {
  if (!cachedLM && knowledgeBase) ensureModelTrained(knowledgeBase);
  return cachedLM ? cachedLM.getStats() : null;
}

export default {
  ensureModelTrained,
  setPretrainedModel,
  loadPretrainedCheckpoint,
  prewarmModelAsync,
  tokenizeText,
  generateFreeAnswer,
  getGenerativeModelStats,
};
