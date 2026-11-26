/* global process, Buffer */
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import os from "node:os";
import { spawn } from "node:child_process";

const ROOT = process.cwd();
const ASSETS_DIR = path.join(ROOT, "public", "assets");
const THUMBS_DIR = path.join(ASSETS_DIR, "thumbs");
const PREVIEWS_DIR = path.join(ASSETS_DIR, "previews");
const MANIFEST_PATH = path.join(ROOT, "src", "pages", "foto", "utils", "imageManifest.json");

const SOURCE_SUBDIRS = ["images", "pageran"];
const IMAGE_EXT_RE = /\.(webp|jpe?g|png)$/i;
const FORCE = process.argv.includes("--force");

const THUMB_MAX_W = 560;
const THUMB_MAX_H = 720;
const THUMB_QUALITY = 0.78;
// Only generate downscaled modal previews for oversized >2048px originals (3K-7K px)
const PREVIEW_THRESHOLD_DIM = 2048;
const PREVIEW_MAX_DIM = 1600;
const PREVIEW_QUALITY = 0.82;

function getWebpDims(filePath) {
  const fd = fs.openSync(filePath, "r");
  try {
    const buf = Buffer.alloc(32);
    const bytes = fs.readSync(fd, buf, 0, 32, 0);
    if (bytes < 30) return null;
    if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WEBP") {
      return null;
    }
    const chunk = buf.toString("ascii", 12, 16);
    if (chunk === "VP8 ") {
      return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
    }
    if (chunk === "VP8L") {
      const b = buf.readUInt32LE(21);
      return { w: (b & 0x3fff) + 1, h: ((b >> 14) & 0x3fff) + 1 };
    }
    if (chunk === "VP8X") {
      return {
        w: (buf[24] | (buf[25] << 8) | (buf[26] << 16)) + 1,
        h: (buf[27] | (buf[28] << 8) | (buf[29] << 16)) + 1,
      };
    }
    return null;
  } finally {
    fs.closeSync(fd);
  }
}

function collectImages() {
  const results = [];
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (IMAGE_EXT_RE.test(entry.name)) {
        const rel = path.relative(ASSETS_DIR, fullPath).replace(/\\/g, "/");
        results.push({ rel, fullPath });
      }
    }
  };
  for (const sub of SOURCE_SUBDIRS) {
    walk(path.join(ASSETS_DIR, sub));
  }
  results.sort((a, b) => a.rel.localeCompare(b.rel));
  return results;
}

function findBrowser() {
  const candidates = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  ];
  return candidates.find((p) => fs.existsSync(p));
}

function buildWorkerHtml(todoItems) {
  return `<!doctype html>
<html>
<head><meta charset="utf-8"><title>Thumb Generator</title></head>
<body>
<script>
const ITEMS = ${JSON.stringify(todoItems)};
const THUMB_MAX_W = ${THUMB_MAX_W};
const THUMB_MAX_H = ${THUMB_MAX_H};
const THUMB_QUALITY = ${THUMB_QUALITY};
const PREVIEW_THRESHOLD_DIM = ${PREVIEW_THRESHOLD_DIM};
const PREVIEW_MAX_DIM = ${PREVIEW_MAX_DIM};
const PREVIEW_QUALITY = ${PREVIEW_QUALITY};

function fitSize(w, h, maxW, maxH) {
  const scale = Math.min(1, maxW / w, maxH / h);
  return {
    w: Math.max(1, Math.round(w * scale)),
    h: Math.max(1, Math.round(h * scale)),
  };
}

async function encodeBitmapToWebp(blob, targetW, targetH, quality) {
  const bmp = await createImageBitmap(blob, {
    resizeWidth: targetW,
    resizeHeight: targetH,
    resizeQuality: 'high',
  });
  const canvas = document.createElement('canvas');
  canvas.width = bmp.width;
  canvas.height = bmp.height;
  const ctx = canvas.getContext('2d', { alpha: true });
  ctx.drawImage(bmp, 0, 0);
  bmp.close();
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (out) => (out ? resolve(out) : reject(new Error('toBlob failed'))),
      'image/webp',
      quality
    );
  });
}

async function getNaturalSizeFromBlob(blob) {
  const bmp = await createImageBitmap(blob);
  const dims = { w: bmp.width, h: bmp.height };
  bmp.close();
  return dims;
}

async function processOne(item) {
  const url = '/source/' + item.rel.split('/').map(encodeURIComponent).join('/');
  const resp = await fetch(url);
  if (!resp.ok) throw new Error('Fetch failed: ' + item.rel);
  const blob = await resp.blob();

  let w = item.w;
  let h = item.h;
  if (!w || !h) {
    const dims = await getNaturalSizeFromBlob(blob);
    w = dims.w;
    h = dims.h;
  }

  const needsPreview = Math.max(w, h) > PREVIEW_THRESHOLD_DIM;

  if (item.needThumb) {
    const tSize = fitSize(w, h, THUMB_MAX_W, THUMB_MAX_H);
    const thumbBlob = await encodeBitmapToWebp(blob, tSize.w, tSize.h, THUMB_QUALITY);
    await fetch('/save?kind=thumb&rel=' + encodeURIComponent(item.rel), {
      method: 'POST',
      body: thumbBlob,
    });
  }

  if (needsPreview && item.needPreview) {
    const pSize = fitSize(w, h, PREVIEW_MAX_DIM, PREVIEW_MAX_DIM);
    const prevBlob = await encodeBitmapToWebp(blob, pSize.w, pSize.h, PREVIEW_QUALITY);
    await fetch('/save?kind=preview&rel=' + encodeURIComponent(item.rel), {
      method: 'POST',
      body: prevBlob,
    });
  }

  return [item.rel, [w, h, needsPreview ? 1 : 0]];
}

(async () => {
  const manifest = {};
  const CONCURRENCY = 6;
  let idx = 0;

  async function worker() {
    while (idx < ITEMS.length) {
      const current = ITEMS[idx++];
      const [rel, meta] = await processOne(current);
      manifest[rel] = meta;
    }
  }

  try {
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    await fetch('/finish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ok: true, manifest }),
    });
  } catch (err) {
    await fetch('/finish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ok: false, error: String((err && err.stack) || err) }),
    });
  }
})();
</script>
</body>
</html>`;
}

async function main() {
  const allEntries = collectImages();
  const manifest = {};
  const todoItems = [];

  for (const entry of allEntries) {
    const dims = getWebpDims(entry.fullPath);
    const thumbPath = path.join(THUMBS_DIR, entry.rel);
    const previewPath = path.join(PREVIEWS_DIR, entry.rel);
    const needThumb = FORCE || !fs.existsSync(thumbPath);
    const knownNeedsPreview = dims ? Math.max(dims.w, dims.h) > PREVIEW_THRESHOLD_DIM : true;
    const needPreview = knownNeedsPreview && (FORCE || !fs.existsSync(previewPath));

    // Prune unneeded preview files <= PREVIEW_THRESHOLD_DIM to keep dist lightweight
    if (dims && !knownNeedsPreview && fs.existsSync(previewPath)) {
      fs.unlinkSync(previewPath);
    }

    if (dims && !needThumb && !needPreview) {
      manifest[entry.rel] = [dims.w, dims.h, knownNeedsPreview ? 1 : 0];
    } else {
      todoItems.push({
        rel: entry.rel,
        w: dims?.w || 0,
        h: dims?.h || 0,
        needThumb,
        needPreview,
      });
    }
  }

  if (todoItems.length === 0) {
    const sortedManifest = {};
    for (const key of Object.keys(manifest).sort()) {
      sortedManifest[key] = manifest[key];
    }
    fs.mkdirSync(path.dirname(MANIFEST_PATH), { recursive: true });
    fs.writeFileSync(MANIFEST_PATH, JSON.stringify(sortedManifest), "utf8");
    console.log(`All ${allEntries.length} thumbnails already up to date. Wrote manifest.`);
    return;
  }

  const browserPath = findBrowser();
  if (!browserPath) {
    throw new Error("Could not find Chrome or Edge binary to generate WebP thumbnails.");
  }

  console.log(
    `Found ${allEntries.length} local images (${Object.keys(manifest).length} cached, ${todoItems.length} to process)...`
  );

  let finishResolve;
  let finishReject;
  const finished = new Promise((res, rej) => {
    finishResolve = res;
    finishReject = rej;
  });

  let savedThumbs = 0;
  let savedPreviews = 0;

  const server = http.createServer(async (req, res) => {
    try {
      const reqUrl = new URL(req.url, "http://127.0.0.1");
      if (reqUrl.pathname === "/") {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(buildWorkerHtml(todoItems));
        return;
      }

      if (reqUrl.pathname.startsWith("/source/")) {
        const rel = decodeURIComponent(reqUrl.pathname.slice("/source/".length));
        const filePath = path.resolve(ASSETS_DIR, rel);
        if (!filePath.startsWith(ASSETS_DIR) || !fs.existsSync(filePath)) {
          res.writeHead(404);
          res.end("Not found");
          return;
        }
        const ext = path.extname(filePath).toLowerCase();
        const mime = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
        res.writeHead(200, { "Content-Type": mime });
        fs.createReadStream(filePath).pipe(res);
        return;
      }

      if (reqUrl.pathname === "/save" && req.method === "POST") {
        const kind = reqUrl.searchParams.get("kind");
        const rel = reqUrl.searchParams.get("rel") || "";
        const baseDir = kind === "preview" ? PREVIEWS_DIR : THUMBS_DIR;
        const outPath = path.resolve(baseDir, rel);
        if (!outPath.startsWith(baseDir)) {
          res.writeHead(400);
          res.end("Invalid path");
          return;
        }
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        const buf = Buffer.concat(chunks);
        fs.mkdirSync(path.dirname(outPath), { recursive: true });
        fs.writeFileSync(outPath, buf);
        if (kind === "preview") savedPreviews++;
        else savedThumbs++;
        if ((savedThumbs + savedPreviews) % 25 === 0) {
          console.log(`Progress: ${savedThumbs} thumbs, ${savedPreviews} previews saved...`);
        }
        res.writeHead(200);
        res.end("ok");
        return;
      }

      if (reqUrl.pathname === "/finish" && req.method === "POST") {
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        const payload = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        res.writeHead(200);
        res.end("done");
        if (!payload.ok) {
          finishReject(new Error(payload.error || "Worker error"));
          return;
        }
        Object.assign(manifest, payload.manifest);
        const sortedManifest = {};
        for (const key of Object.keys(manifest).sort()) {
          sortedManifest[key] = manifest[key];
        }
        fs.mkdirSync(path.dirname(MANIFEST_PATH), { recursive: true });
        fs.writeFileSync(MANIFEST_PATH, JSON.stringify(sortedManifest), "utf8");
        finishResolve(sortedManifest);
        return;
      }

      res.writeHead(404);
      res.end("Not found");
    } catch (err) {
      res.writeHead(500);
      res.end(String(err));
      finishReject(err);
    }
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "thumb-gen-"));

  const chrome = spawn(
    browserPath,
    [
      "--headless=new",
      "--no-sandbox",
      `--user-data-dir=${userDataDir}`,
      `http://127.0.0.1:${port}/`,
    ],
    { stdio: "ignore" }
  );

  try {
    const finalManifest = await Promise.race([
      finished,
      new Promise((_, rej) =>
        setTimeout(() => rej(new Error("Timed out generating thumbnails")), 300000)
      ),
    ]);
    console.log(
      `Done! Manifest entries: ${Object.keys(finalManifest).length}, saved thumbs: ${savedThumbs}, saved previews: ${savedPreviews}`
    );
  } finally {
    await new Promise((resolve) => {
      let done = false;
      const finishExit = () => {
        if (!done) {
          done = true;
          resolve();
        }
      };
      chrome.once("exit", finishExit);
      chrome.kill();
      setTimeout(finishExit, 1500);
    });
    server.closeAllConnections?.();
    server.close();
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // Ignore temp folder lock on Windows exit
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
