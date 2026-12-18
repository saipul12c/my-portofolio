import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
page.setDefaultTimeout(900000);
await page.goto('http://localhost:5199/', { waitUntil: 'domcontentloaded', timeout: 300000 });
const diag = await page.evaluate(async () => {
  const bad = [];
  const all = [];
  const origFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input?.url;
    try {
      const res = await origFetch(input, init);
      const ct = res.headers.get('content-type') || '';
      if (String(url).includes('/models/') || String(url).includes('huggingface')) {
        all.push({ url: String(url).slice(0, 180), status: res.status, ct });
        if (res.status >= 400 || ct.includes('text/html')) bad.push(all[all.length - 1]);
      }
      return res;
    } catch (e) {
      bad.push({ url: String(url).slice(0, 180), error: String(e).slice(0, 160) });
      throw e;
    }
  };
  let ensure = null; let err = null;
  try {
    const gen = await import('/src/utils/ai/neural/localGenerative.js');
    ensure = await gen.ensureLocalGenerativeLoaded(p => { window.__lastProgress = p; });
  } catch (e) { err = String(e && e.message || e).slice(0, 300); }
  window.fetch = origFetch;
  return { ensure, err, all: all.slice(0, 25), bad: bad.slice(0, 10) };
});
console.log('DIAG3', JSON.stringify(diag, null, 2));
await browser.close().catch(() => {});
process.exit(0);
