/**
 * Custom Subword Tokenizer (Byte-Pair Encoding / BPE)
 * Dibangun dari nol (from scratch) dalam JavaScript murni untuk SaipulAI.
 *
 * Fitur:
 * - Special tokens: <PAD>, <BOS>, <EOS>, <UNK>, <SEP>, <Q>, <A>, <REF>
 * - Pelatihan aturan merge BPE langsung dari korpus referensi proyek
 * - Encode teks -> array token & token ID
 * - Decode token ID -> teks rapi kembali
 * - Statistik tokenisasi untuk inspeksi & debugging
 */

export const SPECIAL_TOKENS = [
  '<PAD>',
  '<BOS>',
  '<EOS>',
  '<UNK>',
  '<SEP>',
  '<Q>',
  '<A>',
  '<REF>',
];

const EOW = '</w>'; // End-of-word marker agar decoding bisa merekonstruksi spasi

/**
 * Memecah teks menjadi potongan pra-token (kata, angka, tanda baca, special token).
 */
export function preTokenize(text) {
  if (!text || typeof text !== 'string') return [];
  const specialRegex = /(<PAD>|<BOS>|<EOS>|<UNK>|<SEP>|<Q>|<A>|<REF>)/g;
  const segments = text.split(specialRegex);
  const tokens = [];

  for (const seg of segments) {
    if (!seg) continue;
    if (SPECIAL_TOKENS.includes(seg)) {
      tokens.push(seg);
      continue;
    }
    // Pertahankan kata (termasuk aksen), angka, atau tanda baca tunggal
    const matches = seg.toLowerCase().match(/[a-z0-9\u00c0-\u024f]+|[^\s\w]/g);
    if (matches) {
      for (const m of matches) tokens.push(m);
    }
  }
  return tokens;
}

export class SaipulBPETokenizer {
  constructor() {
    this.vocab = new Map();       // token string -> id
    this.idToToken = [];          // id -> token string
    this.merges = [];             // urutan pasangan [[a, b], ...]
    this.mergeRanks = new Map();  // "a b" -> rank (semakin kecil semakin prioritas)
    this.trained = false;
    this.initSpecialTokens();
  }

  initSpecialTokens() {
    this.vocab = new Map();
    this.idToToken = [];
    for (const tok of SPECIAL_TOKENS) {
      this._addToken(tok);
    }
  }

  _addToken(tok) {
    if (this.vocab.has(tok)) return this.vocab.get(tok);
    const id = this.idToToken.length;
    this.vocab.set(tok, id);
    this.idToToken.push(tok);
    return id;
  }

  get vocabSize() {
    return this.idToToken.length;
  }

  /**
   * Melatih tokenizer BPE langsung dari daftar teks korpus.
   * @param {string[]} texts - Daftar dokumen bahan bacaan
   * @param {object} options
   * @param {number} options.targetVocabSize - Ukuran kosakata target (default 640)
   * @param {number} options.minPairFreq - Frekuensi minimal pasangan untuk digabung (default 2)
   * @param {number} options.maxWords - Batas kata unik yang diproses agar pelatihan cepat
   */
  train(texts = [], options = {}) {
    const targetVocabSize = Math.max(SPECIAL_TOKENS.length + 32, options.targetVocabSize || 640);
    const minPairFreq = options.minPairFreq || 2;
    const maxWords = options.maxWords || 6000;

    this.initSpecialTokens();
    this.merges = [];
    this.mergeRanks = new Map();

    // 1. Hitung frekuensi kata dari seluruh korpus
    const wordFreq = new Map();
    for (const text of texts) {
      for (const tok of preTokenize(text)) {
        if (SPECIAL_TOKENS.includes(tok)) continue;
        wordFreq.set(tok, (wordFreq.get(tok) || 0) + 1);
      }
    }

    // Ambil kata paling sering jika sangat banyak
    const sortedWords = [...wordFreq.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, maxWords);

    // 2. Pecah setiap kata menjadi simbol karakter + penanda akhir kata </w>
    const vocabWords = sortedWords.map(([word, freq]) => {
      const chars = [...word];
      if (chars.length > 0) chars[chars.length - 1] = chars[chars.length - 1] + EOW;
      for (const ch of chars) this._addToken(ch);
      return { symbols: chars, freq };
    });

    // 3. Iterasi merge pasangan simbol tersering (algoritma BPE inti)
    while (this.vocabSize < targetVocabSize) {
      const pairCounts = new Map();
      for (const entry of vocabWords) {
        const s = entry.symbols;
        for (let i = 0; i < s.length - 1; i++) {
          const key = `${s[i]}\u0001${s[i + 1]}`;
          pairCounts.set(key, (pairCounts.get(key) || 0) + entry.freq);
        }
      }

      let bestKey = null;
      let bestCount = 0;
      for (const [key, count] of pairCounts.entries()) {
        if (count > bestCount) {
          bestCount = count;
          bestKey = key;
        }
      }

      if (!bestKey || bestCount < minPairFreq) break;

      const [a, b] = bestKey.split('\u0001');
      const merged = a + b;
      const rank = this.merges.length;
      this.merges.push([a, b]);
      this.mergeRanks.set(`${a}\u0001${b}`, rank);
      this._addToken(merged);

      // Terapkan merge ke seluruh representasi kata
      for (const entry of vocabWords) {
        const s = entry.symbols;
        if (s.length < 2) continue;
        const next = [];
        let i = 0;
        while (i < s.length) {
          if (i < s.length - 1 && s[i] === a && s[i + 1] === b) {
            next.push(merged);
            i += 2;
          } else {
            next.push(s[i]);
            i += 1;
          }
        }
        entry.symbols = next;
      }
    }

    this.trained = true;
    return this.getStats();
  }

  /**
   * Menerapkan merge BPE terlatih ke satu kata.
   */
  _encodeWord(word) {
    if (!word) return [];
    let symbols = [...word];
    symbols[symbols.length - 1] = symbols[symbols.length - 1] + EOW;

    while (symbols.length >= 2) {
      let bestRank = Infinity;
      let bestIdx = -1;
      for (let i = 0; i < symbols.length - 1; i++) {
        const rank = this.mergeRanks.get(`${symbols[i]}\u0001${symbols[i + 1]}`);
        if (rank !== undefined && rank < bestRank) {
          bestRank = rank;
          bestIdx = i;
        }
      }
      if (bestIdx === -1) break;
      const merged = symbols[bestIdx] + symbols[bestIdx + 1];
      symbols.splice(bestIdx, 2, merged);
    }
    return symbols;
  }

  /**
   * Encode teks menjadi daftar token string dan token ID.
   */
  encode(text, options = {}) {
    const { addBos = false, addEos = false } = options;
    const tokens = [];
    const ids = [];
    const unkId = this.vocab.get('<UNK>');

    if (addBos) {
      tokens.push('<BOS>');
      ids.push(this.vocab.get('<BOS>'));
    }

    for (const piece of preTokenize(text)) {
      if (SPECIAL_TOKENS.includes(piece)) {
        tokens.push(piece);
        ids.push(this.vocab.get(piece));
        continue;
      }
      const subwords = this._encodeWord(piece);
      for (const sw of subwords) {
        if (this.vocab.has(sw)) {
          tokens.push(sw);
          ids.push(this.vocab.get(sw));
        } else {
          // Pecah per karakter bila subword belum dikenal
          for (const ch of sw) {
            if (this.vocab.has(ch)) {
              tokens.push(ch);
              ids.push(this.vocab.get(ch));
            } else {
              tokens.push('<UNK>');
              ids.push(unkId);
            }
          }
        }
      }
    }

    if (addEos) {
      tokens.push('<EOS>');
      ids.push(this.vocab.get('<EOS>'));
    }

    return { tokens, ids };
  }

  /**
   * Encode langsung ke array angka ID saja (lebih cepat untuk training loop).
   */
  encodeIds(text, options = {}) {
    return this.encode(text, options).ids;
  }

  /**
   * Decode array token ID kembali menjadi kalimat yang rapi.
   */
  decode(ids = [], options = {}) {
    const { skipSpecial = true } = options;
    let out = '';

    for (const id of ids) {
      const tok = this.idToToken[id];
      if (!tok) continue;
      if (SPECIAL_TOKENS.includes(tok)) {
        if (skipSpecial) continue;
        out += ` ${tok} `;
        continue;
      }

      if (tok.endsWith(EOW)) {
        const clean = tok.slice(0, -EOW.length);
        // Jangan beri spasi sebelum tanda baca penutup
        if (/^[.,!?;:)\]]$/.test(clean)) {
          out = out.trimEnd() + clean + ' ';
        } else {
          out += clean + ' ';
        }
      } else {
        out += tok;
      }
    }

    return out
      .replace(/\s+([.,!?;:)\]])/g, '$1')
      .replace(/([([ ])\s+/g, '$1')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Analisis tokenisasi untuk inspeksi pengguna.
   */
  inspect(text) {
    const { tokens, ids } = this.encode(text);
    const unkId = this.vocab.get('<UNK>');
    const unkCount = ids.filter((id) => id === unkId).length;
    return {
      text,
      tokenCount: tokens.length,
      charCount: String(text || '').length,
      compressionRatio: tokens.length > 0 ? Number((String(text || '').length / tokens.length).toFixed(2)) : 0,
      unknownTokens: unkCount,
      tokens,
      ids,
    };
  }

  getStats() {
    return {
      trained: this.trained,
      vocabSize: this.vocabSize,
      mergeRules: this.merges.length,
      specialTokens: SPECIAL_TOKENS.length,
    };
  }

  serialize() {
    return {
      type: 'SaipulBPE-v1',
      idToToken: this.idToToken,
      merges: this.merges,
      trained: this.trained,
    };
  }

  static deserialize(data) {
    const tok = new SaipulBPETokenizer();
    if (!data || !Array.isArray(data.idToToken)) return tok;
    tok.idToToken = [...data.idToToken];
    tok.vocab = new Map();
    tok.idToToken.forEach((t, i) => tok.vocab.set(t, i));
    tok.merges = Array.isArray(data.merges) ? data.merges.map(([a, b]) => [a, b]) : [];
    tok.mergeRanks = new Map();
    tok.merges.forEach(([a, b], rank) => tok.mergeRanks.set(`${a}\u0001${b}`, rank));
    tok.trained = Boolean(data.trained);
    return tok;
  }
}

export default SaipulBPETokenizer;
