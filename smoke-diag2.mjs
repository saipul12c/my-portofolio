import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
page.setDefaultTimeout(900000);
page.on('console', m => { if (m.type() === 'error') console.log('[browser]', m.text().slice(0, 200)); });
await page.goto('http://localhost:5199/', { waitUntil: 'domcontentloaded', timeout: 120000 });
const diag = await page.evaluate(async () => {
  const bad = [];
  const origFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input?.url;
    try {
      const res = await origFetch(input, init);
      const ct = res.headers.get('content-type') || '';
      if (res.status >= 400 || ct.includes('text/html')) {
        bad.push({ url: String(url).slice(0, 160), status: res.status, ct });
      }
      return res;
    } catch (e) {
      bad.push({ url: String(url).slice(0, 160), error: String(e).slice(0, 160) });
      throw e;
    }
  };
  let err = null;
  try {
    const m = await import(/* @vite-ignore */ 'https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/+esm');
    await m.pipeline('text-generation', 'Xenova/Qwen1.5-0.5B-Chat', { quantized: true });
  } catch (e) {
    err = String(e && e.message || e).slice(0, 300);
  }
  window.fetch = origFetch;
  return { err, bad: bad.slice(0, 20) };
});
console.log('DIAG2', JSON.stringify(diag, null, 2));
await browser.close().catch(() => {});
process.exit(0);
