/**
 * Test jalur AI Live Discussion (fungsi murni):
 * deteksi mention, ekstraksi query, konteks percakapan,
 * antrean serial terbatas, dan jendela ringkasan.
 *
 * Jalankan: node test/testLiveAiRoom.js  (atau npm run test:live-ai)
 */
import assert from 'node:assert/strict';
import {
  isAiMentioned,
  extractAiQuery,
  buildAiHistory,
  createSerialQueue,
  summarizeMessages,
  extractSuggestions,
} from '../src/pages/live/utils/saipulRoomIntegration.js';

let passed = 0;
const check = (name, fn) => {
  fn();
  passed += 1;
  console.log(`  ok - ${name}`);
};

console.log('Live AI room: mention detection');
check('plain mention triggers', () => {
  assert.equal(isAiMentioned('@Saipul jelaskan hooks'), true);
  assert.equal(isAiMentioned('halo @ai tolong bantu'), true);
  assert.equal(isAiMentioned('@bot ringkas dong'), true);
});
check('mention inside code block does not trigger', () => {
  assert.equal(isAiMentioned('contoh:\n```js\nconst x = "@saipul"\n```'), false);
  assert.equal(isAiMentioned('pakai `@saipul` untuk memanggil'), false);
});
check('email-like text does not trigger', () => {
  assert.equal(isAiMentioned('kirim ke user@ai.com ya'), false);
  assert.equal(isAiMentioned('halo@saipul.co.id'), false);
});
check('extractAiQuery strips mention and code', () => {
  assert.equal(extractAiQuery('@Saipul apa itu useEffect?'), 'apa itu useEffect?');
  assert.equal(extractAiQuery('tolong @ai jelaskan `bigo`'), 'tolong jelaskan');
});

console.log('Live AI room: conversation history');
check('buildAiHistory reverses to chronological and caps', () => {
  const newestFirst = Array.from({ length: 15 }, (_, i) => ({
    username: i % 3 === 0 ? 'Saipul AI' : 'Member',
    content: `pesan ${14 - i}`,
  }));
  const history = buildAiHistory(newestFirst, 10);
  assert.equal(history.length, 10);
  assert.equal(history[0].content, 'pesan 5');
  assert.equal(history[9].content, 'pesan 14');
  assert.equal(history[9].role, 'assistant'); // pesan terbaru (i=0) adalah milik bot
});
check('buildAiHistory annotates media-only messages', () => {
  const history = buildAiHistory([
    { username: 'A', content: '', media_url: 'https://x.supabase.co/storage/v1/object/public/live_discussion_media/u/voice-1.webm' },
    { username: 'B', content: '', media_url: 'https://x.supabase.co/m/foto-liburan.png' },
    { username: 'C', content: 'teks biasa' },
  ]);
  assert.deepEqual(history, [
    { role: 'user', content: 'teks biasa' },
    { role: 'user', content: '[gambar]' },
    { role: 'user', content: '[voice note]' },
  ]);
});

check('extractSuggestions filters and caps metadata suggestions', () => {
  assert.deepEqual(extractSuggestions({ suggestedTopics: [' satu ', '', 42, 'dua', 'tiga', 'empat'] }), ['satu', 'dua', 'tiga']);
  assert.deepEqual(extractSuggestions({ suggestions: ['a'] }), ['a']);
  assert.deepEqual(extractSuggestions(null), []);
});

check('buildAiHistory filters empty and maps bot role', () => {
  const history = buildAiHistory([
    { username: 'Saipul AI', content: 'jawaban bot' },
    { username: 'A', content: '   ' },
    { username: 'B', content: 'halo' },
  ]);
  assert.deepEqual(history, [
    { role: 'user', content: 'halo' },
    { role: 'assistant', content: 'jawaban bot' },
  ]);
});

console.log('Live AI room: serial queue');
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
{
  const queue = createSerialQueue(2);
  const order = [];
  const first = queue.enqueue(async () => { await delay(30); order.push('first'); return 'one'; });
  const second = queue.enqueue(async () => { order.push('second'); return 'two'; });
  const dropped = queue.enqueue(async () => { order.push('third'); return 'three'; });

  assert.equal(await dropped, null, 'tugas ketiga ditolak saat antrean penuh');
  assert.equal(await first, 'one');
  assert.equal(await second, 'two');
  assert.deepEqual(order, ['first', 'second'], 'tugas berjalan serial berurutan');
  passed += 1;
  console.log('  ok - queue runs serially and drops when full');

  const failing = queue.enqueue(async () => { throw new Error('boom'); });
  await assert.rejects(failing, /boom/);
  const afterError = await queue.enqueue(async () => 'recovered');
  assert.equal(afterError, 'recovered', 'antrean tetap hidup setelah tugas gagal');
  passed += 1;
  console.log('  ok - queue survives task errors');
}

console.log('Live AI room: summarizer window');
check('summarizeMessages uses wider window than the old 15-message slice', () => {
  const messages = Array.from({ length: 70 }, (_, i) => ({
    username: `User${i % 4}`,
    content: i === 5
      ? 'Diskusi panjang tentang deployment react dan caching browser untuk performa'
      : `obrolan santai nomor ${i} tentang kopi dan musik sore ini`,
    timestamp: i,
    created_at: new Date(1700000000000 + i * 1000).toISOString(),
  }));
  const summary = summarizeMessages(messages);
  assert.ok(summary.points.some((p) => p.includes('70 pesan')), 'total pesan yang diringkas ikut dilaporkan');
  assert.ok(summary.topic.length > 0);
});

console.log(`\nAll ${passed} checks passed.`);
