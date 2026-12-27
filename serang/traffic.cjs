#!/usr/bin/env node
'use strict';

/**
 * traffic.js v3.0.0 — Organic Load Testing Tool
 * Menguji batas concurrent users dengan pola trafik organik.
 *
 * Cepat mulai:
 *   node traffic.js https://example.com
 *   node traffic.js https://example.com -l 10,50,100,200 -d 30s
 *   node traffic.js --interactive
 *   node traffic.js --help
 */

const http     = require('http');
const https    = require('https');
const fs       = require('fs');
const readline = require('readline');
const { URL }  = require('url');

const VERSION = '3.0.0';

// =================== WARNA ===================
let useColor = !process.env.NO_COLOR && process.stdout.isTTY;
const C = new Proxy({}, {
  get(_t, k) {
    if (!useColor) return '';
    return ({
      reset:'\x1b[0m', bold:'\x1b[1m', dim:'\x1b[2m',
      red:'\x1b[31m', green:'\x1b[32m', yellow:'\x1b[33m',
      blue:'\x1b[34m', magenta:'\x1b[35m', cyan:'\x1b[36m',
      gray:'\x1b[90m', brightRed:'\x1b[91m', brightGreen:'\x1b[92m',
      brightYellow:'\x1b[93m', brightCyan:'\x1b[96m',
    })[k] || '';
  }
});

// =================== KONSTANTA ===================
const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0',
  'Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:120.0) Gecko/20100101 Firefox/120.0',
];

const ACCEPT_LANGUAGES = [
  'en-US,en;q=0.9', 'en-GB,en;q=0.9',
  'id-ID,id;q=0.9,en;q=0.8', 'en-US,en;q=0.9,id;q=0.8',
];

const PROFILES = {
  light:  { levels: [5, 10, 20],            durationMs: 15000, thinkMinMs: 800, thinkMaxMs: 2500, sessionMin: 2, sessionMax: 5, restMinMs: 3000, restMaxMs: 8000 },
  normal: { levels: [10, 50, 100],          durationMs: 20000, thinkMinMs: 300, thinkMaxMs: 1500, sessionMin: 3, sessionMax: 8, restMinMs: 2000, restMaxMs: 6000 },
  heavy:  { levels: [50, 100, 200, 500],    durationMs: 30000, thinkMinMs: 200, thinkMaxMs: 1000, sessionMin: 4, sessionMax: 12, restMinMs: 1000, restMaxMs: 4000 },
  stress: { levels: [100, 500, 1000, 2000], durationMs: 20000, thinkMinMs: 100, thinkMaxMs: 500,  sessionMin: 5, sessionMax: 15, restMinMs: 500,  restMaxMs: 2000 },
};

const DEFAULTS = {
  urls: [],
  levels: [10, 50, 100, 200, 500, 1000],
  durationMs: 20000,
  timeoutMs: 10000,
  maxErrorRate: 0.05,
  maxP95Ms: 0,
  rampMs: 0,
  method: 'GET',
  body: null,
  headers: {},
  organic: true,
  thinkMinMs: 300,
  thinkMaxMs: 1500,
  sessionMin: 3,
  sessionMax: 8,
  restMinMs: 2000,
  restMaxMs: 6000,
  showProgress: true,
  showDashboard: true,
  quiet: false,
  jsonOutput: false,
  savePath: null,
  insecure: false,
};

const FILE_KEY_MAP = {
  urls:'urls', targetUrl:'urls', url:'urls',
  levels:'levels',
  duration:'durationMs', durationMs:'durationMs',
  timeout:'timeoutMs', timeoutMs:'timeoutMs',
  errorRate:'maxErrorRate', maxErrorRate:'maxErrorRate',
  maxP95:'maxP95Ms', maxP95Ms:'maxP95Ms',
  ramp:'rampMs', rampMs:'rampMs',
  method:'method', body:'body', headers:'headers',
  insecure:'insecure',
  organic:'organic',
  think:'thinkMs', thinkMs:'thinkMs',
  session:'session', session:'session',
  rest:'restMs', restMs:'restMs',
};

// =================== UTIL ===================
let aborted = false;

function fail(msg) {
  console.error(`${C.red}✖ ${msg}${C.reset}`);
  process.exit(1);
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
const pick  = arr => arr[Math.floor(Math.random() * arr.length)];
const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

function parseDuration(v) {
  if (typeof v === 'number') return v;
  const m = String(v).trim().match(/^(\d+(?:\.\d+)?)(ms|s|m)?$/i);
  if (!m) return NaN;
  const n = Number(m[1]);
  const u = (m[2] || 'ms').toLowerCase();
  return u === 's' ? n * 1000 : u === 'm' ? n * 60000 : n;
}

function parseRange(v) {
  if (typeof v === 'number') return [v, v];
  const parts = String(v).split('-').map(s => parseDuration(s.trim()));
  if (parts.length === 1) return [parts[0], parts[0]];
  return [parts[0], parts[1]];
}

function parseLevels(v) {
  if (Array.isArray(v)) return v.map(Number).filter(n => Number.isFinite(n));
  if (typeof v === 'number') return [v];
  return String(v).split(',').map(s => Number(s.trim())).filter(n => Number.isFinite(n) && n > 0);
}

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const i = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, i)];
}

function ensureProtocol(url) {
  return /^https?:\/\//i.test(url) ? url : 'http://' + url;
}

function fmtMs(ms) {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60000)}m${Math.round((ms % 60000) / 1000)}s`;
}

function stripAnsi(s) { return s.replace(/\x1b\[[0-9;]*m/g, ''); }

function padRight(s, w) {
  const visible = stripAnsi(s).length;
  return s + ' '.repeat(Math.max(0, w - visible));
}

// =================== CLI PARSER ===================
function parseArgs(argv) {
  const a = {
    urls: [], levels: null, duration: null, timeout: null,
    errorRate: null, maxP95: null, ramp: null,
    think: null, session: null, rest: null,
    organic: null, profile: null,
    method: null, body: null, headers: {},
    config: null, save: null, noColor: false,
    quiet: false, json: false, insecure: false,
    noDashboard: false,
    interactive: false, help: false, version: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) fail(`Option ${arg} membutuhkan nilai`);
      return argv[++i];
    };

    switch (arg) {
      case '-h': case '--help':       a.help = true; break;
      case '-v': case '--version':    a.version = true; break;
      case '-i': case '--interactive':a.interactive = true; break;
      case '-u': case '--url':        a.urls.push(next()); break;
      case '-l': case '--levels':     a.levels = next(); break;
      case '-d': case '--duration':   a.duration = next(); break;
      case '-t': case '--timeout':    a.timeout = next(); break;
      case '-e': case '--error-rate': a.errorRate = Number(next()); break;
      case '--max-p95':               a.maxP95 = next(); break;
      case '--ramp':                  a.ramp = next(); break;
      case '--think':                 a.think = next(); break;
      case '--session':               a.session = next(); break;
      case '--rest':                  a.rest = next(); break;
      case '--organic':               a.organic = true; break;
      case '--synthetic':             a.organic = false; break;
      case '--profile':               a.profile = next(); break;
      case '-m': case '--method':     a.method = next().toUpperCase(); break;
      case '-b': case '--body':       a.body = next(); break;
      case '-H': case '--header': {
        const raw = next(), idx = raw.indexOf(':');
        if (idx < 0) fail(`Header tidak valid (format key:value): ${raw}`);
        a.headers[raw.slice(0, idx).trim()] = raw.slice(idx + 1).trim();
        break;
      }
      case '--config':    a.config = next(); break;
      case '--save':      a.save = next(); break;
      case '--no-color':  a.noColor = true; break;
      case '--no-dashboard': a.noDashboard = true; break;
      case '--insecure':  a.insecure = true; break;
      case '-q': case '--quiet': a.quiet = true; break;
      case '--json':      a.json = true; break;
      default:
        if (arg.startsWith('-')) fail(`Option tidak dikenal: ${arg}\nCoba: node traffic.js --help`);
        a.urls.push(arg);
    }
  }
  return a;
}

function printHelp() {
  console.log(`
${C.bold}traffic.js v${VERSION}${C.reset} — Organic Load Testing Tool
Uji batas concurrent users dengan pola trafik yang menyerupai pengguna asli.

${C.bold}USAGE${C.reset}
  node traffic.js [options] [url...]

${C.bold}CONTOH${C.reset}
  ${C.dim}# Cara tercepat${C.reset}
  node traffic.js https://example.com

  ${C.dim}# Profile preset (light/normal/heavy/stress)${C.reset}
  node traffic.js https://example.com --profile heavy

  ${C.dim}# Organic dengan think time & session${C.reset}
  node traffic.js https://example.com --think 500-2000 --session 2-8 --rest 3000-8000

  ${C.dim}# Mode interaktif (dipandu)${C.reset}
  node traffic.js --interactive

  ${C.dim}# Mode synthetic (tekanan konstan, tanpa jeda)${C.reset}
  node traffic.js https://example.com --synthetic

${C.bold}OPTIONS${C.reset}
  ${C.cyan}-u, --url <url>${C.reset}           Target URL (bisa diulang / multi-URL).
  ${C.cyan}-l, --levels <list>${C.reset}       Level concurrency. Default: 10,50,100,200,500,1000
  ${C.cyan}-d, --duration <dur>${C.reset}      Durasi per level. Default: 20s
  ${C.cyan}-t, --timeout <dur>${C.reset}       Timeout per request. Default: 10s
  ${C.cyan}-e, --error-rate <n>${C.reset}      Max error rate 0..1. Default: 0.05
  ${C.cyan}    --max-p95 <dur>${C.reset}       Batas p95 latency.
  ${C.cyan}    --ramp <dur>${C.reset}          Ramp-up per level.
  ${C.cyan}    --profile <name>${C.reset}      Preset: light | normal | heavy | stress
  ${C.cyan}    --think <min-max>${C.reset}     Jeda antar request. Default: 300-1500ms
  ${C.cyan}    --session <min-max>${C.reset}   Jumlah request per sesi. Default: 3-8
  ${C.cyan}    --rest <min-max>${C.reset}      Istirahat antar sesi. Default: 2000-6000ms
  ${C.cyan}    --organic${C.reset}             Aktifkan pola organic (default: aktif)
  ${C.cyan}    --synthetic${C.reset}           Matikan organic — tekanan konstan
  ${C.cyan}-m, --method <M>${C.reset}          HTTP method. Default: GET
  ${C.cyan}-b, --body <json>${C.reset}         Request body.
  ${C.cyan}-H, --header <k:v>${C.reset}        Custom header.
  ${C.cyan}-i, --interactive${C.reset}         Mode interaktif.
  ${C.cyan}    --config <file>${C.reset}       Load config JSON.
  ${C.cyan}    --save <file>${C.reset}         Simpan hasil ke .json / .csv
  ${C.cyan}    --insecure${C.reset}            Izinkan self-signed cert.
  ${C.cyan}    --no-color${C.reset}            Matikan warna.
  ${C.cyan}    --no-dashboard${C.reset}        Matikan live dashboard.
  ${C.cyan}    --json${C.reset}                Output JSON murni.
  ${C.cyan}-q, --quiet${C.reset}               Sembunyikan detail per-level.
  ${C.cyan}-h, --help${C.reset}                Bantuan.
  ${C.cyan}-v, --version${C.reset}             Versi.

${C.bold}KEYBOARD SHORTCUTS${C.reset} (saat test berjalan)
  ${C.cyan}+${C.reset} / ${C.cyan}-${C.reset}      Tambah / kurangi concurrent users (step: 10)
  ${C.cyan}p${C.reset}          Pause / resume
  ${C.cyan}n${C.reset}          Skip ke level berikutnya
  ${C.cyan}q${C.reset}          Stop gracefully
  ${C.cyan}Ctrl+C${C.reset}     Force exit (tekan 2x)

${C.bold}ORGANIC TRAFFIC — APA YANG DILAKUKAN?${C.reset}
  ✓ Random User-Agent per user (Chrome/Firefox/Safari/mobile)
  ✓ Random Accept-Language
  ✓ Think time antar request (user membaca halaman)
  ✓ Session-based: user buka N halaman lalu istirahat
  ✓ Referer header pada request lanjutan
  ✓ Sec-Fetch-* headers (browser modern)
  ✓ Jitter start time (user tidak datang serentak)
`);
}

// =================== CONFIG LOADER ===================
function loadConfigFile(p) {
  if (!fs.existsSync(p)) fail(`Config file tidak ditemukan: ${p}`);
  let obj;
  try { obj = JSON.parse(fs.readFileSync(p, 'utf8')); }
  catch (e) { fail(`Config file bukan JSON valid: ${e.message}`); }

  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    const mapped = FILE_KEY_MAP[k];
    if (mapped) {
      // Handle thinkMs / restMs specially
      if (mapped === 'thinkMs') {
        const [min, max] = Array.isArray(v) ? v : parseRange(v);
        out.thinkMinMs = min; out.thinkMaxMs = max;
      } else if (mapped === 'restMs') {
        const [min, max] = Array.isArray(v) ? v : parseRange(v);
        out.restMinMs = min; out.restMaxMs = max;
      } else if (mapped === 'session') {
        const [min, max] = Array.isArray(v) ? v : parseRange(v);
        out.sessionMin = min; out.sessionMax = max;
      } else {
        out[mapped] = v;
      }
    }
  }
  return out;
}

function buildConfig(args) {
  const cfg = { ...DEFAULTS, headers: {} };

  // 0. Profile preset
  if (args.profile) {
    const p = PROFILES[args.profile];
    if (!p) fail(`Profile tidak dikenal: ${args.profile} (pilih: light, normal, heavy, stress)`);
    Object.assign(cfg, p);
  }

  // 1. Config file
  if (args.config) Object.assign(cfg, loadConfigFile(args.config));

  // 2. Env vars
  if (process.env.TARGET_URL)     cfg.urls = [process.env.TARGET_URL];
  if (process.env.LEVELS)         cfg.levels = parseLevels(process.env.LEVELS);
  if (process.env.DURATION)       cfg.durationMs = parseDuration(process.env.DURATION);
  if (process.env.TIMEOUT)        cfg.timeoutMs = parseDuration(process.env.TIMEOUT);
  if (process.env.MAX_ERROR_RATE) cfg.maxErrorRate = Number(process.env.MAX_ERROR_RATE);
  if (process.env.METHOD)         cfg.method = process.env.METHOD.toUpperCase();
  if (process.env.BODY)           cfg.body = process.env.BODY;

  // 3. CLI (highest priority)
  if (args.urls.length) cfg.urls = args.urls;
  if (args.levels)      cfg.levels = parseLevels(args.levels);
  if (args.duration)    cfg.durationMs = parseDuration(args.duration);
  if (args.timeout)     cfg.timeoutMs = parseDuration(args.timeout);
  if (args.errorRate !== null) cfg.maxErrorRate = args.errorRate;
  if (args.maxP95 !== null)    cfg.maxP95Ms = parseDuration(args.maxP95);
  if (args.ramp !== null)      cfg.rampMs = parseDuration(args.ramp);
  if (args.think !== null)   { const [mn, mx] = parseRange(args.think);   cfg.thinkMinMs = mn; cfg.thinkMaxMs = mx; }
  if (args.session !== null) { const [mn, mx] = parseRange(args.session); cfg.sessionMin = mn; cfg.sessionMax = mx; }
  if (args.rest !== null)    { const [mn, mx] = parseRange(args.rest);    cfg.restMinMs = mn; cfg.restMaxMs = mx; }
  if (args.organic !== null)   cfg.organic = args.organic;
  if (args.method)      cfg.method = args.method;
  if (args.body)        cfg.body = args.body;
  if (Object.keys(args.headers).length) Object.assign(cfg.headers, args.headers);
  if (args.save)        cfg.savePath = args.save;
  if (args.insecure)    cfg.insecure = true;
  if (args.noColor)     useColor = false;
  if (args.quiet)       cfg.quiet = true;
  if (args.noDashboard) cfg.showDashboard = false;
  if (args.json)        { cfg.jsonOutput = true; cfg.quiet = true; cfg.showProgress = false; cfg.showDashboard = false; }

  cfg.urls = (cfg.urls || []).map(ensureProtocol);

  cfg.headers = {
    'User-Agent': `traffic.js/${VERSION}`,
    'Accept': '*/*',
    ...(cfg.body ? { 'Content-Type': 'application/json' } : {}),
    ...cfg.headers,
  };

  return cfg;
}

function validateConfig(cfg) {
  if (!cfg.urls.length) {
    fail(`URL target wajib diisi.\n   Contoh: node traffic.js https://example.com\n   Atau : node traffic.js --interactive`);
  }
  if (!cfg.levels.length) fail('Levels tidak boleh kosong');
  if (!(cfg.durationMs > 0)) fail(`duration tidak valid (${cfg.durationMs})`);
  if (!(cfg.timeoutMs > 0))  fail(`timeout tidak valid (${cfg.timeoutMs})`);
  if (!(cfg.maxErrorRate >= 0 && cfg.maxErrorRate <= 1)) fail('error-rate harus 0..1');
  if (cfg.maxP95Ms < 0) fail('max-p95 harus >= 0');
  if (cfg.rampMs < 0)   fail('ramp harus >= 0');
  if (cfg.thinkMinMs < 0 || cfg.thinkMaxMs < cfg.thinkMinMs) fail('think range tidak valid');
  if (cfg.sessionMin < 1 || cfg.sessionMax < cfg.sessionMin) fail('session range tidak valid');
  if (cfg.restMinMs < 0 || cfg.restMaxMs < cfg.restMinMs) fail('rest range tidak valid');

  for (const u of cfg.urls) {
    try { new URL(u); } catch { fail(`URL tidak valid: ${u}`); }
  }
  for (const l of cfg.levels) {
    if (!Number.isInteger(l) || l <= 0) fail(`Level tidak valid: ${l}`);
  }
}

// =================== INTERACTIVE ===================
async function interactivePrompt() {
  if (!process.stdin.isTTY) fail('Mode interaktif butuh terminal (TTY).');

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const ask = (q, def) => new Promise(res =>
    rl.question(`${q} ${C.gray}[${def}]${C.reset}: `, ans => res(ans.trim() || def))
  );

  console.log(`\n${C.bold}${C.cyan}╭──────────────────────────────────────────────╮${C.reset}`);
  console.log(`${C.bold}${C.cyan}│${C.reset}  🎯  ${C.bold}traffic.js${C.reset} ${C.dim}v${VERSION}${C.reset} — Mode Interaktif     ${C.bold}${C.cyan}│${C.reset}`);
  console.log(`${C.bold}${C.cyan}╰──────────────────────────────────────────────╯${C.reset}`);
  console.log(`${C.dim}Tekan ENTER untuk memakai nilai default${C.reset}\n`);

  console.log(`${C.bold}Pilih profile:${C.reset}`);
  console.log(`  ${C.green}1${C.reset}) ${C.cyan}Light${C.reset}    — 5–20 users, sangat ramah`);
  console.log(`  ${C.green}2${C.reset}) ${C.cyan}Normal${C.reset}   — 10–100 users, seimbang`);
  console.log(`  ${C.green}3${C.reset}) ${C.cyan}Heavy${C.reset}    — 50–500 users, berat`);
  console.log(`  ${C.green}4${C.reset}) ${C.cyan}Stress${C.reset}   — 100–2000 users, maksimal`);
  console.log(`  ${C.green}5${C.reset}) ${C.cyan}Custom${C.reset}   — atur semuanya sendiri\n`);

  const pc = await ask('Profile', '2');
  const profileMap = { 1:'light', 2:'normal', 3:'heavy', 4:'stress', 5:'custom' };
  const profileName = profileMap[pc] || 'normal';

  let cfg = { ...DEFAULTS, headers: {} };
  if (profileName !== 'custom') Object.assign(cfg, PROFILES[profileName]);

  console.log(`\n${C.bold}🌐 Target${C.reset}`);
  const url = await ask('URL target', 'http://localhost:3000');
  cfg.urls = [ensureProtocol(url)];

  console.log(`\n${C.bold}⚙️  Beban${C.reset}`);
  const levels = await ask(`Levels (pisah koma)`, cfg.levels.join(','));
  cfg.levels = parseLevels(levels);
  const dur = await ask('Durasi per level', fmtMs(cfg.durationMs));
  cfg.durationMs = parseDuration(dur);
  const tout = await ask('Timeout per request', fmtMs(cfg.timeoutMs));
  cfg.timeoutMs = parseDuration(tout);
  const errRate = await ask('Max error rate (0..1)', String(cfg.maxErrorRate));
  cfg.maxErrorRate = Number(errRate);
  const ramp = await ask('Ramp-up per level (0s=off)', '0s');
  cfg.rampMs = parseDuration(ramp);

  console.log(`\n${C.bold}🌿 Organic Traffic${C.reset}`);
  const org = await ask('Aktifkan pola organic? (y/n)', 'y');
  cfg.organic = org.toLowerCase().startsWith('y');

  if (cfg.organic) {
    const think = await ask('Think time min-max', `${cfg.thinkMinMs}-${cfg.thinkMaxMs}`);
    const [tmin, tmax] = parseRange(think);
    cfg.thinkMinMs = tmin; cfg.thinkMaxMs = tmax;

    const sess = await ask('Session size min-max (req)', `${cfg.sessionMin}-${cfg.sessionMax}`);
    const [smin, smax] = parseRange(sess);
    cfg.sessionMin = smin; cfg.sessionMax = smax;

    const rest = await ask('Rest antar sesi min-max', `${cfg.restMinMs}-${cfg.restMaxMs}`);
    const [rmin, rmax] = parseRange(rest);
    cfg.restMinMs = rmin; cfg.restMaxMs = rmax;
  }

  console.log(`\n${C.bold}🔧 HTTP${C.reset}`);
  const method = await ask('HTTP method', 'GET');
  cfg.method = method.toUpperCase();

  rl.close();

  cfg.headers = {
    'User-Agent': `traffic.js/${VERSION}`,
    'Accept': '*/*',
    ...(cfg.body ? { 'Content-Type': 'application/json' } : {}),
  };

  return cfg;
}

// =================== ORGANIC REQUEST ENGINE ===================
function buildOrganicHeaders(ua, lang, customHeaders, referer) {
  const h = {
    'User-Agent': ua,
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
    'Accept-Language': lang,
    'Accept-Encoding': 'gzip, deflate, br',
    'Connection': 'keep-alive',
    'Upgrade-Insecure-Requests': '1',
    'Sec-Fetch-Dest': 'document',
    'Sec-Fetch-Mode': 'navigate',
    'Sec-Fetch-Site': Math.random() > 0.5 ? 'none' : 'same-origin',
    'Sec-Fetch-User': '?1',
  };
  if (referer) h['Referer'] = referer;
  if (Math.random() > 0.8) h['DNT'] = '1';
  if (Math.random() > 0.85) h['Cache-Control'] = 'no-cache';
  return { ...h, ...customHeaders };
}

function makeRequest(urlStr, cfg, headers) {
  return new Promise(resolve => {
    let parsed;
    try { parsed = new URL(urlStr); }
    catch { return resolve({ ok: false, status: 'BAD_URL', duration: 0 }); }

    const lib = parsed.protocol === 'https:' ? https : http;
    const start = Date.now();

    const opts = {
      hostname: parsed.hostname,
      port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
      path: parsed.pathname + parsed.search,
      method: cfg.method,
      headers: headers || cfg.headers,
      timeout: cfg.timeoutMs,
    };
    if (cfg.insecure && parsed.protocol === 'https:') opts.rejectUnauthorized = false;

    const req = lib.request(opts, res => {
      res.resume();
      res.on('end', () => resolve({
        ok: res.statusCode >= 200 && res.statusCode < 400,
        status: res.statusCode,
        duration: Date.now() - start,
      }));
    });

    req.on('timeout', () => {
      req.destroy();
      resolve({ ok: false, status: 'TIMEOUT', duration: Date.now() - start });
    });
    req.on('error', err => {
      resolve({ ok: false, status: err.code || 'ERR', duration: Date.now() - start });
    });

    if (cfg.body) req.write(cfg.body);
    req.end();
  });
}

// =================== DASHBOARD ===================
class Dashboard {
  constructor(cfg) {
    this.cfg = cfg;
    this.enabled = process.stdout.isTTY && !cfg.quiet && !cfg.jsonOutput && cfg.showDashboard;
    this.lines = 0;
  }
  clear() {
    if (!this.enabled || this.lines === 0) return;
    process.stdout.write(`\x1b[${this.lines}A`);
    process.stdout.write('\x1b[J');
    this.lines = 0;
  }
  render(state) {
    if (!this.enabled) return;
    const W = 64;
    const innerW = W - 4;
    const row = (content) => `│ ${padRight(content, innerW)} │`;

    const lines = [];

    // Top border with title
    const title = `🚀 traffic.js v${VERSION} ─ Level ${state.level} users`;
    const titleVis = stripAnsi(title).length;
    lines.push(`╭─ ${title} ${'─'.repeat(Math.max(0, W - titleVis - 5))}╮`);

    // Progress bar
    const barW = innerW - 10;
    const filled = Math.floor((state.pct / 100) * barW);
    const bar = `${C.brightGreen}${'█'.repeat(filled)}${C.gray}${'░'.repeat(barW - filled)}${C.reset}`;
    lines.push(row(`${bar}  ${C.bold}${state.pct.toFixed(0).padStart(3)}%${C.reset}`));

    // Time
    lines.push(row(`${C.dim}${fmtMs(state.elapsed)} / ${fmtMs(state.durationMs)}${C.reset}`));

    lines.push(row(''));

    // Metrics
    lines.push(row(
      `Req ${C.cyan}${String(state.total).padStart(6)}${C.reset}   ` +
      `OK ${C.green}${String(state.success).padStart(6)}${C.reset}   ` +
      `Fail ${C.red}${String(state.failed).padStart(5)}${C.reset}   ` +
      `Err ${(state.errorRate * 100).toFixed(2)}%`
    ));

    lines.push(row(
      `RPS ${C.yellow}${state.rps.toFixed(1).padStart(7)}${C.reset}   ` +
      `Avg ${String(state.avg).padStart(4)}ms   ` +
      `p95 ${String(state.p95).padStart(4)}ms   ` +
      `p99 ${String(state.p99).padStart(4)}ms`
    ));

    lines.push(row(''));

    // Users + status
    const status = state.paused
      ? `${C.brightYellow}⏸  PAUSED${C.reset}`
      : `${C.brightGreen}▶  running${C.reset}`;
    lines.push(row(
      `Users ${C.cyan}${state.activeUsers}${C.reset}   ` +
      `Sessions ${C.magenta}${state.sessions}${C.reset}   ` +
      `${status}`
    ));

    lines.push(row(''));

    // Shortcuts
    lines.push(row(`${C.dim}[p]ause  [+/-] users  [n]ext  [q]uit${C.reset}`));

    // Bottom border
    lines.push(`╰${'─'.repeat(W - 2)}╯`);

    // Render
    if (this.lines > 0) {
      process.stdout.write(`\x1b[${this.lines}A`);
    }
    for (const line of lines) {
      process.stdout.write('\x1b[2K' + line + '\n');
    }
    this.lines = lines.length;
  }
}

// =================== KEYBOARD CONTROLS ===================
function setupKeyboard(control) {
  if (!process.stdin.isTTY) return () => {};

  try {
    process.stdin.setRawMode(true);
  } catch (e) { return () => {}; }
  process.stdin.resume();
  process.stdin.setEncoding('utf8');

  const handler = (key) => {
    if (key === '\u0003') { // Ctrl+C
      if (control.stopped) {
        console.log(`\n${C.red}⛔ Force exit${C.reset}`);
        process.exit(130);
      }
      control.stopped = true;
      return;
    }
    switch (key) {
      case 'p': case 'P': case ' ':
        control.paused = !control.paused;
        break;
      case '+': case '=':
        control.targetUsers = Math.min(control.maxUsers, control.targetUsers + control.step);
        break;
      case '-': case '_':
        control.targetUsers = Math.max(1, control.targetUsers - control.step);
        break;
      case 'n': case 'N':
        control.skipLevel = true;
        break;
      case 'q': case 'Q':
        control.stopped = true;
        break;
    }
  };

  process.stdin.on('data', handler);
  return () => {
    process.stdin.removeListener('data', handler);
    try { process.stdin.setRawMode(false); } catch (e) {}
    process.stdin.pause();
  };
}

// =================== USER LOOP ===================
async function organicUserLoop(cfg, stats, control, deadline, slot, getTargetUsers) {
  const ua = pick(USER_AGENTS);
  const lang = pick(ACCEPT_LANGUAGES);
  let lastUrl = null;

  const isDone = () =>
    control.stopped || aborted || Date.now() >= deadline || slot >= getTargetUsers();

  const waitPause = async () => {
    while (control.paused && !control.stopped && !aborted && Date.now() < deadline) {
      await sleep(150);
    }
  };

  const doOne = async () => {
    const url = pick(cfg.urls);
    const headers = cfg.organic
      ? buildOrganicHeaders(ua, lang, cfg.headers, lastUrl)
      : cfg.headers;
    const r = await makeRequest(url, cfg, headers);
    lastUrl = url;
    stats.total++;
    stats.durations.push(r.duration);
    if (r.ok) stats.success++;
    else {
      stats.failed++;
      stats.errors[r.status] = (stats.errors[r.status] || 0) + 1;
    }
  };

  while (!isDone()) {
    await waitPause();
    if (isDone()) return;

    if (!cfg.organic) {
      await doOne();
      continue;
    }

    // Session-based browsing
    const sessionSize = randInt(cfg.sessionMin, cfg.sessionMax);
    stats.sessions++;

    for (let i = 0; i < sessionSize; i++) {
      if (isDone()) return;
      await waitPause();
      if (isDone()) return;

      await doOne();

      // Think time between requests in a session
      if (i < sessionSize - 1) {
        await sleep(randInt(cfg.thinkMinMs, cfg.thinkMaxMs));
      }
    }

    // Rest between sessions
    if (!isDone()) {
      await sleep(randInt(cfg.restMinMs, cfg.restMaxMs));
    }
  }
}

// =================== LEVEL RUNNER ===================
async function runLevel(level, cfg, control, dashboard) {
  const start = Date.now();
  const deadline = start + cfg.durationMs;
  const stats = {
    total: 0, success: 0, failed: 0,
    durations: [], errors: {}, sessions: 0,
  };

  control.targetUsers = level;
  control.maxUsers = Math.max(level * 3, 100);
  control.step = Math.max(1, Math.round(level / 10));
  control.paused = false;
  control.skipLevel = false;

  const workers = new Map();
  const usedSlots = new Set();

  function acquireSlot() {
    let s = 0;
    while (usedSlots.has(s)) s++;
    usedSlots.add(s);
    return s;
  }
  function releaseSlot(s) { usedSlots.delete(s); }

  function spawnWorker() {
    const slot = acquireSlot();
    if (slot >= control.targetUsers) {
      releaseSlot(slot);
      return false;
    }
    const promise = organicUserLoop(cfg, stats, control, deadline, slot, () => control.targetUsers)
      .catch(err => { /* silence worker errors */ })
      .finally(() => {
        releaseSlot(slot);
        workers.delete(promise);
      });
    workers.set(slot, promise);
    return true;
  }

  // Initial spawn with jitter — user tidak datang serentak
  for (let i = 0; i < level; i++) {
    const jitter = cfg.rampMs > 0
      ? (cfg.rampMs * i / level)
      : Math.random() * Math.min(1000, cfg.durationMs / 5);
    setTimeout(() => {
      if (!control.stopped && !aborted && !control.skipLevel && Date.now() < deadline) {
        spawnWorker();
      }
    }, jitter);
  }

  // Monitor: add workers when targetUsers increases
  const monitor = setInterval(() => {
    if (control.stopped || aborted || control.skipLevel || Date.now() >= deadline) {
      clearInterval(monitor);
      return;
    }
    let spawned = 0;
    while (spawned < 10) {
      if (!spawnWorker()) break;
      spawned++;
    }
  }, 200);

  // Dashboard refresh
  let dashTimer = null;
  if (dashboard.enabled) {
    dashTimer = setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.min(100, (elapsed / cfg.durationMs) * 100);
      const sorted = stats.durations.slice().sort((a, b) => a - b);
      const errorRate = stats.total ? stats.failed / stats.total : 0;
      const rps = elapsed > 0 ? stats.total / (elapsed / 1000) : 0;
      dashboard.render({
        level,
        elapsed,
        durationMs: cfg.durationMs,
        pct,
        total: stats.total,
        success: stats.success,
        failed: stats.failed,
        errorRate,
        rps,
        avg: stats.total ? Math.round(stats.durations.reduce((a, b) => a + b, 0) / stats.total) : 0,
        p50: percentile(sorted, 50),
        p95: percentile(sorted, 95),
        p99: percentile(sorted, 99),
        activeUsers: control.targetUsers,
        paused: control.paused,
        sessions: stats.sessions,
      });
    }, 250);
  }

  // Wait until deadline / stopped / skip
  while (!control.stopped && !aborted && !control.skipLevel && Date.now() < deadline) {
    await sleep(100);
  }

  clearInterval(monitor);
  if (dashTimer) clearInterval(dashTimer);

  // Give workers time to finish in-flight requests
  const finish = Promise.allSettled([...workers.values()]);
  await Promise.race([finish, sleep(3000)]);

  dashboard.clear();

  const sorted = stats.durations.slice().sort((a, b) => a - b);
  const elapsed = Math.min(cfg.durationMs, Date.now() - start);
  const errorRate = stats.total ? stats.failed / stats.total : 1;
  const rps = elapsed > 0 ? stats.total / (elapsed / 1000) : 0;

  const result = {
    level,
    total: stats.total,
    success: stats.success,
    failed: stats.failed,
    errorRate,
    errors: stats.errors,
    rps,
    avg: stats.total ? Math.round(stats.durations.reduce((a, b) => a + b, 0) / stats.total) : 0,
    p50: percentile(sorted, 50),
    p95: percentile(sorted, 95),
    p99: percentile(sorted, 99),
    min: sorted[0] || 0,
    max: sorted[sorted.length - 1] || 0,
    sessions: stats.sessions,
    durationMs: elapsed,
  };

  result.passed =
    stats.total > 0 &&
    errorRate <= cfg.maxErrorRate &&
    (cfg.maxP95Ms === 0 || result.p95 <= cfg.maxP95Ms);

  control.skipLevel = false;

  return result;
}

// =================== REPORT ===================
function printResult(r) {
  const badge = r.passed
    ? `${C.brightGreen}✅ LULUS${C.reset}`
    : `${C.red}❌ GAGAL${C.reset}`;

  console.log(`   Total    : ${r.total}  (${C.green}OK ${r.success}${C.reset} | ${C.red}Fail ${r.failed}${C.reset} | Err ${(r.errorRate * 100).toFixed(2)}%)`);
  console.log(`   Latency  : avg ${r.avg}ms | p50 ${r.p50}ms | p95 ${r.p95}ms | p99 ${r.p99}ms | max ${r.max}ms`);
  console.log(`   RPS      : ${r.rps.toFixed(1)} req/s`);
  console.log(`   Sessions : ${r.sessions}`);
  if (Object.keys(r.errors).length) {
    console.log(`   Errors   :`, r.errors);
  }
  console.log(`   Status   : ${badge}`);
}

function printSummary(results) {
  console.log(`\n${C.bold}📋 RINGKASAN${C.reset}`);
  console.table(results.map(r => ({
    Users:    r.level,
    Total:    r.total,
    OK:       r.success,
    Fail:     r.failed,
    'Err%':   (r.errorRate * 100).toFixed(2) + '%',
    RPS:      r.rps.toFixed(1),
    Avg:      r.avg + 'ms',
    p95:      r.p95 + 'ms',
    p99:      r.p99 + 'ms',
    Sessions: r.sessions,
    Status:   r.passed ? '✅' : '❌',
  })));

  const passed = results.filter(r => r.passed).map(r => r.level);
  const failed = results.filter(r => !r.passed).map(r => r.level);

  console.log(`\n${C.bold}🎯 KESIMPULAN${C.reset}`);
  if (passed.length) {
    console.log(`   Batas lulus         : ${C.brightGreen}${Math.max(...passed)} concurrent users${C.reset}`);
  }
  if (failed.length) {
    console.log(`   Level pertama gagal : ${C.red}${Math.min(...failed)} concurrent users${C.reset}`);
  }
  if (!passed.length) {
    console.log(`   ${C.yellow}⚠️  Semua level gagal — periksa server hidup & URL benar${C.reset}`);
  } else if (!failed.length) {
    console.log(`   ${C.yellow}⚠️  Semua level lulus — naikkan '--levels' untuk temukan batas sebenarnya${C.reset}`);
  } else {
    console.log(`   ${C.cyan}💡 Kapasitas aman antara ${Math.max(...passed)} – ${Math.min(...failed)} users${C.reset}`);
  }
}

function saveReport(results, filePath) {
  const ext = (filePath.split('.').pop() || '').toLowerCase();
  if (ext === 'csv') {
    const cols = ['level','total','success','failed','errorRate','rps','avg','p50','p95','p99','min','max','sessions','passed'];
    const lines = [cols.join(',')];
    for (const r of results) lines.push(cols.map(c => r[c]).join(','));
    fs.writeFileSync(filePath, lines.join('\n'));
  } else {
    fs.writeFileSync(filePath, JSON.stringify(results, null, 2));
  }
  console.log(`\n💾 Laporan tersimpan: ${C.cyan}${filePath}${C.reset}`);
}

// =================== MAIN ===================
async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.help)    { printHelp(); return; }
  if (args.version) { console.log(`traffic.js v${VERSION}`); return; }

  process.on('SIGINT', () => {
    if (aborted) {
      console.log(`\n${C.red}⛔ Force exit${C.reset}`);
      process.exit(130);
    }
    aborted = true;
    console.log(`\n${C.yellow}⚠️  Interrupted — menyelesaikan request berjalan... (Ctrl+C lagi untuk force)${C.reset}`);
  });

  let cfg;
  if (args.interactive) {
    cfg = await interactivePrompt();
  } else {
    cfg = buildConfig(args);
  }

  validateConfig(cfg);

  // Startup banner
  if (!cfg.quiet) {
    const W = 64;
    console.log('');
    console.log(`${C.cyan}╭${'─'.repeat(W-2)}╮${C.reset}`);
    console.log(`${C.cyan}│${C.reset}  ${C.bold}🚀 traffic.js${C.reset} ${C.dim}v${VERSION}${C.reset}${' '.repeat(W - 30)}${C.cyan}│${C.reset}`);
    console.log(`${C.cyan}│${C.reset}  ${C.dim}Organic Load Testing Tool${C.reset}${' '.repeat(W - 30)}${C.cyan}│${C.reset}`);
    console.log(`${C.cyan}╰${'─'.repeat(W-2)}╯${C.reset}`);
    console.log('');
    console.log(`  ${C.bold}Target${C.reset}          : ${C.cyan}${cfg.urls.join(', ')}${C.reset}`);
    console.log(`  ${C.bold}Levels${C.reset}          : ${cfg.levels.join(' → ')} users`);
    console.log(`  ${C.bold}Durasi / level${C.reset}  : ${fmtMs(cfg.durationMs)}`);
    console.log(`  ${C.bold}Timeout/request${C.reset} : ${fmtMs(cfg.timeoutMs)}`);
    console.log(`  ${C.bold}Method${C.reset}          : ${cfg.method}${cfg.body ? ' (body set)' : ''}`);
    console.log(`  ${C.bold}Max error rate${C.reset}  : ${(cfg.maxErrorRate * 100).toFixed(2)}%`);
    if (cfg.maxP95Ms) console.log(`  ${C.bold}Max p95${C.reset}         : ${fmtMs(cfg.maxP95Ms)}`);
    if (cfg.rampMs)   console.log(`  ${C.bold}Ramp-up${C.reset}         : ${fmtMs(cfg.rampMs)} per level`);
    console.log(`  ${C.bold}Mode${C.reset}            : ${cfg.organic ? `${C.green}🌿 organic${C.reset}` : `${C.yellow}⚡ synthetic${C.reset}`}`);
    if (cfg.organic) {
      console.log(`  ${C.bold}Think time${C.reset}      : ${cfg.thinkMinMs}-${cfg.thinkMaxMs}ms`);
      console.log(`  ${C.bold}Session${C.reset}         : ${cfg.sessionMin}-${cfg.sessionMax} req/sesi`);
      console.log(`  ${C.bold}Rest${C.reset}            : ${cfg.restMinMs}-${cfg.restMaxMs}ms antar sesi`);
    }
    console.log('');
  }

  // Keyboard controls
  const control = {
    stopped: false, paused: false, skipLevel: false,
    targetUsers: 0, maxUsers: 100, step: 10,
  };
  const cleanupKeyboard = setupKeyboard(control);

  const dashboard = new Dashboard(cfg);
  const results = [];

  for (const level of cfg.levels) {
    if (aborted || control.stopped) break;

    if (!cfg.quiet && !cfg.showDashboard && !cfg.jsonOutput) {
      console.log(`\n${C.bold}▶ Level ${level} concurrent users${C.reset}`);
      if (level > 5000) {
        console.log(`${C.yellow}  ⚠️  Level sangat tinggi — periksa 'ulimit -n'${C.reset}`);
      }
    }

    const r = await runLevel(level, cfg, control, dashboard);
    results.push(r);

    if (!cfg.quiet && !cfg.jsonOutput) {
      if (!cfg.showDashboard) console.log(`\n${C.bold}▶ Level ${level} concurrent users${C.reset}`);
      printResult(r);
    }
  }

  cleanupKeyboard();

  if (cfg.savePath) saveReport(results, cfg.savePath);

  if (cfg.jsonOutput) {
    process.stdout.write(JSON.stringify(results, null, 2) + '\n');
  } else if (!cfg.quiet) {
    printSummary(results);
  }
}

main().catch(err => {
  console.error(`${C.red}Fatal:${C.reset}`, err);
  process.exit(1);
});