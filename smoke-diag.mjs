import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
page.setDefaultTimeout(900000);
page.on('console', m => console.log('[browser]', m.type(), m.text().slice(0, 250)));
page.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 250)));
await page.goto('http://localhost:5199/', { waitUntil: 'domcontentloaded', timeout: 120000 });
const diag = await page.evaluate(async () => {
  const out = {};
  try {
    const m = await import(/* @vite-ignore */ 'https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/+esm');
    out.cdn = { ok: true, hasPipeline: typeof m.pipeline };
    try {
      const pipe = await m.pipeline('text-generation', 'Xenova/Qwen1.5-0.5B-Chat', { quantized: true });
      out.pipelineCreated = true;
      const gen = await pipe([
        { role: 'system', content: 'Jawab hanya berdasarkan konteks. Bila tidak ada di konteks, katakan tidak tahu.' },
        { role: 'user', content: 'Konteks: Smart Teaching Tools adalah proyek kolaborasi Kampus Merdeka yang menggunakan AR.js untuk pembelajaran sains visual.\n\nPertanyaan: Teknologi apa yang dipakai Smart Teaching Tools?' }
      ], { max_new_tokens: 80, do_sample: false });
      out.generated = gen?.[0]?.generated_text;
    } catch (e) {
      out.pipelineError = String(e && e.message || e).slice(0, 400);
    }
    try {
      const vpipe = await m.pipeline('image-to-text', 'Xenova/vit-gpt2-image-captioning', { quantized: true });
      out.visionPipelineCreated = true;
      const canvas = document.createElement('canvas'); canvas.width = 224; canvas.height = 224;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#87ceeb'; ctx.fillRect(0, 0, 224, 224);
      ctx.fillStyle = '#ffd700'; ctx.beginPath(); ctx.arc(160, 60, 35, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#228b22'; ctx.fillRect(0, 160, 224, 64);
      const cap = await vpipe(canvas.toDataURL('image/png'), { max_new_tokens: 48, do_sample: false });
      out.caption = cap?.[0]?.generated_text;
    } catch (e) {
      out.visionError = String(e && e.message || e).slice(0, 400);
    }
  } catch (e) {
    out.cdnError = String(e && e.message || e).slice(0, 300);
  }
  return out;
});
console.log('DIAG', JSON.stringify(diag, null, 2));
await browser.close().catch(() => {});
process.exit(0);
