import puppeteer from 'puppeteer-core';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://localhost:5199/';

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader']
});
const page = await browser.newPage();
page.setDefaultTimeout(900000);
page.on('console', msg => console.log('[browser]', msg.type(), msg.text().slice(0, 300)));
page.on('pageerror', err => console.log('[pageerror]', String(err).slice(0, 300)));

console.log('goto', BASE);
await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 300000 });
await new Promise(r => setTimeout(r, 3000));

const result = await page.evaluate(async () => {
  const out = {};
  const t0 = Date.now();
  const gen = await import('/src/utils/ai/neural/localGenerative.js');
  out.ensureGenerative = await gen.ensureLocalGenerativeLoaded();
  out.ensureMs = Date.now() - t0;
  out.genReady = out.ensureGenerative === true;
  if (out.genReady) {
    const t1 = Date.now();
    out.generated = await gen.generateGroundedAnswer(
      'Proyek apa saja yang memakai React?',
      ['Smart Teaching Tools adalah proyek kolaborasi Kampus Merdeka yang menggunakan AR.js dan React untuk pembelajaran sains visual.', 'MyPortfolio Website dibangun dengan React dan Vite.']
    );
    out.genMs = Date.now() - t1;
  }
  const t2 = Date.now();
  const vision = await import('/src/utils/ai/neural/imageUnderstanding.js');
  out.ensureVision = await vision.ensureImageCaptionLoaded();
  out.visionMs = Date.now() - t2;
  if (out.ensureVision) {
    // Gambar uji dibuat lokal via canvas (tidak ada fetch gambar eksternal).
    const canvas = document.createElement('canvas');
    canvas.width = 224; canvas.height = 224;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#87ceeb'; ctx.fillRect(0, 0, 224, 224);
    ctx.fillStyle = '#ffd700'; ctx.beginPath(); ctx.arc(160, 60, 35, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#228b22'; ctx.fillRect(0, 160, 224, 64);
    const dataUrl = canvas.toDataURL('image/png');
    const t3 = Date.now();
    out.caption = await vision.captionImage(dataUrl);
    out.captionMs = Date.now() - t3;
  }
  return out;
});
console.log('SMOKE_RESULT', JSON.stringify(result, null, 2));
await browser.close();
process.exit(result.ensureGenerative && result.generated ? 0 : 2);
