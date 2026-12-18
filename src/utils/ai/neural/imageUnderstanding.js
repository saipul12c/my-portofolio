/**
 * imageUnderstanding.js — Pemahaman gambar lokal OPSIONAL (Fase 5 rencana).
 *
 * Hanya aktif bila pengguna mengaktifkan toggle "enableVision". Memakai
 * pipeline image-to-text Transformers.js (lazy, per unggahan gambar);
 * kegagalan apa pun menghasilkan null sehingga pemanggil memakai teks
 * metadata yang jujur — tidak pernah mengarang isi gambar.
 */

let captionPipeline = null;
let captionStatus = 'idle'; // idle | loading | ready | unavailable
let loadPromise = null;

const MODEL_NAME = 'Xenova/vit-gpt2-image-captioning';

export async function ensureImageCaptionLoaded() {
  if (captionStatus === 'ready') return true;
  if (loadPromise) return loadPromise;
  captionStatus = 'loading';
  loadPromise = (async () => {
    try {
      let pipelineFn = null;
      if (typeof window !== 'undefined') {
        let transformersModule = window.transformers || null;
        if (!transformersModule?.pipeline) {
          transformersModule = await import(/* @vite-ignore */ 'https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/+esm').catch(() => null);
        }
        if (transformersModule?.pipeline) {
          if (transformersModule.env) {
            transformersModule.env.remoteHost = 'https://huggingface.co';
          transformersModule.env.allowLocalModels = false;
            transformersModule.env.remotePathTemplate = '{model}/resolve/main/{file}';
          }
          pipelineFn = transformersModule.pipeline;
        }
      } else {
        const nodePkg = '@xenova/transformers';
        const nodeModule = await import(/* @vite-ignore */ nodePkg).catch(() => null);
        if (nodeModule?.pipeline) pipelineFn = nodeModule.pipeline;
      }
      if (!pipelineFn) {
        captionStatus = 'unavailable';
        loadPromise = null;
        return false;
      }
      captionPipeline = await pipelineFn('image-to-text', MODEL_NAME, { quantized: true });
      captionStatus = 'ready';
      return true;
    } catch {
      captionStatus = 'unavailable';
      loadPromise = null;
      return false;
    }
  })();
  return loadPromise;
}

function isImageCaptionReady() {
  return captionStatus === 'ready' && captionPipeline !== null;
}

/**
 * @param {Blob|File|string} imageInput - berkas gambar atau URL data
 * @returns {Promise<string|null>} caption, atau null bila tidak siap/gagal.
 */
export async function captionImage(imageInput) {
  if (!isImageCaptionReady() || !imageInput) return null;
  try {
    const output = await captionPipeline(imageInput, { max_new_tokens: 48, do_sample: false });
    const text = output?.[0]?.generated_text;
    return typeof text === 'string' && text.trim() ? text.trim() : null;
  } catch {
    return null;
  }
}
