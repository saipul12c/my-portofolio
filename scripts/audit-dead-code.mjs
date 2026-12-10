/**
 * Audit dead code khusus area AI: fungsi yang tidak pernah dipanggil,
 * export yang tidak direferensikan file lain, dan JSON yang tak terpakai.
 * Jalankan: npm run audit:dead
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
function walk(dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!['node_modules', 'dist', '.git'].includes(e.name)) walk(p, exts, out); }
    else if (exts.some(x => e.name.endsWith(x))) out.push(p);
  }
  return out;
}
const scopeDirs = ['src', 'api', 'server', 'bin', 'test'].map(d => path.join(root, d));
const files = scopeDirs.flatMap(d => walk(d, ['.js', '.jsx']));
const texts = new Map(files.map(f => [f, fs.readFileSync(f, 'utf8')]));
const rel = f => path.relative(root, f).replaceAll('\\', '/');
const aiFiles = files.filter(f => /utils[\\/](ai|.*logic[\\/]utils)/.test(f) || f.includes(path.join('helpbutton', 'faq', 'AI')));

console.log('=== FUNGSI AI TIDAK PERNAH DIPANGGIL ===');
let deadFn = 0;
const fnRe = /(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(|(?:export\s+)?const\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\([^)]*\)\s*=>/g;
for (const f of aiFiles) {
  const t = texts.get(f) || '';
  let m;
  fnRe.lastIndex = 0;
  while ((m = fnRe.exec(t))) {
    const name = m[1] || m[2];
    if (!name || name.length < 4) continue;
    let calls = 0;
    for (const gt of texts.values()) calls += (gt.match(new RegExp(`\\b${name}\\s*\\(`, 'g')) || []).length;
    let refs = 0;
    for (const gt of texts.values()) refs += (gt.match(new RegExp(`\\b${name}\\b`, 'g')) || []).length;
    if (calls <= 1 && refs <= 1) { console.log(`  ${rel(f)} :: ${name}`); deadFn++; }
  }
}
console.log(`total: ${deadFn}`);

console.log('\n=== EXPORT AI TIDAK DIREKFERENSI FILE LAIN ===');
let deadExp = 0;
const expRe = /export\s+(?:async\s+)?(?:function|const|let|var|class)\s+([A-Za-z_$][\w$]*)|export\s*\{([^}]+)\}/g;
for (const f of aiFiles) {
  const t = texts.get(f) || '';
  let m; const names = [];
  expRe.lastIndex = 0;
  while ((m = expRe.exec(t))) {
    if (m[1]) names.push(m[1]);
    else if (m[2]) m[2].split(',').forEach(s => { const n = s.trim().split(/\s+as\s+/)[0].trim(); if (n) names.push(n); });
  }
  for (const n of names) {
    let refs = 0;
    for (const [g, gt] of texts) if (g !== f && gt.includes(n)) refs++;
    if (refs === 0) { console.log(`  ${rel(f)} :: ${n}`); deadExp++; }
  }
}
console.log(`total: ${deadExp}`);

console.log('\n=== JSON TIDAK DIREKFERENSI ===');
const jsons = walk(path.join(root, 'src'), ['.json']);
let deadJson = 0;
for (const j of jsons) {
  let refs = 0;
  for (const [g, gt] of texts) if (g !== j && gt.includes(path.basename(j))) refs++;
  if (refs === 0) { console.log(`  ${rel(j)}`); deadJson++; }
}
console.log(`total: ${deadJson}`);
console.log('\nSelesai. (Exit code selalu 0 — audit ini informasional.)');
