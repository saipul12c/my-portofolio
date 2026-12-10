// Konversi satuan deterministik: suhu, panjang, massa, waktu, volume, data, dan mata uang.
// Setiap unit dicocokkan sebagai kata utuh (word-boundary) agar "10 km" tidak
// terbaca sebagai "10 k" (Kelvin) — bug lama pada versi awal modul ini.

const ID_NUMBER_RE = /^-?\d{1,3}(?:\.\d{3})+(?:,\d+)?$/;

function parseNumber(s) {
  if (typeof s !== 'string') return Number(s);
  let t = s.replace(/\s+/g, '');
  if (ID_NUMBER_RE.test(t)) {
    // Format Indonesia: titik = ribuan, koma = desimal (1.250,5 → 1250.5)
    t = t.replace(/\./g, '').replace(',', '.');
  } else if (t.includes(',') && t.includes('.')) {
    // Format Inggris: 1,250.5 → 1250.5
    t = t.replace(/,/g, '');
  } else {
    t = t.replace(',', '.');
  }
  const n = parseFloat(t);
  return Number.isNaN(n) ? null : n;
}

// peta unit → faktor ke satuan dasar per kategori
const LENGTH = {
  mm: { base: 'm', factor: 0.001, label: 'mm' },
  cm: { base: 'm', factor: 0.01, label: 'cm' },
  m: { base: 'm', factor: 1, label: 'm', aliases: ['meter', 'meters'] },
  km: { base: 'm', factor: 1000, label: 'km', aliases: ['kilometer', 'kilometers'] },
  inch: { base: 'm', factor: 0.0254, label: 'inci', aliases: ['inci', 'in'] },
  ft: { base: 'm', factor: 0.3048, label: 'kaki', aliases: ['kaki', 'feet', 'foot'] },
  yd: { base: 'm', factor: 0.9144, label: 'yard', aliases: ['yard', 'yards'] },
  mile: { base: 'm', factor: 1609.344, label: 'mil', aliases: ['mil', 'miles'] }
};

const MASS = {
  mg: { base: 'g', factor: 0.001, label: 'mg' },
  g: { base: 'g', factor: 1, label: 'gram', aliases: ['gram', 'grams'] },
  kg: { base: 'g', factor: 1000, label: 'kg', aliases: ['kilogram', 'kilograms'] },
  ton: { base: 'g', factor: 1e6, label: 'ton', aliases: ['tons', 'tonnes'] },
  oz: { base: 'g', factor: 28.349523125, label: 'oz', aliases: ['ons'] },
  lb: { base: 'g', factor: 453.59237, label: 'pon', aliases: ['pon', 'lbs', 'pound', 'pounds'] }
};

const TIME = {
  ms: { base: 's', factor: 0.001, label: 'ms' },
  s: { base: 's', factor: 1, label: 'detik', aliases: ['detik', 'second', 'seconds', 'sec'] },
  menit: { base: 's', factor: 60, label: 'menit', aliases: ['minute', 'minutes', 'min'] },
  jam: { base: 's', factor: 3600, label: 'jam', aliases: ['hour', 'hours', 'hr'] },
  hari: { base: 's', factor: 86400, label: 'hari', aliases: ['day', 'days'] }
};

const VOLUME = {
  ml: { base: 'l', factor: 0.001, label: 'ml', aliases: ['mililiter', 'milliliter', 'milliliters'] },
  l: { base: 'l', factor: 1, label: 'liter', aliases: ['liter', 'liters', 'litre', 'litres'] },
  galon: { base: 'l', factor: 3.785411784, label: 'galon', aliases: ['gallon', 'gallons', 'gal'] }
};

const DATA = {
  kb: { base: 'b', factor: 1024, label: 'KB' },
  mb: { base: 'b', factor: 1024 ** 2, label: 'MB' },
  gb: { base: 'b', factor: 1024 ** 3, label: 'GB' },
  tb: { base: 'b', factor: 1024 ** 4, label: 'TB' }
};

const CATEGORIES = [
  { name: 'panjang', icon: '📐', units: LENGTH },
  { name: 'massa', icon: '⚖️', units: MASS },
  { name: 'waktu', icon: '⏱️', units: TIME },
  { name: 'volume', icon: '🧪', units: VOLUME },
  { name: 'data (biner)', icon: '💾', units: DATA }
];

function unitAliases(units) {
  const map = new Map();
  for (const [key, def] of Object.entries(units)) {
    map.set(key, key);
    (def.aliases || []).forEach(a => map.set(a, key));
  }
  return map;
}

function escRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formatNum(n) {
  if (!Number.isFinite(n)) return String(n);
  const rounded = Math.abs(n) >= 100 ? Math.round(n * 100) / 100 : Math.round(n * 1e6) / 1e6;
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 6 }).format(rounded);
}

function tryLinearConversion(q, category) {
  const aliasToKey = unitAliases(category.units);
  const alternatives = [...aliasToKey.keys()].sort((a, b) => b.length - a.length).map(escRe).join('|');
  const pattern = new RegExp(`(-?\\d+(?:[.,]\\d+)?)\\s*(${alternatives})(?![a-z])`, 'i');
  const match = q.match(pattern);
  if (!match) return null;

  const value = parseNumber(match[1]);
  if (value === null) return null;
  const fromKey = aliasToKey.get(match[2].toLowerCase());
  const fromDef = category.units[fromKey];
  const baseValue = value * fromDef.factor;

  // Satuan tujuan eksplisit: "ke meter", "to km", "in liters"
  const rest = q.slice(match.index + match[0].length);
  const targetMatch = rest.match(new RegExp(`^[^a-z0-9]{0,3}(?:ke|to|in)\\s+(${alternatives})(?![a-z])`, 'i'));
  if (targetMatch) {
    const toKey = aliasToKey.get(targetMatch[1].toLowerCase());
    if (toKey && category.units[toKey]) {
      const converted = baseValue / category.units[toKey].factor;
      return `${category.icon} Konversi ${category.name}: **${formatNum(value)} ${fromDef.label}** → **${formatNum(converted)} ${category.units[toKey].label}**`;
    }
  }

  const parts = Object.values(category.units)
    .filter((def) => !def.aliases || def.label.length <= 4)
    .map((def) => `**${formatNum(baseValue / def.factor)}${def.label}**`);
  return `${category.icon} Konversi ${category.name}: **${formatNum(value)} ${fromDef.label}** → ${parts.join(', ')}`;
}

const TEMP_UNIT_RE = /(°\s*(?:c|f|k|r)|celsius|celcius|fahrenheit|kelvin|rankine|(?<![a-z])(?:c|f|k|r)(?![a-z]))/i;

export function handleConversion(query = '') {
  if (!query || typeof query !== 'string') return null;
  const q = query.trim();

  // 1. Kategori linear (panjang/massa/waktu/volume/data) DULU, agar "10 km"
  //    tidak tertelan pola suhu satu huruf.
  const hasConversionIntent = /\b(konversi|convert|ubah|berapa)\b/i.test(q) || /(?:^|\s)-?\d+(?:[.,]\d+)?\s*(km|cm|mm|meter|mil|kg|gram|ton|liter|ml|galon|menit|jam|kb|mb|gb)\b/i.test(q);
  if (hasConversionIntent) {
    for (const category of CATEGORIES) {
      const result = tryLinearConversion(q, category);
      if (result) return result;
    }
  }

  // 2. Suhu (unit satu huruf hanya sebagai kata utuh)
  const tempPattern = new RegExp(`(-?\\d+(?:[.,]\\d+)?)\\s*${TEMP_UNIT_RE.source}`, 'i');
  const tempMatch = q.match(tempPattern);
  if (tempMatch) {
    const value = parseNumber(tempMatch[1]);
    if (value === null) return null;
    const unit = tempMatch[2].toLowerCase();
    const out = {};
    if (/c|celsius|celcius/.test(unit)) {
      out.C = value;
      out.F = Number((value * 9 / 5 + 32).toFixed(2));
      out.K = Number((value + 273.15).toFixed(3));
      out.R = Number(((value + 273.15) * 9 / 5).toFixed(3));
    } else if (/f|fahrenheit/.test(unit)) {
      out.F = value;
      out.C = Number(((value - 32) * 5 / 9).toFixed(2));
      out.K = Number((((value - 32) * 5 / 9) + 273.15).toFixed(3));
      out.R = Number((value + 459.67).toFixed(3));
    } else if (/k|kelvin/.test(unit)) {
      out.K = value;
      out.C = Number((value - 273.15).toFixed(2));
      out.F = Number(((value - 273.15).toFixed(2) * 9 / 5 + 32).toFixed(2));
      out.R = Number((value * 9 / 5).toFixed(3));
    } else if (/r|rankine/.test(unit)) {
      out.R = value;
      out.K = Number((value * 5 / 9).toFixed(3));
      out.C = Number((out.K - 273.15).toFixed(2));
      out.F = Number(((out.C * 9 / 5) + 32).toFixed(2));
    }
    return `🌡️ Konversi suhu: **${formatNum(value)} ${tempMatch[2].trim()}** → **${out.C}°C**, **${out.F}°F**, **${out.K}K**, **${out.R}°R**`;
  }

  // 3. Mata uang (kurs statis offline — wajib dinyatakan sebagai perkiraan)
  const currencyPattern = /([\d.,]+)\s*(usd|dolar|idr|rupiah|eur|euro|sgd)/i;
  const curMatch = q.match(currencyPattern);
  if (curMatch) {
    const value = parseNumber(curMatch[1]);
    if (value === null) return null;
    const unit = curMatch[2].toLowerCase();
    const rates = {
      usd: { idr: 15600, eur: 0.92, sgd: 1.35 },
      eur: { idr: 16800, usd: 1.09, sgd: 1.47 },
      sgd: { idr: 18000, usd: 0.74, eur: 0.68 },
      idr: { usd: 0.000064, eur: 0.000059, sgd: 0.000055 }
    };
    const key = unit.includes('usd') || unit.includes('dolar') ? 'usd'
      : (unit.includes('eur') || unit.includes('euro') ? 'eur'
        : (unit.includes('sgd') ? 'sgd' : 'idr'));
    const r = rates[key];
    if (!r) return null;

    const nf = new Intl.NumberFormat('id-ID');
    const parts = Object.keys(r).map(k => {
      const v = Number((value * r[k]).toFixed(2));
      return `• **${k.toUpperCase()}**: ${k === 'idr' ? `Rp ${nf.format(v)}` : `${v} ${k.toUpperCase()}`}`;
    });
    return `💱 Konversi mata uang: **${formatNum(value)} ${key.toUpperCase()}** →\n${parts.join('\n')}\n\n_Catat: kurs statis perkiraan (dibulatkan), bukan kurs real-time._`;
  }

  return null;
}
