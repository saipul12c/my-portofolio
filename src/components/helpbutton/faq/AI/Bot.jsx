/**
 * Enhanced AI Assistant for FAQ System
 * Advanced semantic matching with improved context understanding
 */

import { fetchAllPosts } from "../../../../pages/blog/services/blogSupabase";
import { compileAuthorProfiles, findAuthorByName } from "../../../../pages/blog/utils/authorUtils";
import { recordAITopic } from "../../../../utils/ai/sessionMemory";
import { getUnifiedKnowledgeBase } from "../../utils/dataAggregator.js";
import { getSmartReply } from "../../chat/components/logic/utils/responseGenerator";
import { findBestFAQMatch, preprocessFAQData } from "../../chat/components/logic/utils/faqIntegration.js";

// Dynamic blog data cache from Supabase
let activeBlogData = [];
fetchAllPosts().then((posts) => {
  if (Array.isArray(posts) && posts.length > 0) {
    activeBlogData = posts;
  }
}).catch(() => { });

let aiStats = {
  totalQuestions: 0,
  successfulMatches: 0,
  successRate: 0,
  responseTimeAvg: 0
};

// Simulated AI delay with variable timing based on complexity
const simulateAIDelay = (complexity = 1) => new Promise(resolve =>
  setTimeout(resolve, Math.random() * 800 + 200 * complexity)
);

// Generate enhanced AI response
const generateAIResponse = async (query, filteredFaqs = []) => {
  recordAITopic(query, 'FAQAI');
  await simulateAIDelay(query.length > 50 ? 2 : 1);

  const matchResult = findBestFAQMatch(query);

  if (matchResult && matchResult.score > 60) {
    const relevance = Math.round(Math.min(matchResult.score / 2, 98));

    const responseTypes = [
      `Berdasarkan analisis data ${matchResult.item.source === 'commitment' ? 'komitmen' : matchResult.item.source === 'softskill' ? 'soft skill' : 'FAQ'} kami, berikut adalah informasi yang relevan:\n\n${matchResult.item.answer}`,

      `Saya menemukan informasi yang sangat relevan dalam basis data ${matchResult.item.source === 'commitment' ? 'komitmen' : matchResult.item.source === 'softskill' ? 'soft skill' : 'FAQ'}:\n\n${matchResult.item.answer}`,

      `Pertanyaan Anda terkait erat dengan topik ${matchResult.item.source === 'commitment' ? 'komitmen' : matchResult.item.source === 'softskill' ? 'soft skill' : 'FAQ'} berikut. Berdasarkan data Muhammad Syaiful Mukmin:\n\n${matchResult.item.answer}`
    ];

    let finalResponse = responseTypes[Math.floor(Math.random() * responseTypes.length)];

    // Add enrichment for Soft Skills
    if (matchResult.item.source === 'softskill' && matchResult.item.metadata) {
      const m = matchResult.item.metadata;
      finalResponse += `\n\n> 📊 **Statistik Skill:**\n> Level: ${m.level} (${m.experience}% penguasaan)\n> Kategori: ${m.category}`;
    }

    return { text: finalResponse, relevance };
  }

  // No good FAQ match found, try to fallback to main Robot logic if possible
  try {
    // Signature: (msg, settings, conversationContext, safeKnowledgeBase, knowledgeStats, intent)
    const chatResponse = getSmartReply(query, { memoryContext: false, aiModel: 'expert' }, [], getUnifiedKnowledgeBase(), {}, {});
    if (chatResponse && chatResponse.confidence > 0.6) {
      return {
        text: `Saya tidak menemukan jawaban persis di FAQ, tetapi berdasarkan basis pengetahuan SaipulAI:\n\n${chatResponse.text}\n\n*Jawaban ini dihasilkan oleh mesin NLP Live Chat kami.*`,
        relevance: Math.round(chatResponse.confidence * 100)
      };
    }
  } catch (e) {
    console.warn("Fallback to chat logic failed:", e);
  }

  // --- NEW: Blog Integration Fallback ---
  const q = query.toLowerCase();
  const matchedBlog = (activeBlogData || []).find(b =>
    b.title.toLowerCase().includes(q) ||
    (b.tags || []).some(t => t.toLowerCase().includes(q))
  );

  // --- NEW: Author Integration ---
  const profiles = compileAuthorProfiles(activeBlogData || []);
  const matchedAuthor = findAuthorByName(profiles, query.replace(/(siapa|penulis|author|about)/i, "").trim());

  if (matchedAuthor && query.match(/(siapa|penulis|author|about)/i)) {
    return {
      text: `Tentu! **${matchedAuthor.name}** adalah salah satu kontributor hebat di blog kami. \n\n${matchedAuthor.bio} \n\nBeliau adalah pakar dalam topik **${matchedAuthor.expertise.join(", ")}**. Ingin membaca artikel tulisan beliau? Cek saja di kategori ${matchedAuthor.expertise[0]} ya! ✍️✨`,
      relevance: 95
    };
  }

  if (matchedBlog) {
    return {
      text: `Saya belum menemukan jawaban spesifik di FAQ, tapi Syaiful punya artikel blog yang sangat relevan tentang ini: **"${matchedBlog.title}"**.\n\nKamu bisa membacanya untuk penjelasan lebih mendalam! 📖✨`,
      relevance: 85
    };
  }

  // No good match found, try to provide helpful information
  aiStats.totalQuestions++;

  // Check if we have filtered FAQs from the search
  if (filteredFaqs && filteredFaqs.length > 0) {
    const topResults = filteredFaqs.slice(0, 3);
    let response = `Meskipun tidak ada jawaban eksak, berikut beberapa FAQ terkait "${query}":\n\n`;

    topResults.forEach((faq, idx) => {
      response += `${idx + 1}. **${faq.question}**\n`;
      const preview = faq.answer.length > 150
        ? faq.answer.substring(0, 150) + "..."
        : faq.answer;
      response += `${preview}\n\n`;
    });

    response += `*Gunakan pencarian yang lebih spesifik atau ajukan pertanyaan berbeda untuk hasil yang lebih tepat.*`;
    return { text: response, relevance: 40 };
  }

  // Generic helpful responses
  const defaultResponses = [
    `Saya memahami pertanyaan Anda tentang "${query}". Sebagai asisten AI yang dilatih berdasarkan data Muhammad Syaiful Mukmin, saya dapat memberi tahu bahwa beliau fokus pada integrasi teknologi, kreativitas, dan pendidikan digital.\n\n**Saran pencarian:**\n• "teknologi pendidikan"\n• "media pembelajaran digital"\n• "kreativitas dalam mengajar"\n• "fotografi edukatif"`,

    `Pertanyaan menarik! Muhammad Syaiful Mukmin adalah seorang calon pendidik yang berfokus pada pembelajaran digital kreatif. Untuk informasi lebih spesifik, coba gunakan kata kunci berikut:\n\n🎯 **Pendidikan Digital:** teknologi pembelajaran, media interaktif\n🎯 **Kreativitas:** desain edukatif, fotografi pendidikan\n🎯 **Karir:** menjadi guru digital, inovasi pendidikan`,

    `Berdasarkan pengetahuan tentang Muhammad Syaiful Mukmin, beliau memiliki visi menciptakan pembelajaran modern. Untuk jawaban lebih spesifik, coba:\n1. Ajukan pertanyaan dengan kata kunci kunci\n2. Jelajahi FAQ dengan kategori "teknologi" atau "pendidikan"\n3. Gunakan contoh pertanyaan cepat di bawah kolom pencarian`,

    `Topik "${query}" termasuk dalam lingkup pendidikan digital yang ditekuni Muhammad Syaiful Mukmin. Beliau percaya teknologi harus memperkuat, bukan menggantikan, interaksi manusia dalam belajar. Untuk informasi detail, coba cari dengan kata kunci yang lebih spesifik.`
  ];

  return {
    text: defaultResponses[Math.floor(Math.random() * defaultResponses.length)],
    relevance: 30
  };

};

// Main AI function
const askAI = async (question, filteredFaqs = []) => {
  const startTime = Date.now();

  try {
    if (!question || typeof question !== 'string') {
      return {
        text: "Silakan ajukan pertanyaan yang valid. Pertanyaan harus berupa teks.",
        relevance: 0
      };
    }

    const q = question.trim();

    if (q.length < 3) {
      return {
        text: "Pertanyaan terlalu pendek. Silakan ajukan pertanyaan minimal 3 karakter untuk mendapatkan jawaban yang bermakna.",
        relevance: 0
      };
    }

    if (q.length > 500) {
      return {
        text: "Pertanyaan terlalu panjang. Silakan ringkas pertanyaan Anda menjadi maksimal 500 karakter untuk analisis yang lebih efektif.",
        relevance: 0
      };
    }


    // Update statistics
    aiStats.totalQuestions++;

    const response = await generateAIResponse(q, filteredFaqs);
    const responseTime = Date.now() - startTime;

    // Update average response time
    aiStats.responseTimeAvg = (aiStats.responseTimeAvg * 0.7 + responseTime * 0.3);
    aiStats.successRate = aiStats.totalQuestions > 0
      ? Math.round((aiStats.successfulMatches / aiStats.totalQuestions) * 100)
      : 0;

    // Store in session storage for analytics
    if (typeof window !== 'undefined') {
      const sessionQueries = JSON.parse(sessionStorage.getItem('aiQueries') || '[]');
      sessionQueries.push({
        question: q,
        timestamp: new Date().toISOString(),
        responseTime
      });
      sessionStorage.setItem('aiQueries', JSON.stringify(sessionQueries.slice(-50)));
    }

    return response;

  } catch (error) {
    console.error("Enhanced AI Service Error:", error);
    return {
      text: `Maaf, terjadi kesalahan dalam memproses pertanyaan Anda: ${error.message}\n\nSilakan:\n1. Periksa koneksi internet Anda\n2. Coba lagi dalam beberapa saat\n3. Gunakan pencarian FAQ manual jika masalah berlanjut`,
      relevance: 0
    };
  }
};

// Get AI suggestions with improved variety
export const getAISuggestions = () => {
  const suggestions = [
    "Bagaimana cara membuat media pembelajaran interaktif yang menarik?",
    "Apa peran fotografi dalam pendidikan modern?",
    "Teknologi apa yang paling efektif untuk pembelajaran digital?",
    "Bagaimana menjadi guru yang kreatif di era digital?",
    "Apa visi pendidikan Muhammad Syaiful Mukmin?",
    "Bagaimana menggabungkan seni dengan teknologi dalam belajar?",
    "Apa tips untuk memulai karir di pendidikan digital?",
    "Bagaimana menghadapi tantangan digitalisasi di sekolah?",
    "Apa keahlian yang dibutuhkan guru abad 21?",
    "Bagaimana membuat konten edukatif yang viral?",
    "Apa bedanya pendidikan tradisional dan digital?",
    "Bagaimana meningkatkan kreativitas dalam mengajar?",
    "Aplikasi apa yang direkomendasikan untuk pembelajaran?",
    "Bagaimana menilai keberhasilan pembelajaran digital?",
    "Apa future of education menurut Syaiful?"
  ];

  // Shuffle and return
  return [...suggestions].sort(() => Math.random() - 0.5);
};

// Cycling suggestions with intelligent timing
export const getCyclingSuggestions = () => {
  return {
    list: getAISuggestions(),
    interval: 2800 + Math.random() * 1000 // Variable interval
  };
};

// Get AI statistics
export const getAIStatistics = () => {
  return {
    totalQuestions: aiStats.totalQuestions || 0,
    successfulMatches: aiStats.successfulMatches || 0,
    successRate: aiStats.successRate || 0,
    responseTimeAvg: Math.round(aiStats.responseTimeAvg || 0),
    cacheSize: preprocessFAQData().length,
    lastUpdated: new Date().toISOString()
  };
};


const AI_HISTORY_KEY = 'ai_search_history';
const AI_HISTORY_MAX_ITEMS = 20;
const AI_HISTORY_EXPIRY_DAYS = 7;
let aiHistoryIdSeq = 0;

export const AI_SEARCH_HISTORY_COLORS = [
  "from-cyan-500 to-blue-500",
  "from-purple-500 to-pink-500",
  "from-amber-500 to-orange-500"
];

export const saveAISearchHistory = (query, answer = '', type = 'ai') => {
  try {
    if (typeof localStorage === 'undefined' || !query) return [];
    const now = new Date();
    const expiry = new Date(now.getTime() + AI_HISTORY_EXPIRY_DAYS * 24 * 60 * 60 * 1000);
    aiHistoryIdSeq += 1;

    const historyItem = {
      id: `${now.getTime().toString(36)}-${aiHistoryIdSeq.toString(36)}`,
      query,
      answer,
      type,
      timestamp: now.toISOString(),
      expiry: expiry.toISOString(),
      page: typeof window !== 'undefined' ? window.location.pathname : '/'
    };

    const existingHistory = JSON.parse(localStorage.getItem(AI_HISTORY_KEY) || '[]');
    const normalizedQuery = String(query).toLowerCase();
    const filteredHistory = Array.isArray(existingHistory)
      ? existingHistory.filter(item => item?.query?.toLowerCase() !== normalizedQuery)
      : [];

    const newHistory = [historyItem, ...filteredHistory].slice(0, AI_HISTORY_MAX_ITEMS);
    localStorage.setItem(AI_HISTORY_KEY, JSON.stringify(newHistory));
    return newHistory;
  } catch (error) {
    console.error('Error saving to history:', error);
    return [];
  }
};

export const getAISearchHistory = () => {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = JSON.parse(localStorage.getItem(AI_HISTORY_KEY) || '[]');
    if (!Array.isArray(raw)) return [];
    const now = new Date();

    const validHistory = raw.filter(item => {
      if (!item?.expiry) return true;
      return new Date(item.expiry) > now;
    });

    if (validHistory.length !== raw.length) {
      localStorage.setItem(AI_HISTORY_KEY, JSON.stringify(validHistory));
    }

    return validHistory;
  } catch (error) {
    console.error('Error getting history:', error);
    return [];
  }
};

export default askAI;
