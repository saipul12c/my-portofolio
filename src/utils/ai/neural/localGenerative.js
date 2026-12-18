/**
 * localGenerative.js — Jalur generatif lokal OPSIONAL (Fase 3 rencana peningkatan).
 *
 * Model bahasa kecil (SmolLM2-360M-Instruct via Transformers.js) yang HANYA
 * dimuat bila pengguna mengaktifkan toggle "enableLocalLLM" di pengaturan.
 * Default: tidak pernah diunduh, tidak pernah dipanggil — generator templat
 * dan retrieval tetap menjadi jalur utama.
 *
 * generateGroundedAnswer() hanya menerima konteks hasil retrieval KB dan
 * diinstruksikan menjawab dari konteks tersebut; tanpa konteks yang cukup
 * fungsi mengembalikan null agar pemanggil memakai fallback jujur.
 */

let generativePipeline = null;
let generativeStatus = 'idle'; // idle | loading | ready | unavailable
let loadPromise = null;

// Repo Qwen1.5-0.5B-Chat terverifikasi publik & tersedia quantized di HF hub
// (repo SmolLM2 Xenova mengembalikan 401 dari jaringan ini saat smoke test).
const MODEL_NAME = 'Xenova/Qwen1.5-0.5B-Chat';

export async function ensureLocalGenerativeLoaded(onProgress = null) {
  if (generativeStatus === 'ready') return true;
  if (loadPromise) return loadPromise;
  generativeStatus = 'loading';
  loadPromise = (async () => {
    try {
      let pipelineFn = null;
      if (typeof window !== 'undefined') {
        try {
          let transformersModule = window.transformers || null;
          if (!transformersModule?.pipeline) {
            transformersModule = await import(/* @vite-ignore */ 'https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/+esm').catch(() => null);
          }
          if (transformersModule?.pipeline) {
            // Tanpa ini, model di-fetch relatif ke origin halaman (/models/…)
            // dan menerima index.html — terbukti lewat smoke test browser.
            if (transformersModule.env) {
              transformersModule.env.remoteHost = 'https://huggingface.co';
          transformersModule.env.allowLocalModels = false;
              transformersModule.env.remotePathTemplate = '{model}/resolve/main/{file}';
            }
            pipelineFn = transformersModule.pipeline;
          }
        } catch { /* lanjut ke percobaan Node di bawah */ }
      }
      if (!pipelineFn && typeof window === 'undefined') {
        const nodePkg = '@xenova/transformers';
        const nodeModule = await import(/* @vite-ignore */ nodePkg).catch(() => null);
        if (nodeModule?.pipeline) pipelineFn = nodeModule.pipeline;
      }
      if (!pipelineFn) {
        generativeStatus = 'unavailable';
        loadPromise = null;
        return false;
      }
      generativePipeline = await pipelineFn('text-generation', MODEL_NAME, {
        quantized: true,
        progress_callback: onProgress ? (p) => { try { onProgress(p); } catch { /* ignore */ } } : undefined
      });
      generativeStatus = 'ready';
      return true;
    } catch {
      generativeStatus = 'unavailable';
      loadPromise = null;
      return false;
    }
  })();
  return loadPromise;
}

function isLocalGenerativeReady() {
  return generativeStatus === 'ready' && generativePipeline !== null;
}

/**
 * Hasilkan jawaban yang hanya bersumber dari konteks retrieval yang diberikan.
 * @returns {Promise<string|null>} teks jawaban, atau null bila tidak siap / konteks kosong.
 */
export async function generateGroundedAnswer(query, contextTexts = []) {
  if (!isLocalGenerativeReady() || !query || !Array.isArray(contextTexts) || contextTexts.length === 0) {
    return null;
  }
  const contexts = contextTexts.map(t => String(t || '').trim()).filter(Boolean).slice(0, 3);
  if (!contexts.length) return null;
  try {
    const messages = [
      {
        role: 'system',
        content: 'Kamu adalah SaipulAI, asisten portofolio. Jawab HANYA berdasarkan konteks berikut. Bila jawaban tidak ada di konteks, nyatakan tidak tahu. Jangan mengarang fakta, angka, atau nama. Jawab dalam bahasa yang sama dengan pertanyaan, ringkas dan jelas.'
      },
      {
        role: 'user',
        content: `Konteks:\n${contexts.join('\n---\n')}\n\nPertanyaan: ${query}`
      }
    ];
    const output = await generativePipeline(messages, { max_new_tokens: 220, do_sample: false });
    const generated = output?.[0]?.generated_text;
    let text = '';
    if (Array.isArray(generated)) {
      text = generated[generated.length - 1]?.content || '';
    } else if (typeof generated === 'string') {
      text = generated;
    }
    text = String(text || '').trim();
    if (!text || text.length > 4000) return null;
    return text;
  } catch {
    return null;
  }
}
