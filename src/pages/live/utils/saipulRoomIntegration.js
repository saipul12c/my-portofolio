/**
 * Integrasi AI Saipul untuk Live Discussion Room
 * Mendeteksi sebutan @Saipul / @ai dan menghasilkan respon pintar langsung di room.
 *
 * Generasi kini streaming: primer lewat SSE server (/api/saipul via
 * fetchSSEStream) dengan konteks percakapan; fallback lokal memakai
 * mesin KB yang sama tetapi tetap dialirkan token demi token agar
 * pengalaman prosesnya konsisten.
 */

import { setDiscussionRoomData } from '../../../utils/ai/kbRuntimeState.js';
import { extractKeywords } from '../../../utils/ai/nlpCore.js';

// Edge Function belum tentu ter-deploy di semua lingkungan. Setelah sekali
// membalas 404, lewati jalur edge selama beberapa menit (per sesi halaman)
// alih-alih membayar satu round-trip gagal pada SETIAP mention AI.
let edgeUnavailableUntil = 0;
const EDGE_RETRY_AFTER_MS = 5 * 60 * 1000;

const stripCode = (content) => String(content || '')
  .replace(/```[\s\S]*?```/g, ' ')
  .replace(/`[^`]*`/g, ' ')
  // Alamat email (user@ai.com) tidak boleh memicu bot.
  .replace(/[\w.+-]+@[\w-]+\.[a-z]{2,}/gi, ' ');

/**
 * Antrean serial terbatas: tugas berjalan satu per satu; bila penuh,
 * enqueue mengembalikan Promise yang resolve ke null (tugas ditolak)
 * alih-alih menumpuk tanpa batas.
 */
export const createSerialQueue = (maxDepth = 3) => {
  let chain = Promise.resolve();
  let depth = 0;
  return {
    get depth() { return depth; },
    enqueue(task) {
      if (depth >= maxDepth) return Promise.resolve(null);
      depth += 1;
      const run = chain.then(task, task);
      chain = run.catch(() => {});
      return run.finally(() => { depth = Math.max(0, depth - 1); });
    },
  };
};

export const isAiMentioned = (content) => {
  if (!content) return false;
  return /@(saipul|ai|bot)\b/i.test(stripCode(content));
};

export const extractAiQuery = (content) => {
  if (!content) return '';
  return stripCode(content).replace(/@(saipul|ai|bot)\b/gi, '').replace(/[ \t]+/g, ' ').trim();
};

/**
 * Bangun konteks percakapan untuk generator: pesan terbaru channel
 * (state messages tersusun terbaru-dulu) dalam urutan kronologis.
 * Format mengikuti kontrak history /api/saipul: { role, content }.
 */
export const buildAiHistory = (messages = [], maxItems = 10, channel = null) => {
  if (!Array.isArray(messages)) return [];
  // Konteks dibatasi channel aktif: state pesan klien memuat pesan lintas
  // channel (50 terakhir global), dan AI tidak boleh terbawa konteks room lain.
  // Pesan tanpa field channel (data uji/lama) tetap diikutkan.
  const scoped = channel
    ? messages.filter((m) => !m?.channel || m.channel === channel)
    : messages;
  const chronological = [...scoped].reverse();
  return chronological
    .slice(-maxItems)
    .map((m) => {
      const text = String(m.content || '').trim();
      // Pesan media tanpa teks tetap informatif sebagai konteks (tanpa transkripsi).
      let mediaPlaceholder = '';
      if (!text && m.media_url) {
        if (/\.(mp3|wav|ogg|m4a)(\?|$)/i.test(m.media_url) || /(voice|audio|note)/i.test(m.media_url)) {
          mediaPlaceholder = '[voice note]';
        } else if (/\.(png|jpe?g|webp|gif|avif)(\?|$)/i.test(m.media_url)) {
          mediaPlaceholder = '[gambar]';
        } else {
          mediaPlaceholder = '[lampiran]';
        }
      }
      return {
        role: m.username === 'Saipul AI' ? 'assistant' : 'user',
        content: text ? text.slice(0, 500) : mediaPlaceholder,
      };
    })
    .filter((item) => item.content.trim().length > 0);
};

/**
 * Generator room yang streaming. Memanggil onToken(accumulatedText)
 * untuk setiap potongan, onMetadata(metadata) bila server mengirimnya,
 * dan mengembalikan { text, source, confidence, via }.
 */
/**
 * Generasi lewat Supabase Edge Function `live-ai-reply`: server memverifikasi
 * JWT, meng-stream token dari /api/saipul, lalu meng-insert balasan final
 * dengan service role — klien tidak lagi mengirim isi balasan lewat RPC.
 * Melempar error bila fungsi belum ter-deploy / upstream belum dikonfigurasi,
 * sehingga pemanggil bisa jatuh ke jalur SSE + RPC yang ada.
 */
export const extractSuggestions = (metadata) => {
  const raw = metadata?.suggestedTopics || metadata?.suggestions || [];
  if (!Array.isArray(raw)) return [];
  return raw.filter((s) => typeof s === 'string' && s.trim().length > 0).map((s) => s.trim().slice(0, 120)).slice(0, 3);
};

const streamViaEdgeFunction = async (query, history, signal, onToken, onMetadata, edgeContext, style = 'friendly', sessionId = null, accountContext = null, regenerateOpts = null, llmPrimary = false) => {
  // Import dinamis agar modul ini tetap bisa dimuat di Node (test) tanpa Vite env.
  const { supabase, isSupabaseConfigured } = await import('../../../lib/supabaseClient');
  if (!isSupabaseConfigured || !supabase) throw new Error('Supabase tidak terkonfigurasi');
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData?.session?.access_token;
  const supabaseUrl = supabase.supabaseUrl;
  const anonKey = supabase.supabaseKey;
  if (!accessToken || !supabaseUrl) throw new Error('Sesi tidak tersedia untuk Edge Function');

  const response = await fetch(`${supabaseUrl}/functions/v1/live-ai-reply`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
      apikey: anonKey || '',
    },
    body: JSON.stringify({
      sourceId: edgeContext.sourceId,
      query,
      history,
      style,
      ...(sessionId ? { sessionId: String(sessionId).slice(0, 128) } : {}),
      ...(accountContext ? { accountContext: String(accountContext).slice(0, 200) } : {}),
      ...(regenerateOpts?.regenerate ? { regenerate: true, previousText: String(regenerateOpts.previousText || '').slice(0, 2500), regenNonce: Number(regenerateOpts.nonce) || Date.now() } : {}),
      ...(llmPrimary ? { llmPrimary: true } : {}),
    }),
    signal,
  });
  if (!response.ok || !response.body) {
    if (response.status === 404) edgeUnavailableUntil = Date.now() + EDGE_RETRY_AFTER_MS;
    const edgeErr = new Error(`Edge AI gagal dengan status ${response.status}`);
    edgeErr.status = response.status;
    throw edgeErr;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let accumulated = '';
  let metadata = null;
  let doneData = null;
  let currentEvent = 'message';

  try {
    while (true) {
      if (signal?.aborted) {
        await reader.cancel();
        break;
      }
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        if (trimmed.startsWith('event:')) {
          currentEvent = trimmed.slice(6).trim();
        } else if (trimmed.startsWith('data:')) {
          try {
            const parsed = JSON.parse(trimmed.slice(5).trim());
            if (currentEvent === 'token' && parsed.token !== undefined) {
              accumulated += parsed.token;
              onToken(accumulated);
            } else if (currentEvent === 'metadata') {
              metadata = parsed;
              onMetadata(parsed);
            } else if (currentEvent === 'done') {
              doneData = parsed;
              accumulated = parsed.fullText || accumulated;
            } else if (currentEvent === 'error') {
              throw new Error(parsed?.error || 'Edge AI error');
            }
          } catch (parseErr) {
            if (currentEvent === 'error') throw parseErr;
            // abaikan potongan parsial
          }
        }
      }
    }
  } finally {
    try { reader.releaseLock(); } catch { /* senyap */ }
  }

  if (!doneData?.messageId || accumulated.trim().length < 5) {
    throw new Error('Edge AI tidak menghasilkan balasan terposting');
  }
  return {
    text: accumulated,
    source: metadata?.source || 'edge-function',
    confidence: metadata?.confidence ?? doneData.confidence ?? null,
    via: 'edge',
    messageId: doneData.messageId,
    suggestions: extractSuggestions(metadata),
  };
};

const REGEN_OPENERS = [
  'Ini versi dengan penjelasan yang berbeda:\n\n',
  'Biar tidak monoton, ini cara lain menjelaskannya:\n\n',
  'Sudut pandang lain untuk pertanyaan yang sama:\n\n',
  'Berikut redaksi alternatifnya:\n\n',
];
const REGEN_CLOSERS = [
  '',
  '\n\nSilakan beritahu saya bila ada bagian yang ingin diperdalam.',
  '\n\nSemoga versi ini lebih mudah dipahami ya.',
];
const normalizeForCompare = (s) => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
const stripRepeatWrappers = (text) => String(text || '')
  .replace(/^.*?(menanyakan hal yang sama|sudut pandang lain|redaksi alternatifnya|penjelasan yang berbeda|cara lain menjelaskannya)[^\n]*\n+/is, '')
  .trim();

/**
 * Fallback lokal: bila hasil generate ternyata inti yang sama dengan jawaban
 * sebelumnya, bingkai ulang presentasinya (isi faktual tidak diubah).
 */
export const applyLocalRegenerateFraming = (text, previousText, nonce = 0) => {
  const clean = String(text || '').trim();
  if (!clean || !previousText) return clean;
  const corePrev = stripRepeatWrappers(previousText);
  const core = stripRepeatWrappers(clean);
  const isDeflection = /sudah diulang beberapa kali/i.test(clean);
  const sameCore = isDeflection
    || normalizeForCompare(core) === normalizeForCompare(corePrev)
    || normalizeForCompare(clean) === normalizeForCompare(previousText);
  if (!sameCore) return clean;
  const seed = Math.abs(Math.trunc(Number(nonce) || 0)) || 0;
  const body = isDeflection || !core ? corePrev : core;
  return `${REGEN_OPENERS[seed % REGEN_OPENERS.length]}${body}${REGEN_CLOSERS[seed % REGEN_CLOSERS.length]}`;
};

export const generateAiRoomReplyStream = async (userQuery, senderName = 'Teman', options = {}) => {
  const { history = [], signal = null, onToken = () => {}, onMetadata = () => {}, edgeContext = null, style = 'friendly', sessionId = null, accountContext = null, channel = null, regenerate = false, previousAnswer = null, regenNonce = null, llmPrimary = false } = options;
  const regenerateOpts = regenerate ? { regenerate: true, previousText: previousAnswer, nonce: regenNonce } : null;
  const activeChannel = channel || edgeContext?.channel || null;

  if (!userQuery) {
    const text = `Halo @${senderName}! Ada yang bisa Saipul bantu seputar projek, coding, atau topik diskusi hari ini? 😊`;
    const { streamTextGenerator } = await import('../../../components/helpbutton/chat/components/logic/utils/streamGenerator');
    for await (const chunk of streamTextGenerator(text, { signal })) {
      onToken(chunk.accumulated);
    }
    return { text, source: 'greeting', confidence: 1, via: 'local' };
  }

  // Jalur teraman: Edge Function (generasi + insert di server dengan service role).
  // Dilewati sementara bila baru saja membalas 404 (belum ter-deploy).
  if (edgeContext?.sourceId && Date.now() >= edgeUnavailableUntil) {
    try {
      return await streamViaEdgeFunction(userQuery, history, signal, onToken, onMetadata, edgeContext, style, sessionId, accountContext, regenerateOpts, llmPrimary);
    } catch (edgeErr) {
      if (signal?.aborted) throw edgeErr;
      console.warn('Edge AI tidak tersedia, jatuh ke SSE + RPC:', edgeErr?.message || edgeErr);
    }
  }

  // Jalur utama: SSE server (/api/saipul) — generasi di server, token mengalir.
  // Satu kali retry singkat menutup kegagalan sesaat termasuk 429 pada IP bersama.
  let lastSseError = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const { fetchSSEStream } = await import('../../../components/helpbutton/chat/components/logic/utils/streamGenerator');
      let accumulated = '';
      let metadata = null;
      for await (const event of fetchSSEStream(userQuery, { style, history, signal, timeoutMs: 25000, sessionId, accountContext, regenerate, previousText: previousAnswer, regenNonce, llmPrimary })) {
        if (event.type === 'token') {
          accumulated = event.accumulated;
          onToken(accumulated);
        } else if (event.type === 'metadata') {
          metadata = event.metadata;
          onMetadata(metadata);
        } else if (event.type === 'done') {
          accumulated = event.accumulated || accumulated;
        }
      }
      if (accumulated.trim().length < 5) throw new Error('SSE returned empty answer');
      return {
        text: accumulated,
        source: typeof metadata?.source === 'string' ? metadata.source : (metadata?.source?.id || metadata?.source?.type || 'sse'),
        confidence: metadata?.confidence ?? null,
        via: 'sse',
        suggestions: extractSuggestions(metadata),
      };
    } catch (sseErr) {
      if (signal?.aborted) throw sseErr;
      lastSseError = sseErr;
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        if (signal?.aborted) throw sseErr;
      }
    }
  }
  console.warn('Saipul AI SSE gagal (2 percobaan), memakai generator lokal:', lastSseError?.message || lastSseError);

  // Fallback lokal: mesin KB yang sama, tetapi tetap di-stream token demi token
  // dan kini menerima konteks percakapan (sebelumnya selalu []).
  const [{ getSmartReply }, { getUnifiedKnowledgeBase }, { streamTextGenerator }] = await Promise.all([
    import('../../../components/helpbutton/chat/components/logic/utils/responseGenerator'),
    import('../../../utils/ai/knowledgeBase'),
    import('../../../components/helpbutton/chat/components/logic/utils/streamGenerator'),
  ]);
  const kb = getUnifiedKnowledgeBase(activeChannel);
  const localHistory = accountContext
    ? [{ role: 'user', content: `[Konteks akun pengirim: ${String(accountContext).slice(0, 200)}]` }, ...history]
    : history;
  const replyObj = getSmartReply(
    userQuery,
    { aiEnabled: true, responseStyle: style, generativeFallback: true, ...(llmPrimary ? { llmPrimary: true, temperature: regenerate ? 0.85 : 0.6, maxNewTokens: 180, previousText: previousAnswer || '' } : regenerate ? { temperature: 0.85 } : {}) },
    localHistory,
    kb,
    null,
    null
  );

  let answerText = typeof replyObj === 'string' ? replyObj : (replyObj?.text || replyObj?.reply || '');
  if (regenerate && previousAnswer) {
    answerText = applyLocalRegenerateFraming(answerText, previousAnswer, regenNonce || Date.now());
  }
  if (!answerText || answerText.length < 5) {
    answerText = `Halo @${senderName}, terima kasih sudah bertanya tentang "${userQuery}". Pertanyaan yang sangat menarik untuk didiskusikan bersama di room ini! 🚀`;
  }

  for await (const chunk of streamTextGenerator(answerText, { signal })) {
    onToken(chunk.accumulated);
  }
  return {
    text: answerText,
    source: typeof replyObj?.source === 'string' ? replyObj.source : (replyObj?.source?.id || replyObj?.source?.type || 'local-kb'),
    confidence: replyObj?.confidence ?? null,
    via: 'local',
    suggestions: extractSuggestions(replyObj),
  };
};

/** Wrapper non-streaming untuk pemanggil lama. */
export const generateAiRoomReply = async (userQuery, senderName = 'Teman', options = {}) => {
  const result = await generateAiRoomReplyStream(userQuery, senderName, options);
  return result.text;
};

/**
 * Menganalisis riwayat obrolan dan membuat ringkasan cerdas.
 * Ringkasan ekstraktif atas jendela pesan yang lebih besar
 * (default 60 pesan terakhir untuk kata kunci, 80 untuk sorotan).
 */
export const summarizeMessages = (messages = [], { keywordLimit = 60, scoredLimit = 80 } = {}) => {
  if (Array.isArray(messages) && messages.length > 0) {
    // Sinkronisasi riwayat room ke Universal Knowledge Base SaipulAI
    setDiscussionRoomData(messages);
  }

  if (!messages || messages.length === 0) {
    return {
      topic: 'Belum ada percakapan',
      points: ['Ruang obrolan masih hening. Jadilah orang pertama yang mengirimkan sinyal!'],
      activeUsers: [],
      summary: 'Tidak ada data untuk dirangkum.'
    };
  }

  // Hitung user teraktif
  const userCount = {};
  messages.forEach(m => {
    if (m.username) {
      userCount[m.username] = (userCount[m.username] || 0) + 1;
    }
  });

  const sortedUsers = Object.entries(userCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([name, count]) => `${name} (${count} pesan)`);

  // Ekstraksi topik & kata kunci nyata menggunakan NLP Core
  const sampleContents = messages
    .slice(-keywordLimit)
    .map(m => (typeof m?.content === 'string' ? m.content : ''))
    .filter(Boolean);
  const codeMentions = sampleContents.filter(c => c.includes('```') || /\b(code|bug|error|api|react)\b/i.test(c)).length;
  const questionMentions = sampleContents.filter(c => c.includes('?') || /\b(bagaimana|kenapa|apa|gimana)\b/i.test(c)).length;

  const keywordFreq = {};
  for (const text of sampleContents) {
    for (const kw of extractKeywords(text)) {
      keywordFreq[kw] = (keywordFreq[kw] || 0) + 1;
    }
  }
  const topKeywords = Object.entries(keywordFreq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([kw]) => kw);

  // Extractive Summarization: pilih 2 pesan paling representatif berdasarkan bobot kata kunci
  const scoredMessages = messages
    .slice(-scoredLimit)
    .filter(m => typeof m?.content === 'string' && m.content.trim().length > 12)
    .map(m => {
      const kws = extractKeywords(m.content);
      const score = kws.reduce((sum, kw) => sum + (keywordFreq[kw] || 0), 0);
      return {
        username: m.username || 'Member',
        snippet: m.content.trim().length > 110 ? `${m.content.trim().slice(0, 107)}...` : m.content.trim(),
        score
      };
    })
    .sort((a, b) => b.score - a.score)
    .reduce((picked, item) => {
      if (picked.length >= 2) return picked;
      const overlaps = picked.some((p) => item.snippet.includes(p.snippet) || p.snippet.includes(item.snippet));
      return overlaps ? picked : [...picked, item];
    }, []);

  const points = [];
  if (topKeywords.length > 0) {
    points.push(`Kata kunci utama yang sering dibahas: ${topKeywords.join(', ')}.`);
  }
  scoredMessages.forEach(item => {
    points.push(`Sorotan dari ${item.username}: "${item.snippet}"`);
  });
  if (codeMentions > 0) {
    points.push(`Terdapat ${codeMentions} diskusi teknis atau potongan kode program yang dibagikan.`);
  }
  if (questionMentions > 0) {
    points.push(`Ada ${questionMentions} pertanyaan yang diajukan oleh anggota komunitas.`);
  }
  points.push(`Total ${messages.length} pesan sinyal tercatat dalam sesi riwayat ini.`);

  const detectedTopic = topKeywords.length >= 2
    ? `Diskusi: ${topKeywords.slice(0, 3).join(', ')}`
    : (codeMentions > 0 ? 'Diskusi Teknis & Solusi Coding' : 'Obrolan Komunitas & Kolaborasi Projek');

  return {
    topic: detectedTopic,
    points,
    activeUsers: sortedUsers,
    summary: `Diskusi dipimpin interaksi aktif dari ${sortedUsers[0] || 'komunitas'}${topKeywords.length ? ` dengan fokus topik sekitar ${topKeywords.slice(0, 3).join(', ')}` : ''}.`
  };
};

/**
 * Transkrip ringkas untuk prompt paragraf naratif: kronologis, satu baris
 * per pesan (`username: isi`), dibatasi agar muat dalambudget query API AI.
 */
export const buildSummaryTranscript = (messages = [], { maxMessages = 30, maxCharsPerMessage = 140 } = {}) => {
  const usable = (Array.isArray(messages) ? messages : [])
    .filter((m) => m && typeof m.content === 'string' && m.content.trim().length > 0 && m.username !== 'Saipul AI')
    .slice(-maxMessages);
  return usable
    .map((m) => `${m.username || 'Member'}: ${m.content.replace(/\s+/g, ' ').trim().slice(0, maxCharsPerMessage)}`)
    .join('\n');
};

/**
 * Bersihkan teks hasil generasi AI menjadi satu paragraf naratif mengalir:
 * buang heading, bullet/penomoran, code-fence, dan marka markdown.
 */
export const cleanNarrativeParagraph = (text = '', maxChars = 1000) => {
  let cleaned = String(text || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .split('\n')
    .map((line) => {
      // Baris heading dibuang utuh agar judul markdown tidak bocor ke paragraf.
      if (/^\s{0,3}#{1,6}\s+/.test(line)) return '';
      return line
        .replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '')
        .replace(/^\s*>\s?/, '');
    })
    .join(' ')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

  // Buang pengantar generatif yang bukan isi paragraf.
  cleaned = cleaned.replace(/^(berikut|ini dia|ini adalah|ringkasan(nya)?|paragraf(nya)?|narasi(nya)?)\b[^:]{0,60}:\s*/i, '').trim();
  cleaned = cleaned.replace(/^(berikut|ini dia)\b[^.]{0,40}\.\s+/i, '').trim();

  if (cleaned.length > maxChars) {
    const cut = cleaned.slice(0, maxChars);
    const lastSentence = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
    cleaned = (lastSentence > maxChars * 0.5 ? cut.slice(0, lastSentence + 1) : `${cut.trim()}…`);
  }
  return cleaned.trim();
};

/**
 * Validasi paragraf hasil AI: cukup panjang DAN berbagi kata kunci /
 * menyebut peserta dominan dari transkrip, agar jawaban generik KB yang
 * meleset tidak ditampilkan sebagai ringkasan.
 */
export const isUsableNarrativeParagraph = (text = '', messages = [], summaryData = null) => {
  const cleaned = String(text || '').trim();
  if (cleaned.length < 80) return false;
  const data = summaryData || summarizeMessages(messages);
  const topParticipant = String(data.activeUsers?.[0] || '').replace(/\s*\(\d+ pesan\)\s*$/, '').trim();
  if (topParticipant && cleaned.toLowerCase().includes(topParticipant.toLowerCase())) return true;

  const transcriptKeywords = new Set();
  (Array.isArray(messages) ? messages : []).forEach((m) => {
    if (typeof m?.content === 'string' && m.username !== 'Saipul AI') {
      extractKeywords(m.content).forEach((kw) => transcriptKeywords.add(kw));
    }
  });
  const shared = extractKeywords(cleaned).filter((kw) => transcriptKeywords.has(kw));
  return shared.length >= 2;
};

/**
 * Fallback naratif ekstraktif — hanya dipakai bila generasi AI gagal / tidak
 * relevan. Paragraf tetap dirangkai dari isi pesan nyata (bukan kalimat
 * template kosong), dengan penutur & sorotan dari data diskusi.
 */
export const buildNarrativeFallback = (messages = [], summaryData = null) => {
  const usable = (Array.isArray(messages) ? messages : [])
    .filter((m) => m && typeof m.content === 'string' && m.content.trim().length > 12 && m.username !== 'Saipul AI');
  if (usable.length === 0) return 'Belum ada percakapan yang cukup untuk dirangkum menjadi sebuah paragraf.';

  const data = summaryData || summarizeMessages(messages);
  const participants = new Set(usable.map((m) => m.username || 'Member'));
  const topName = String(data.activeUsers?.[0] || '').replace(/\s*\(\d+ pesan\)\s*$/, '').trim();
  const questionCount = usable.filter((m) => m.content.includes('?') || /\b(bagaimana|kenapa|apa|gimana)\b/i.test(m.content)).length;
  const codeCount = usable.filter((m) => m.content.includes('```') || /\b(code|bug|error|api|react)\b/i.test(m.content)).length;

  // Dua pesan paling informatif dari penulis berbeda sebagai sorotan narasi.
  const highlights = [];
  const ranked = [...usable].sort((a, b) => b.content.trim().length - a.content.trim().length);
  for (const item of ranked) {
    if (highlights.length >= 2) break;
    if (highlights.some((h) => h.username === item.username)) continue;
    const snippet = item.content.replace(/\s+/g, ' ').trim();
    highlights.push({
      username: item.username || 'Member',
      snippet: snippet.length > 130 ? `${snippet.slice(0, 127)}…` : snippet,
    });
  }

  const sentences = [];
  sentences.push(
    `Dalam ${usable.length} pesan terakhir, ${participants.size} anggota komunitas berdiskusi${
      topName ? ` dengan ${topName} sebagai penggerak utama` : ''
    }${data.topic && !/^diskusi:/i.test(data.topic) ? ` seputar ${data.topic.toLowerCase()}` : ''}.`,
  );
  highlights.forEach((h, i) => {
    sentences.push(ensureSentenceEnd(i === 0
      ? `${h.username} menyoroti hal yang cukup penting: “${h.snippet}”`
      : `Sementara itu, ${h.username} menambahkan: “${h.snippet}”`));
  });
  if (questionCount > 0) {
    sentences.push(`Sepanjang diskusi ada ${questionCount} pertanyaan yang muncul dan saling ditanggapi anggota lain.`);
  }
  if (codeCount > 0) {
    sentences.push(`Nuansa teknisnya cukup terasa dengan ${codeCount} bahasan kode atau pemecahan masalah program.`);
  }
  sentences.push('Secara keseluruhan alurnya mengalir sebagai ruang tukar pikiran yang hidup, dengan topik yang terus berkembang dari pertanyaan awal hingga gagasan-gagasan lanjutan.');
  return sentences.join(' ');
};

const ensureSentenceEnd = (sentence) => (/[.!?…]["”)]?$/.test(String(sentence).trim()) ? String(sentence).trim() : `${String(sentence).trim()}.`);

/**
 * Tulis paragraf naratif rangkuman dengan Saipul AI (generatif, bukan
 * template): memakai jalur generasi room yang sama (SSE /api/saipul lalu
 * fallback SaipulLM lokal) TANPA memposting pesan ke room. Output divalidasi
 * relevansinya terhadap transkrip; bila tidak lolos, dipakai fallback
 * naratif ekstraktif dari pesan nyata.
 *
 * @returns {Promise<{text:string, source:string, confidence:number|null, via:string|null}>}
 */
export const generateAiSummaryParagraph = async (messages = [], options = {}) => {
  const { onToken = null, signal = null, style = 'friendly', channel = 'umum', summaryData = null } = options || {};
  const usable = (Array.isArray(messages) ? messages : [])
    .filter((m) => m && typeof m.content === 'string' && m.content.trim().length > 0 && m.username !== 'Saipul AI');
  const data = summaryData || summarizeMessages(messages);
  const fallback = () => {
    const text = buildNarrativeFallback(usable, data);
    try { onToken?.(text); } catch { /* abaikan */ }
    return { text, source: 'local-extractive', confidence: null, via: 'local' };
  };

  if (usable.length < 2) return fallback();

  const transcript = buildSummaryTranscript(usable);
  const instruction = [
    `Tulis SATU paragraf naratif dalam bahasa Indonesia (3–5 kalimat mengalir) yang menceritakan alur diskusi channel #${channel} berdasarkan transkrip berikut.`,
    `Fokus utama topik: ${data.topic}. Partisipan paling aktif: ${data.activeUsers.join(', ') || '-'}.`,
    'Tulis langsung paragrafnya saja seperti bercerita: jangan memakai daftar, bullet, heading, atau format template. Sebutkan dinamika dan hal penting yang benar-benar terjadi di transkrip, tanpa mengarang hal di luar transkrip.',
    `Transkrip:\n${transcript}`,
  ].join('\n').slice(0, 2400);

  try {
    const result = await generateAiRoomReplyStream(instruction, 'komunitas', {
      history: [],
      signal,
      style,
      llmPrimary: true,
      channel,
      onToken: (accumulated) => {
        try { onToken?.(cleanNarrativeParagraph(accumulated)); } catch { /* abaikan */ }
      },
    });
    const cleaned = cleanNarrativeParagraph(result.text || '');
    if (isUsableNarrativeParagraph(cleaned, usable, data)) {
      return {
        text: cleaned,
        source: result.source || 'ai',
        confidence: result.confidence ?? null,
        via: result.via || null,
      };
    }
    console.warn('Paragraf AI tidak relevan dengan transkrip, memakai fallback naratif lokal.');
  } catch (err) {
    if (signal?.aborted) throw err;
    console.warn('Generasi paragraf AI gagal, memakai fallback naratif lokal:', err?.message || err);
  }
  return fallback();
};
