/**
 * SaipulLM — Custom Autoregressive Generative Language Model (From Scratch)
 *
 * Arsitektur hibrida yang 100% berjalan lokal di JavaScript tanpa API eksternal:
 * 1. BPE Subword Tokenizer (SaipulBPETokenizer)
 * 2. Neural Context Language Model (Bengio-style):
 *    Embedding E[vocab × embedDim] -> concat C context tokens ->
 *    Hidden Layer tanh(W_ctx · x + b_h) -> Output Projection W_out · h + b_out -> Softmax
 *    Dilatih dengan backpropagation sungguhan & cross-entropy loss.
 * 3. Interpolated N-gram Language Model (bigram/trigram/4-gram atas token ID BPE)
 *    + Dynamic Reference Conditioning (mirip kNN-LM / Cache LM) dari referensi terpilih.
 * 4. Autoregressive Sampling: Temperature, Top-K, Top-P (Nucleus), Repetition Penalty.
 */

import { SaipulBPETokenizer, SPECIAL_TOKENS } from './tokenizer.js';

// Seeded PRNG sederhana agar inisialisasi bobot deterministik & reproducible
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function softmax(logits, temperature = 1.0) {
  const temp = Math.max(0.05, temperature);
  let maxLogit = -Infinity;
  for (let i = 0; i < logits.length; i++) {
    const v = logits[i] / temp;
    if (v > maxLogit) maxLogit = v;
  }
  const exps = new Float32Array(logits.length);
  let sum = 0;
  for (let i = 0; i < logits.length; i++) {
    const e = Math.exp(logits[i] / temp - maxLogit);
    exps[i] = e;
    sum += e;
  }
  if (sum > 0) {
    for (let i = 0; i < logits.length; i++) exps[i] /= sum;
  }
  return exps;
}

/**
 * Menerapkan repetition penalty, Top-K, dan Top-P (nucleus sampling).
 */
function sampleNextToken(probs, generatedSet, options = {}) {
  const {
    topK = 24,
    topP = 0.9,
    repetitionPenalty = 1.18,
    bannedIds = [],
    rng = Math.random,
  } = options;

  const adjusted = new Float32Array(probs.length);
  let total = 0;

  for (let i = 0; i < probs.length; i++) {
    if (bannedIds.includes(i)) continue;
    let p = probs[i];
    if (p <= 0) continue;
    if (generatedSet.has(i) && repetitionPenalty > 1.0) {
      p /= repetitionPenalty;
    }
    adjusted[i] = p;
    total += p;
  }

  if (total <= 0) {
    return 2; // <EOS>
  }

  // Ambil kandidat teratas untuk Top-K
  const candidates = [];
  for (let i = 0; i < adjusted.length; i++) {
    if (adjusted[i] > 0) candidates.push({ id: i, p: adjusted[i] / total });
  }
  candidates.sort((a, b) => b.p - a.p);

  const kSlice = topK > 0 ? candidates.slice(0, topK) : candidates;

  // Nucleus sampling (Top-P)
  const nucleus = [];
  let cum = 0;
  for (const c of kSlice) {
    nucleus.push(c);
    cum += c.p;
    if (cum >= topP && nucleus.length >= 1) break;
  }

  const r = rng() * cum;
  let acc = 0;
  for (const c of nucleus) {
    acc += c.p;
    if (r <= acc) return c.id;
  }
  return nucleus[0].id;
}

export class SaipulGenerativeLM {
  constructor(config = {}) {
    this.tokenizer = config.tokenizer || new SaipulBPETokenizer();
    this.contextWindow = config.contextWindow || 4;
    this.embedDim = config.embedDim || 16;
    this.hiddenDim = config.hiddenDim || 32;
    this.maxNgramOrder = config.maxNgramOrder || 4;

    // Neural parameters (Float32Array untuk efisiensi memori & kecepatan)
    this.vocabSize = 0;
    this.E = null;       // [vocabSize * embedDim]
    this.Wctx = null;    // [hiddenDim * (contextWindow * embedDim)]
    this.bh = null;      // [hiddenDim]
    this.Wout = null;    // [vocabSize * hiddenDim]
    this.bout = null;    // [vocabSize]

    // N-gram counts atas token ID BPE (order 1..maxNgramOrder)
    this.unigramCounts = null;
    this.totalTokensSeen = 0;
    this.ngramTables = new Map(); // "id1,id2,..." -> Map<nextId, count>

    // Statistik pelatihan asli
    this.trainingMeta = {
      trained: false,
      epochs: 0,
      samplesTrained: 0,
      finalLoss: null,
      perplexity: null,
      lossHistory: [],
      corpusDocuments: 0,
      corpusTokens: 0,
    };
  }

  _initWeights(seed = 42) {
    const V = this.tokenizer.vocabSize;
    const D = this.embedDim;
    const C = this.contextWindow;
    const H = this.hiddenDim;
    const inDim = C * D;

    this.vocabSize = V;
    const rng = mulberry32(seed);
    const randn = (scale) => (rng() * 2 - 1) * scale;

    this.E = new Float32Array(V * D);
    for (let i = 0; i < this.E.length; i++) this.E[i] = randn(0.15);

    this.Wctx = new Float32Array(H * inDim);
    const scaleCtx = Math.sqrt(1 / inDim);
    for (let i = 0; i < this.Wctx.length; i++) this.Wctx[i] = randn(scaleCtx);

    this.bh = new Float32Array(H);

    this.Wout = new Float32Array(V * H);
    const scaleOut = Math.sqrt(1 / H);
    for (let i = 0; i < this.Wout.length; i++) this.Wout[i] = randn(scaleOut);

    this.bout = new Float32Array(V);

    // Momentum buffers (SGD + Momentum) agar konvergensi lebih cepat & stabil
    this._vE = new Float32Array(this.E.length);
    this._vWctx = new Float32Array(this.Wctx.length);
    this._vBh = new Float32Array(this.bh.length);
    this._vWout = new Float32Array(this.Wout.length);
    this._vBout = new Float32Array(this.bout.length);

    this.unigramCounts = new Int32Array(V);
    this.ngramTables = new Map();
    this.totalTokensSeen = 0;
  }

  /**
   * Membangun tabel n-gram (order 2..maxNgramOrder) dari urutan token ID.
   */
  _addSequenceToNgrams(ids, targetMap = this.ngramTables, unigramArr = this.unigramCounts, weight = 1) {
    for (let i = 0; i < ids.length; i++) {
      const tok = ids[i];
      if (unigramArr && tok >= 0 && tok < unigramArr.length) {
        unigramArr[tok] += weight;
        if (targetMap === this.ngramTables) this.totalTokensSeen += weight;
      }
      if (i === 0) continue;
      const maxCtx = Math.min(this.maxNgramOrder - 1, i);
      for (let len = 1; len <= maxCtx; len++) {
        let key = '';
        for (let k = i - len; k < i; k++) {
          key += (k === i - len ? '' : ',') + ids[k];
        }
        let nextMap = targetMap.get(key);
        if (!nextMap) {
          nextMap = new Map();
          targetMap.set(key, nextMap);
        }
        nextMap.set(tok, (nextMap.get(tok) || 0) + weight);
      }
    }
  }

  /**
   * Forward pass neural network untuk satu context window [t-C .. t-1].
   */
  _forwardNeural(ctxIds) {
    const V = this.vocabSize;
    const D = this.embedDim;
    const C = this.contextWindow;
    const H = this.hiddenDim;
    const inDim = C * D;

    // 1. Concat embedding dari C token konteks
    const x = new Float32Array(inDim);
    for (let c = 0; c < C; c++) {
      const id = ctxIds[c];
      if (id < 0 || id >= V) continue;
      const eOff = id * D;
      const xOff = c * D;
      for (let d = 0; d < D; d++) x[xOff + d] = this.E[eOff + d];
    }

    // 2. Hidden layer: h = tanh(Wctx * x + bh)
    const h = new Float32Array(H);
    for (let j = 0; j < H; j++) {
      let sum = this.bh[j];
      const wOff = j * inDim;
      for (let i = 0; i < inDim; i++) sum += this.Wctx[wOff + i] * x[i];
      h[j] = Math.tanh(sum);
    }

    // 3. Output logits: z = Wout * h + bout
    const logits = new Float32Array(V);
    for (let v = 0; v < V; v++) {
      let sum = this.bout[v];
      const wOff = v * H;
      for (let j = 0; j < H; j++) sum += this.Wout[wOff + j] * h[j];
      logits[v] = sum;
    }

    return { x, h, logits };
  }

  /**
   * Satu langkah pelatihan backpropagation (cross-entropy loss) dengan
   * SGD + Momentum, gradient clipping, dan L2 weight decay ringan.
   */
  _trainStep(ctxIds, targetId, lr = 0.04, momentum = 0.85, weightDecay = 1e-5) {
    const V = this.vocabSize;
    const D = this.embedDim;
    const C = this.contextWindow;
    const H = this.hiddenDim;
    const inDim = C * D;

    const { x, h, logits } = this._forwardNeural(ctxIds);
    const probs = softmax(logits, 1.0);
    const loss = -Math.log(Math.max(1e-9, probs[targetId]));

    const clip = (g) => (g > 2 ? 2 : (g < -2 ? -2 : g));

    // Gradien output logits: dL/dz = p - one_hot(target)
    const dh = new Float32Array(H);
    for (let v = 0; v < V; v++) {
      const grad = clip(probs[v] - (v === targetId ? 1 : 0));
      if (Math.abs(grad) < 1e-7) continue;

      if (this._vBout) {
        this._vBout[v] = momentum * this._vBout[v] + grad;
        this.bout[v] -= lr * this._vBout[v];
      } else {
        this.bout[v] -= lr * grad;
      }

      const wOff = v * H;
      for (let j = 0; j < H; j++) {
        const idx = wOff + j;
        dh[j] += this.Wout[idx] * grad;
        const gW = grad * h[j] + weightDecay * this.Wout[idx];
        if (this._vWout) {
          this._vWout[idx] = momentum * this._vWout[idx] + gW;
          this.Wout[idx] -= lr * this._vWout[idx];
        } else {
          this.Wout[idx] -= lr * gW;
        }
      }
    }

    // Gradien hidden layer (tanh'): dL/da = dL/dh * (1 - h^2)
    const dx = new Float32Array(inDim);
    for (let j = 0; j < H; j++) {
      const da = clip(dh[j] * (1 - h[j] * h[j]));
      if (Math.abs(da) < 1e-7) continue;

      if (this._vBh) {
        this._vBh[j] = momentum * this._vBh[j] + da;
        this.bh[j] -= lr * this._vBh[j];
      } else {
        this.bh[j] -= lr * da;
      }

      const wOff = j * inDim;
      for (let i = 0; i < inDim; i++) {
        const idx = wOff + i;
        dx[i] += this.Wctx[idx] * da;
        const gW = da * x[i] + weightDecay * this.Wctx[idx];
        if (this._vWctx) {
          this._vWctx[idx] = momentum * this._vWctx[idx] + gW;
          this.Wctx[idx] -= lr * this._vWctx[idx];
        } else {
          this.Wctx[idx] -= lr * gW;
        }
      }
    }

    // Update token embeddings E
    for (let c = 0; c < C; c++) {
      const id = ctxIds[c];
      if (id < 0 || id >= V) continue;
      const eOff = id * D;
      const xOff = c * D;
      for (let d = 0; d < D; d++) {
        const eIdx = eOff + d;
        const gE = clip(dx[xOff + d] + weightDecay * this.E[eIdx]);
        if (this._vE) {
          this._vE[eIdx] = momentum * this._vE[eIdx] + gE;
          this.E[eIdx] -= lr * this._vE[eIdx];
        } else {
          this.E[eIdx] -= lr * gE;
        }
      }
    }

    return loss;
  }

  /**
   * Evaluasi cross-entropy loss & perplexity pada sekumpulan sampel (tanpa update bobot).
   */
  _evaluatePairs(pairs, maxEval = 800) {
    if (!pairs || pairs.length === 0) return { loss: null, perplexity: null };
    const step = Math.max(1, Math.floor(pairs.length / maxEval));
    let sum = 0;
    let count = 0;
    for (let i = 0; i < pairs.length; i += step) {
      const { ctx, target } = pairs[i];
      const { logits } = this._forwardNeural(ctx);
      const probs = softmax(logits, 1.0);
      sum += -Math.log(Math.max(1e-9, probs[target]));
      count++;
      if (count >= maxEval) break;
    }
    if (count === 0) return { loss: null, perplexity: null };
    const loss = sum / count;
    return {
      loss: Number(loss.toFixed(4)),
      perplexity: Number(Math.exp(Math.min(12, loss)).toFixed(2)),
    };
  }

  /**
   * Melatih tokenizer BPE, neural context LM, dan tabel n-gram dari dokumen korpus.
   */
  train(documents = [], options = {}) {
    const {
      vocabSize = 512,
      epochs = 3,
      learningRate = 0.045,
      momentum = 0.85,
      weightDecay = 1e-5,
      validationRatio = 0.1,
      maxNeuralSamplesPerEpoch = 3500,
      seed = 42,
      resume = false,
      onEpochEnd = null,
    } = options;

    if (!Array.isArray(documents) || documents.length === 0) {
      return this.trainingMeta;
    }

    const canResume = Boolean(
      resume &&
      this.tokenizer.trained &&
      this.E &&
      this.Wctx &&
      this.Wout &&
      this.vocabSize === this.tokenizer.vocabSize
    );

    // 1. Latih BPE tokenizer bila belum dilatih atau bukan mode resume
    if (!canResume && (!this.tokenizer.trained || options.retrainTokenizer)) {
      this.tokenizer.train(documents, { targetVocabSize: vocabSize, minPairFreq: 2 });
    }

    // 2. Inisialisasi bobot neural + n-gram (hanya bila bukan mode resume)
    if (canResume) {
      // Pastikan buffer momentum tersedia saat melanjutkan dari checkpoint
      if (!this._vE) this._vE = new Float32Array(this.E.length);
      if (!this._vWctx) this._vWctx = new Float32Array(this.Wctx.length);
      if (!this._vBh) this._vBh = new Float32Array(this.bh.length);
      if (!this._vWout) this._vWout = new Float32Array(this.Wout.length);
      if (!this._vBout) this._vBout = new Float32Array(this.bout.length);
      // Segarkan tabel n-gram agar mencerminkan korpus terbaru tanpa menghapus bobot neural
      this.unigramCounts = new Int32Array(this.vocabSize);
      this.ngramTables = new Map();
      this.totalTokensSeen = 0;
    } else {
      this._initWeights(seed);
    }

    const bosId = this.tokenizer.vocab.get('<BOS>');
    const padId = this.tokenizer.vocab.get('<PAD>');
    const eosId = this.tokenizer.vocab.get('<EOS>');

    // 3. Tokenisasi seluruh dokumen menjadi token ID & isi n-gram
    const encodedDocs = [];
    let totalCorpusTokens = 0;
    const allPairs = [];

    for (const doc of documents) {
      const ids = this.tokenizer.encodeIds(doc, { addBos: true, addEos: true });
      if (ids.length < 3) continue;
      encodedDocs.push(ids);
      totalCorpusTokens += ids.length;
      this._addSequenceToNgrams(ids, this.ngramTables, this.unigramCounts, 1);

      // Siapkan pasangan (contextWindow -> target) untuk neural training
      for (let i = 1; i < ids.length; i++) {
        if (ids[i] === padId) continue;
        const ctx = [];
        for (let c = this.contextWindow; c >= 1; c--) {
          const idx = i - c;
          ctx.push(idx >= 0 ? ids[idx] : (idx === -1 ? bosId : padId));
        }
        allPairs.push({ ctx, target: ids[i] });
      }
    }

    // 4. Bagi train/validation split secara deterministik
    const rng = mulberry32(seed + 1337);
    const shuffled = [...allPairs];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const valCount = validationRatio > 0 ? Math.min(2000, Math.floor(shuffled.length * validationRatio)) : 0;
    const valPairs = valCount > 0 ? shuffled.slice(0, valCount) : [];
    const trainPairs = valCount > 0 ? shuffled.slice(valCount) : shuffled;

    // 5. Latih jaringan saraf (backpropagation + momentum + cosine LR decay)
    const lossHistory = [];
    let totalSamples = 0;
    const minLr = learningRate * 0.15;

    for (let ep = 1; ep <= epochs; ep++) {
      const stepCount = Math.min(trainPairs.length, maxNeuralSamplesPerEpoch);
      // Cosine annealing LR schedule
      const progress = epochs > 1 ? (ep - 1) / (epochs - 1) : 0;
      const lr = minLr + 0.5 * (learningRate - minLr) * (1 + Math.cos(Math.PI * progress));
      let lossSum = 0;

      for (let s = 0; s < stepCount; s++) {
        const idx = stepCount === trainPairs.length ? s : Math.floor(rng() * trainPairs.length);
        const pair = trainPairs[idx];
        lossSum += this._trainStep(pair.ctx, pair.target, lr, momentum, weightDecay);
        totalSamples++;
      }

      const avgLoss = stepCount > 0 ? lossSum / stepCount : 0;
      const ppl = Math.exp(Math.min(12, avgLoss));
      const valMetrics = valPairs.length > 0 ? this._evaluatePairs(valPairs, 600) : { loss: null, perplexity: null };

      lossHistory.push({
        epoch: ep,
        loss: Number(avgLoss.toFixed(4)),
        perplexity: Number(ppl.toFixed(2)),
        valLoss: valMetrics.loss,
        valPerplexity: valMetrics.perplexity,
        lr: Number(lr.toFixed(4)),
      });
      if (typeof onEpochEnd === 'function') onEpochEnd(lossHistory[lossHistory.length - 1]);
    }

    const prevEpochs = canResume ? (this.trainingMeta.cumulativeEpochs || this.trainingMeta.epochs || 0) : 0;
    const prevSamples = canResume ? (this.trainingMeta.cumulativeSamples || this.trainingMeta.samplesTrained || 0) : 0;
    const prevRuns = canResume ? (this.trainingMeta.runCount || 1) : 0;
    const prevHistory = canResume && Array.isArray(this.trainingMeta.lossHistory) ? this.trainingMeta.lossHistory : [];

    const last = lossHistory[lossHistory.length - 1] || { loss: null, perplexity: null, valLoss: null, valPerplexity: null };
    this.trainingMeta = {
      trained: true,
      resumed: canResume,
      runCount: prevRuns + 1,
      epochs,
      cumulativeEpochs: prevEpochs + epochs,
      samplesTrained: totalSamples,
      cumulativeSamples: prevSamples + totalSamples,
      finalLoss: last.loss,
      perplexity: last.perplexity,
      finalValLoss: last.valLoss,
      valPerplexity: last.valPerplexity,
      lossHistory: [...prevHistory, ...lossHistory],
      lastRunLossHistory: lossHistory,
      corpusDocuments: encodedDocs.length,
      corpusTokens: totalCorpusTokens,
      eosId,
    };

    return this.getStats();
  }

  /**
   * Menghitung distribusi probabilitas n-gram terinterpolasi dari suatu tabel.
   */
  _ngramProbs(ctxIds, table) {
    const V = this.vocabSize;
    const probs = new Float32Array(V);
    // Mendukung penuh hingga 5-gram (indeks 0..4 = unigram..5-gram)
    const weights = [0.04, 0.12, 0.20, 0.28, 0.36];
    let totalWeight = 0;

    // Cek dari order tertinggi (maxNgramOrder) ke bigram
    const maxLen = Math.min(this.maxNgramOrder - 1, ctxIds.length);
    for (let len = 1; len <= maxLen; len++) {
      let key = '';
      for (let k = ctxIds.length - len; k < ctxIds.length; k++) {
        key += (k === ctxIds.length - len ? '' : ',') + ctxIds[k];
      }
      const nextMap = table.get(key);
      if (!nextMap) continue;
      let sum = 0;
      for (const cnt of nextMap.values()) sum += cnt;
      if (sum <= 0) continue;

      const w = weights[Math.min(len, weights.length - 1)];
      totalWeight += w;
      for (const [tokId, cnt] of nextMap.entries()) {
        if (tokId >= 0 && tokId < V) probs[tokId] += w * (cnt / sum);
      }
    }

    // Normalisasi bila ada hit
    if (totalWeight > 0) {
      for (let i = 0; i < V; i++) probs[i] /= totalWeight;
    }
    return { probs, hasHit: totalWeight > 0 };
  }

  /**
   * Men-generate token baru secara autoregressive (token-demi-token)
   * dengan perpaduan bobot neural + n-gram korpus + referensi aktif (RAG-conditioned).
   */
  generate(prompt, options = {}) {
    if (!this.trainingMeta.trained || !this.E) {
      return { text: '', tokens: [], ids: [], perplexity: null, stopReason: 'untrained' };
    }

    const {
      references = [],
      maxNewTokens = 75,
      temperature = 0.42,
      topK = 8,
      topP = 0.82,
      repetitionPenalty = 1.25,
      noRepeatNgramSize = 3,
      neuralWeight = 0.12,
      referenceBoost = 0.80,
      starterOffset = 0,
      seed = null,
    } = options;

    const rng = seed !== null ? mulberry32(seed) : Math.random;
    const V = this.vocabSize;
    const padId = this.tokenizer.vocab.get('<PAD>');
    const bosId = this.tokenizer.vocab.get('<BOS>');
    const eosId = this.tokenizer.vocab.get('<EOS>');
    const unkId = this.tokenizer.vocab.get('<UNK>');
    const specialBanned = [padId, bosId, unkId, this.tokenizer.vocab.get('<Q>'), this.tokenizer.vocab.get('<SEP>'), this.tokenizer.vocab.get('<REF>')].filter((x) => x !== undefined);

    // 1. Tokenisasi prompt
    const promptIds = this.tokenizer.encodeIds(prompt, { addBos: true });

    // 2. Bangun Cache N-gram sementara dari referensi relevan (Reference-Conditioned Generation)
    let refTable = null;
    if (Array.isArray(references) && references.length > 0) {
      refTable = new Map();
      for (const refText of references) {
        const refIds = this.tokenizer.encodeIds(String(refText || ''), { addBos: true, addEos: true });
        if (refIds.length >= 2) this._addSequenceToNgrams(refIds, refTable, null, 2);
      }
    }

    // Jika sedang dalam mode Q&A dengan referensi aktif, pilih kata pembuka kalimat
    // dari referensi (mendukung starterOffset agar pengulangan tidak selalu diawali kata yang sama).
    const seq = [...promptIds];
    const generatedIds = [];
    const generatedSet = new Set();
    if (refTable && seq.length > 0 && seq[seq.length - 1] === this.tokenizer.vocab.get('<A>')) {
      const refSentences = String(references[0] || '')
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 12);
      const chosenSentence = refSentences.length > 0
        ? refSentences[Math.abs(starterOffset) % refSentences.length]
        : String(references[0] || '');
      const firstRefIds = this.tokenizer.encodeIds(chosenSentence);
      if (firstRefIds.length > 0 && !specialBanned.includes(firstRefIds[0])) {
        const starter = firstRefIds[0];
        seq.push(starter);
        generatedIds.push(starter);
        generatedSet.add(starter);
      }
    }

    let logProbSum = 0;
    let stopReason = 'max_tokens';

    for (let step = 0; step < maxNewTokens; step++) {
      // Context window untuk neural network
      const ctxIds = [];
      for (let c = this.contextWindow; c >= 1; c--) {
        const idx = seq.length - c;
        ctxIds.push(idx >= 0 ? seq[idx] : padId);
      }

      // A. Distribusi probabilitas dari Neural Context LM
      const { logits } = this._forwardNeural(ctxIds);
      const neuralProbs = softmax(logits, temperature);

      // B. Distribusi dari N-gram korpus global
      const corpusNg = this._ngramProbs(seq.slice(-Math.max(1, this.maxNgramOrder - 1)), this.ngramTables);

      // C. Distribusi dari Reference Cache (referensi yang sedang dibaca)
      const refNg = refTable ? this._ngramProbs(seq.slice(-Math.max(1, this.maxNgramOrder - 1)), refTable) : { probs: null, hasHit: false };

      // Interpolasi ketiga sinyal menjadi satu distribusi probabilitas akhir.
      // Saat ada konteks referensi kuat, neural logits berperan sebagai pengatur variasi (re-ranker ringan)
      // agar tidak menyambung potongan subword secara acak menjadi kata tidak valid.
      const blended = new Float32Array(V);
      let bSum = 0;
      const wRef = refNg.hasHit ? referenceBoost : 0;
      const wCorpus = corpusNg.hasHit ? (refNg.hasHit ? Math.max(0.14, 1 - wRef - neuralWeight * 0.5) : Math.max(0.55, 1 - neuralWeight)) : 0;
      const wNeural = (refNg.hasHit || corpusNg.hasHit) ? Math.max(0.05, 1 - wRef - wCorpus) : 1;

      for (let i = 0; i < V; i++) {
        let p = neuralProbs[i] * wNeural;
        if (corpusNg.hasHit) p += corpusNg.probs[i] * wCorpus;
        if (refNg.hasHit && refNg.probs) p += refNg.probs[i] * wRef;
        blended[i] = p;
        bSum += p;
      }

      // Terapkan temperature scaling pada distribusi GABUNGAN (bukan hanya cabang neural)
      // agar parameter temperature benar-benar mengontrol variasi seluruh distribusi token.
      const invTemp = 1 / Math.max(0.1, temperature);
      if (bSum > 0) {
        let scaledSum = 0;
        for (let i = 0; i < V; i++) {
          if (blended[i] > 0) {
            const normP = blended[i] / bSum;
            const scaled = Math.pow(normP, invTemp);
            blended[i] = scaled;
            scaledSum += scaled;
          }
        }
        if (scaledSum > 0) {
          for (let i = 0; i < V; i++) blended[i] /= scaledSum;
        }
      }

      // No-repeat n-gram blocking: larang pengulangan urutan n-gram yang sama persis
      const dynamicBanned = [...specialBanned];
      if (noRepeatNgramSize >= 2 && generatedIds.length >= noRepeatNgramSize - 1) {
        const prefixLen = noRepeatNgramSize - 1;
        const tail = generatedIds.slice(-prefixLen);
        for (let i = 0; i <= generatedIds.length - noRepeatNgramSize; i++) {
          let match = true;
          for (let k = 0; k < prefixLen; k++) {
            if (generatedIds[i + k] !== tail[k]) {
              match = false;
              break;
            }
          }
          if (match) {
            const blockedId = generatedIds[i + prefixLen];
            if (!dynamicBanned.includes(blockedId)) dynamicBanned.push(blockedId);
          }
        }
      }

      const nextId = sampleNextToken(blended, generatedSet, {
        topK,
        topP,
        repetitionPenalty,
        bannedIds: dynamicBanned,
        rng,
      });

      if (nextId === eosId) {
        stopReason = 'eos';
        break;
      }

      const chosenP = Math.max(1e-9, blended[nextId]);
      logProbSum += Math.log(chosenP);
      seq.push(nextId);
      generatedIds.push(nextId);
      generatedSet.add(nextId);

      // Hentikan rapi bila sudah selesai kalimat minimal 16 token dan bertemu tanda baca akhir kalimat
      const tokStr = this.tokenizer.idToToken[nextId] || '';
      if (step >= 16 && /^[.!?]<\/w>$/.test(tokStr)) {
        stopReason = 'sentence_end';
        break;
      }
    }

    const decoded = this.tokenizer.decode(generatedIds, { skipSpecial: true });
    const avgNll = generatedIds.length > 0 ? -logProbSum / generatedIds.length : 0;
    const perplexity = generatedIds.length > 0 ? Number(Math.exp(Math.min(10, avgNll)).toFixed(2)) : null;

    return {
      text: decoded,
      tokens: generatedIds.map((id) => this.tokenizer.idToToken[id]),
      ids: generatedIds,
      tokenCount: generatedIds.length,
      perplexity,
      stopReason,
      promptTokenCount: promptIds.length,
    };
  }

  /**
   * Versi streaming (async generator) dari generate(): memancarkan token
   * satu per satu agar UI dapat menampilkan efek generasi real-time.
   */
  async *generateStream(prompt, options = {}) {
    const result = this.generate(prompt, options);
    const partialIds = [];
    for (let i = 0; i < result.ids.length; i++) {
      partialIds.push(result.ids[i]);
      yield {
        done: false,
        index: i,
        id: result.ids[i],
        token: result.tokens[i],
        text: this.tokenizer.decode(partialIds, { skipSpecial: true }),
      };
    }
    yield {
      done: true,
      ...result,
    };
  }

  getStats() {
    return {
      model: 'SaipulLM-Hybrid-BPE-v1',
      architecture: `BPE Tokenizer + Neural Context LM (tanh + softmax + backprop) + Interpolated ${this.maxNgramOrder}-gram / Reference Cache LM`,
      vocabSize: this.tokenizer.vocabSize,
      contextWindow: this.contextWindow,
      embedDim: this.embedDim,
      hiddenDim: this.hiddenDim,
      parameterCount: this.E
        ? this.E.length + this.Wctx.length + this.bh.length + this.Wout.length + this.bout.length
        : 0,
      ngramContexts: this.ngramTables.size,
      ...this.trainingMeta,
    };
  }

  /**
   * Serialisasi model agar bisa disimpan/dimuat ulang dari JSON.
   */
  serialize() {
    const ngrams = [];
    for (const [key, map] of this.ngramTables.entries()) {
      ngrams.push([key, [...map.entries()]]);
    }
    return {
      version: 1,
      contextWindow: this.contextWindow,
      embedDim: this.embedDim,
      hiddenDim: this.hiddenDim,
      maxNgramOrder: this.maxNgramOrder,
      tokenizer: this.tokenizer.serialize(),
      E: Array.from(this.E || []),
      Wctx: Array.from(this.Wctx || []),
      bh: Array.from(this.bh || []),
      Wout: Array.from(this.Wout || []),
      bout: Array.from(this.bout || []),
      unigramCounts: Array.from(this.unigramCounts || []),
      totalTokensSeen: this.totalTokensSeen,
      ngrams,
      trainingMeta: this.trainingMeta,
    };
  }

  static deserialize(data) {
    const lm = new SaipulGenerativeLM({
      tokenizer: SaipulBPETokenizer.deserialize(data.tokenizer),
      contextWindow: data.contextWindow,
      embedDim: data.embedDim,
      hiddenDim: data.hiddenDim,
      maxNgramOrder: data.maxNgramOrder,
    });
    lm.vocabSize = lm.tokenizer.vocabSize;
    lm.E = new Float32Array(data.E || []);
    lm.Wctx = new Float32Array(data.Wctx || []);
    lm.bh = new Float32Array(data.bh || []);
    lm.Wout = new Float32Array(data.Wout || []);
    lm.bout = new Float32Array(data.bout || []);
    lm._vE = new Float32Array(lm.E.length);
    lm._vWctx = new Float32Array(lm.Wctx.length);
    lm._vBh = new Float32Array(lm.bh.length);
    lm._vWout = new Float32Array(lm.Wout.length);
    lm._vBout = new Float32Array(lm.bout.length);
    lm.unigramCounts = new Int32Array(data.unigramCounts || []);
    lm.totalTokensSeen = data.totalTokensSeen || 0;
    lm.ngramTables = new Map();
    for (const [key, entries] of data.ngrams || []) {
      lm.ngramTables.set(key, new Map(entries));
    }
    lm.trainingMeta = data.trainingMeta || lm.trainingMeta;
    return lm;
  }
}

export { SPECIAL_TOKENS };
export default SaipulGenerativeLM;
