/**
 * SaipulAI Public REST API Handler
 * Standalone Serverless, Netlify Functions, & Node.js Endpoint
 * Version: 8.0.0 (Unified Dual-Engine Harmonization)
 * 
 * Fitur & Keamanan:
 * - Terpadu dengan Mesin On-Device SaipulAI (NLU, Math Engine, Analytics, Emotion & Context)
 * - Pemahaman Semantik Leksikal & Kontekstual Kata, Termasuk Deteksi Sarkasme & Inversi Makna
 * - Logika Matematika Lanjutan ("The Golden Synthesis"): Persamaan Linear, Kuadrat Rumus ABC, Integral, Turunan, Titik Ribuan Indonesia
 * - Mesin Analitik Deterministik: Kalkulator Statistik Eksak (Mean, Median, Modus, Varians, Deviasi Standar) & Proyeksi Tren
 * - Pemahaman Obrolan Ringan, Sapaan Alami, dan Dinamika Multi-Turn Conversation History
 * - Bebas dari kebocoran token/kredensial internal
 * - Penyaringan data sensitif (PII) tanpa duplikasi
 * - Rate limiting aman dengan proteksi kebocoran memori (OOM)
 * - Kompatibilitas Multi-Runtime: Vite dev/preview, Node.js HTTP, Express, dan Netlify Serverless
 */

import { solveMathQuery } from '../src/components/helpbutton/chat/components/logic/utils/mathEngine.js';
import { analyzeSentiment, detectSarcasmAndIrony, detectLanguage as detectLanguageNLU } from '../src/components/helpbutton/chat/components/logic/utils/nluProcessing.js';
import { generatePrediction, analyzeData, calculateStatistics } from '../src/components/helpbutton/chat/components/logic/utils/analytics.js';
import { ConversationContextManager, analyzeQueryDynamics } from '../src/components/helpbutton/chat/components/logic/utils/conversationContext.js';
import { detectEmotion } from '../src/components/helpbutton/chat/components/logic/utils/emotionEngine.js';
import { classifyIntent } from '../src/components/helpbutton/chat/components/logic/utils/advancedIntentClassifier.js';
import { recognizeGreeting } from '../src/components/helpbutton/chat/components/logic/utils/greetingRecognizer.js';
import { getUnifiedKnowledgeBase } from '../src/utils/ai/knowledgeBase.js';
import { smartKBQuery } from '../src/components/helpbutton/chat/components/logic/utils/smartKBQuery.js';
import { getKnowledgeResponse } from '../src/components/helpbutton/chat/components/logic/utils/knowledgeBase.js';
import { getSmartReply } from '../src/components/helpbutton/chat/components/logic/utils/responseGenerator.js';
import { getDataStatistics } from '../src/components/helpbutton/chat/components/logic/utils/dataIntegration.js';
import { processDeepNeuralQuery, formatNeuralAnswer } from '../src/utils/ai/neural/deepNeuralPipeline.js';
import { detectPII } from '../src/components/helpbutton/chat/components/logic/utils/piiDetector.js';
import {
  normalizeAdsConfig,
  pickAdForPlacement,
  shouldSuppressAdContext,
} from '../src/services/adsCore.js';

// Konfigurasi Batas Keamanan & Rate Limiting
const RATE_LIMIT_WINDOW_MS = 60000; // 1 menit
const MAX_REQUESTS_PER_WINDOW = 30; // Maksimal 30 request/menit per IP
const MAX_RATE_LIMIT_ENTRIES = 5000; // Batas memori maksimum entri IP
const MAX_PAYLOAD_BYTES = 64 * 1024; // Maksimal 64 KB per payload body
const MAX_QUERY_LENGTH = 2500; // Maksimal 2500 karakter per query/message
const MAX_HISTORY_ITEMS = 10; // Maksimal 10 putaran dialog pada multi-turn history

export const SAIPUL_VERSION = '8.0.0';
const PROCESS_STARTED_AT = Date.now();
const ALLOWED_MODELS = ['expert', 'enhanced', 'fast', 'creative'];
const SESSION_TTL_MS = 60 * 60 * 1000; // 1 jam
const MAX_SESSIONS = 500;
const MAX_SESSION_TURNS = 20;
const MAX_FEEDBACK_STORED = 1000;

// In-memory per-instance session store (NOT distributed): lost on restart/scale-out.
const sessionStore = new Map(); // sessionId -> { turns: [{role,text}], updatedAt }
const feedbackStore = []; // in-memory only, capped at MAX_FEEDBACK_STORED

function normalizeModel(model) {
  return ALLOWED_MODELS.includes(model) ? model : 'expert';
}

function normalizeLanguage(language) {
  return language === 'id' || language === 'en' ? language : 'auto';
}

function normalizeSessionId(sessionId) {
  if (typeof sessionId !== 'string') return null;
  const trimmed = sessionId.trim();
  if (!trimmed || trimmed.length > 128) return null;
  return trimmed;
}

function getSessionTurns(sessionId) {
  if (!sessionId) return [];
  const entry = sessionStore.get(sessionId);
  if (!entry) return [];
  if (Date.now() - entry.updatedAt > SESSION_TTL_MS) {
    sessionStore.delete(sessionId);
    return [];
  }
  return entry.turns;
}

function appendSessionTurns(sessionId, userText, replyText) {
  if (!sessionId) return;
  let entry = sessionStore.get(sessionId);
  if (entry && Date.now() - entry.updatedAt > SESSION_TTL_MS) {
    sessionStore.delete(sessionId);
    entry = null;
  }
  if (!entry) {
    if (sessionStore.size >= MAX_SESSIONS) {
      const oldestKey = sessionStore.keys().next().value;
      if (oldestKey) sessionStore.delete(oldestKey);
    }
    entry = { turns: [], updatedAt: Date.now() };
    sessionStore.set(sessionId, entry);
  }
  entry.turns.push({ role: 'user', text: String(userText || '').slice(0, MAX_QUERY_LENGTH) });
  entry.turns.push({ role: 'bot', text: String(replyText || '').slice(0, MAX_QUERY_LENGTH) });
  if (entry.turns.length > MAX_SESSION_TURNS) {
    entry.turns = entry.turns.slice(-MAX_SESSION_TURNS);
  }
  entry.updatedAt = Date.now();
}

const REGENERATE_OPENERS = [
  'Ini versi dengan penjelasan yang berbeda:\n\n',
  'Biar tidak monoton, ini cara lain menjelaskannya:\n\n',
  'Sudut pandang lain untuk pertanyaan yang sama:\n\n',
  'Berikut redaksi alternatifnya:\n\n',
];
const REGENERATE_CLOSERS = [
  '',
  '\n\nSilakan beritahu saya bila ada bagian yang ingin diperdalam.',
  '\n\nSemoga versi ini lebih mudah dipahami ya.',
];

function normalizeForCompare(s) {
  return String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
}

function stripRepeatWrappers(text) {
  return String(text || '')
    .replace(/^.*?menanyakan hal yang sama ya\. ini versi penjelasan dari sudut pandang lain:\*?\s*/is, '')
    .replace(/^.*?(sudut pandang lain|redaksi alternatifnya|penjelasan yang berbeda|cara lain menjelaskannya):\s*/is, '')
    .trim();
}

/**
 * Regenerate harus benar-benar menghasilkan jawaban yang berbeda, bukan
 * teks yang sama persis. Engine KB bersifat deterministik: query yang sama
 * menghasilkan jawaban yang sama, dan logika anti-repetisi bawaan hanya
 * menambah pembungkus (atau malah mengelak pada pengulangan kedua).
 * Bila inti jawaban ternyata sama dengan jawaban sebelumnya, coba gaya
 * respon lain dengan riwayat yang sudah dibersihkan dari jawaban lama;
 * bila tetap sama, bingkai ulang presentasinya (isi faktual tidak diubah).
 */
export function applyRegenerateVariation(resObj, query, opts, previousText, nonce) {
  if (!resObj?.reply || !previousText) return resObj;
  const corePrev = stripRepeatWrappers(previousText);
  const replyText = String(resObj.reply);
  const isDeflection = /sudah diulang beberapa kali/i.test(replyText);
  const coreReply = stripRepeatWrappers(replyText);
  const sameCore = isDeflection
    || normalizeForCompare(coreReply) === normalizeForCompare(corePrev)
    || normalizeForCompare(replyText) === normalizeForCompare(previousText);
  if (!sameCore) return resObj;

  const seed = Math.abs(Math.trunc(Number(nonce) || 0)) || 0;
  const cleanHistory = (Array.isArray(opts.history) ? opts.history : [])
    .filter((h) => normalizeForCompare(h?.content || h?.text || '') !== normalizeForCompare(previousText));
  const styles = ['elaborate', 'concise', 'formal', 'technical', 'step-by-step', 'friendly'];
  for (let i = 0; i < styles.length; i += 1) {
    const st = styles[(seed + i) % styles.length];
    try {
      const alt = generateResponse(query, { ...opts, style: st, history: cleanHistory });
      const altReply = String(alt?.reply || '');
      if (altReply
        && normalizeForCompare(stripRepeatWrappers(altReply)) !== normalizeForCompare(corePrev)
        && !/sudah diulang beberapa kali/i.test(altReply)) {
        const altSource = alt.source && typeof alt.source === 'object' && !Array.isArray(alt.source)
          ? { ...alt.source, variedBy: 'regenerate-style' }
          : { type: alt.source || 'regenerate-style', variedBy: 'regenerate-style' };
        return { ...alt, source: altSource };
      }
    } catch { /* lanjut ke framing */ }
  }

  const core = isDeflection || !coreReply ? corePrev : coreReply;
  const idx = seed % REGENERATE_OPENERS.length;
  return {
    ...resObj,
    reply: `${REGENERATE_OPENERS[idx]}${core}${REGENERATE_CLOSERS[seed % REGENERATE_CLOSERS.length]}`,
  };
}

// Stored turns form the context base; client-provided history is appended after them.
function resolveRequestHistory(sessionId, clientHistory, accountContext = null) {
  const client = sanitizeHistory(clientHistory);
  const contextItem = accountContext && typeof accountContext === 'string'
    ? [{ role: 'user', content: `[Konteks akun pengirim: ${accountContext.slice(0, 200)}]` }]
    : [];
  if (!sessionId) return [...contextItem, ...client];
  const stored = getSessionTurns(sessionId).map(t => ({ role: t.role, content: t.text }));
  return [...contextItem, ...stored, ...client].slice(-MAX_SESSION_TURNS);
}

function generateRequestId() {
  try {
    if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
      return globalThis.crypto.randomUUID();
    }
  } catch { /* fallback below */ }
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function errorPayload(requestId, code, error) {
  return { success: false, error, code, requestId };
}

function buildHealthPayload(requestId) {
  let knowledgeStatistics = {};
  try { knowledgeStatistics = getDataStatistics(getKnowledgeBase()); } catch { knowledgeStatistics = {}; }
  return {
    status: "online",
    service: "SaipulAI Unified Dual-Engine API",
    version: SAIPUL_VERSION,
    requestId: requestId || null,
    architecture: "Harmonized Dual-Engine (Shared On-Device & REST API Intelligence)",
    description: `Ekosistem terpadu SaipulAI v${SAIPUL_VERSION}: Inferensi On-Device Browser dan REST API Serverless ditenagai Universal Knowledge Base (getUnifiedKnowledgeBase), smartKBQuery, Deep Neural Pipeline, NLU, Math Engine, Analitik Data, dan Konteks Percakapan yang selaras 100%.`,
    capabilities: [
      "Streaming Respons Server-Sent Events (SSE): Streaming token kata demi kata real-time",
      "Pemahaman Semantik Kalimat & Deteksi Sarkasme / Inversi Valensi",
      "Universal Knowledge Base: 22+ Proyek, Sertifikat, Keahlian, Hobi, Bahasa, Artikel Blog, Dokumen AIDoc, dan Akademik KKN",
      "Mesin Pencari Cerdas: Pencarian multi-strategi (smartKBQuery) & penalaran semantik mendalam (processDeepNeuralQuery)",
      "Kalkulator Matematika Lanjutan: Persamaan Linear, Kuadrat ABC, Integral & Turunan",
      "Analitik Data Deterministik & Teori Probabilitas",
      "Prediksi & Proyeksi Tren (Harga, Cuaca, Penjualan, Topik Bebas)",
      "Memori Percakapan Multi-turn (History Payload / server-side sessionId)"
    ],
    endpoints: {
      chat: { method: "POST", path: "/api/saipul", body: { message: "string", style: "friendly|formal", model: "expert|enhanced|fast|creative", language: "id|en|auto", sessionId: "string<=128", history: "array", stream: true } },
      feedback: { method: "POST", path: "/api/saipul", body: { action: "feedback", rating: "up|down", message: "string?", reply: "string?" } },
      stats: { method: "GET", path: "/api/saipul?stats=1" },
      stream: { method: "GET", path: "/api/saipul?q=YOUR_QUERY&stream=true" },
      quick: { method: "GET", path: "/api/saipul?q=YOUR_QUERY" }
    },
    security: "Zero Sensitive Keys Required • PII Filter Active • In-Memory Rate Limiting • 64KB Payload Limit • OWASP Headers",
    knowledgeStatistics
  };
}

// Coarse aggregates only (no auth): session/feedback counts, KB stats, uptime.
function buildStatsPayload(requestId) {
  let knowledgeStatistics = {};
  try { knowledgeStatistics = getDataStatistics(getKnowledgeBase()); } catch { knowledgeStatistics = {}; }
  return {
    success: true,
    version: SAIPUL_VERSION,
    requestId: requestId || null,
    sessions: sessionStore.size,
    feedbackStored: feedbackStore.length,
    knowledgeStatistics,
    rateLimitBuckets: rateLimitMap.size,
    uptimeSec: Math.floor((Date.now() - PROCESS_STARTED_AT) / 1000)
  };
}

// In-memory rate limiting map (IP -> timestamps) dengan proteksi OOM
const rateLimitMap = new Map();
let lastCleanupTime = Date.now();

// Pembersihan berkala untuk mencegah kebocoran memori (OOM)
function pruneRateLimits(now) {
  if (now - lastCleanupTime < RATE_LIMIT_WINDOW_MS && rateLimitMap.size < MAX_RATE_LIMIT_ENTRIES) {
    return;
  }
  lastCleanupTime = now;
  for (const [ip, timestamps] of rateLimitMap.entries()) {
    const validTimestamps = timestamps.filter(ts => now - ts < RATE_LIMIT_WINDOW_MS);
    if (validTimestamps.length === 0) {
      rateLimitMap.delete(ip);
    } else {
      rateLimitMap.set(ip, validTimestamps);
    }
  }
  if (rateLimitMap.size > MAX_RATE_LIMIT_ENTRIES) {
    const excess = rateLimitMap.size - MAX_RATE_LIMIT_ENTRIES;
    const keys = rateLimitMap.keys();
    for (let i = 0; i < excess; i++) {
      const nextKey = keys.next().value;
      if (nextKey) rateLimitMap.delete(nextKey);
    }
  }
}

/**
 * Sanitasi dan pembatasan riwayat dialog (history) untuk mencegah object pollution & memory bomb
 */
export function sanitizeHistory(history) {
  if (!Array.isArray(history)) return [];
  return history.slice(-MAX_HISTORY_ITEMS).map(item => {
    if (!item || typeof item !== 'object') return null;
    const content = String(item.content || item.text || item.message || '').slice(0, MAX_QUERY_LENGTH).trim();
    if (!content) return null;
    return {
      role: String(item.role || 'user').slice(0, 20),
      content
    };
  }).filter(Boolean);
}

// Pola deteksi data sensitif (PII) tanpa duplikasi
const PII_PATTERNS = [
  /\b\d{16}\b/, // Nomor kartu kredit/debit atau NIK 16 digit
  /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b.*(?:password|kata\s*sandi|pin\b)/i, // Email + password
  /(?:password|kata\s*sandi|pin|cvv|cvc)\s*[:=]\s*\S+/i // Token/password eksplisit
];

// Deteksi Bahasa Cerdas berbasis Frekuensi & Makna Kata
const EN_WORDS = new Set(['the', 'is', 'are', 'you', 'what', 'how', 'why', 'who', 'when', 'where', 'hello', 'hi', 'thanks', 'thank', 'can', 'please', 'help', 'project', 'about', 'calculate', 'good']);
const ID_WORDS = new Set(['yang', 'adalah', 'kamu', 'apa', 'bagaimana', 'kenapa', 'mengapa', 'siapa', 'kapan', 'dimana', 'halo', 'hai', 'terima', 'kasih', 'bisa', 'tolong', 'bantu', 'proyek', 'tentang', 'hitung', 'selamat']);

export function detectLanguage(text) {
  // Delegate to nluProcessing.detectLanguage: it returns { language, confidence, ... }
  // (object shape), while this API contract returns the bare 'id' | 'en' code string.
  // Adapt its result; fall back to the local wordlist scoring if it ever differs/throws.
  try {
    const nluResult = detectLanguageNLU(text);
    const lang = typeof nluResult === 'string' ? nluResult : nluResult?.language;
    if (lang === 'id' || lang === 'en') return lang;
  } catch { /* fall through to local wordlist */ }
  const words = String(text || '').toLowerCase().split(/[\s,?.!]+/);
  let idCount = 0;
  let enCount = 0;

  words.forEach(w => {
    if (ID_WORDS.has(w)) idCount++;
    if (EN_WORDS.has(w)) enCount++;
  });

  if (enCount > idCount) return 'en';
  return 'id';
}

/**
 * Deteksi Sentimen Berbasis Struktur Bahasa & Konteks Kata
 */
export function detectSentiment(text) {
  const result = analyzeSentiment(text);
  return result.sentiment; // 'positive' | 'negative' | 'neutral'
}

// Cache Universal Knowledge Base untuk performa tinggi & konsistensi data
let unifiedKBCache = null;
export function getKnowledgeBase() {
  if (!unifiedKBCache) {
    try {
      // API publik tidak boleh mengutip isi room diskusi mentah — cukup topik agregatnya.
      unifiedKBCache = { ...getUnifiedKnowledgeBase(), discussionRoom: [] };
      // Panaskan indeks neural di tick berikutnya agar request pertama tidak
      // menanggung komputasi embedding sinkron beberapa detik.
      const t = setTimeout(() => {
        try { processDeepNeuralQuery('warmup', unifiedKBCache); } catch { /* lazy fallback */ }
      }, 0);
      if (t && typeof t.unref === 'function') t.unref();
    } catch (e) {
      console.warn('Gagal memuat getUnifiedKnowledgeBase di api/saipul.js:', e);
      unifiedKBCache = {};
    }
  }
  return unifiedKBCache;
}

// Basis Pengetahuan Statis SaipulAI (Fallback & Definisi Cepat)
const KNOWLEDGE_BASE = {
  about_ai: {
    id: `SaipulAI  v${SAIPUL_VERSION} mengusung arsitektur Dual-Engine terpadu yang telah diselaraskan 100%: 1) Mesin On-Device Browser untuk inferensi lokal, privasi penuh, dan integrasi berkas di HelpButton & Live Room, serta 2) Public REST API mandiri di /api/saipul yang kini ditenagai modul NLU, Matematika Lanjutan, Analitik Data, dan Konteks Percakapan yang sama persis.`,
    en: `SaipulAI  v${SAIPUL_VERSION} features a fully aligned Dual-Engine architecture: 1) On-Device In-Browser inference for 100% privacy and local file ingestion, and 2) Standalone Public REST API at /api/saipul powered by the identical advanced NLU, Math Engine, Analytics, and Conversational Context.`
  },
  author_profile: {
    id: "Muhammad Syaiful Mukmin adalah seorang calon pendidik dan pengembang web inovatif lulusan S1 PGMI UIN Antasari Banjarmasin. Berkomitmen menggabungkan teknologi, kreativitas, dan edukasi dalam menciptakan aplikasi modern yang berdampak nyata.",
    en: "Muhammad Syaiful Mukmin is an educator and innovative web developer graduated with a Bachelor's in Primary Education (PGMI) from UIN Antasari Banjarmasin, combining technology, creativity, and education."
  },
  projects: {
    id: "Syaiful telah mengembangkan lebih dari 22+ proyek aplikasi interaktif, meliputi Website Portofolio Cosmic Glass, Sistem Asisten SaipulAI, Platform Komunitas Live Discussion, Manajemen Blog, dan Media Edukasi Digital.",
    en: "Syaiful has developed over 22+ interactive projects, including the Cosmic Glass Portfolio, SaipulAI Assistant System, Live Discussion Community Platform, Blog Management, and Digital Educational Tools."
  },
  skills_tech: {
    id: "Tech stack utama yang dikuasai mencakup React 19, JavaScript modern (ESM), Vite, Tailwind CSS v4, Three.js (@react-three/fiber), Supabase, Node.js, NLP lokal, dan arsitektur glassmorphism responsif.",
    en: "Core tech stack includes React 19, modern JavaScript (ESM), Vite, Tailwind CSS v4, Three.js (@react-three/fiber), Supabase, Node.js, on-device NLP, and responsive glassmorphism UI."
  },
  contact: {
    id: "Anda dapat menghubungi Muhammad Syaiful Mukmin melalui email resmi di form kontak (/contact), Instagram (@saipul16_), LinkedIn (linkedin.com/in/saipul16_), atau Twitter/YouTube (@saipul16_).",
    en: "You can reach Muhammad Syaiful Mukmin via the portfolio contact form (/contact), Instagram (@saipul16_), LinkedIn (linkedin.com/in/saipul16_), or Twitter/YouTube (@saipul16_)."
  },
  education: {
    id: "Pendidikan: Muhammad Syaiful Mukmin menempuh studi sarjana S1 Pendidikan Guru Madrasah Ibtidaiyah (PGMI) di Universitas Islam Negeri (UIN) Antasari Banjarmasin.",
    en: "Education: Muhammad Syaiful Mukmin earned his Bachelor's degree in Primary Teacher Education (PGMI) from State Islamic University (UIN) Antasari Banjarmasin."
  },
  ai_definition: {
    id: "Kecerdasan Buatan (Artificial Intelligence) adalah simulasi kecerdasan manusia oleh sistem komputasi, mencakup penalaran, pembelajaran dari data, representasi pengetahuan, dan pemecahan masalah.",
    en: "Artificial Intelligence (AI) is the simulation of human intelligence by computer systems, encompassing reasoning, learning, knowledge representation, and problem-solving."
  },
  machine_learning: {
    id: "Machine Learning (ML) adalah cabang AI yang memungkinkan sistem komputer belajar dan meningkatkan performa secara otomatis dari pengalaman tanpa diprogram secara eksplisit.",
    en: "Machine Learning (ML) is a branch of AI that enables computer systems to learn and improve performance automatically from experience without explicit programming."
  },
  deep_learning: {
    id: "Deep Learning adalah subbidang Machine Learning yang memanfaatkan Artificial Neural Networks berlapis-lapis (Deep Neural Networks) untuk mempelajari representasi data tingkat tinggi.",
    en: "Deep Learning is a subset of Machine Learning that uses multi-layered Artificial Neural Networks to learn hierarchical data representations."
  },
  web_tech: {
    id: "HTML (HyperText Markup Language) adalah bahasa standar struktur halaman web, CSS mengatur tata visual dan estetika, sedangkan JavaScript menghadirkan logika interaktif dinamis.",
    en: "HTML is the standard language for structuring web pages, CSS styles the layout and visual presentation, while JavaScript provides interactive logic."
  }
};

/**
 * Mesin Respon NLP Semantik Terpadu SaipulAI
 * Menghubungkan SaipulAI API dengan seluruh kemampuan inti On-Device Engine
 * @param {string} query - Teks pertanyaan pengguna
 * @param {string|object} opts - Gaya respons string ('friendly' | 'formal') atau opsi objek { style, history }
 */
export function generateResponse(query, opts = 'friendly') {
  const options = typeof opts === 'string' ? { style: opts } : (opts || {});
  const { style = 'friendly', history = [], model, aiModel, language = 'auto', llmPrimary = false } = options;
  const resolvedModel = normalizeModel(model || aiModel);
  const resolvedLanguage = normalizeLanguage(language);

  const rawText = String(query || '').trim();
  const text = rawText.toLowerCase();
  const lang = resolvedLanguage === 'auto' ? detectLanguage(rawText) : resolvedLanguage;

  // 1. Analisis Sentimen Leksikal & Deteksi Sarkasme/Ironi Struktur Kalimat
  const sarcasmAnalysis = detectSarcasmAndIrony(rawText);
  const sentimentAnalysis = analyzeSentiment(rawText);
  const detectedEmotion = detectEmotion(rawText);

  // 2. Analisis Konteks Percakapan Multi-turn (Riwayat Dialog)
  let contextManager = null;
  let queryDynamics = { isRepeat: false, isFollowUp: false, suggestedBridge: null };
  if (Array.isArray(history) && history.length > 0) {
    try {
      contextManager = new ConversationContextManager();
      history.forEach(item => {
        const msg = item.content || item.text || '';
        const sender = item.role === 'user' || item.from === 'user' ? 'user' : 'bot';
        if (msg) contextManager.addMessage(msg, { sender });
      });
      queryDynamics = analyzeQueryDynamics(rawText, contextManager.getContext());
    } catch {
      /* Abaikan error parsing konteks untuk keandalan API */
    }
  }

  // 3. Klasifikasi Intensi AI
  let intentClassification = null;
  try {
    intentClassification = classifyIntent(rawText);
  } catch {
    intentClassification = { type: 'general_query', confidence: 0.7 };
  }

  // 4. Logika Matematika Lanjutan ("The Golden Synthesis")
  // Mendukung linear (ax+b=c), kuadrat (rumus ABC), integral, turunan, titik ribuan Indonesia
  try {
    const mathSol = solveMathQuery(rawText);
    if (mathSol && mathSol.isMath && mathSol.answer) {
      return {
        reply: mathSol.answer,
        intent: 'calculation',
        operation: mathSol.operation || 'mathematics',
        math: mathSol,
        sentiment: sentimentAnalysis,
        emotion: detectedEmotion,
        language: lang
      };
    }
  } catch {
    /* Lanjut ke pemroses berikutnya */
  }

  // 5. Analisis Statistik Deterministik & Teori Probabilitas
  if (text.includes('rata-rata') || text.includes('mean') || text.includes('median') || text.includes('modus') || text.includes('statistik') || text.includes('probabilitas') || text.includes('peluang')) {
    try {
      const statResult = calculateStatistics(rawText);
      if (statResult) {
        return {
          reply: statResult,
          intent: 'statistics',
          sentiment: sentimentAnalysis,
          emotion: detectedEmotion,
          language: lang
        };
      }
    } catch {
      /* Lanjut jika terjadi kegagalan parser */
    }
  }

  // 6. Prediksi & Forecasting (Harga, Cuaca, Penjualan, Topik Umum)
  if (text.includes('prediksi') || text.includes('forecast') || text.includes('proyeksi') || text.includes('ramalan')) {
    try {
      let predType = 'umum';
      if (text.includes('harga') || text.includes('saham') || text.includes('crypto') || text.includes('kripto') || text.includes('emas')) predType = 'harga';
      else if (text.includes('cuaca') || text.includes('weather') || text.includes('hujan') || text.includes('suhu')) predType = 'cuaca';
      else if (text.includes('penjualan') || text.includes('sales') || text.includes('omset') || text.includes('omzet')) predType = 'penjualan';

      const predResult = generatePrediction(predType, rawText);
      if (predResult) {
        return {
          reply: predResult,
          intent: 'prediction',
          sentiment: sentimentAnalysis,
          emotion: detectedEmotion,
          language: lang
        };
      }
    } catch {
      /* Lanjut */
    }
  }

  // 7. Analisis Data & Kerangka Strategis Bisnis
  if (text.includes('analisis') && (text.includes('penjualan') || text.includes('keuangan') || text.includes('performa') || text.includes('efisiensi') || text.includes('data'))) {
    try {
      const analysisRes = analyzeData(rawText);
      if (analysisRes) {
        return {
          reply: analysisRes,
          intent: 'data_analysis',
          sentiment: sentimentAnalysis,
          emotion: detectedEmotion,
          language: lang
        };
      }
    } catch {
      /* Lanjut */
    }
  }

  // 8. Penanganan Keluhan Sarkasme & Makna Tersirat Khusus
  if (sarcasmAnalysis && sarcasmAnalysis.isSarcastic) {
    const sarcasticReply = lang === 'en'
      ? "I sincerely apologize for the inconvenience you experienced. Your feedback is crucial, and I want to help resolve it right away. Could you please specify which part needs improvement?"
      : "Mohon maaf sekali atas kendala yang kamu alami. Masukan ini sangat berharga, dan aku ingin membantu menyelesaikannya secepat mungkin. Bisakah ceritakan bagian mana yang perlu diperbaiki?";
    return {
      reply: sarcasticReply,
      intent: 'complaint_sarcasm',
      sarcasm: sarcasmAnalysis,
      sentiment: sentimentAnalysis,
      emotion: 'empathetic',
      language: lang
    };
  }

  // 9. Obrolan Santai, Sapaan & Basa-basi Alami (greetingRecognizer)
  try {
    const greetingMatch = recognizeGreeting(rawText);
    // Jika match adalah sapaan murni atau basa-basi (bukan pola pertanyaan generic seperti howTo/why yang butuh pengetahuan), langsung kembalikan
    const isGenericQuestion = greetingMatch?.patternType === 'howToQuestion' || greetingMatch?.patternType === 'whyQuestion' || greetingMatch?.patternType === 'whatIsQuestion';
    if (greetingMatch && greetingMatch.text && !isGenericQuestion) {
      let finalGreeting = greetingMatch.text;
      if (queryDynamics.suggestedBridge) {
        finalGreeting = `${queryDynamics.suggestedBridge}\n\n${finalGreeting}`;
      }
      const isSmallTalk = greetingMatch.patternType?.startsWith('smallTalk') ||
        greetingMatch.patternType?.includes('Chat') ||
        greetingMatch.patternType?.includes('Joke') ||
        greetingMatch.patternType?.includes('Tired');
      return {
        reply: finalGreeting,
        intent: isSmallTalk ? 'small_talk' : 'greeting',
        patternType: greetingMatch.patternType,
        sentiment: sentimentAnalysis,
        emotion: detectedEmotion,
        language: lang
      };
    }
  } catch {
    /* Lanjut */
  }

  // 10. Ucapan Terima Kasih (Gratitude)
  if (/\b(terima\s*kasih|thanks|thank\s*you|makasih|syukron|matur\s*nuwun)\b/i.test(text)) {
    const reply = lang === 'en'
      ? "You're very welcome! Let me know if you need anything else."
      : "Sama-sama! Senang bisa membantu. Beri tahu jika butuh bantuan lainnya ya.";
    return { reply, intent: 'thanks', sentiment: sentimentAnalysis, emotion: 'grateful', language: lang };
  }

  // 11. Penelusuran Pengetahuan Terpadu (Unified Engine bersama Chatbot HelpButton)
  try {
    const kb = getKnowledgeBase();

    // 11a. Panggil getSmartReply (Engine Utama Chatbot HelpButton) agar UI & API 100% sinkron
    const unifiedRes = getSmartReply(
      rawText,
      { responseStyle: style, aiModel: resolvedModel, language: resolvedLanguage, enforcePIIProtection: true, memoryContext: true, generativeFallback: true, ...(llmPrimary ? { llmPrimary: true, temperature: 0.6, maxNewTokens: 180 } : {}) },
      contextManager ? contextManager.getContext() : [],
      kb,
      null,
      intentClassification
    );

    if (unifiedRes && unifiedRes.text && (unifiedRes.confidence === undefined || unifiedRes.confidence >= 0.45)) {
      return {
        reply: unifiedRes.text,
        intent: unifiedRes.source?.type || intentClassification?.intent || intentClassification?.type || 'knowledge_base',
        source: unifiedRes.source || { type: 'unified_smart_reply' },
        confidence: unifiedRes.confidence || 0.9,
        sentiment: sentimentAnalysis,
        emotion: unifiedRes.emotion || detectedEmotion,
        language: unifiedRes.language || lang
      };
    }

    // 11b. Eksekusi getKnowledgeResponse (Fallback langsung KB)
    const kbRes = getKnowledgeResponse(rawText, kb, {
      creativeMode: style === 'creative' || style === 'detailed',
      responseStyle: style,
      aiModel: resolvedModel
    });

    if (kbRes && kbRes.text) {
      let rep = kbRes.text;
      if (queryDynamics.suggestedBridge && !rep.startsWith('Menyambung') && !rep.startsWith('Beralih')) {
        rep = `${queryDynamics.suggestedBridge}\n\n${rep}`;
      }
      return {
        reply: rep,
        intent: kbRes.source?.type || intentClassification?.intent || intentClassification?.type || 'knowledge_base',
        source: kbRes.source || { type: 'unified_knowledge_base' },
        confidence: kbRes.confidence || 0.92,
        sentiment: sentimentAnalysis,
        emotion: detectedEmotion,
        language: lang
      };
    }

    // 11b. Smart KB Query Multi-Strategy (Exact, Synonym, Fuzzy, Related Concepts & Local Deep Neural Reasoning)
    const smartResults = smartKBQuery(rawText, kb, {
      searchDepth: 'comprehensive',
      threshold: 0.35,
      maxResults: 1
    });

    if (smartResults && smartResults.length > 0 && smartResults[0].answer) {
      const best = smartResults[0];
      let rep = best.answer;
      if (queryDynamics.suggestedBridge) {
        rep = `${queryDynamics.suggestedBridge}\n\n${rep}`;
      }
      return {
        reply: rep,
        intent: best.source || 'smart_kb',
        source: {
          type: best.source,
          question: best.question,
          matchType: best.matchType,
          score: best.relevanceScore
        },
        confidence: best.relevanceScore || 0.88,
        sentiment: sentimentAnalysis,
        emotion: detectedEmotion,
        language: lang
      };
    }

    // 11c. Deep Neural Pipeline (Hybrid Progressive AI Level 1 + Level 2 Micro-Neural Reasoning)
    const neuralResult = processDeepNeuralQuery(rawText, kb);
    if (neuralResult && neuralResult.bestMatch && neuralResult.bestMatch.score >= 0.35) {
      const neuralAnswer = formatNeuralAnswer(neuralResult);
      if (neuralAnswer) {
        let rep = neuralAnswer;
        if (queryDynamics.suggestedBridge) {
          rep = `${queryDynamics.suggestedBridge}\n\n${rep}`;
        }
        return {
          reply: rep,
          intent: 'deep_neural',
          source: {
            type: 'deep_neural_pipeline',
            topClass: neuralResult.topClass,
            score: neuralResult.bestMatch.score,
            engine: neuralResult.engine
          },
          confidence: Math.min(0.95, 0.70 + (neuralResult.bestMatch.score * 0.25)),
          sentiment: sentimentAnalysis,
          emotion: detectedEmotion,
          language: lang
        };
      }
    }
  } catch (_kbErr) {
    console.warn('Pencarian Unified Knowledge Base gagal, beralih ke fallback sekunder:', _kbErr);
  }

  // 11. Spesifik: Riwayat Pendidikan & Kampus
  if (/\b(pendidikan|kuliah|kampus|universitas|uin|uin\s+antasari|pgmi|jurusan|gelar)\b/i.test(text)) {
    let rep = KNOWLEDGE_BASE.education[lang];
    if (queryDynamics.suggestedBridge) rep = `${queryDynamics.suggestedBridge}\n\n${rep}`;
    return { reply: rep, intent: 'education', sentiment: sentimentAnalysis, emotion: detectedEmotion, language: lang };
  }

  // 12. Spesifik: Proyek & Karya Portofolio
  if (/\b(proyek|project|projects|karya|portofolio|portfolio|aplikasi\s+yang\s+dibuat)\b/i.test(text)) {
    let rep = KNOWLEDGE_BASE.projects[lang];
    if (queryDynamics.suggestedBridge) rep = `${queryDynamics.suggestedBridge}\n\n${rep}`;
    return { reply: rep, intent: 'projects', sentiment: sentimentAnalysis, emotion: detectedEmotion, language: lang };
  }

  // 13. Spesifik: Kontak & Media Sosial
  if (/\b(kontak|contact|hubungi|email|instagram|github|linkedin|sosial\s*media|sosmed)\b/i.test(text)) {
    return { reply: KNOWLEDGE_BASE.contact[lang], intent: 'contact', sentiment: sentimentAnalysis, emotion: detectedEmotion, language: lang };
  }

  // 14. Keahlian & Teknologi Web (HTML, CSS, JavaScript, React)
  if (/\b(html|css|javascript|js|react|frontend|web\s+development)\b/i.test(text)) {
    let rep = KNOWLEDGE_BASE.web_tech[lang];
    if (queryDynamics.suggestedBridge) rep = `${queryDynamics.suggestedBridge}\n\n${rep}`;
    return { reply: rep, intent: 'web_tech', sentiment: sentimentAnalysis, emotion: detectedEmotion, language: lang };
  }
  if (/\b(keahlian|skill|skills|tech\s*stack|teknologi\s+apa)\b/i.test(text)) {
    let rep = KNOWLEDGE_BASE.skills_tech[lang];
    if (queryDynamics.suggestedBridge) rep = `${queryDynamics.suggestedBridge}\n\n${rep}`;
    return { reply: rep, intent: 'skills', sentiment: sentimentAnalysis, emotion: detectedEmotion, language: lang };
  }

  // 15. Pengembang / Pembuat Portofolio (Muhammad Syaiful Mukmin)
  if (/\b(syaiful|mukmin|pembuat|author|creator|developer|biodata|profil\s+syaiful|siapa\s+syaiful)\b/i.test(text)) {
    return { reply: KNOWLEDGE_BASE.author_profile[lang], intent: 'author_profile', sentiment: sentimentAnalysis, emotion: detectedEmotion, language: lang };
  }

  // 16. Identitas & Kapabilitas SaipulAI
  if (/\b(saipulai|saipul\s*ai|siapa\s+kamu|who\s+are\s+you|tentang\s+kamu|what\s+is\s+saipul)\b/i.test(text)) {
    return { reply: KNOWLEDGE_BASE.about_ai[lang], intent: 'about_ai', sentiment: sentimentAnalysis, emotion: detectedEmotion, language: lang };
  }

  // 17. Konsep Machine Learning & AI
  if (/\b(machine\s+learning|\bml\b)\b/i.test(text) && !/\b\d+\s*ml\b/i.test(text)) {
    return { reply: KNOWLEDGE_BASE.machine_learning[lang], intent: 'definition', sentiment: sentimentAnalysis, emotion: detectedEmotion, language: lang };
  }
  if (/\b(deep\s+learning|dnn|neural\s+network)\b/i.test(text)) {
    return { reply: KNOWLEDGE_BASE.deep_learning[lang], intent: 'definition', sentiment: sentimentAnalysis, emotion: detectedEmotion, language: lang };
  }
  if (/\b(kecerdasan\s+buatan|artificial\s+intelligence|apa\s+itu\s+ai|what\s+is\s+ai)\b/i.test(text)) {
    return { reply: KNOWLEDGE_BASE.ai_definition[lang], intent: 'definition', sentiment: sentimentAnalysis, emotion: detectedEmotion, language: lang };
  }

  // 18. Fallback Dinamis & Informatif
  let fallback = lang === 'en'
    ? "I understand your query. Could you please provide more context or specify a topic such as projects, skills, education, calculations, or analytics?"
    : "Saya mengerti pertanyaan Anda. Bisakah Anda memberikan detail yang lebih spesifik, seperti seputar proyek, keahlian, profil Syaiful Mukmin, perhitungan matematika, atau analisis data?";

  if (queryDynamics.suggestedBridge) {
    fallback = `${queryDynamics.suggestedBridge}\n\n${fallback}`;
  }

  return {
    reply: fallback,
    intent: intentClassification?.intent || intentClassification?.type || 'general_query',
    sentiment: sentimentAnalysis,
    emotion: detectedEmotion,
    language: lang
  };
}

/**
 * Helper membaca body request secara aman dengan batas ukuran payload (proteksi DoS/OOM)
 */
function parseRequestBody(req) {
  return new Promise((resolve, reject) => {
    if (req.body) {
      if (typeof req.body === 'object') return resolve(req.body);
      if (typeof req.body === 'string') {
        if (Buffer.byteLength(req.body) > MAX_PAYLOAD_BYTES) {
          return reject(new Error('PAYLOAD_TOO_LARGE'));
        }
        try { return resolve(JSON.parse(req.body)); } catch (err) { return reject(err); }
      }
    }

    if (typeof req.on === 'function') {
      let data = '';
      let bytesRead = 0;
      let tooLarge = false;

      req.on('data', chunk => {
        if (tooLarge) return;
        bytesRead += chunk.length;
        if (bytesRead > MAX_PAYLOAD_BYTES) {
          tooLarge = true;
          if (typeof req.destroy === 'function') req.destroy();
          return reject(new Error('PAYLOAD_TOO_LARGE'));
        }
        data += chunk;
      });

      req.on('end', () => {
        if (tooLarge) return;
        try {
          resolve(data ? JSON.parse(data) : {});
        } catch (err) {
          reject(err);
        }
      });
      req.on('error', (err) => reject(err));
      if (req.readableEnded && !tooLarge) resolve({});
    } else {
      resolve({});
    }
  });
}

/**
 * Mengalirkan respons menggunakan Server-Sent Events (SSE) token demi token
 */
const BASE_SECURITY_HEADERS = {
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin'
};

// CORS: when SAIPUL_ALLOWED_ORIGINS (comma-separated) is set, reflect the request
// Origin only if allowlisted (+ Vary: Origin). When unset, stay public with '*'.
function getSecurityHeaders(reqHeaders = {}) {
  const headers = { ...BASE_SECURITY_HEADERS };
  const rawAllowed = typeof process !== 'undefined' && process.env ? process.env.SAIPUL_ALLOWED_ORIGINS : undefined;
  if (rawAllowed) {
    const allowed = String(rawAllowed).split(',').map(value => value.trim()).filter(Boolean);
    const origin = reqHeaders?.origin || reqHeaders?.Origin;
    headers['Vary'] = 'Origin';
    if (origin && allowed.includes(origin)) {
      headers['Access-Control-Allow-Origin'] = origin;
    }
  } else {
    headers['Access-Control-Allow-Origin'] = '*';
  }
  return headers;
}

const SECURITY_HEADERS = { ...BASE_SECURITY_HEADERS, 'Access-Control-Allow-Origin': '*' };

const ALLOWED_PUBLIC_API_PATHS = new Set([
  '/api/saipul',
  '/api/saipul/',
  '/.netlify/functions/saipul',
  '/.netlify/functions/saipul/'
]);

const NOT_FOUND_ERROR_PAYLOAD = JSON.stringify({
  success: false,
  error: "Endpoint tidak tersedia. Hanya /api/saipul yang terbuka untuk akses publik."
});

export function extractRequestPathname(rawUrlOrPath) {
  if (typeof rawUrlOrPath !== 'string' || !rawUrlOrPath.trim()) return null;
  try {
    return new URL(rawUrlOrPath, 'http://localhost').pathname;
  } catch {
    return rawUrlOrPath.split('?')[0].split('#')[0];
  }
}

export function isAllowedPublicApiPath(rawUrlOrPath) {
  const pathname = extractRequestPathname(rawUrlOrPath);
  if (!pathname) return true; // Izinkan unit-test mock tanpa req.url/event.path
  return ALLOWED_PUBLIC_API_PATHS.has(pathname);
}

function applyRateLimit(rawIp) {
  const clientIp = String(rawIp || '127.0.0.1').slice(0, 45);
  const now = Date.now();
  pruneRateLimits(now);

  const timestamps = (rateLimitMap.get(clientIp) || []).filter(ts => now - ts < RATE_LIMIT_WINDOW_MS);
  if (timestamps.length >= MAX_REQUESTS_PER_WINDOW) {
    return { limited: true, limit: MAX_REQUESTS_PER_WINDOW, remaining: 0 };
  }
  timestamps.push(now);
  rateLimitMap.set(clientIp, timestamps);
  return { limited: false, limit: MAX_REQUESTS_PER_WINDOW, remaining: Math.max(0, MAX_REQUESTS_PER_WINDOW - timestamps.length) };
}

/**
 * Fase 2 integrasi iklan: API mengembalikan iklan sebagai field `ad`
 * TERPISAH dari `reply` (tidak pernah disisipkan ke teks jawaban).
 * Config dibaca dari Supabase system_config (key site_ads_config) via
 * REST dengan cache 60 detik; kegagalan apa pun berarti tanpa iklan.
 */
const ADS_API_CACHE_TTL_MS = 60_000;
const adsApiCache = { config: null, fetchedAt: 0, inflight: null };

async function fetchAdsConfigForApi() {
  const now = Date.now();
  if (adsApiCache.config && now - adsApiCache.fetchedAt < ADS_API_CACHE_TTL_MS) {
    return adsApiCache.config;
  }
  if (adsApiCache.inflight) return adsApiCache.inflight;

  adsApiCache.inflight = (async () => {
    try {
      const env = (typeof process !== 'undefined' && process.env) ? process.env : {};
      const supabaseUrl = String(env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
      const supabaseKey = String(env.SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();
      if (!supabaseUrl || !supabaseKey || supabaseKey.startsWith('sb_secret_')) return null;
      const timeoutSignal = typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
        ? AbortSignal.timeout(3000)
        : undefined;
      const res = await fetch(
        `${supabaseUrl}/rest/v1/system_config?key=eq.site_ads_config&select=value`,
        {
          headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` },
          signal: timeoutSignal,
        }
      );
      if (!res.ok) return null;
      const rows = await res.json().catch(() => null);
      const row = Array.isArray(rows) ? rows[0] : null;
      if (!row || !row.value) return null;
      const config = normalizeAdsConfig(row.value);
      adsApiCache.config = config;
      adsApiCache.fetchedAt = Date.now();
      return config;
    } catch {
      return null;
    } finally {
      adsApiCache.inflight = null;
    }
  })();

  return adsApiCache.inflight;
}

const API_AD_INTENT_TAGS = {
  projects: ['proyek', 'project', 'portofolio'],
  skills: ['skill', 'keahlian'],
  contact: ['kontak', 'hire', 'jasa'],
  education: ['kelas', 'kursus', 'belajar'],
  web_tech: ['web', 'aplikasi'],
  how_to: ['tutorial'],
  about_ai: ['ai'],
};

export async function resolveApiAd(resObj, opts = {}) {
  try {
    if (!resObj) return null;
    const intent = String(resObj.intent || '').trim().toLowerCase();
    const emotionRaw = resObj.emotion?.primary?.emotion || resObj.emotion?.primary || resObj.emotion || '';
    const ctx = {
      intent,
      tags: Array.from(new Set([intent, ...(API_AD_INTENT_TAGS[intent] || [])])).filter(Boolean),
      sentiment: resObj.sentiment?.sentiment || '',
      emotion: typeof emotionRaw === 'string' ? emotionRaw : '',
    };
    if (shouldSuppressAdContext(ctx)) return null;
    const config = opts.config || await fetchAdsConfigForApi();
    if (!config) return null;
    const picked = pickAdForPlacement(config, 'chatbot-inline', Date.now(), [], ctx);
    if (!picked) return null;
    return {
      id: picked.id,
      title: picked.title,
      description: picked.description || '',
      imageUrl: picked.imageUrl || '',
      targetUrl: picked.targetUrl || '',
      ctaLabel: picked.ctaLabel || 'Selengkapnya',
      accent: picked.accent || 'cyan',
      label: config.label || 'Iklan',
      placement: 'chatbot-inline',
    };
  } catch {
    return null;
  }
}

function buildSseMetadataPayload(resObj, query, opts = {}) {
  return {
    version: SAIPUL_VERSION,
    requestId: opts.requestId || null,
    sessionId: opts.sessionId || null,
    query,
    intent: resObj.intent,
    source: resObj.source || null,
    confidence: resObj.confidence || null,
    sentiment: resObj.sentiment?.sentiment || 'neutral',
    emotion: resObj.emotion || 'neutral',
    language: resObj.language || detectLanguage(query),
    math: resObj.math || null,
    ...(opts.ad ? { ad: opts.ad } : {})
  };
}

function buildJsonResponsePayload(resObj, query, opts = {}) {
  return {
    success: true,
    version: SAIPUL_VERSION,
    requestId: opts.requestId || null,
    ...(opts.sessionId ? { sessionId: opts.sessionId } : {}),
    ...(opts.model ? { model: opts.model } : {}),
    query,
    reply: resObj.reply,
    intent: resObj.intent,
    source: resObj.source || null,
    confidence: resObj.confidence || null,
    sentiment: resObj.sentiment?.sentiment || 'neutral',
    sentimentDetail: resObj.sentiment || null,
    emotion: resObj.emotion || 'neutral',
    math: resObj.math || null,
    language: resObj.language || detectLanguage(query),
    ...(opts.ad ? { ad: opts.ad } : {}),
    timestamp: new Date().toISOString()
  };
}

async function sendSseResponse(res, resObj, query, req, extraHeaders = {}, opts = {}) {
  res.writeHead(200, {
    ...getSecurityHeaders(req?.headers || {}),
    ...extraHeaders,
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no'
  });

  let clientDisconnected = false;
  if (typeof res.on === 'function') {
    res.on('close', () => { clientDisconnected = true; });
  }
  if (req && typeof req.on === 'function') {
    req.on('close', () => { clientDisconnected = true; });
  }

  // Kirim event pembuka (metadata awal)
  res.write(`event: metadata\ndata: ${JSON.stringify(buildSseMetadataPayload(resObj, query, opts))}\n\n`);

  // Stream token kata demi kata
  const text = resObj.reply || '';
  const tokens = text.split(/(\s+)/);

  for (let i = 0; i < tokens.length; i++) {
    if (clientDisconnected) break;
    const token = tokens[i];
    if (token) {
      res.write(`event: token\ndata: ${JSON.stringify({ token, text: token, index: i })}\n\n`);
      // Ritme alami: jeda sejenak pada tanda baca
      let delay = 16;
      if (/[.!?]$/.test(token)) delay = 70;
      else if (/[,;:]$/.test(token)) delay = 35;
      await new Promise(r => setTimeout(r, delay));
    }
  }

  if (!clientDisconnected) {
    // Kirim event selesai
    res.write(`event: done\ndata: ${JSON.stringify({
      done: true,
      fullText: text,
      timestamp: new Date().toISOString()
    })}\n\n`);
    res.end();
  }
}

/**
 * Format respons SSE untuk runtime Serverless (Netlify Functions)
 */
function formatNetlifySse(resObj, query, headers, opts = {}) {
  let sseBody = `event: metadata\ndata: ${JSON.stringify(buildSseMetadataPayload(resObj, query, opts))}\n\n`;

  const tokens = (resObj.reply || '').split(/(\s+)/);
  tokens.forEach((t, i) => {
    if (t) sseBody += `event: token\ndata: ${JSON.stringify({ token: t, text: t, index: i })}\n\n`;
  });

  sseBody += `event: done\ndata: ${JSON.stringify({
    done: true,
    fullText: resObj.reply,
    timestamp: new Date().toISOString()
  })}\n\n`;

  return {
    statusCode: 200,
    headers: {
      ...headers,
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform'
    },
    body: sseBody
  };
}

/**
 * Universal Serverless HTTP Handler (Node.js, Vite Middleware, & Netlify Functions)
 */
export default async function handler(req, res) {
  // Kompatibilitas Netlify Functions / AWS Lambda: handler(event, context).
  // Netlify selalu mengisi `context`, jadi deteksi tidak boleh `!res`;
  // cukup cek bentuk event dan tidak adanya API Node Response (setHeader).
  const isLambdaEvent = Boolean(
    req &&
      (req.httpMethod || req.rawUrl || req.requestContext?.http?.method) &&
      typeof res?.setHeader !== 'function'
  );
  if (isLambdaEvent) {
    return handleNetlifyEvent(req);
  }

  const requestId = generateRequestId();
  const sendJson = (status, payload) => {
    res.statusCode = status;
    if (typeof res.setHeader === 'function') res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify(payload));
  };

  // Setup CORS & OWASP Security headers + request id
  if (typeof res.setHeader === 'function') {
    Object.entries(getSecurityHeaders(req?.headers || {})).forEach(([k, v]) => res.setHeader(k, v));
    res.setHeader('X-Request-Id', requestId);
  }

  // Pastikan hanya endpoint publik /api/saipul yang dapat diakses pihak ketiga
  if (!isAllowedPublicApiPath(req?.url)) {
    return sendJson(404, errorPayload(requestId, 'NOT_FOUND', "Endpoint tidak tersedia. Hanya /api/saipul yang terbuka untuk akses publik."));
  }

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }

  // IP Rate Limiting
  const forwardedHeader = req.headers?.['x-forwarded-for'];
  const firstForwardedIp = typeof forwardedHeader === 'string'
    ? forwardedHeader.split(',')[0].trim()
    : (Array.isArray(forwardedHeader) ? forwardedHeader[0].trim() : null);
  const rawIp = firstForwardedIp || req.socket?.remoteAddress || '127.0.0.1';

  const rate = applyRateLimit(rawIp);
  const rateHeaders = {
    'X-RateLimit-Limit': String(rate.limit),
    'X-RateLimit-Remaining': String(rate.remaining),
    'X-Request-Id': requestId
  };
  if (typeof res.setHeader === 'function') {
    res.setHeader('X-RateLimit-Limit', rateHeaders['X-RateLimit-Limit']);
    res.setHeader('X-RateLimit-Remaining', rateHeaders['X-RateLimit-Remaining']);
  }

  if (rate.limited) {
    return sendJson(429, errorPayload(requestId, 'RATE_LIMITED', "Terlalu banyak permintaan (Rate limit exceeded). Mohon coba lagi beberapa saat."));
  }

  // GET Request (Healthcheck, Stats, atau Quick Query)
  if (req.method === 'GET') {
    const url = new URL(req.url || '/api/saipul', `http://${req.headers?.host || 'localhost'}`);
    const query = url.searchParams.get('q') || url.searchParams.get('message');
    const sessionId = normalizeSessionId(url.searchParams.get('sessionId'));
    const model = normalizeModel(url.searchParams.get('model'));
    const language = normalizeLanguage(url.searchParams.get('language'));

    if (url.searchParams.get('stats') === '1' || url.searchParams.get('stats') === 'true' || url.searchParams.get('action') === 'stats') {
      return sendJson(200, buildStatsPayload(requestId));
    }

    if (!query) {
      return sendJson(200, buildHealthPayload(requestId));
    }

    if (query.length > MAX_QUERY_LENGTH) {
      return sendJson(400, errorPayload(requestId, 'VALIDATION_ERROR', `Panjang karakter pertanyaan melebihi batas maksimum (${MAX_QUERY_LENGTH} karakter).`));
    }

    const isStream = url.searchParams.get('stream') === 'true' ||
      url.searchParams.get('stream') === '1' ||
      url.searchParams.get('sse') === 'true' ||
      req.headers?.accept?.includes('text/event-stream');

    const resObj = generateResponse(query, { model, language, history: resolveRequestHistory(sessionId, []) });
    if (sessionId) appendSessionTurns(sessionId, query, resObj.reply);
    const payloadOpts = { requestId, sessionId, model, language, ad: await resolveApiAd(resObj) };

    if (isStream && typeof res.writeHead === 'function') {
      return sendSseResponse(res, resObj, query, req, rateHeaders, payloadOpts);
    }

    return sendJson(200, buildJsonResponsePayload(resObj, query, payloadOpts));
  }

  // POST Request
  if (req.method === 'POST') {
    let parsed;
    try {
      parsed = await parseRequestBody(req);
    } catch (err) {
      if (err && err.message === 'PAYLOAD_TOO_LARGE') {
        return sendJson(413, errorPayload(requestId, 'PAYLOAD_TOO_LARGE', `Ukuran payload melebihi batas maksimum (${MAX_PAYLOAD_BYTES / 1024} KB).`));
      }
      return sendJson(400, errorPayload(requestId, 'VALIDATION_ERROR', "Format JSON tidak valid atau terjadi kesalahan parsing."));
    }

    try {
      // Feedback action (single-path allowlist: no separate route needed)
      if (parsed.action === 'feedback') {
        const rating = parsed.rating;
        if (rating !== 'up' && rating !== 'down') {
          return sendJson(400, errorPayload(requestId, 'VALIDATION_ERROR', "Parameter 'rating' harus bernilai 'up' atau 'down'."));
        }
        feedbackStore.push({
          rating,
          message: typeof parsed.message === 'string' ? parsed.message.slice(0, MAX_QUERY_LENGTH) : undefined,
          reply: typeof parsed.reply === 'string' ? parsed.reply.slice(0, MAX_QUERY_LENGTH) : undefined,
          requestId,
          timestamp: new Date().toISOString()
        });
        if (feedbackStore.length > MAX_FEEDBACK_STORED) {
          feedbackStore.splice(0, feedbackStore.length - MAX_FEEDBACK_STORED);
        }
        return sendJson(202, { success: true, stored: true, storage: 'in-memory', requestId });
      }

      const message = parsed.message || parsed.query || parsed.text;
      const style = parsed.style || 'friendly';
      const history = parsed.history || parsed.conversationHistory || [];
      const model = normalizeModel(parsed.model);
      const language = normalizeLanguage(parsed.language);
      const sessionId = normalizeSessionId(parsed.sessionId);
    const accountContext = typeof parsed.accountContext === 'string' ? parsed.accountContext.slice(0, 200) : null;
    const llmPrimary = parsed.llmPrimary === true;

      if (!message || typeof message !== 'string' || !message.trim()) {
        return sendJson(400, errorPayload(requestId, 'VALIDATION_ERROR', "Parameter 'message' diperlukan dan tidak boleh kosong."));
      }

      if (message.length > MAX_QUERY_LENGTH) {
        return sendJson(400, errorPayload(requestId, 'VALIDATION_ERROR', `Panjang karakter pesan melebihi batas maksimum (${MAX_QUERY_LENGTH} karakter).`));
      }

      // PII Security Check — detektor bersama dengan jalur browser (piiDetector)
      // ditambah pola spesifik API (password=kredensial eksplisit).
      const hasPII = PII_PATTERNS.some(pat => pat.test(message)) || detectPII(message).length > 0;
      if (hasPII) {
        return sendJson(400, errorPayload(requestId, 'PII_BLOCKED', "Pesan mengandung data sensitif (nomor kartu/NIK/password). Demi keamanan, permintaan ini ditolak."));
      }

      const isStream = parsed.stream === true ||
        parsed.stream === 'true' ||
        parsed.sse === true ||
        req.headers?.accept?.includes('text/event-stream');

      const mergedHistory = resolveRequestHistory(sessionId, history, accountContext);
      const baseResObj = generateResponse(message, { style, history: mergedHistory, model, language, llmPrimary });
      const resObj = parsed.regenerate === true
        ? applyRegenerateVariation(baseResObj, message, { style, history: mergedHistory, model, language, llmPrimary }, parsed.previousText, parsed.regenNonce)
        : baseResObj;
      if (sessionId) appendSessionTurns(sessionId, message, resObj.reply);
      const payloadOpts = { requestId, sessionId, model, language, ad: await resolveApiAd(resObj) };

      if (isStream && typeof res.writeHead === 'function') {
        return sendSseResponse(res, resObj, message, req, rateHeaders, payloadOpts);
      }

      return sendJson(200, buildJsonResponsePayload(resObj, message, payloadOpts));
    } catch {
      return sendJson(500, errorPayload(requestId, 'INTERNAL_ERROR', "Terjadi kesalahan saat memproses permintaan JSON."));
    }
  }

  return sendJson(405, errorPayload(requestId, 'METHOD_NOT_ALLOWED', "Metode HTTP tidak didukung. Gunakan GET atau POST."));
}

/**
 * Handler Khusus saat berjalan di Netlify Functions / AWS Lambda
 */
export async function handleNetlifyEvent(event) {
  const requestId = generateRequestId();
  const headers = {
    ...getSecurityHeaders(event.headers || {}),
    'X-Request-Id': requestId,
    'Content-Type': 'application/json'
  };
  const jsonError = (statusCode, code, error) => ({
    statusCode,
    headers,
    body: JSON.stringify(errorPayload(requestId, code, error))
  });

  if (!isAllowedPublicApiPath(event.path || event.rawUrl)) {
    return jsonError(404, 'NOT_FOUND', "Endpoint tidak tersedia. Hanya /api/saipul yang terbuka untuk akses publik.");
  }

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }

  // Rate Limiting untuk Netlify Functions
  const rawIp = event.headers?.['x-forwarded-for']?.split(',')[0]?.trim() ||
    event.headers?.['client-ip'] ||
    event.headers?.['x-real-ip'] ||
    event.requestContext?.identity?.sourceIp ||
    '127.0.0.1';

  const rate = applyRateLimit(rawIp);
  headers['X-RateLimit-Limit'] = String(rate.limit);
  headers['X-RateLimit-Remaining'] = String(rate.remaining);

  if (rate.limited) {
    return jsonError(429, 'RATE_LIMITED', "Terlalu banyak permintaan (Rate limit exceeded). Mohon coba lagi beberapa saat.");
  }

  if (event.httpMethod === 'GET') {
    const params = event.queryStringParameters || {};
    const query = params.q || params.message;
    const sessionId = normalizeSessionId(params.sessionId);
    const model = normalizeModel(params.model);
    const language = normalizeLanguage(params.language);

    if (params.stats === '1' || params.stats === 'true' || params.action === 'stats') {
      return { statusCode: 200, headers, body: JSON.stringify(buildStatsPayload(requestId)) };
    }

    if (!query) {
      return { statusCode: 200, headers, body: JSON.stringify(buildHealthPayload(requestId)) };
    }

    if (query.length > MAX_QUERY_LENGTH) {
      return jsonError(400, 'VALIDATION_ERROR', `Panjang karakter pertanyaan melebihi batas maksimum (${MAX_QUERY_LENGTH} karakter).`);
    }

    const resObj = generateResponse(query, { model, language, history: resolveRequestHistory(sessionId, []) });
    if (sessionId) appendSessionTurns(sessionId, query, resObj.reply);
    const payloadOpts = { requestId, sessionId, model, language, ad: await resolveApiAd(resObj) };
    const isStream = params.stream === 'true' ||
      params.stream === '1' ||
      params.sse === 'true' ||
      event.headers?.accept?.includes('text/event-stream');

    if (isStream) {
      // Netlify/Lambda buffers the full SSE body (no incremental flush).
      return formatNetlifySse(resObj, query, headers, payloadOpts);
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify(buildJsonResponsePayload(resObj, query, payloadOpts))
    };
  }

  if (event.httpMethod === 'POST') {
    if (typeof event.body === 'string' && Buffer.byteLength(event.body) > MAX_PAYLOAD_BYTES) {
      return jsonError(413, 'PAYLOAD_TOO_LARGE', `Ukuran payload melebihi batas maksimum (${MAX_PAYLOAD_BYTES / 1024} KB).`);
    }

    let parsed = {};
    try {
      parsed = typeof event.body === 'string' ? JSON.parse(event.body || '{}') : (event.body || {});
    } catch {
      return jsonError(400, 'VALIDATION_ERROR', "Format JSON tidak valid.");
    }

    if (parsed.action === 'feedback') {
      const rating = parsed.rating;
      if (rating !== 'up' && rating !== 'down') {
        return jsonError(400, 'VALIDATION_ERROR', "Parameter 'rating' harus bernilai 'up' atau 'down'.");
      }
      feedbackStore.push({
        rating,
        message: typeof parsed.message === 'string' ? parsed.message.slice(0, MAX_QUERY_LENGTH) : undefined,
        reply: typeof parsed.reply === 'string' ? parsed.reply.slice(0, MAX_QUERY_LENGTH) : undefined,
        requestId,
        timestamp: new Date().toISOString()
      });
      if (feedbackStore.length > MAX_FEEDBACK_STORED) {
        feedbackStore.splice(0, feedbackStore.length - MAX_FEEDBACK_STORED);
      }
      return {
        statusCode: 202,
        headers,
        body: JSON.stringify({ success: true, stored: true, storage: 'in-memory', requestId })
      };
    }

    const message = parsed.message || parsed.query || parsed.text;
    const style = parsed.style || 'friendly';
    const history = parsed.history || parsed.conversationHistory || [];
    const model = normalizeModel(parsed.model);
    const language = normalizeLanguage(parsed.language);
    const sessionId = normalizeSessionId(parsed.sessionId);
    const accountContext = typeof parsed.accountContext === 'string' ? parsed.accountContext.slice(0, 200) : null;
    const llmPrimary = parsed.llmPrimary === true;

    if (!message || typeof message !== 'string' || !message.trim()) {
      return jsonError(400, 'VALIDATION_ERROR', "Parameter 'message' diperlukan dan tidak boleh kosong.");
    }

    if (message.length > MAX_QUERY_LENGTH) {
      return jsonError(400, 'VALIDATION_ERROR', `Panjang karakter pesan melebihi batas maksimum (${MAX_QUERY_LENGTH} karakter).`);
    }

    if (PII_PATTERNS.some(pat => pat.test(message)) || detectPII(message).length > 0) {
      return jsonError(400, 'PII_BLOCKED', "Pesan mengandung data sensitif (nomor kartu/NIK/password). Permintaan ditolak.");
    }

    const mergedHistory = resolveRequestHistory(sessionId, history, accountContext);
    const baseResObj = generateResponse(message, { style, history: mergedHistory, model, language, llmPrimary });
    const resObj = parsed.regenerate === true
      ? applyRegenerateVariation(baseResObj, message, { style, history: mergedHistory, model, language, llmPrimary }, parsed.previousText, parsed.regenNonce)
      : baseResObj;
    if (sessionId) appendSessionTurns(sessionId, message, resObj.reply);
    const payloadOpts = { requestId, sessionId, model, language, ad: await resolveApiAd(resObj) };
    const isStream = parsed.stream === true ||
      parsed.stream === 'true' ||
      parsed.sse === true ||
      event.headers?.accept?.includes('text/event-stream');

    if (isStream) {
      return formatNetlifySse(resObj, message, headers, payloadOpts);
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify(buildJsonResponsePayload(resObj, message, payloadOpts))
    };
  }

  return jsonError(405, 'METHOD_NOT_ALLOWED', "Metode HTTP tidak didukung.");
}

// Ekspor Mesin Pengetahuan & Pencarian Cerdas Terpadu serta Streaming SSE
export {
  getUnifiedKnowledgeBase,
  smartKBQuery,
  processDeepNeuralQuery,
  formatNeuralAnswer,
  getKnowledgeResponse,
  sendSseResponse
};
