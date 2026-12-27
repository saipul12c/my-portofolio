import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { getSmartReply } from '../utils/responseGenerator';
import { detectLanguage } from '../utils/nluProcessing';
import { sanitizeInput, classifyInput, addTrainingExample, containsPII, extractThemes } from '../utils/helpers';
import {
  detectClarificationNeeded,
  generateClarificationPrompt
} from '../utils/clarificationSystem';
import { classifyIntent, INTENT_TYPES } from '../utils/advancedIntentClassifier';
import { ConversationContextManager, extractTopics } from '../utils/conversationContext';
import { DEFAULT_SETTINGS, CHATBOT_VERSION } from '../../../config.js';
import { applySaipulThemeToRoot } from '../../settings/settingsConfig.js';
import { getAnimationByInput, getLoadingVariants } from '../utils/animationMapper.js';
import { readStoredUploadedData } from '../utils/fileProcessor.js';
import { storageService } from '../utils/storageService';
import { logResponseQuality, saipulAnalytics } from '../utils/analytics';
import { isSupabaseConfigured, subscribeOnlinePresence } from '../../../../../../lib/supabaseClient';
import { recordAITopic, getCrossAgentGreeting } from '../../../../../../utils/ai/sessionMemory';
import { scheduleSilentBenchmarkLearning } from '../../../../../../utils/ai/benchmarkLearner.js';
import { prewarmModelAsync } from '../../../../../../utils/ai/llm/saipulGenerativeEngine.js';
import { extractRunnableCodeBlock, runIsolatedJavaScript } from '../../../../../../utils/ai/codeRunner';
import { streamTextGenerator } from '../utils/streamGenerator.js';

let cachedFallbackKB = null;
let fallbackKBPromise = null;

const loadFallbackKnowledgeBase = () => {
  if (cachedFallbackKB) return Promise.resolve(cachedFallbackKB);
  if (fallbackKBPromise) return fallbackKBPromise;

  fallbackKBPromise = import('../../../../../../utils/ai/knowledgeBase')
    .then(({ getUnifiedKnowledgeBase }) => {
      cachedFallbackKB = getUnifiedKnowledgeBase() || {};
      return cachedFallbackKB;
    })
    .catch(() => {
      fallbackKBPromise = null;
      return {};
    });

  return fallbackKBPromise;
};

// Human-friendly messages used across the chatbot for failures and greetings
const FRIENDLY_MESSAGES = {
  greetings: [
    'Halo! 👋 Senang bertemu lagi — mau mulai dari mana hari ini?',
    'Hai! Aku siap membantu. Mau tanya tentang data, hitungan, atau upload file?',
    'Selamat datang kembali! Butuh bantuan menganalisis data atau menjawab pertanyaan teknis?'
  ],
  responseError: 'Maaf, saya mengalami kesulitan memproses permintaan Anda saat ini. Coba lagi sebentar, atau klik "Regenerate" jika tersedia. Jika masalah terus muncul, coba ringkas pertanyaan Anda atau upload file terkait.',
  networkError: 'Sepertinya koneksi terputus. Mohon periksa jaringan Anda lalu coba lagi.',
  ttsError: 'Fitur suara tidak tersedia atau terjadi kesalahan pada browser Anda. Silakan periksa pengaturan suara atau matikan opsi suara di pengaturan.',
  saveError: 'Gagal menyimpan riwayat percakapan. Periksa ruang penyimpanan browser atau mode privasi Anda.',
  exportError: 'Gagal mengekspor chat. Coba lagi atau periksa izin unduhan pada browser Anda.',
  sensitiveDataRejected: '⚠️ Saya tidak dapat menerima data sensitif lewat chat. Hapus informasi seperti nomor kartu, NIK, atau password dan coba lagi.',
  fileUploadError: 'Terjadi masalah saat mengunggah file. Pastikan format didukung dan ukuran tidak melebihi batas, lalu coba lagi.',
  unknownError: 'Ups, terjadi kesalahan yang tidak terduga. Silakan coba lagi nanti atau laporkan masalah ini.',
  reportSaved: reason => `Terima kasih — laporan Anda telah diterima. Tim akan meninjau. (Alasan: ${reason || 'Tidak diberikan'})`
};

export function useChatbot(knowledgeBase, knowledgeStats) {
  const [kbState, setKbState] = useState(() => {
    const stored = readStoredUploadedData();
    return {
      ...(cachedFallbackKB || {}),
      ...(knowledgeBase || {}),
      uploadedData: (knowledgeBase?.uploadedData?.length ? knowledgeBase.uploadedData : stored.uploadedData),
      fileMetadata: (knowledgeBase?.fileMetadata?.length ? knowledgeBase.fileMetadata : stored.fileMetadata)
    };
  });

  useEffect(() => {
    if (knowledgeBase && Object.keys(knowledgeBase).length > 0) return;
    let active = true;
    loadFallbackKnowledgeBase().then((fallbackKB) => {
      if (!active || !fallbackKB || Object.keys(fallbackKB).length === 0) return;
      setKbState((prev) => ({
        ...fallbackKB,
        ...prev,
        uploadedData: prev?.uploadedData || [],
        fileMetadata: prev?.fileMetadata || [],
      }));
    });
    return () => {
      active = false;
    };
  }, [knowledgeBase]);
  const [isAgentOnline, setIsAgentOnline] = useState(false);

  // Dideklarasikan di sini (sebelum efek/evaluasi yang memakainya) agar tidak
  // terjadi TDZ "Cannot access 'settings' before initialization" saat
  // dependency array dievaluasi saat render.
  const [settings, setSettings] = useState(() => {
    try {
      const savedSettings = storageService.get("saipul_settings");
      if (savedSettings && typeof savedSettings === 'object') {
        return { ...DEFAULT_SETTINGS, ...savedSettings };
      }
    } catch (e) {
      console.error("Error loading settings:", e);
    }
    return { ...DEFAULT_SETTINGS };
  });

  // Evaluasi mandiri & pra-latih SaipulLM secara senyap saat browser idle.
  // Ditunda sampai KB pertama benar-benar terisi agar tidak melatih model dari
  // KB kosong (saat jendela dibuka sebelum KB selesai dimuat) dan tidak
  // bersaing dengan render pertama; internalnya tetap idle-scheduled.
  const didPrewarmRef = useRef(false);
  useEffect(() => {
    if (didPrewarmRef.current) return;
    const hasKB = kbState && (kbState.projects?.length || kbState.faq?.length || kbState.aiBase || kbState.AI || kbState.uploadedData?.length);
    if (!hasKB) return;
    didPrewarmRef.current = true;
    try {
      scheduleSilentBenchmarkLearning(kbState);
    } catch {
      // Senyap
    }
    try {
      if (settings?.generativeFallback !== false || settings?.generativeMode) {
        prewarmModelAsync(kbState);
      }
    } catch {
      // Senyap
    }
    // Hanya dijalankan sekali (didPrewarmRef); kbState/settings dibaca saat itu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kbState]);

  // Track agent presence for live support handover
  useEffect(() => {
    if (!isSupabaseConfigured) return;

    return subscribeOnlinePresence({
      onSync: (state) => {
        // Ambil semua presence dan filter berdasarkan role admin/moderator
        const onlineAgents = Object.values(state || {}).flat().filter(
          presence => presence && (presence.role === 'ADMIN' || presence.role === 'SUPER_ADMIN' || presence.role === 'MODERATOR')
        );
        setIsAgentOnline(onlineAgents.length > 0);
      }
    });
  }, []);

  const [messages, setMessages] = useState(() => {
    try {
      const saved = storageService.get("saipul_chat_history");
      const savedVersion = storageService.get("saipul_chat_version");
      if (saved && savedVersion === CHATBOT_VERSION && Array.isArray(saved)) {
        const valid = saved.filter(m => m && typeof m === 'object');
        if (valid.length > 0) {
          return valid.map(m => ({
            ...m,
            id: m.id || `msg_${Date.now()}_${Math.floor(Math.random() * 10000)}`
          }));
        }
      }
    } catch (e) {
      console.error("Error loading chat history:", e);
    }

    const greet = FRIENDLY_MESSAGES.greetings[Math.floor(Math.random() * FRIENDLY_MESSAGES.greetings.length)];
    const textId = `${greet}\n\nVersi: v${CHATBOT_VERSION}\n\n• 🧮 Matematika dan Analisis Data\n• 📁 Upload & Proses Multi-format\n• 🤖 Knowledge Base Dinamis\n\nKnowledge base saat ini: ${knowledgeStats ? (knowledgeStats.totalItems || 0) : 0} item dari ${knowledgeStats ? (knowledgeStats.totalCategories || 0) : 0} kategori.\n\nAda yang bisa kubantu hari ini?`;
    const textEn = `Hello! 👋 Glad to see you again.\n\nVersion: v${CHATBOT_VERSION}\n\n• 🧮 Mathematics & Data Analysis\n• 📁 Multi-format File Upload & Processing\n• 🤖 Dynamic Knowledge Base\n\nCurrent knowledge base: ${knowledgeStats ? (knowledgeStats.totalItems || 0) : 0} items from ${knowledgeStats ? (knowledgeStats.totalCategories || 0) : 0} categories.\n\nHow can I help you today?`;

    return [{
      id: `msg_welcome_${Date.now()}`,
      from: "bot",
      text: textId,
      timestamp: new Date().toISOString(),
      type: "welcome",
      language: "id",
      alternatives: {
        indonesian: textId,
        english: textEn
      },
      data: { knowledgeStats }
    }];
  });

  const [input, setInput] = useState("");
  const [lastInputType, setLastInputType] = useState(() => ({ type: null, confidence: 0 }));
  const [profile, setProfile] = useState(() => {
    try { return storageService.get('saipul_profile', {}); } catch (e) { void e; return {}; }
  });
  const [isTyping, setIsTyping] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [suggestionsVisible, setSuggestionsVisible] = useState(true);
  const [conversationContext, setConversationContext] = useState([]);
  const [activeQuickActions, setActiveQuickActions] = useState([]);
  const trackChatActivity = useCallback((type, meta = {}) => {
    if (settings?.enableAnalytics && !settings?.privacyMode) {
      try { saipulAnalytics.trackEvent(`chat_${type}`, meta); } catch (_e) { void _e; }
    }
  }, [settings?.enableAnalytics, settings?.privacyMode]);
  const contextManagerRef = useRef(new ConversationContextManager());
  const crossAgentGreetingRef = useRef(null);
  const [feedbackStore, setFeedbackStore] = useState(() => {
    try { return storageService.get('saipul_feedback_store', {}); } catch (e) { void e; return {}; }
  });
  const [frequentQuestions, setFrequentQuestions] = useState(() => {
    try { return storageService.get('saipul_question_stats', {}); } catch (e) { void e; return {}; }
  });
  const [anomalies, setAnomalies] = useState(() => {
    try { return storageService.get('saipul_chat_anomalies', []); } catch (e) { void e; return []; }
  });

  const [isHidden, setIsHidden] = useState(false);
  const lastBotMessageIdRef = useRef(null);
  const pendingTrainingRef = useRef([]); // for trigger='on_feedback'
  const suggestionTimerRef = useRef(null);
  const closedForBotIdRef = useRef(null);
  const userQuestionCounterRef = useRef(Number(storageService.get('saipul_question_counter', 0)));
  const audioCacheRef = useRef(new Map()); // messageId -> { text }
  const playingMessageIdRef = useRef(null);
  const streamAbortRef = useRef(null);

  useEffect(() => {
    return () => {
      if (streamAbortRef.current) {
        try { streamAbortRef.current.abort(); } catch (_e) { void _e; }
      }
    };
  }, []);

  // profile updates from settings UI
  useEffect(() => {
    const handler = (e) => {
      try {
        const payload = e?.detail || {};
        const next = { ...(profile || {}), ...payload };
        setProfile(next);
        try { storageService.set('saipul_profile', next); } catch (_e) { void _e; }
      } catch (err) { void err; }
    };
    window.addEventListener('saipul_profile_updated', handler);
    return () => window.removeEventListener('saipul_profile_updated', handler);
  }, [profile]);

  // Ensure :root CSS variables follow saved settings so chat UI matches chosen theme/accent
  useEffect(() => {
    applySaipulThemeToRoot(settings.theme, settings.accent);
  }, [settings.theme, settings.accent]);

  // Update quick actions based on latest messages and knowledge base
  const updateQuickActions = useCallback(() => {
    const lastMessage = messages[messages.length - 1];
    const lastText = typeof lastMessage?.text === 'string' ? lastMessage.text : '';
    let actions = [];

    if (!lastMessage || lastMessage.from === "user") {
      actions = [
        { icon: 'Calculator', label: "Matematika", action: "Hitung integral x^2 dx dari 0 sampai 1" },
        { icon: 'Brain', label: "AI Knowledge", action: "Jelaskan tentang neural network" },
        { icon: 'FileText', label: "Data Info", action: "Tampilkan knowledge base yang tersedia" }
      ];
    } else if (lastText && (lastText.includes('matematika') || lastText.includes('hitung'))) {
      actions = [
        { icon: 'Calculator', label: "Kalkulus", action: "Hitung turunan dari sin(x) + cos(x)" },
        { icon: 'BarChart3', label: "Statistik", action: "Hitung rata-rata 10, 20, 30, 40, 50" },
        { icon: 'TrendingUp', label: "Analisis", action: "Analisis data statistik untuk 100, 200, 150" }
      ];
    } else if (lastText && (lastText.includes('AI') || lastText.includes('machine learning'))) {
      actions = [
        { icon: 'Brain', label: "Deep Learning", action: "Apa perbedaan AI dan machine learning?" },
        { icon: 'Settings', label: "Neural Network", action: "Jelaskan tentang convolutional neural network" },
        { icon: 'TrendingUp', label: "Prediksi", action: "Buat prediksi perkembangan AI 5 tahun ke depan" }
      ];
    } else {
      if (Array.isArray(kbState?.hobbies) && kbState.hobbies.length > 0 && kbState.hobbies[0]?.title) {
        actions.push({ icon: 'Brain', label: "Hobi", action: `Ceritakan tentang ${kbState.hobbies[0].title}` });
      }
      if (Array.isArray(kbState?.certificates) && kbState.certificates.length > 0) {
        const certTitle = kbState.certificates[0]?.name || kbState.certificates[0]?.title;
        if (certTitle) {
          actions.push({ icon: 'FileText', label: "Sertifikat", action: `Apa itu ${certTitle}` });
        }
      }
      actions.push({ icon: 'Upload', label: "Upload File", action: "upload_file" });
    }

    // Only update if actions strictly different
    setActiveQuickActions(prev => {
      if (JSON.stringify(prev) === JSON.stringify(actions.slice(0, 3))) return prev;
      return actions.slice(0, 3);
    });
  }, [kbState, messages]);

  // Debounced / throttled persistence to avoid UI freeze when messages array grows large
  const pendingSaveRef = useRef(null);
  // sanitize messages before persisting to avoid storing large binary data
  const sanitizeMessageForPersist = (m) => {
    if (!m || typeof m !== 'object') return m;
    const copy = { ...m };
    // Remove or redact large fields commonly used for file contents
    if (copy.fileData) {
      copy.fileData = '[REDACTED_FILE_CONTENT]';
    }
    if (copy.fileBlob) {
      delete copy.fileBlob;
    }
    if (copy.base64) {
      copy.base64 = '[REDACTED_BASE64]';
    }
    if (copy.attachments && Array.isArray(copy.attachments)) {
      copy.attachments = copy.attachments.map(a => ({ fileName: a.fileName, fileSize: a.fileSize, extension: a.extension }));
    }
    return copy;
  };
  // Separate context update to avoid unnecessary re-renders in main effect
  const recentMessages = useMemo(() => {
    if (!settings.memoryContext) return [];
    return messages.slice(-8).map(msg => ({
      role: msg.from,
      content: msg.text,
      timestamp: msg.timestamp,
      type: msg.type
    }));
  }, [messages, settings.memoryContext]);

  useEffect(() => {
    if (settings.memoryContext && recentMessages.length > 0) {
      setConversationContext(prev => {
        // Deep compare context to avoid update loop
        if (JSON.stringify(prev) === JSON.stringify(recentMessages)) {
          return prev;
        }
        return recentMessages;
      });
    }
  }, [recentMessages, settings.memoryContext]);

  // Separate quick actions update to prevent loop with persistence effect
  useEffect(() => {
    try { updateQuickActions(); } catch (e) { void e; }
  }, [updateQuickActions]);

  // Main persistence effect (cleared of frequent state-changing triggers)
  useEffect(() => {
    // Avoid saving when privacyMode or hidden
    if (settings.privacyMode || isHidden || !settings.autoSave) return;

    // clear any pending timer
    if (pendingSaveRef.current) {
      clearTimeout(pendingSaveRef.current);
      pendingSaveRef.current = null;
    }

    // schedule a save after a short delay, batching rapid updates
    pendingSaveRef.current = setTimeout(() => {
      try {
        // Only persist the last N messages to keep storage small
        const toPersist = messages.slice(-50);
        const sanitized = toPersist.map(sanitizeMessageForPersist);
        try {
          storageService.set("saipul_chat_history", sanitized);
          storageService.set("saipul_chat_version", CHATBOT_VERSION);
        } catch (e) { console.warn('failed saving chat history', e); }

        // lightweight periodic backup metadata
        if (!settings.privacyMode && messages.length && messages.length % 50 === 0) {
          const backupData = {
            timestamp: new Date().toISOString(),
            messageCount: messages.length,
            messages: sanitized.slice(-100)
          };
          storageService.set('saipul_chat_backup', backupData);
        }

        try {
          if (!settings.privacyMode && settings.storeAllConversations) {
            const archiveKey = 'saipul_chat_archive';
            const existing = storageService.get(archiveKey, []);
            existing.push({ timestamp: new Date().toISOString(), messageCount: messages.length, sample: sanitized.slice(-50) });
            while (existing.length > 20) existing.shift();
            storageService.set(archiveKey, existing);
          }
        } catch (e) { console.warn('archive save failed', e); }
      } catch (e) { console.error("Error saving chat history:", e); }
      pendingSaveRef.current = null;
    }, 800); // slightly longer debounce for stability

    return () => {
      if (pendingSaveRef.current) {
        clearTimeout(pendingSaveRef.current);
        pendingSaveRef.current = null;
      }
    };
  }, [messages, settings.privacyMode, isHidden, settings.storeAllConversations, settings.autoSave]);

  // Persist feedbackStore, question stats and anomalies whenever they change
  useEffect(() => {
    try { storageService.set('saipul_feedback_store', feedbackStore); } catch (e) { void e; }
  }, [feedbackStore]);
  useEffect(() => {
    try { storageService.set('saipul_question_stats', frequentQuestions); } catch (e) { void e; }
  }, [frequentQuestions]);
  useEffect(() => {
    try { storageService.set('saipul_chat_anomalies', anomalies); } catch (e) { void e; }
  }, [anomalies]);

  // Text-to-Speech: speak bot messages when enabled in settings
  useEffect(() => {
    if (!settings.voiceResponse) return;
    if (!('speechSynthesis' in window)) return;

    // speak the last bot message when it appears
    const last = messages.length ? messages[messages.length - 1] : null;
    if (!last || last.from !== 'bot' || !last.text) return;

    try {
      // cancel any ongoing speech first
      window.speechSynthesis.cancel();

      const utter = new SpeechSynthesisUtterance(stripMarkup(last.text));
      // pick language from settings or auto-detect from message content
      try {
        let targetVoiceLang = 'id-ID';
        if (settings.voiceLanguage === 'en' || (settings.voiceLanguage === 'auto' && settings.language === 'en')) {
          targetVoiceLang = 'en-US';
        } else if (settings.voiceLanguage === 'id' || (settings.voiceLanguage === 'auto' && settings.language === 'id')) {
          targetVoiceLang = 'id-ID';
        } else {
          // auto detection based on message language
          const msgLang = (last && last.language) || (last && last._meta && last._meta.language) || (detectLanguage ? detectLanguage(last.text || '').language : 'id');
          targetVoiceLang = msgLang === 'en' ? 'en-US' : 'id-ID';
        }
        utter.lang = targetVoiceLang;

        // if user selected a specific voice name, try to set it; otherwise pick best matching voice for target language
        if (settings.voiceName && window.speechSynthesis.getVoices) {
          const v = window.speechSynthesis.getVoices().find(x => x.name === settings.voiceName);
          if (v) utter.voice = v;
        } else if (window.speechSynthesis.getVoices) {
          const voices = window.speechSynthesis.getVoices();
          const prefix = targetVoiceLang.startsWith('en') ? 'en' : 'id';
          const match = voices.find(v => v.lang && v.lang.toLowerCase().startsWith(prefix));
          if (match) utter.voice = match;
        }
      } catch (_e) { void _e; }

      // gentle defaults (use settings if available)
      utter.rate = typeof settings.voiceRate === 'number' ? settings.voiceRate : (settings.rate || 1);
      utter.pitch = typeof settings.voicePitch === 'number' ? settings.voicePitch : (settings.pitch || 1);

      window.speechSynthesis.speak(utter);
    } catch (err) {
      console.warn('TTS error:', err);
    }

    // cleanup when component unmounts or messages change
    return () => {
      try { window.speechSynthesis.cancel(); } catch (_e) { void _e; }
    };
  }, [messages, settings.voiceResponse, settings.language, settings.voiceRate, settings.voicePitch, settings.voiceName, settings.voiceLanguage, settings.rate, settings.pitch]);

  // Per-message play/pause handling and basic caching
  useEffect(() => {
    const playHandler = (e) => {
      try {
        const id = e?.detail?.id;
        if (!id) return;
        const msg = messages.find(m => m.id === id);
        if (!msg) return;
        // prefer audio cache but fallback to SpeechSynthesis
        try { window.speechSynthesis.cancel(); } catch (_e) { void _e; }
        const rawText = e?.detail?.text || msg.text || '';
        const utter = new SpeechSynthesisUtterance(stripMarkup(rawText));
        try {
          const forcedLang = e?.detail?.lang;
          let targetVoiceLang = 'id-ID';
          if (forcedLang) {
            targetVoiceLang = forcedLang === 'en' ? 'en-US' : 'id-ID';
          } else if (settings.voiceLanguage === 'en' || (settings.voiceLanguage === 'auto' && settings.language === 'en')) {
            targetVoiceLang = 'en-US';
          } else if (settings.voiceLanguage === 'id' || (settings.voiceLanguage === 'auto' && settings.language === 'id')) {
            targetVoiceLang = 'id-ID';
          } else {
            const msgLang = (msg && msg.language) || (msg && msg._meta && msg._meta.language) || (detectLanguage ? detectLanguage(rawText).language : 'id');
            targetVoiceLang = msgLang === 'en' ? 'en-US' : 'id-ID';
          }
          utter.lang = targetVoiceLang;

          if (settings.voiceName && window.speechSynthesis.getVoices) {
            const v = window.speechSynthesis.getVoices().find(x => x.name === settings.voiceName);
            if (v) utter.voice = v;
          } else if (window.speechSynthesis.getVoices) {
            const voices = window.speechSynthesis.getVoices();
            const prefix = targetVoiceLang.startsWith('en') ? 'en' : 'id';
            const match = voices.find(v => v.lang && v.lang.toLowerCase().startsWith(prefix));
            if (match) utter.voice = match;
          }
        } catch (_e) { void _e; }
        utter.rate = typeof settings.voiceRate === 'number' ? settings.voiceRate : 1;
        utter.pitch = typeof settings.voicePitch === 'number' ? settings.voicePitch : 1;
        utter.onstart = () => { playingMessageIdRef.current = id; window.dispatchEvent(new CustomEvent('saipul_tts_playing', { detail: { id } })); };
        utter.onend = () => { playingMessageIdRef.current = null; window.dispatchEvent(new CustomEvent('saipul_tts_ended', { detail: { id } })); };
        utter.onerror = (err) => { console.warn('TTS play error', err); window.dispatchEvent(new CustomEvent('saipul_tts_error', { detail: { id, error: err } })); };
        window.speechSynthesis.speak(utter);
        // store simple cache entry to avoid re-synthesis attempt (text-only)
        try {
          audioCacheRef.current.set(id, { text: rawText }); if (audioCacheRef.current.size > 200) { // cap cache
            const firstKey = audioCacheRef.current.keys().next().value; audioCacheRef.current.delete(firstKey);
          }
        } catch (_e) { void _e; }
      } catch (err) { console.error('playHandler error', err); }
    };

    const pauseHandler = () => {
      try { window.speechSynthesis.cancel(); playingMessageIdRef.current = null; } catch (e) { void e; }
    };

    window.addEventListener('saipul_play_message', playHandler);
    window.addEventListener('saipul_pause_message', pauseHandler);
    return () => {
      window.removeEventListener('saipul_play_message', playHandler);
      window.removeEventListener('saipul_pause_message', pauseHandler);
    };
  }, [messages, settings.voiceLanguage, settings.voiceName, settings.voiceRate, settings.voicePitch, settings.language]);

  // Helper to remove simple markdown/markdown-ish markup for clearer TTS
  function stripMarkup(text) {
    try {
      return String(text)
        .replace(/\*\*(.*?)\*\*/g, '$1')
        .replace(/\*(.*?)\*/g, '$1')
        .replace(/<[^>]*>/g, ' ')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/\s{2,}/g, ' ')
        .trim();
    } catch (_e) { void _e; return text; }
  }

  // Global event to toggle speech (updates persisted settings so other hooks sync)
  useEffect(() => {
    const handler = () => {
      try {
        const parsed = storageService.get('saipul_settings', {});
        const newVal = !(parsed.voiceResponse === true);
        parsed.voiceResponse = newVal;
        storageService.set('saipul_settings', parsed);
        // update local state immediately
        setSettings(prev => ({ ...prev, voiceResponse: newVal }));
        // notify other components/hooks
        window.dispatchEvent(new CustomEvent('saipul_settings_updated', { detail: { key: 'voiceResponse', value: newVal } }));
      } catch (e) {
        console.error('Error toggling voiceResponse:', e);
      }
    };

    window.addEventListener('saipul_toggle_speech', handler);
    return () => window.removeEventListener('saipul_toggle_speech', handler);
  }, []);

  // Sync incoming knowledgeBase prop into local kb state (preserving stored uploaded files)
  useEffect(() => {
    try {
      const stored = readStoredUploadedData();
      setKbState((prev) => ({
        ...(cachedFallbackKB || {}),
        ...prev,
        ...(knowledgeBase || {}),
        uploadedData: knowledgeBase?.uploadedData?.length ? knowledgeBase.uploadedData : (prev?.uploadedData?.length ? prev.uploadedData : stored.uploadedData),
        fileMetadata: knowledgeBase?.fileMetadata?.length ? knowledgeBase.fileMetadata : (prev?.fileMetadata?.length ? prev.fileMetadata : stored.fileMetadata)
      }));
    } catch (e) {
      console.error('Error updating KB from props:', e);
    }
  }, [knowledgeBase]);

  // Listen for settings and KB updates dispatched elsewhere in the app
  useEffect(() => {
    const handleSettingsUpdate = () => {
      try {
        const savedSettings = storageService.get("saipul_settings");
        if (savedSettings && typeof savedSettings === 'object') {
          setSettings(prev => {
            const next = { ...prev, ...savedSettings };
            return JSON.stringify(prev) === JSON.stringify(next) ? prev : next;
          });
        }
      } catch (err) {
        console.error("Error applying updated settings:", err);
      }
    };

    const handleKBUpdate = (e) => {
      try {
        // prefer payload if provided, fallback to storage
        const payload = e?.detail?.knowledgeBase;
        const stored = readStoredUploadedData();
        const uploaded = Array.isArray(e?.detail?.uploadedData) ? e.detail.uploadedData : stored.uploadedData;
        const metadata = Array.isArray(e?.detail?.fileMetadata) ? e.detail.fileMetadata : stored.fileMetadata;
        if (payload) {
          setKbState((prev) => ({ ...(cachedFallbackKB || {}), ...prev, ...payload, uploadedData: uploaded, fileMetadata: metadata }));
        } else {
          setKbState(prev => ({ ...prev, uploadedData: uploaded, fileMetadata: metadata }));
        }
      } catch (err) {
        console.error("Error applying updated KB from storage:", err);
      }
    };

    window.addEventListener('saipul_settings_updated', handleSettingsUpdate);
    window.addEventListener('saipul_kb_updated', handleKBUpdate);
    window.addEventListener('storage', handleSettingsUpdate);

    return () => {
      window.removeEventListener('saipul_settings_updated', handleSettingsUpdate);
      window.removeEventListener('saipul_kb_updated', handleKBUpdate);
      window.removeEventListener('storage', handleSettingsUpdate);
    };
  }, []);

  const generateSuggestions = useCallback((lastBotMessage) => {
    const raw = typeof lastBotMessage === 'string' ? lastBotMessage : (lastBotMessage && lastBotMessage.text) || '';
    const text = (raw || '').toLowerCase().trim();
    let suggestions = [];

    // incorporate frequent user questions as dynamic suggestions (safe checks)
    try {
      const freqEntries = Object.entries(frequentQuestions || {});
      if (freqEntries.length > 0) {
        freqEntries.sort((a, b) => b[1] - a[1]);
        for (const [q] of freqEntries.slice(0, 3)) {
          if (!q) continue;
          const qLower = q.toLowerCase();
          // avoid adding suggestions that echo the last bot message
          if (text && qLower.includes(text.split(/\s+/).slice(0, 3).join(' '))) continue;
          if (!suggestions.includes(q)) suggestions.push(q);
        }
      }
    } catch (e) { void e; }

    // Heuristics based on last bot message content
    if (text.includes('hitung') || text.includes('matematika') || text.includes('integral')) {
      suggestions = [
        "Hitung integral x^3 + 2x dx",
        "Berapa hasil 123 * 45 / 6?",
        "Selesaikan persamaan linear 2x + 5 = 15"
      ];
    } else if (text.includes('analisis') || text.includes('data')) {
      suggestions = [
        "Analisis trend data penjualan",
        "Buat prediksi untuk kuartal depan",
        "Hitung statistik deskriptif"
      ];
    } else if (text.includes('ai') || text.includes('learning')) {
      if (kbState.AI && typeof kbState.AI === 'object') {
        const aiQuestions = Object.keys(kbState.AI).slice(0, 2);
        suggestions.push(...aiQuestions.filter(Boolean));
      }
      suggestions.push("Apa kelebihan deep learning?");
      suggestions.push("Bagaimana cara kerja GPT?");
    } else {
      if (kbState.hobbies && kbState.hobbies.length > 0) {
        suggestions.push(`Apa itu ${kbState.hobbies[0]?.title}`);
      }
      if (kbState.softskills && kbState.softskills.length > 0) {
        suggestions.push(`Jelaskan ${kbState.softskills[0]?.name}`);
      }
      suggestions.push("Upload file untuk ditambahkan ke knowledge base");
      suggestions.push("Tampilkan semua data yang tersedia");
    }

    // filter duplicates and empty entries, prefer most relevant
    const cleaned = Array.from(new Set(suggestions.filter(s => typeof s === 'string' && s.trim().length > 0)));
    return cleaned.slice(0, 4);
  }, [kbState, frequentQuestions]);
  useEffect(() => {
    // Generate suggestions after bot replies (show under bot response) with a delay
    if (!settings.autoSuggestions || messages.length === 0) return;
    // clear existing timer
    if (suggestionTimerRef.current) {
      clearTimeout(suggestionTimerRef.current);
      suggestionTimerRef.current = null;
    }

    const lastMessage = messages[messages.length - 1];
    if (lastMessage && lastMessage.from === 'bot' && lastMessage.type !== 'error') {
      // track last bot id to allow close suppression
      lastBotMessageIdRef.current = lastMessage.id || null;

      // only schedule suggestions if user hasn't closed suggestions for this bot message
      if (closedForBotIdRef.current && closedForBotIdRef.current === lastBotMessageIdRef.current) {
        // user closed suggestions for this bot reply; do not re-open
        return;
      }

      suggestionTimerRef.current = setTimeout(() => {
        try {
          const suggestedQuestions = generateSuggestions(lastMessage.text || lastMessage);
          setSuggestions(suggestedQuestions);
          setSuggestionsVisible(true);
        } catch (e) { console.error('generate suggestions error', e); }
        suggestionTimerRef.current = null;
      }, 3000);
    }

    return () => {
      if (suggestionTimerRef.current) {
        clearTimeout(suggestionTimerRef.current);
        suggestionTimerRef.current = null;
      }
    };
  }, [messages, settings.autoSuggestions, kbState, generateSuggestions]);

  const generateBotReply = useCallback((userText, opts = {}, intent = null) => {
    setIsTyping(true);

    try {
      // generate reply early so we can create a typing placeholder that reveals progressively
      // Meneruskan intent yang sudah diklasifikasi untuk efisiensi
      const replyObj = getSmartReply(userText, settings, conversationContext, kbState, knowledgeStats, intent);

      // Handle Live CS suggestions based on agent availability
      if (replyObj && replyObj.action === 'suggest_live_cs') {
        if (!isAgentOnline) {
          replyObj.text = `🎧 **Pusat Bantuan & Live CS**\n\nMaaf, saat ini belum ada agen yang online. Agen kami tersedia Senin–Jumat pukul 09:00–17:00.\n\nAnda tetap bisa meninggalkan pesan di **Room Diskusi** atau membaca dokumentasi kami.`;
          replyObj.suggestedTopics = ['Tinggalkan Pesan', 'Buka Dokumentasi', 'Kembali ke Bot'];
        }
      }

      let replyText = typeof replyObj === 'string' ? replyObj : (replyObj && replyObj.text) || FRIENDLY_MESSAGES.responseError;

      // enforce non-fabrication rule: prepend caution when confidence is low before formatting display text
      try {
        const conf = replyObj && typeof replyObj.confidence === 'number' ? replyObj.confidence : null;
        if (conf !== null && conf < 0.5) {
          replyText = `⚠️ Saya tidak sepenuhnya yakin terhadap jawaban ini. Mohon verifikasi sumber jika diperlukan.\n\n` + replyText;
        }
      } catch { /* ignore */ }

      // Konteks lintas-agent: bila pengguna berpindah dari AI halaman lain
      // (Blog/Project/Skill) pada giliran pertama, sambungkan secara eksplisit.
      if (crossAgentGreetingRef.current && (!conversationContext || conversationContext.length === 0)) {
        replyText = `${crossAgentGreetingRef.current}\n\n${replyText}`;
      }
      crossAgentGreetingRef.current = null;

      // post-process reply text to improve presentation (clean up formatting, truncate preview)
      const postProcessBotText = (raw) => {
        try {
          if (!raw || typeof raw !== 'string') return { display: String(raw || ''), meta: {} };
          let s = String(raw).trim();

          // remove accidental repeated punctuation
          s = s.replace(/([.!?]){2,}/g, '$1');

          // collapse excessive blank lines to at most one empty line
          s = s.replace(/\n{3,}/g, '\n\n');

          // remove stray non-whitespace control chars (preserve \t, \n, \r)
          s = Array.from(s).filter((ch) => {
            const code = ch.charCodeAt(0);
            return code === 9 || code === 10 || code === 13 || (code >= 32 && code !== 127);
          }).join('');

          // normalize spaces around punctuation
          s = s.replace(/\s+([.,!?;:)])/g, '$1');
          s = s.replace(/([([ ])\s+/g, '$1');

          // Ubah rute halaman dalam backtick (`/projects`) menjadi tautan yang dapat diklik.
          s = s.replace(/`(\/[a-z][a-z0-9\-/]*)`/g, '[$1]($1)');

          // trim long inline code fences or stack traces to keep preview readable
          // Sinkronkan dengan pengaturan maxTokens (1 token ~ 4 karakter)
          const tokenCharLimit = settings?.maxTokens ? Math.max(200, Number(settings.maxTokens) * 4) : 1200;
          const maxPreview = (settings && settings.previewLength) ? Math.min(Number(settings.previewLength), tokenCharLimit) : tokenCharLimit;
          const meta = {};
          if (s.length > maxPreview) {
            meta.truncated = true;
            meta.full = s;
            // keep a friendly cut at sentence boundary
            const cut = s.slice(0, maxPreview);
            const lastSentenceEnd = Math.max(cut.lastIndexOf('.'), cut.lastIndexOf('!'), cut.lastIndexOf('?'));
            const preview = lastSentenceEnd > Math.floor(maxPreview * 0.5) ? cut.slice(0, lastSentenceEnd + 1) : cut;
            s = preview.trim() + '\n\n...[Tampilkan selengkapnya]';
          }

          // small safety: redact obvious JSON-like dumps to avoid overwhelming UI
          if (/^{\s*"[\s\S]{10,}/.test(meta.full || s)) {
            meta.redacted = true;
            meta.full = meta.full || s;
            s = '[Hasil terlalu panjang / berformat data; klik untuk melihat detail]';
          }

          return { display: s, meta };
        } catch { return { display: String(raw || ''), meta: {} }; }
      };

      const processed = postProcessBotText(replyText);
      const replyDisplayText = processed.display;
      const replyMetaFromPost = processed.meta || {};

      // Extract emotion and character data from replyObj
      const emotionData = replyObj?.emotion || null;
      const characterData = replyObj?.character || null;

      // model -> characters per second (higher model => slower)
      const modelCps = {
        basic: 45,
        enhanced: 30,
        advanced: 20,
        expert: 12
      };
      const cps = modelCps[(settings.aiModel || 'enhanced')] || 30;

      // dynamic multi-loading variants & animation from animationMapper
      const animType = getAnimationByInput(userText, intent?.intent || intent?.type || '');
      const mappedVariants = getLoadingVariants(userText);
      const loadingVariants = Array.isArray(mappedVariants) && mappedVariants.length > 0
        ? mappedVariants.slice(0, 3)
        : ['Memikirkan...', 'Menganalisis...', 'Menyusun jawaban...'];

      // create placeholder typing message
      const placeholderId = `msg_typing_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
      const placeholder = {
        id: placeholderId,
        from: 'bot',
        text: '',
        timestamp: new Date().toISOString(),
        type: 'typing',
        emotion: emotionData,
        character: characterData,
        _meta: { expectedText: replyDisplayText || replyText, cps, loadingAnimation: animType, loadingVariants, post: replyMetaFromPost }
      };

      setMessages(prev => {
        try {
          if (opts && opts.replaceMessageId) {
            // replace target message with placeholder
            const found = prev.some(m => m.id === opts.replaceMessageId);
            if (found) {
              return prev.map(m => m.id === opts.replaceMessageId ? placeholder : m);
            }
          }
        } catch (_e) { void _e; }
        return [...prev, placeholder];
      });
      window.dispatchEvent(new CustomEvent('saipul_chat_update', { detail: { type: 'typing_start', message: placeholder } }));

      // Batalkan streaming sebelumnya jika masih berjalan
      if (streamAbortRef.current) {
        try { streamAbortRef.current.abort(); } catch (_e) { void _e; }
      }
      const abortController = new AbortController();
      streamAbortRef.current = abortController;

      // Jeda berpikir singkat alami sebelum mulai mengetik (streaming)
      const thinkDelay = settings.responseSpeed === 'fast' ? 150 :
        settings.responseSpeed === 'thorough' ? 450 : 250;

      setTimeout(async () => {
        try {
          if (abortController.signal.aborted) return;

          const produceAlternatives = (userQuestionCounterRef.current || 0) % 20 === 0 && (userQuestionCounterRef.current || 0) !== 0;
          if (produceAlternatives) {
            try { window.dispatchEvent(new CustomEvent('saipul_telemetry', { detail: { event: 'alternatives_generated', count: 2, userQuestionCounter: userQuestionCounterRef.current } })); } catch (_e) { void _e; }
            const altId = `alt_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
            const styleA = 'friendly';
            const styleB = 'technical';
            const replyA = getSmartReply(userText, { ...settings, responseStyle: styleA }, conversationContext, kbState, knowledgeStats);
            const replyB = getSmartReply(userText, { ...settings, responseStyle: styleB }, conversationContext, kbState, knowledgeStats);

            const textA = typeof replyA === 'string' ? replyA : (replyA && replyA.text) || FRIENDLY_MESSAGES.responseError;
            const textB = typeof replyB === 'string' ? replyB : (replyB && replyB.text) || FRIENDLY_MESSAGES.responseError;

            const emotionDataA = replyA?.emotion || null;
            const characterDataA = replyA?.character || null;
            const emotionDataB = replyB?.emotion || null;
            const characterDataB = replyB?.character || null;

            // process alternatives for presentation
            const procA = postProcessBotText ? postProcessBotText(textA) : null;
            const procB = postProcessBotText ? postProcessBotText(textB) : null;

            const botMsgA = {
              id: `msg_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
              from: 'bot',
              text: (procA && procA.display) ? procA.display : textA,
              timestamp: new Date().toISOString(),
              type: 'response',
              isStreaming: false,
              language: (replyA && replyA.language) || 'id',
              alternatives: (replyA && replyA.alternatives) || null,
              emotion: emotionDataA,
              character: characterDataA,
              _meta: Object.assign({ altGroup: altId, altIndex: 0, language: (replyA && replyA.language) || 'id', alternatives: (replyA && replyA.alternatives) || null }, procA && procA.meta ? { post: procA.meta } : {})
            };

            const botMsgB = {
              id: `msg_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
              from: 'bot',
              text: (procB && procB.display) ? procB.display : textB,
              timestamp: new Date().toISOString(),
              type: 'response',
              isStreaming: false,
              language: (replyB && replyB.language) || 'id',
              alternatives: (replyB && replyB.alternatives) || null,
              emotion: emotionDataB,
              character: characterDataB,
              _meta: Object.assign({ language: (replyB && replyB.language) || 'id', alternatives: (replyB && replyB.alternatives) || null }, procB && procB.meta ? { post: procB.meta } : {})
            };

            setMessages(prev => prev.map(m => m.id === placeholderId ? botMsgA : m).concat(botMsgB));
            window.dispatchEvent(new CustomEvent('saipul_chat_update', { detail: { type: 'new_bot_message', message: botMsgA } }));
            window.dispatchEvent(new CustomEvent('saipul_chat_update', { detail: { type: 'new_bot_message', message: botMsgB } }));
            setIsTyping(false);
          } else {
            // Contextual Action Chips
            const isEnglishReply = replyObj?.language === 'en';
            let actionChips = (replyObj && replyObj.actionChips) || [];
            if (actionChips.length === 0) {
              const lowerRep = (replyDisplayText || replyText || '').toLowerCase();
              const lowerInp = (userText || '').toLowerCase();
              const combined = `${lowerInp} ${lowerRep}`;

              if (combined.includes('proyek') || combined.includes('project') || combined.includes('karya')) {
                actionChips.push({ label: isEnglishReply ? 'Explore Projects' : 'Jelajahi Proyek', icon: '💻', path: '/projects' });
              }
              if (combined.includes('blog') || combined.includes('artikel') || combined.includes('tulisan')) {
                actionChips.push({ label: isEnglishReply ? 'Read Blog' : 'Baca Blog', icon: '📚', path: '/blog' });
              }
              if (combined.includes('skill') || combined.includes('keahlian') || combined.includes('kemampuan')) {
                actionChips.push({ label: isEnglishReply ? 'Check Skills' : 'Cek Skill', icon: '⚡', path: '/softskills' });
              }
              if (combined.includes('sertifikat') || combined.includes('sertifikasi') || combined.includes('kursus') || combined.includes('certificate')) {
                actionChips.push({ label: isEnglishReply ? 'View Certificates' : 'Lihat Sertifikat', icon: '🎓', path: '/certificates' });
              }
              if (combined.includes('testimoni') || combined.includes('ulasan') || combined.includes('rekomendasi') || combined.includes('testimonial') || combined.includes('review')) {
                actionChips.push({ label: isEnglishReply ? 'Client Reviews' : 'Ulasan Klien', icon: '⭐', path: '/testimoni' });
              }
              if (combined.includes('kontak') || combined.includes('contact') || combined.includes('hire') || combined.includes('email')) {
                actionChips.push({ label: isEnglishReply ? 'Contact Syaiful' : 'Hubungi Syaiful', icon: '✉️', path: '/contact' });
              }
              if (combined.includes('faq') || combined.includes('tanya')) {
                actionChips.push({ label: isEnglishReply ? 'Open FAQ' : 'Buka FAQ', icon: '❓', path: '/help/faq' });
              }
            }

            const targetFullText = replyDisplayText || replyText;
            const botMessageId = `msg_${Date.now()}_${Math.floor(Math.random() * 10000)}`;

            const botMsg = {
              id: botMessageId,
              from: 'bot',
              text: '',
              timestamp: new Date().toISOString(),
              type: 'response',
              isStreaming: true,
              language: (replyObj && replyObj.language) || 'id',
              alternatives: (replyObj && replyObj.alternatives) || null,
              emotion: emotionData,
              character: characterData,
              _meta: Object.assign({}, (typeof replyObj === 'object' && replyObj ? {
                source: replyObj.source || null,
                confidence: typeof replyObj.confidence === 'number' ? replyObj.confidence : null,
                relatedConcepts: replyObj.relatedConcepts || null,
                entity: replyObj.entity || null,
                reasoning: replyObj.reasoning || null,
                userIntent: intent || null,
                language: replyObj.language || 'id',
                alternatives: replyObj.alternatives || null
              } : {}), replyMetaFromPost ? { post: replyMetaFromPost } : {}),
              action: (replyObj && replyObj.action) || null,
              citations: (replyObj && (replyObj.citations || replyObj.source?.sources)) || null,
              sources: (replyObj && (replyObj.sources || replyObj.source?.sources)) || null,
              detailUrl: (replyObj && (replyObj.detailUrl || replyObj.source?.detailUrl)) || null,
              sourceUrl: (replyObj && (replyObj.sourceUrl || replyObj.url)) || null,
              actionChips: actionChips.slice(0, 3),
              suggestedTopics: (replyObj && replyObj.suggestedTopics) || null
            };

            // Gantikan placeholder dengan bot message awal berstatus streaming
            setMessages(prev => prev.map(m => m.id === placeholderId ? botMsg : m));
            setIsTyping(false);

            // Ritme kecepatan streaming typewriter berdasarkan konfigurasi respon
            const streamSpeedMs = settings.responseSpeed === 'fast' ? 10 :
              settings.responseSpeed === 'thorough' ? 24 : 16;

            try {
              for await (const chunk of streamTextGenerator(targetFullText, {
                baseDelayMs: streamSpeedMs,
                punctuationDelayMs: streamSpeedMs * 3,
                signal: abortController.signal
              })) {
                if (abortController.signal.aborted) break;
                setMessages(prev => prev.map(m => m.id === botMessageId ? { ...m, text: chunk.accumulated } : m));
              }
            } catch (streamErr) {
              console.warn('Streaming interrupted or error:', streamErr);
            }

            // Selesaikan status streaming dan emit event pembaruan
            if (!abortController.signal.aborted) {
              const finalizedMsg = { ...botMsg, text: targetFullText, isStreaming: false };
              setMessages(prev => prev.map(m => m.id === botMessageId ? finalizedMsg : m));
              window.dispatchEvent(new CustomEvent('saipul_chat_update', {
                detail: { type: 'new_bot_message', message: finalizedMsg }
              }));

              if (settings?.enableAnalytics && !settings?.privacyMode) {
                try {
                  logResponseQuality({
                    query: userText,
                    intent: intent?.type || 'general',
                    confidence: replyObj?.confidence || 0.8,
                    source: replyObj?.source?.type || 'logic',
                    durationMs: Date.now() - thinkDelay
                  });
                } catch (_e) { void _e; }
              }
            }
          }
        } catch (error) {
          console.error('Error generating bot reply:', error);
          setMessages(prev => prev.map(m => m.id === placeholderId ? {
            id: `msg_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
            from: 'bot',
            text: FRIENDLY_MESSAGES.responseError,
            timestamp: new Date().toISOString(),
            type: 'error',
            isStreaming: false
          } : m));
        } finally {
          setIsTyping(false);
        }
      }, thinkDelay);
    } catch (err) {
      console.error('generateBotReply error', err);
      setIsTyping(false);
      setMessages(prev => [...prev, {
        id: `msg_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
        from: 'bot',
        text: FRIENDLY_MESSAGES.responseError,
        timestamp: new Date().toISOString(),
        type: 'error'
      }]);
    }
  }, [settings, conversationContext, kbState, knowledgeStats, isAgentOnline]);

  // Listen for report events dispatched from ReportModal or elsewhere
  useEffect(() => {
    const handleReport = (e) => {
      try {
        const payload = e?.detail || {};
        const messageId = payload.messageId;
        // find message in current messages
        const message = messages.find(m => m.id === messageId) || null;

        const enriched = {
          id: `report_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
          messageId,
          messageText: message ? message.text : null,
          messageMeta: message ? message._meta : null,
          reason: payload.reason || null,
          severity: payload.severity || 'medium',
          details: payload.details || [],
          containsPersonalData: !!payload.containsPersonalData,
          allowContact: !!payload.allowContact,
          contactInfo: payload.contactInfo || '',
          context: conversationContext.slice(-8),
          settingsSnapshot: settings,
          knowledgeStats: knowledgeStats,
          timestamp: payload.timestamp || new Date().toISOString()
        };

        try {
          if (!settings.privacyMode) {
            const stored = storageService.get('saipul_chat_reports', []);
            stored.push(enriched);
            storageService.set('saipul_chat_reports', stored);
            // Kandidat kasus regresi: laporan menjadi antrean lokal untuk ditinjau/ditambahkan ke suite test.
            try {
              const candidates = storageService.get('saipul_regression_candidates', []);
              candidates.push({
                messageText: String(enriched.messageText || '').slice(0, 200),
                reason: enriched.reason || null,
                severity: enriched.severity,
                timestamp: enriched.timestamp
              });
              storageService.set('saipul_regression_candidates', candidates.slice(-50));
            } catch { /* best-effort */ }
          } else {
            // In privacy mode, do not persist reports with potentially sensitive contact info
            try {
              const stored = storageService.get('saipul_chat_reports', []);
              const temp = { ...enriched, redacted: true };
              delete temp.contactInfo;
              temp.allowContact = false;
              stored.push(temp);
              // still avoid overwriting existing persisted reports with sensitive data; keep minimal local record
              storageService.set('saipul_chat_reports', stored);
            } catch (_e) { void _e; /* best-effort: ignore */ }
          }
        } catch (err) {
          console.error('Failed to save chat report', err);
        }

        // update feedbackStore with report count for this message
        try {
          setFeedbackStore(prev => {
            const next = { ...(prev || {}) };
            next[messageId] = next[messageId] || { like: 0, dislike: 0, regen: 0, reports: 0 };
            next[messageId].reports = (next[messageId].reports || 0) + 1;
            return next;
          });
        } catch (e) { void e; }

        // simple anomaly extraction from reported message text
        try {
          if (message && message.text) {
            const caps = Array.from(new Set(message.text.match(/\b[A-Z][a-z]{2,}\b/g) || []));
            if (caps.length > 0) {
              setAnomalies(prev => {
                const next = [...prev];
                next.push({ id: `anom_${Date.now()}`, messageId, entities: caps, text: message.text, ts: new Date().toISOString() });
                return next;
              });
            }
          }
        } catch (e) { void e; }

        // Show a friendly confirmation message to the user
        setMessages(prev => [...prev, {
          id: `msg_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
          from: 'bot',
          text: FRIENDLY_MESSAGES.reportSaved(enriched.reason),
          timestamp: new Date().toISOString(),
          type: 'notice'
        }]);

        // notify other parts
        try { window.dispatchEvent(new CustomEvent('saipul_report_saved', { detail: enriched })); } catch (_e) { void _e; }
      } catch (err) {
        console.error('Error handling saipul_chat_report', err);
      }
    };

    window.addEventListener('saipul_chat_report', handleReport);
    return () => window.removeEventListener('saipul_chat_report', handleReport);
  }, [messages, conversationContext, settings, knowledgeStats]);

  const handleSend = useCallback((overrideData = {}) => {
    const textToProcess = (overrideData && typeof overrideData === 'object' && overrideData.text) ? overrideData.text : input;
    const clean = sanitizeInput(textToProcess || '');
    if (!clean || !clean.trim()) return;

    // Tangkap konteks lintas-agent SEBELUM recordAITopic menimpanya dengan agen ini.
    try { crossAgentGreetingRef.current = getCrossAgentGreeting('SaipulAI'); } catch { crossAgentGreetingRef.current = null; }
    recordAITopic(clean, 'SaipulAI');

    // Enforce input rules: reject sensitive personal data in user input (use contextual detector)
    try {
      if (containsPII(clean)) {
        setMessages(prev => [...prev, {
          id: `msg_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
          from: 'bot',
          text: FRIENDLY_MESSAGES.sensitiveDataRejected,
          timestamp: new Date().toISOString(),
          type: 'notice'
        }]);
        return;
      }
    } catch (e) { void e; }

    // classify input type (advanced classification)
    let classification = { intent: INTENT_TYPES.UNKNOWN, confidence: 0 };
    try {
      // Menggunakan advancedIntentClassifier yang lebih akurat
      classification = classifyIntent(clean || '', {
        messages: messages.slice(-5), // Mengirimkan sedikit konteks percakapan
        turnCount: messages.length
      });
      setLastInputType(classification);
    } catch (e) {
      console.warn('Advanced classification failed, falling back:', e);
      // Fallback ke logika sederhana jika terjadi error di modul baru
      try { classification = classifyInput(clean || ''); } catch (err) { void err; }
    }

    const userMsg = {
      id: `msg_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
      from: "user",
      text: clean,
      sentiment: (overrideData && overrideData.sentiment) || null,
      intent: classification || { intent: 'statement', confidence: 0.6 },
      timestamp: new Date().toISOString(),
      type: "text"
    };

    setMessages((prev) => [...prev, userMsg]);

    // Update Advanced Context Manager
    try {
      const topics = extractTopics(clean, classification.entities || []);
      contextManagerRef.current.addMessage(clean, {
        sender: 'user',
        intent: classification.intent,
        entities: classification.entities || [],
        topics: topics,
        confidence: classification.confidence
      });
    } catch (e) { console.warn('Failed to update context manager:', e); }

    // do not show suggestions while awaiting bot reply; they will be updated after bot responds
    setSuggestionsVisible(false);
    const userInput = clean;
    setInput("");
    try { trackChatActivity('send_message', { length: clean?.length }); } catch (_e) { void _e; }
    // increment user question counter for alternative-response feature and persist
    try {
      userQuestionCounterRef.current = (userQuestionCounterRef.current || 0) + 1;
      try { storageService.set('saipul_question_counter', String(userQuestionCounterRef.current)); } catch (_e) { void _e; }
    } catch (e) { void e; }
    // learn from user interaction: increment question frequency
    try {
      const key = userInput.trim().toLowerCase();
      setFrequentQuestions(prev => {
        const next = { ...(prev || {}) };
        next[key] = (next[key] || 0) + 1;
        return next;
      });
    } catch (e) { void e; }

    // Auto-training logic
    try {
      if (settings && settings.autoTraining && !settings.privacyMode) {
        const label = classification.intent || classification.type || 'unknown';
        const trigger = settings.autoTrainingTrigger || 'always';
        if (trigger === 'always') {
          try { addTrainingExample(clean, label); } catch (_e) { void _e; }
        } else if (trigger === 'heuristic') {
          const minConf = typeof settings.autoTrainingHeuristicConfidence === 'number' ? settings.autoTrainingHeuristicConfidence : 0.8;
          if ((classification.confidence || 0) >= minConf) {
            try { addTrainingExample(clean, label); } catch (_e) { void _e; }
          }
        } else if (trigger === 'on_feedback') {
          // queue pending example; will be saved when user gives positive feedback on bot reply
          pendingTrainingRef.current.push({ text: clean, label, ts: Date.now() });
          // cap pending queue
          if (pendingTrainingRef.current.length > 200) pendingTrainingRef.current.shift();
        }
      }
    } catch (err) { void err; }
    // 5. Intelligent Clarification Check
    try {
      const clarificationSituation = detectClarificationNeeded(userInput, contextManagerRef.current.getContext(), kbState);
      if (clarificationSituation && clarificationSituation.confidence >= 0.7) {
        const prompt = generateClarificationPrompt(clarificationSituation, contextManagerRef.current.getContext());
        setMessages(prev => [...prev, {
          id: `msg_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
          from: 'bot',
          text: prompt.text,
          timestamp: new Date().toISOString(),
          type: 'clarification',
          _meta: { clarification: prompt }
        }]);
        setSuggestions(prompt.options || prompt.specs || []);
        setSuggestionsVisible(true);
        return; // Hentikan normal reply jika butuh klarifikasi
      }
    } catch (e) {
      console.warn('Clarification detection failed:', e);
    }

    // Eksekusi latihan kode terisolasi: "jalankan ```js ...```" dieksekusi di
    // Web Worker dengan timeout & blokir pola berbahaya; bukan jalur jawaban biasa.
    const runnableCode = extractRunnableCodeBlock(clean);
    if (runnableCode && /\b(jalankan|run|eksekusi)\b/i.test(clean)) {
      (async () => {
        const outcome = await runIsolatedJavaScript(runnableCode);
        const text = outcome.ok
          ? `🧪 **Hasil eksekusi:**\n\`\`\`\n${[...(outcome.logs || []), outcome.result && outcome.result !== 'undefined' ? outcome.result : ''].filter(Boolean).join('\n') || '(tidak ada output)'}\n\`\`\``
          : `🧪 **Eksekusi gagal:** ${outcome.error}${outcome.logs?.length ? `\n\nLog:\n\`\`\`\n${outcome.logs.join('\n')}\n\`\`\`` : ''}`;
        setMessages(prev => [...prev, {
          id: `msg_${Date.now()}`,
          from: 'bot',
          text,
          timestamp: new Date().toISOString(),
          type: 'response',
          language: 'id',
          _meta: { source: { type: 'code_runner' }, confidence: outcome.ok ? 1 : 0.5 }
        }]);
      })();
      return;
    }

    generateBotReply(userInput, {}, classification);
  }, [input, generateBotReply, settings, kbState, messages, trackChatActivity]);

  const handleKeyDown = (e) => {
    // Shift+Enter inserts a newline in the textarea (default behaviour);
    // plain Enter sends. Ctrl+Enter also sends via the global shortcut handler.
    if (e.key === "Enter" && e.shiftKey) {
      return;
    } else if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    } else if (e.key === "ArrowUp" && !input.trim()) {
      e.preventDefault();
      const userMessages = messages.filter(m => m.from === "user");
      if (userMessages.length > 0) {
        setInput(userMessages[userMessages.length - 1].text);
      }
    }
  };

  // Stop an in-flight streaming reply (abort controller checked in the stream loop).
  const stopGeneration = useCallback(() => {
    try { streamAbortRef.current?.abort(); } catch (_e) { void _e; }
    setIsTyping(false);
    setMessages(prev => (prev || [])
      .filter(m => !(m && m.type === 'typing' && !m.text))
      .map(m => (m && (m.isStreaming || m.type === 'typing') ? { ...m, isStreaming: false, type: m.type === 'typing' ? 'response' : m.type } : m)));
  }, []);

  // Edit a previous user message and resend: truncate history at that message,
  // then send the new text. handleSend accepts overrideData.text, and its
  // functional setMessages append composes after this truncation.
  const editAndResend = useCallback((messageIdOrIndex, newText) => {
    try {
      const text = String(newText ?? '').trim();
      if (!text) return;
      let idx = -1;
      if (typeof messageIdOrIndex === 'number') idx = messageIdOrIndex;
      else if (messageIdOrIndex && typeof messageIdOrIndex === 'object') idx = messages.findIndex(m => m && m.id === messageIdOrIndex.id);
      else idx = messages.findIndex(m => m && m.id === messageIdOrIndex);
      if (idx < 0 || !messages[idx] || messages[idx].from !== 'user') return;
      try { streamAbortRef.current?.abort(); } catch (_e) { void _e; }
      setIsTyping(false);
      setMessages(messages.slice(0, idx));
      setInput('');
      handleSend({ text });
    } catch (e) { console.error('editAndResend error', e); }
  }, [messages, handleSend]);

  // Import chat data: exported chat ({messages}), a bare messages array,
  // or a storageService.exportAll() dump ({saipul_chat_history: [...]}) .
  const importChatData = useCallback((data) => {
    try {
      if (!data || typeof data !== 'object') return 0;
      // storageService.exportAll() shape
      const saipulKeys = Object.keys(data).filter(k => k.startsWith('saipul'));
      if (saipulKeys.length > 0 && !Array.isArray(data) && !Array.isArray(data.messages)) {
        try { storageService.importData(Object.fromEntries(saipulKeys.map(k => [k, data[k]])), true); } catch (_e) { void _e; }
        const saved = storageService.get('saipul_chat_history', []);
        const valid = Array.isArray(saved) ? saved.filter(m => m && typeof m === 'object') : [];
        if (valid.length) setMessages(valid.map(m => ({ ...m, id: m.id || `msg_${Date.now()}_${Math.floor(Math.random() * 10000)}` })));
        return valid.length;
      }
      const incoming = Array.isArray(data) ? data : (Array.isArray(data.messages) ? data.messages : (Array.isArray(data.history) ? data.history : null));
      if (!incoming) return 0;
      const valid = incoming.filter(m => m && typeof m === 'object' && (m.text !== undefined || m.from));
      const normalized = valid.map(m => ({ ...m, id: m.id || `msg_${Date.now()}_${Math.floor(Math.random() * 10000)}`, isStreaming: false }));
      if (!normalized.length) return 0;
      setMessages(normalized);
      try {
        if (!settings?.privacyMode) {
          storageService.set('saipul_chat_history', normalized);
          storageService.set('saipul_chat_version', CHATBOT_VERSION);
        }
      } catch (_e) { void _e; }
      return normalized.length;
    } catch (e) { console.error('importChatData error', e); return 0; }
  }, [settings?.privacyMode]);

  // Reload history after PrivacySettings import writes storage directly.
  useEffect(() => {
    const handler = () => {
      try {
        const saved = storageService.get('saipul_chat_history', []);
        const valid = Array.isArray(saved) ? saved.filter(m => m && typeof m === 'object') : [];
        if (valid.length) setMessages(valid.map(m => ({ ...m, id: m.id || `msg_${Date.now()}_${Math.floor(Math.random() * 10000)}`, isStreaming: false })));
      } catch (_e) { void _e; }
    };
    window.addEventListener('saipul_chat_imported', handler);
    return () => window.removeEventListener('saipul_chat_imported', handler);
  }, []);

  // On mobile: hide suggestions UI when user types something that matches a suggestion.
  // On desktop: keep suggestions visible while typing.
  useEffect(() => {
    const isMobile = typeof navigator !== 'undefined' && /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
    if (!input || !input.trim()) {
      setSuggestionsVisible(true);
      return;
    }

    if (isMobile && suggestions && suggestions.length > 0) {
      const v = input.trim().toLowerCase();
      const matched = suggestions.some(s => typeof s === 'string' && (s.toLowerCase().includes(v) || v.includes(s.toLowerCase())));
      if (matched) setSuggestionsVisible(false);
    }
    // desktop: leave suggestionsVisible as-is (do not auto-hide)
  }, [input, suggestions]);

  const clearChat = useCallback(() => {
    if (streamAbortRef.current) {
      try { streamAbortRef.current.abort(); } catch (_e) { void _e; }
    }
    const greet = FRIENDLY_MESSAGES.greetings[Math.floor(Math.random() * FRIENDLY_MESSAGES.greetings.length)];
    setMessages([{
      id: `msg_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
      from: "bot",
      text: `${greet} \n\nRiwayat percakapan telah dibersihkan. Ada yang bisa kubantu analisis, hitung, atau proses hari ini?`,
      timestamp: new Date().toISOString(),
      type: "welcome"
    }]);
    if (!settings.privacyMode) {
      localStorage.removeItem("saipul_chat_history");
      localStorage.removeItem("saipul_chat_version");
    }
  }, [settings.privacyMode]);

  const exportChat = useCallback(() => {
    try {
      const chatData = {
        exportDate: new Date().toISOString(),
        messageCount: messages.length,
        knowledgeStats: knowledgeStats,
        settings: settings,
        messages: messages
      };

      const dataStr = JSON.stringify(chatData, null, 2);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `saipulai-chat-${new Date().toISOString().split('T')[0]}.json`;
      link.click();
      URL.revokeObjectURL(url);

      setMessages(prev => [...prev, {
        id: `msg_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
        from: "bot",
        text: "✅ **Chat berhasil diexport!**\n\nFile telah didownload dengan semua riwayat percakapan dan metadata.",
        timestamp: new Date().toISOString(),
        type: "success"
      }]);
    } catch (error) {
      console.error("Error exporting chat:", error);
      setMessages(prev => [...prev, {
        id: `msg_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
        from: "bot",
        text: FRIENDLY_MESSAGES.exportError,
        timestamp: new Date().toISOString(),
        type: "error"
      }]);
    }
  }, [messages, knowledgeStats, settings]);

  // Generate a concise session summary (topics, key questions, important answers)
  const generateSessionSummary = useCallback((opts = {}) => {
    try {
      const msgs = Array.isArray(opts.messages) ? opts.messages : messages || [];
      if (msgs.length === 0) return null;

      const sessionStart = msgs[0].timestamp || new Date().toISOString();
      const sessionEnd = msgs[msgs.length - 1].timestamp || new Date().toISOString();

      const userMsgs = msgs.filter(m => m.from === 'user' && m.text).map(m => ({ content: m.text, timestamp: m.timestamp }));

      // extract themes from user messages (helper)
      const themes = extractThemes(userMsgs || []);

      // key questions: messages classified as question or ending with '?'
      const keyQuestions = userMsgs.filter(u => (/\?$/.test(u.content) || (classifyInput(u.content || '').type === 'question'))).map(u => u.content).slice(-10);

      // pick representative bot answers for those questions (naive match: find next bot message after question)
      const answers = [];
      for (const q of keyQuestions) {
        const idx = msgs.findIndex(m => m.from === 'user' && m.text === q);
        if (idx !== -1) {
          // find next bot reply
          for (let j = idx + 1; j < msgs.length; j++) {
            if (msgs[j].from === 'bot' && msgs[j].text) { answers.push({ question: q, answer: msgs[j].text }); break; }
          }
        }
      }

      const summaryTextParts = [];
      summaryTextParts.push(`Ringkasan sesi: ${sessionStart} -> ${sessionEnd}`);
      summaryTextParts.push(`Topik: ${themes && themes.length ? themes.join(', ') : 'Umum'}`);
      if (keyQuestions.length) {
        summaryTextParts.push('Pertanyaan utama:');
        keyQuestions.forEach(k => summaryTextParts.push('- ' + k));
      } else {
        summaryTextParts.push('Pertanyaan utama: Tidak ada pertanyaan eksplisit.');
      }

      if (answers.length) {
        summaryTextParts.push('Jawaban representatif:');
        answers.slice(0, 6).forEach(a => summaryTextParts.push(`- Q: ${a.question}\n  A: ${a.answer}`));
      }

      // append quick follow-ups based on frequent questions
      try {
        const topFreq = Object.entries(frequentQuestions || {}).sort((a, b) => b[1] - a[1]).slice(0, 5).map(e => e[0]);
        if (topFreq.length) {
          summaryTextParts.push('Saran tindak lanjut / pertanyaan populer:');
          topFreq.forEach(t => summaryTextParts.push('- ' + t));
        }
      } catch (_e) { void _e; }

      const summaryText = summaryTextParts.join('\n');

      // persist summary in storage (cap to last 50 summaries)
      try {
        const key = 'saipul_chat_summaries_v1';
        const existing = storageService.get(key, []);
        const next = Array.isArray(existing) ? existing.slice() : [];
        const entry = { id: `summary_${Date.now()}`, ts: new Date().toISOString(), start: sessionStart, end: sessionEnd, themes, keyQuestions, answers, summaryText };
        next.push(entry);
        while (next.length > 50) next.shift();
        storageService.set(key, next);
      } catch (e) { console.warn('failed to save chat summary', e); }

      return { summaryText, themes, keyQuestions, answers };
    } catch (err) {
      console.error('generateSessionSummary error', err);
      return null;
    }
  }, [messages, frequentQuestions]);

  // Recall top previous questions (memory) — friendly API used by UI to show remembered queries
  const recallPreviousQuestions = useCallback((count = 5) => {
    try {
      const freq = { ...(frequentQuestions || {}) };
      const arr = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, count).map(e => ({ question: e[0], count: e[1] }));
      return arr;
    } catch { return []; }
  }, [frequentQuestions]);

  // auto-generate a session summary when chat session ends
  useEffect(() => {
    const handleSessionEnd = () => {
      try {
        const result = generateSessionSummary({ messages });
        if (result && result.summaryText) {
          // post a short notice into chat (non-persistent if privacyMode)
          setMessages(prev => [...prev, {
            id: `msg_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
            from: 'bot',
            text: `📋 Ringkasan sesi:\n${result.summaryText.split('\n').slice(0, 6).join('\n')}\n\nKetik 'lihat ringkasan' atau klik tombol Ringkasan untuk melihat detail.`,
            timestamp: new Date().toISOString(),
            type: 'summary_notice'
          }]);
        }
      } catch (err) { console.error('handleSessionEnd error', err); }
    };

    window.addEventListener('saipul_chat_end', handleSessionEnd);
    return () => window.removeEventListener('saipul_chat_end', handleSessionEnd);
  }, [generateSessionSummary, messages]);

  const reportIssue = useCallback((details) => {
    setMessages((prev) => [...prev, {
      id: `msg_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
      from: "user",
      text: `Laporan diterima: ${details}`,
      timestamp: new Date().toISOString(),
      type: "report"
    }]);
    console.log("Issue reported:", details);
  }, []);

  // Record simple feedback about messages (like/dislike/regenerate/report)
  const recordFeedback = useCallback((messageId, type = 'like') => {
    try {
      try { trackChatActivity('feedback', { messageId, type }); } catch (_e) { void _e; }
      // Fire-and-forget sync to the (optional, separately-owned) sync service.
      try {
        const fbMsg = messages.find(m => m && m.id === messageId);
        const payload = { messageId, type, timestamp: new Date().toISOString(), messageText: fbMsg?.text || null, sentiment: fbMsg?.sentiment || null, _meta: fbMsg?._meta || null };
        import('../../../../../../services/saipulSyncService.js').then(m => m.syncFeedback?.(payload)).catch(() => {});
      } catch (_e) { void _e; }
      setFeedbackStore(prev => {
        const next = { ...(prev || {}) };
        next[messageId] = next[messageId] || { like: 0, dislike: 0, regen: 0 };
        if (type === 'like') next[messageId].like += 1;
        else if (type === 'dislike') next[messageId].dislike += 1;
        else if (type === 'regen') next[messageId].regen += 1;
        return next;
      });

      // If negative feedback, record simple anomalies from capitalized tokens
      if (type === 'dislike' || type === 'report') {
        const msg = messages.find(m => m.id === messageId);
        if (msg && msg.text) {
          const caps = Array.from(new Set(msg.text.match(/\b[A-Z][a-z]{2,}\b/g) || []));
          if (caps.length > 0) {
            setAnomalies(prev => {
              const next = [...prev];
              next.push({ id: `anom_${Date.now()}`, messageId, entities: caps, text: msg.text, ts: new Date().toISOString() });
              return next;
            });
          }
        }
      }

      // If positive feedback and auto-training is configured to 'on_feedback', persist queued example or find the related user message
      if (type === 'like') {
        try {
          if (settings && settings.autoTraining && !settings.privacyMode && settings.autoTrainingTrigger === 'on_feedback') {
            // look for pending example that matches recent user text
            let saved = false;
            const pending = pendingTrainingRef.current || [];
            if (pending && pending.length > 0) {
              // match by approximate last timestamp order: take last pending
              const candidate = pending.pop();
              pendingTrainingRef.current = pending;
              try {
                addTrainingExample(candidate.text, candidate.label);
                saved = true;
              } catch (err) {
                console.warn('Failed to add training example from feedback:', err);
              }
            }

            if (!saved) {
              // fallback: find related user message preceding this bot message
              const idx = messages.findIndex(m => m.id === messageId);
              if (idx > 0) {
                for (let i = idx - 1; i >= 0; i--) {
                  const um = messages[i];
                  if (um && um.from === 'user' && um.text) {
                    const label = (um.intent && (um.intent.intent || um.intent.type)) || (classifyInput(um.text || '').type || 'statement');
                    try { addTrainingExample(um.text, label); } catch (_e) { void _e; }
                    break;
                  }
                }
              }
            }
          }
        } catch (_e) { void _e; }
      }
    } catch (e) { console.error('recordFeedback error', e); }
  }, [messages, settings, trackChatActivity]);

  const closeSuggestions = useCallback(() => setSuggestionsVisible(false), []);

  const closeSuggestionsForCurrent = useCallback(() => {
    try {
      setSuggestionsVisible(false);
      // remember that user closed suggestions for this bot message id
      if (lastBotMessageIdRef.current) closedForBotIdRef.current = lastBotMessageIdRef.current;
    } catch (e) {
      console.debug('Failed to close suggestions for current:', e);
    }
  }, []);

  const choosePreferredResponse = useCallback((messageId) => {
    try {
      // find the chosen message and its altGroup
      const chosen = messages.find(m => m.id === messageId);
      if (!chosen || !chosen._meta || !chosen._meta.altGroup) return;
      const group = chosen._meta.altGroup;

      // persist preference in settings so future replies may prefer similar style
      try {
        setSettings(prev => ({ ...prev, preferredResponseExample: chosen.text }));
        // persist to storage
        try {
          const current = storageService.get('saipul_settings', {});
          current.preferredResponseExample = chosen.text;
          storageService.set('saipul_settings', current);
        } catch (err) { console.warn('Failed to save preferred response to storage:', err); }
      } catch (err) { console.warn('Failed to set preferred response setting:', err); }

      // remove other alternatives from UI and keep chosen
      setMessages(prev => prev.filter(m => !(m._meta && m._meta.altGroup === group && m.id !== messageId)));

      // increment preference counter and persist
      try {
        const key = 'saipul_pref_count';
        const prevCount = Number(storageService.get(key, 0));
        const nextCount = prevCount + 1;
        storageService.set(key, String(nextCount));
        // dispatch global event so UI can show visual feedback
        try { window.dispatchEvent(new CustomEvent('saipul_preference_saved', { detail: { messageId, count: nextCount } })); } catch (_e) { void _e; }
      } catch (e) { void e; }
    } catch (e) { console.error('choosePreferredResponse error', e); }
  }, [messages]);

  const getAccentGradient = () => {
    const gradients = {
      cyan: "from-cyan-500 to-blue-500",
      purple: "from-purple-500 to-pink-500",
      green: "from-green-500 to-emerald-500",
      orange: "from-orange-500 to-red-500",
      indigo: "from-indigo-500 to-purple-500"
    };
    return gradients[settings.accent] || gradients.cyan;
  };

  // Global keyboard shortcuts for chat quick actions (configurable via settings.shortcuts)
  useEffect(() => {
    const parseCombo = (combo) => {
      if (!combo || typeof combo !== 'string') return null;
      const parts = combo.split('+').map(p => p.trim().toLowerCase());
      const obj = { ctrl: false, shift: false, alt: false, key: null };
      parts.forEach(p => {
        if (p === 'ctrl' || p === 'control') obj.ctrl = true;
        else if (p === 'shift') obj.shift = true;
        else if (p === 'alt') obj.alt = true;
        else obj.key = p;
      });
      return obj;
    };

    const match = (e, combo) => {
      if (!combo) return false;
      const p = parseCombo(combo);
      if (!p) return false;
      const key = (e.key || '').toLowerCase();
      if ((p.ctrl || false) !== e.ctrlKey) return false;
      if ((p.shift || false) !== e.shiftKey) return false;
      if ((p.alt || false) !== e.altKey) return false;
      return p.key ? p.key === key : false;
    };

    const shortcuts = (settings.shortcuts || {});

    const handler = (e) => {
      try {
        if (match(e, shortcuts.clear || 'Ctrl+K')) { e.preventDefault(); clearChat(); return; }
        if (match(e, shortcuts.export || 'Ctrl+E')) { e.preventDefault(); exportChat(); return; }
        if (match(e, shortcuts.openSettings || 'Ctrl+Shift+S')) { e.preventDefault(); try { window.dispatchEvent(new Event('saipul_open_settings')); } catch (err) { void err; } return; }
        if (match(e, shortcuts.focusInput || 'Ctrl+Shift+F')) { e.preventDefault(); try { window.dispatchEvent(new Event('saipul_focus_input')); } catch (err) { void err; } return; }
        if (match(e, shortcuts.send || 'Ctrl+Enter')) { e.preventDefault(); handleSend(); return; }
        if (match(e, shortcuts.regenerate || 'Ctrl+R')) {
          e.preventDefault();
          // find last bot message index then use previous user prompt to regenerate
          const lastBotIndex = (() => {
            for (let i = messages.length - 1; i >= 0; i--) {
              const m = messages[i]; if (m && m.from === 'bot' && m.type !== 'error') return i;
            }
            return -1;
          })();
          if (lastBotIndex !== -1) {
            let userText = null;
            for (let j = lastBotIndex - 1; j >= 0; j--) {
              const cand = messages[j]; if (cand && cand.from === 'user' && cand.text) { userText = cand.text; break; }
            }
            if (userText) {
              const lastBot = messages[lastBotIndex];
              generateBotReply(userText, { replaceMessageId: lastBot && lastBot.id });
            } else {
              // nothing to regenerate from; ignore
              console.warn('Regenerate keyboard shortcut: no preceding user prompt found');
            }
          }
          return;
        }
        if (match(e, shortcuts.openUpload || 'Ctrl+Shift+U')) { e.preventDefault(); try { window.dispatchEvent(new Event('saipul_open_upload')); } catch (err) { void err; } return; }
        if (match(e, shortcuts.toggleSpeech || 'Ctrl+Shift+M')) { e.preventDefault(); try { window.dispatchEvent(new Event('saipul_toggle_speech')); } catch (err) { void err; } return; }
      } catch (err) {
        console.error('Keyboard shortcut handler error:', err);
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [messages, handleSend, generateBotReply, settings.shortcuts, clearChat, exportChat]);

  // Handle chat open/close events: when closed, hide UI but keep history in localStorage;
  // when opened, reload saved history into UI.
  useEffect(() => {
    const handleChatClosed = () => {
      try {
        setIsHidden(true);
        // Keep history in storage; clear UI messages
        setMessages([]);
      } catch (e) {
        console.error('Error hiding chat messages:', e);
      }
    };

    const handleChatOpened = () => {
      try {
        setIsHidden(false);
        const saved = storageService.get("saipul_chat_history");
        let finalMessages = null;
        if (saved) {
          try {
            if (Array.isArray(saved) && saved.length > 0) {
              const valid = saved.filter(m => m && typeof m === 'object');
              if (valid.length > 0) finalMessages = valid;
            }
          } catch (_e) { void _e; }
        }

        if (!finalMessages) {
          // Use a friendly greeting when there is no prior history
          const greet = FRIENDLY_MESSAGES.greetings[Math.floor(Math.random() * FRIENDLY_MESSAGES.greetings.length)];
          finalMessages = [{
            id: `msg_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
            from: 'bot',
            text: `${greet} \n\nAda yang bisa kubantu hari ini?`,
            timestamp: new Date().toISOString(),
            type: 'welcome'
          }];
        } else {
          // If history exists, append a short reconnection greeting if last message isn't already a welcome
          const last = finalMessages[finalMessages.length - 1];
          if (!last || last.type !== 'welcome') {
            const greet = FRIENDLY_MESSAGES.greetings[Math.floor(Math.random() * FRIENDLY_MESSAGES.greetings.length)];
            finalMessages = finalMessages.concat({
              id: `msg_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
              from: 'bot',
              text: `${greet} \n\nLanjutkan percakapan dari sini, atau mulai topik baru.`,
              timestamp: new Date().toISOString(),
              type: 'welcome'
            });
          }
        }

        setMessages(finalMessages);
      } catch (e) {
        console.error('Error restoring chat messages:', e);
      }
    };

    window.addEventListener('saipul_chat_closed', handleChatClosed);
    window.addEventListener('saipul_chat_opened', handleChatOpened);

    return () => {
      window.removeEventListener('saipul_chat_closed', handleChatClosed);
      window.removeEventListener('saipul_chat_opened', handleChatOpened);
    };
  }, []);

  const isStreaming = Boolean(isTyping) || messages.some(m => m && (m.isStreaming || m.type === 'typing'));

  return {
    messages,
    setMessages,
    input,
    setInput,
    isTyping,
    isStreaming,
    stopGeneration,
    editAndResend,
    importChatData,
    setIsTyping,
    suggestions,
    suggestionsVisible,
    setSuggestions,
    closeSuggestions,
    closeSuggestionsForCurrent,
    recordFeedback,
    feedbackStore,
    frequentQuestions,
    anomalies,
    conversationContext,
    settings,
    activeQuickActions,
    handleSend,
    handleKeyDown,
    clearChat,
    exportChat,
    getAccentGradient,
    generateBotReply,
    choosePreferredResponse,
    safeKnowledgeBase: kbState,
    reportIssue,
    generateSessionSummary,
    recallPreviousQuestions,
    // expose last input type classification
    lastInputType,
    isAgentOnline
  };
}