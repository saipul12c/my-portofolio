/**
 * scripts/train-saipul-lm.mjs
 * Melatih SaipulLM (BPE Tokenizer + Neural Context LM + Interpolated 4-gram)
 * langsung dari seluruh data JSON portofolio & SaipulAI, lalu menampilkan
 * metrik loss, perplexity, hasil tokenisasi, dan contoh generasi bebas.
 *
 * Jalankan: node scripts/train-saipul-lm.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { buildTrainingCorpus } from '../src/utils/ai/llm/corpusBuilder.js';
import { SaipulGenerativeLM } from '../src/utils/ai/llm/generativeLM.js';
import { retrieveReferencePassages } from '../src/components/helpbutton/chat/components/logic/utils/reasoningSynthesizer.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

function readJson(relPath, fallback = null) {
  try {
    const full = path.resolve(rootDir, relPath);
    if (!fs.existsSync(full)) return fallback;
    return JSON.parse(fs.readFileSync(full, 'utf8'));
  } catch {
    return fallback;
  }
}

const kb = {
  aiBase: readJson('src/data/helpbutton/chat/AI-base.json', {}),
  faq: readJson('src/data/helpbutton/faq/faqs.json', []),
  hobbies: readJson('src/data/helpbutton/chat/hobbies.json', { hobbies: [] })?.hobbies || [],
  projects: readJson('src/data/projects.json', { projects: [] })?.projects || [],
  blogs: readJson('src/data/blog/data.json', []),
  experiences: readJson('src/data/pengalaman/experiences.json', { experiences: [] })?.experiences || [],
  softskills: readJson('src/data/skills/softskills.json', { skills: [] })?.skills || [],
  specializations: readJson('src/data/skills/specializations.json', { specializations: [] })?.specializations || [],
  certificates: readJson('src/data/sertif/certificates.json', { certificates: [] })?.certificates || [],
  languages: readJson('src/data/bahasa/data.json', { bahasaSehariHari: [] })?.bahasaSehariHari || [],
  education: readJson('src/data/pendidikan/data.json', { courses: [] })?.courses || [],
  profile: readJson('src/data/about/profile.json', {}),
  interests: readJson('src/data/about/interests.json', []),
  cards: readJson('src/data/about/cards.json', []),
  docsSections: readJson('src/data/helpbutton/docs/docsSections.json', []),
  aiDoc: readJson('src/data/AIDoc/data.json', {}),
  commitments: readJson('src/data/helpbutton/komit/commitments.json', {}),
  testimonials: readJson('src/data/testimoni/testimonials.json', { testimonials: [] })?.testimonials || [],
  galleryAlbums: readJson('src/data/gallery/albums.json', []),
};

console.log('===============================================================');
console.log('🧠 PELATIHAN SAIPUL-LM (Custom BPE Tokenizer + Neural LM)');
console.log('===============================================================\n');

const t0 = Date.now();
const corpus = buildTrainingCorpus(kb);
console.log('📚 Statistik Korpus:');
console.log(`   - Total dokumen    : ${corpus.stats.totalDocuments}`);
console.log(`   - Total pasangan QA: ${corpus.stats.totalQAPairs}`);
console.log(`   - Total kata       : ${corpus.stats.totalWords}`);
console.log(`   - Total karakter   : ${corpus.stats.totalCharacters}`);
console.log('   - Sumber           :', corpus.stats.sourceCounts);

const forceFresh = process.argv.includes('--fresh');
const checkpointPath = path.resolve(rootDir, 'scripts/.cache/saipul-lm-checkpoint.json');
const statsOutPath = path.resolve(rootDir, 'src/data/helpbutton/chat/saipul-lm-stats.json');

const targetConfig = {
  contextWindow: 5,
  embedDim: 24,
  hiddenDim: 48,
  maxNgramOrder: 5,
};

let lm = null;
let isResuming = false;

if (!forceFresh && fs.existsSync(checkpointPath)) {
  try {
    const rawCkpt = JSON.parse(fs.readFileSync(checkpointPath, 'utf8'));
    const loaded = SaipulGenerativeLM.deserialize(rawCkpt);
    const sameArch =
      loaded.contextWindow === targetConfig.contextWindow &&
      loaded.embedDim === targetConfig.embedDim &&
      loaded.hiddenDim === targetConfig.hiddenDim;
    if (sameArch && loaded.tokenizer.trained && loaded.E.length > 0) {
      lm = loaded;
      isResuming = true;
      console.log(
        `\n♻️ Checkpoint sebelumnya ditemukan (Run #${lm.trainingMeta.runCount || 1}, ${lm.trainingMeta.cumulativeEpochs || lm.trainingMeta.epochs || 0} epoch sebelumnya).`
      );
      console.log('   Mode: MELANJUTKAN PELATIHAN (continual learning, tidak mulai dari nol).');
    } else {
      console.log('\n⚠️ Arsitektur checkpoint berbeda — melatih ulang dari awal.');
    }
  } catch (err) {
    console.warn('\n⚠️ Gagal membaca checkpoint lama, melatih dari awal:', err.message);
  }
}

if (!lm) {
  lm = new SaipulGenerativeLM(targetConfig);
  console.log(
    forceFresh
      ? '\n🆕 Flag --fresh terdeteksi — melatih dari awal.'
      : '\n🆕 Belum ada checkpoint — membuat & melatih model awal.'
  );
}

console.log('\n🏋️ Memulai pelatihan BPE + Neural Backpropagation (SGD + Momentum + Cosine LR)...');
const stats = lm.train(corpus.documents, {
  vocabSize: 1600,
  epochs: 6,
  learningRate: isResuming ? 0.008 : 0.015,
  momentum: 0.80,
  weightDecay: 1e-5,
  validationRatio: 0.1,
  maxNeuralSamplesPerEpoch: 9000,
  resume: isResuming,
  onEpochEnd: (ep) => {
    console.log(
      `   Epoch ${ep.epoch} | Train Loss: ${ep.loss} (PPL ${ep.perplexity}) | Val Loss: ${ep.valLoss} (PPL ${ep.valPerplexity}) | LR: ${ep.lr}`
    );
  },
});

const elapsed = ((Date.now() - t0) / 1000).toFixed(2);
console.log(`\n✅ Pelatihan selesai dalam ${elapsed}s!`);
console.log(`   - Mode               : ${stats.resumed ? 'RESUME (belajar dari checkpoint)' : 'FRESH (model baru)'}`);
console.log(`   - Run ke-            : ${stats.runCount}`);
console.log(`   - Vocab Size (BPE)   : ${stats.vocabSize}`);
console.log(`   - Merge Rules        : ${lm.tokenizer.merges.length}`);
console.log(`   - Neural Params      : ${stats.parameterCount.toLocaleString()}`);
console.log(`   - Samples (run ini)  : ${stats.samplesTrained.toLocaleString()}`);
console.log(`   - Samples (total)    : ${(stats.cumulativeSamples || stats.samplesTrained).toLocaleString()}`);
console.log(`   - Epochs (total)     : ${stats.cumulativeEpochs || stats.epochs}`);
console.log(`   - Corpus Tokens      : ${stats.corpusTokens.toLocaleString()}`);
console.log(`   - N-gram Contexts    : ${stats.ngramContexts.toLocaleString()}`);
console.log(`   - Final Train Loss   : ${stats.finalLoss} (PPL ${stats.perplexity})`);
console.log(`   - Final Val Loss     : ${stats.finalValLoss} (PPL ${stats.valPerplexity})`);

// Simpan checkpoint bobot model agar run berikutnya melanjutkan belajar dari sini
fs.mkdirSync(path.dirname(checkpointPath), { recursive: true });
fs.writeFileSync(checkpointPath, JSON.stringify(lm.serialize()), 'utf8');
console.log('   - Checkpoint disimpan: scripts/.cache/saipul-lm-checkpoint.json');

// Simpan statistik dengan riwayat (append ke runHistory, tidak menimpa data run lama)
let previousStats = null;
if (fs.existsSync(statsOutPath)) {
  try {
    previousStats = JSON.parse(fs.readFileSync(statsOutPath, 'utf8'));
  } catch {
    previousStats = null;
  }
}

const existingHistory = [];
if (previousStats) {
  if (Array.isArray(previousStats.runHistory)) {
    existingHistory.push(...previousStats.runHistory);
  } else if (previousStats.trainedAt) {
    // Migrasikan hasil run lama yang sebelumnya hanya berupa objek tunggal
    existingHistory.push({
      run: 1,
      trainedAt: previousStats.trainedAt,
      elapsedSeconds: previousStats.elapsedSeconds,
      mode: 'FRESH',
      epochs: previousStats.epochs,
      samplesTrained: previousStats.samplesTrained,
      corpusDocuments: previousStats.corpusDocuments,
      corpusTokens: previousStats.corpusTokens,
      finalTrainLoss: previousStats.finalTrainLoss,
      finalTrainPerplexity: previousStats.finalTrainPerplexity,
      finalValLoss: previousStats.finalValLoss,
      finalValPerplexity: previousStats.finalValPerplexity,
    });
  }
}

const currentRunSummary = {
  run: existingHistory.length + 1,
  trainedAt: new Date().toISOString(),
  elapsedSeconds: Number(elapsed),
  mode: stats.resumed ? 'RESUME' : 'FRESH',
  epochs: stats.epochs,
  cumulativeEpochs: stats.cumulativeEpochs || stats.epochs,
  samplesTrained: stats.samplesTrained,
  cumulativeSamples: stats.cumulativeSamples || stats.samplesTrained,
  corpusDocuments: stats.corpusDocuments,
  corpusTokens: stats.corpusTokens,
  finalTrainLoss: stats.finalLoss,
  finalTrainPerplexity: stats.perplexity,
  finalValLoss: stats.finalValLoss,
  finalValPerplexity: stats.valPerplexity,
};

fs.writeFileSync(
  statsOutPath,
  JSON.stringify(
    {
      trainedAt: currentRunSummary.trainedAt,
      elapsedSeconds: currentRunSummary.elapsedSeconds,
      model: stats.model,
      architecture: stats.architecture,
      mode: currentRunSummary.mode,
      runCount: currentRunSummary.run,
      vocabSize: stats.vocabSize,
      mergeRules: lm.tokenizer.merges.length,
      parameterCount: stats.parameterCount,
      contextWindow: stats.contextWindow,
      embedDim: stats.embedDim,
      hiddenDim: stats.hiddenDim,
      epochs: stats.epochs,
      cumulativeEpochs: currentRunSummary.cumulativeEpochs,
      samplesTrained: stats.samplesTrained,
      cumulativeSamples: currentRunSummary.cumulativeSamples,
      corpusDocuments: stats.corpusDocuments,
      corpusTokens: stats.corpusTokens,
      ngramContexts: stats.ngramContexts,
      finalTrainLoss: stats.finalLoss,
      finalTrainPerplexity: stats.perplexity,
      finalValLoss: stats.finalValLoss,
      finalValPerplexity: stats.valPerplexity,
      lossHistory: stats.lastRunLossHistory || stats.lossHistory,
      runHistory: [...existingHistory, currentRunSummary],
    },
    null,
    2
  ) + '\n',
  'utf8'
);
console.log(`   - Riwayat disimpan   : src/data/helpbutton/chat/saipul-lm-stats.json (total ${existingHistory.length + 1} run)`);

// Inspeksi Tokenisasi BPE
const sampleText = 'Apa hubungan kecerdasan buatan dan pembelajaran digital?';
const tokInfo = lm.tokenizer.inspect(sampleText);
console.log('\n🔤 Uji Tokenisasi BPE:');
console.log(`   Input    : "${tokInfo.text}"`);
console.log(`   Tokens   : [${tokInfo.tokens.join(', ')}]`);
console.log(`   Token IDs: [${tokInfo.ids.join(', ')}]`);
console.log(`   Jumlah   : ${tokInfo.tokenCount} token (rasio ${tokInfo.compressionRatio} char/token, UNK=${tokInfo.unknownTokens})`);
console.log(`   Decode   : "${lm.tokenizer.decode(tokInfo.ids)}"`);

// Uji Generasi Bebas Berbasis Referensi
const testPrompts = [
  'apa itu RAG dan semantic search?',
  'mengapa fotografi penting dalam pembelajaran?',
  'apa kelebihan Vite dan Tailwind CSS?',
];

console.log('\n✨ Uji Generasi Autoregressive (token-demi-token):');
for (const prompt of testPrompts) {
  const passages = retrieveReferencePassages(prompt, kb, 3);
  const refs = passages.map((p) => p.content);
  const gen = lm.generate(`<Q> ${prompt} <A>`, {
    references: refs,
    maxNewTokens: 56,
    temperature: 0.42,
    topK: 8,
    topP: 0.82,
    repetitionPenalty: 1.25,
    neuralWeight: 0.12,
    referenceBoost: 0.80,
    seed: 123,
  });
  console.log(`\n   Prompt : "${prompt}"`);
  console.log(`   Output : "${gen.text}"`);
  console.log(`   Meta   : ${gen.tokenCount} token | PPL ${gen.perplexity} | Stop: ${gen.stopReason}`);
  console.log(`   Refs   : ${passages.map((p) => `${p.sourceLabel}:"${p.title}"`).join(' · ')}`);
}
