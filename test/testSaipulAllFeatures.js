/**
 * Test fitur SaipulAI lintas-slice (persistensi/admin/CI):
 * migrasi SQL, service sinkronisasi, ReportModal, SystemStatus, workflow CI,
 * dan (bila sudah ada) OpenAPI. File-based assertions agar aman di Node
 * tanpa import.meta.env browser (supabaseClient tidak diimpor di sini).
 *
 * Jalankan: node test/testSaipulAllFeatures.js
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

let passed = 0;
const check = (name, fn) => {
  fn();
  passed += 1;
  console.log(`  ok - ${name}`);
};

console.log('SaipulAI all features: Supabase migration');
check('SQL migration exists with all 5 tables', () => {
  const sqlPath = join(root, 'database_supa/supabase-saipulai.sql');
  assert.equal(existsSync(sqlPath), true, 'database_supa/supabase-saipulai.sql tidak ditemukan');
  const sql = readFileSync(sqlPath, 'utf8');
  for (const table of [
    'saipul_chat_reports',
    'saipul_feedback',
    'saipul_analytics_events',
    'saipul_chat_sessions',
    'saipul_kb_documents',
  ]) {
    assert.ok(sql.includes(table), `migrasi tidak menyebut tabel ${table}`);
  }
});
check('SQL migration enables RLS on all tables', () => {
  const sql = read('database_supa/supabase-saipulai.sql');
  const enables = sql.match(/ENABLE ROW LEVEL SECURITY/g) || [];
  assert.ok(enables.length >= 5, `ENABLE ROW LEVEL SECURITY hanya ${enables.length}x (perlu >= 5)`);
});

console.log('SaipulAI all features: sync service');
check('sync service exposes syncReport/syncFeedback/flushQueue (text check, no import)', () => {
  const svcPath = join(root, 'src/services/saipulSyncService.js');
  assert.equal(existsSync(svcPath), true, 'src/services/saipulSyncService.js tidak ditemukan');
  const svc = readFileSync(svcPath, 'utf8');
  for (const name of ['syncReport', 'syncFeedback', 'flushQueue', 'getQueueSize', 'syncAnalyticsEvent']) {
    assert.ok(svc.includes(name), `service tidak memuat ${name}`);
  }
  assert.ok(svc.includes('saipul_remote_queue'), 'service tidak memakai antrean saipul_remote_queue');
});

console.log('SaipulAI all features: ReportModal');
check('ReportModal wires syncReport and drops the old misleading promise', () => {
  const modal = read('src/components/helpbutton/chat/components/logic/components/ReportModal.jsx');
  assert.ok(modal.includes('syncReport'), 'ReportModal tidak memanggil syncReport');
  assert.equal(
    modal.includes('Tim kami akan meninjau laporan ini'),
    false,
    'ReportModal masih memuat janji lama "Tim kami akan meninjau laporan ini"'
  );
  assert.ok(modal.includes('remoteStatus'), 'ReportModal tidak menyimpan remoteStatus pada catatan lokal');
});

console.log('SaipulAI all features: SystemStatus + CI + OpenAPI');
check('SystemStatus ping live /api/saipul', () => {
  const status = read('src/pages/status/SystemStatus.jsx');
  assert.ok(status.includes("fetch('/api/saipul'") || status.includes('fetch("/api/saipul"'), 'SystemStatus tidak fetch /api/saipul');
  assert.ok(status.includes('AbortSignal.timeout'), 'SystemStatus tidak memakai timeout ping');
});
check('CI workflow runs npm test', () => {
  const wfPath = join(root, '.github/workflows/test.yml');
  assert.equal(existsSync(wfPath), true, '.github/workflows/test.yml tidak ditemukan');
  const wf = readFileSync(wfPath, 'utf8');
  assert.ok(wf.includes('npm test'), 'workflow tidak menjalankan npm test');
  assert.ok(wf.includes('npm run build'), 'workflow tidak menjalankan build');
});
check('OpenAPI (skip bila belum ada dari slice paralel)', () => {
  const openapiPath = join(root, 'public/openapi.json');
  if (!existsSync(openapiPath)) {
    console.log('    (openapi.json belum ada — skip)');
    return;
  }
  const spec = JSON.parse(readFileSync(openapiPath, 'utf8'));
  assert.ok(spec.paths && Object.keys(spec.paths).length > 0, 'openapi.json tidak punya paths');
});

console.log(`\nAll ${passed} checks passed.`);
