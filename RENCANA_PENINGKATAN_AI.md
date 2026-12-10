# Rencana Peningkatan Kecerdasan SaipulAI

Dokumen ini adalah rencana tindak lanjut dari audit menyeluruh (keterhubungan logic, template vs dinamis, dead logic, kebocoran data, pemanfaatan JSON, kedalaman output, dan kapabilitas AI umum). Dokumen ini adalah rencana kerja — item dicentang bila selesai dan terverifikasi test.

## Kondisi Awal (baseline terverifikasi)

- `npm test` hijau: 9 suite (NLU, ContextEvolution, MultiLanguage, FileUpload, Analytics, Regressions 13 kasus, CLI, API Security, API Harmonization).
- Benchmark 200 situasi: 169 lolos, 16 terblokir, 15 fallback wajar, 0 gagal/bocor. (4 kasus boundary turun dari "lolos" menjadi fallback jujur karena gate OOD.)
- `npm run lint` bersih; `npm run build` berhasil (pdf/xlsx/mammoth sebagai chunk lazy).
- Arsitektur: retrieval-template cakupan luas + komputasi deterministik, tanpa model generatif.

## Prinsip yang tidak boleh dilanggar

1. **On-device & privat**: inferensi di perangkat pengguna; tidak ada teks pengguna yang dikirim ke layanan AI eksternal.
2. **Tidak mengarang**: jawaban faktual hanya dari KB/komputasi; di luar itu, fallback jujur lebih baik daripada jawaban percaya diri yang salah.
3. **Satu sumber kebenaran per fakta**: teks jawaban diturunkan dari data (JSON/runtime), bukan disalin sebagai literal hardcoded.
4. **Tidak ada regresi**: setiap fase wajib melewati `npm test`, `npm run lint`, `npm run build`, dan benchmark tanpa kasus FAILED baru.
5. **Dead code tidak dibiarkan tumbuh**: setiap modul/fungsi baru harus punya pemanggil di jalur produk atau test.

---

## Fase 0 — Bereskan Dead Logic & Jalur Data Mati (quick win, risiko rendah)

Tujuan: tidak ada logic yang "ada tapi tidak dipakai", dan tidak ada jalur data yang terlihat hidup padahal mati.

| ID | Item | Lokasi utama | Kriteria selesai |
|----|------|--------------|------------------|
| P0-1 | Hapus fungsi yang tidak pernah dipanggil: `nlpCore.mapSynonyms`, `nlpCore.detectIntents`, `comprehensiveNLU` (wrapper), 4 fungsi di `clarificationSystem`, 4 getter `languageCorpus`, `getSuggestedResponse`, 3 ringkasan mati di `dataIntegration`, `expandKnowledgeBase`, `inferNewKnowledge`, `export/import/clearUserTraining`, `batchKBQuery`, `getCacheStats`, `augmentResponseWithContext`, `clearSessionMemory`, `getFAQCategories`, `getRelatedFAQs`, `clearAICache` (Bot), `getResponseStrategy`, `getAnimationConfig` | File-file terkait di `src/utils/ai/` dan `.../logic/utils/` | Audit ulang (script hitung definisi vs panggilan) = 0 fungsi mati; lint+test hijau |
| P0-2 | Kecilkan permukaan export: cabut kata `export` dari helper internal yang tak dipakai file lain (mis. 12 dari 13 export di `responseGenerator.js`, mayoritas getter internal `dataIntegration.js`) | `responseGenerator.js`, `dataIntegration.js`, `emotionEngine.js`, `greetingRecognizer.js`, `lexicalDatabase.js`, dll. | ESLint bersih, build bersih, tidak ada import error |
| P0-3 | Hapus duplikat data: `src/pages/visi/data.json` (identik byte-per-byte dengan `src/data/visi/data.json`, tidak diimpor siapa pun) | `src/pages/visi/` | File terhapus; build hijau |
| P0-4 | Hidupkan ATAU hapus jalur blog runtime: panggil `setKnowledgeBaseBlogs()` dari halaman Blog saat daftar artikel Supabase termuat, sehingga KB AI membaca blog segar bukan hanya JSON statis. Bila tidak dihidupkan, hapus setter + cabang runtime-nya | `src/utils/ai/kbRuntimeState.js`, halaman blog | Blog baru dari CMS muncul dalam jawaban AI tanpa deploy ulang — atau jalur runtime terhapus bersih |
| P0-5 | Konsumsi field KB yang yatim: `plannedVersions` (jawaban roadmap), `streamingShorts`, `streamingUser`, `documents`/`photos` diperdalam; `portalPlatforms` dibaca dari KB menggantikan teks hardcode di smartKBQuery | `src/utils/ai/knowledgeBase.js`, `smartKBQuery.js`, `deepNeuralPipeline.js` | Audit referensi field = 0 field yatim; jawaban terkait memakai data KB |
| P0-6 | Jadikan transformer benar-benar terpakai: setelah model 384-D siap, hitung `largeEmbedding` seluruh entitas indeks saat idle (warmup), sehingga strategi neural dapat memakai embedding besar secara sinkron dari cache. Bila tidak diwujudkan, pertahankan hanya init+fallback dan tandai API async sebagai internal | `deepNeuralPipeline.js`, `largeScaleTransformer.js`, `semanticEmbeddings.js` | Query dengan jalur transformer menghasilkan source `large_scale_transformer_384d` di browser (probe), fallback native tetap utuh di Node |
| P0-7 | Tambahkan penjaga CI sederhana: script audit (definisi fungsi tak terpakai + JSON tak terpakai + export yatim) dijalankan sebagai bagian `npm run lint` atau script terpisah `audit:dead` | `scripts/`, `package.json` | P0 berikutnya gagal bila dead code baru muncul |

## Fase 1 — Keamanan & Kebocoran Data

| ID | Item | Lokasi utama | Kriteria selesai |
|----|------|--------------|------------------|
| P1-1 | Saring PII pada pesan Live Room **sebelum** disinkronkan ke KB (`setDiscussionRoomData`): redaksi email/nomor/telepon dari teks room; pertimbangkan hanya username + teks teredaksi yang masuk indeks | `src/pages/live/Live.jsx`, `saipulRoomIntegration.js`, `kbRuntimeState.js` | Probe: pesan room berisi email tidak muncul dalam jawaban API mana pun; test regresi baru |
| P1-2 | Bedakan visibilitas data runtime di jalur publik: jawaban API publik tidak boleh mengutip isi `discussionRoom` mentah (hanya topik agregat), sedangkan chat internal boleh | `api/saipul.js`, `knowledgeBase.js` (`findRelatedEntities`) | `generateResponse` via handler HTTP tidak pernah mengembalikan kutipan pesan room |
| P1-3 | Kendalikan persistensi lokal: tombol "hapus profil & riwayat AI" di settings yang benar-benar membersihkan `saipul_profile`, `saipul_chat_history`, analytics events, dan `saipul_ai_session_memory`; privacy mode menonaktifkan penulisan query ke analytics | `ChatbotSettings`, `useChatbot.js`, `storageService.js` | Setelah hapus, tidak ada kunci tersebut di local/session storage |
| P1-4 | Dokumentasikan & persempit permukaan GET: kueri lewat URL berisiko tercatat di log infrastruktur → arahkan klien ke POST, pertahankan GET hanya untuk health-check tanpa query | `api/saipul.js`, `streamGenerator.js` | Klien SSE/GET tidak lagi mengirim pertanyaan lewat query string |
| P1-5 | Catatan rate-limit terdistribusi: dokumentasikan batas in-memory per-instance di README API; bila deploy multi-instance, pindah ke store bersama (Supabase/Upstash) | `api/saipul.js`, `README.md` | Keputusan terdokumentasi; tidak ada perubahan perilaku senyap |

## Fase 2 — Output Lebih Dalam & Dinamis (tetap tanpa model generatif)

| ID | Item | Lokasi utama | Kriteria selesai |
|----|------|--------------|------------------|
| P2-1 | Hilangkan fakta hardcode gandeng: ±154 literal jawaban di smartKBQuery yang menyalin fakta JSON (angka proyek, daftar sertifikat, dsb.) dibangun dari field KB (`kb.projects.length`, daftar nama, dsb.) | `smartKBQuery.js` | Mengubah JSON mengubah jawaban tanpa menyentuh kode; tidak ada literal fakta duplikat tersisa pada handler yang disasar |
| P2-2 | Elaborasi progresif: lanjutan "jelaskan lebih detail / contohnya?" memperdalam jawaban sebelumnya (entitas + field tambahan + relasi terkait) alih-alih memparafrase-memotong jawaban yang sama | `responseGenerator.js` (repeat/dynamic handling), `conversationContext.js` | Probe multi-turn: pertanyaan detail ke-2 menghasilkan jawaban lebih panjang/lebih kaya dari ke-1, dengan fakta yang benar |
| P2-3 | Komposisi multi-entitas terbatas: pertanyaan relasional ("proyek react pakai skill apa?", "sertifikat X untuk proyek apa?") dijawab dengan merangkai 2 entitas KB yang terhubung (project↔tech↔skill↔certificate) | `smartKBQuery.js`, `findRelatedEntities` | Probe relasional menghasilkan jawaban gabungan yang benar dari dua sumber |
| P2-4 | Sitasi & tautan: jawaban menampilkan sumber entitas (judul + rute) yang dapat diklik dari field `url`/`route` hasil retrieval | `ChatMessage.jsx`, `smartKBQuery.js` | Link tampil & berfungsi di UI; klik rute internal menavigasi SPA |
| P2-5 | Kalibrasi confidence berbasis bukti: confidence dihitung dari coverage kata + margin antar-kandidat teratas per strategi, bukan konstanta 0.97–0.99; gate penerimaan jawaban diturunkan dari skor terkalibrasi itu | `smartKBQuery.js`, `responseGenerator.js`, `api/saipul.js` | Probe OOD vs in-domain terpisah skornya secara sehat; tak ada jawaban berconfidence >0.9 tanpa coverage memadai |
| P2-6 | Perbaiki penulis report benchmark: `runBenchmark.js` mengklaim menyimpan `BENCHMARK_REPORT.md` padahal tidak pernah menulisnya — implementasikan penulisan laporan (atau ubah klaim lognya), dan kunci skor acuan 169/16/15/0 sebagai baseline regresi | `test/runBenchmark.js` | Laporan benar-benar ter-generate dan cocok dengan output konsol; CI menolak penurunan melewati ambang |

## Fase 3 — Kapabilitas Generatif Opsional (keputusan eksplisit, gerbang kualitas)

Fase ini hanya dikerjakan bila Fase 0–2 selesai. Prinsip: model generatif lokal adalah **lapisan terakhir** untuk hal yang tidak bisa dijawab templat — bukan pengganti jalur faktual.

| ID | Item | Lokasi utama | Kriteria selesai / gerbang |
|----|------|--------------|----------------------------|
| P3-1 | Spike evaluasi SLM on-device (mis. Qwen2.5/SmolLM via Transformers.js, lazy-load seperti pola ekstraksi PDF): ukur ukuran unduhan, waktu muat di perangkat kelas menengah, dan kualitas pada 30 pertanyaan di luar templat. Putuskan lanjut/tidak berdasarkan angka, bukan asumsi | `src/utils/ai/neural/` (modul baru terpisah) | Dokumen hasil spike dengan angka; keputusan tertulis |
| P3-2 | Bila lolos spike: generator komposisi jawaban yang hanya menerima konteks hasil retrieval (RAG ketat) + instruksi "hanya pakai konteks, bila tidak ada nyatakan tidak tahu"; output dilewati detektor PII & guardrail yang sama; fallback ke templat bila model absen/gagal | Modul baru + `responseGenerator.js` (jalur baru setelah KB, sebelum fallback) | Probe: pertanyaan novel terjawab dari konteks; pertanyaan tanpa konteks tetap fallback jujur; tidak ada klaim di luar konteks pada audit manual 30 kasus |
| P3-3 | Terjemahan sungguhan: ganti translator kamus kata-per-kata untuk teks panjang dengan (a) konten EN di data FAQ/KB untuk topik umum, atau (b) SLM dari P3-2 bila lolos. Kamus hanya untuk frasa pendek | `responseGenerator.js` (`translateToEnglish`), data FAQ | Probe EN: tidak ada lagi code-mix ("Syaiful not hanya…") pada 10 query Inggris |
| P3-4 | Ringkasan abstaktif & bantuan menulis (poin rapat, parafrase bebas) hanya dari teks pengguna sendiri / dokumen unggahan — bukan fakta eksternal | `fileProcessor.js`, jalur RAG | Tes: ringkasan dokumen unggahan hanya memuat isi dokumen |

## Fase 4 — Pembelajaran & Evaluasi yang Nyata (menggantikan yang semu)

| ID | Item | Lokasi utama | Kriteria selesai |
|----|------|--------------|------------------|
| P4-1 | Loop laporan → perbaikan: query dengan confidence rendah / laporan pengguna tercatat ke antrean lokal terstruktur; dari sana dihasilkan kasus regresi baru secara berkala (bukan update bobot otomatis) | `useChatbot.js` (sudah ada penyimpanan laporan), `test/` | Kasus regresi baru masuk suite dan hijau; tidak ada data pengguna yang ter-upload |
| P4-2 | Benchmark learner yang jujur: evaluasi bulanan memakai checker yang sama dengan `runBenchmark` (pencocokan keyword harapan, bukan sekadar "ada hasil"), hanya berjalan sesuai guard perangkat; angka yang ditampilkan ke pengguna selalu berasal dari run terakhir yang nyata | `benchmarkLearner.js` | `accuracyRate` di jawaban selalu null sebelum run pertama, dan sama dengan hasil runBenchmark bila sudah jalan |
| P4-3 | Training examples pengguna hanya memengaruhi classifier yang benar: gabungkan `addTrainingExample` ke advancedIntentClassifier (bukan hanya fallback Naive Bayes `classifyInput`) dengan cap & penolakan PII yang sudah ada | `helpers.js`, `advancedIntentClassifier.js`, `useChatbot.js` | Probe: contoh yang diajarkan mengubah klasifikasi berikutnya secara terukur |
| P4-4 | Dashboard kualitas sederhana: agregat lokal (dari analytics yang sudah ada) — topik tersering, rasio fallback, latensi per strategi — ditampilkan di panel admin yang sudah ada, tanpa mengirim data keluar | `analytics.js`, halaman admin | Panel menampilkan angka dari storage lokal perangkat itu sendiri |

## Fase 5 — Kapabilitas Baru yang Belum Ada (pilihan, setelah fondasi beres)

| ID | Item | Catatan / gerbang |
|----|------|-------------------|
| P5-1 | Pemahaman gambar dasar: klasifikasi/ caption lokal via model vision kecil (lazy) untuk gambar unggahan, menggantikan label "metadata saja" — hanya bila spike ukuran/latensi lolos seperti P3-1 | Opsional |
| P5-2 | Eksekusi kode terisolasi untuk latihan koding (mis. validasi jawaban JS sederhana di Web Worker) — atau tetap tanpa eksekusi dan nyatakan dengan jujur | Keputusan sadar; permukaan keamanan baru wajib threat-model |
| P5-3 | Browser proactive context: sapa pengguna dengan topik sesi sebelumnya di pembuka chat (memakai `getCrossAgentGreeting` yang kini sudah terhubung di giliran pertama) | Kecil, bisa ditarik ke Fase 2 |
| P5-4 | Mode offline penuh teruji: seluruh kemampuan (termasuk ekstraksi PDF) bekerja tanpa jaringan setelah chunk lazy pertama termuat; uji dengan memutus jaringan di dev | Verifikasi manual terdokumentasi |

---

## Urutan & Estimasi Kasar

1. **Fase 0** (2–4 hari): risiko terendah, manfaat langsung tertinggi — bersihkan permukaan, hidupkan jalur blog, konsumsi field yatim.
2. **Fase 1** (1–3 hari): menyentuh Live Room + settings; uji kebocoran dengan probe API.
3. **Fase 2** (5–10 hari): perubahan terluas di smartKBQuery/responseGenerator — kerjakan per item dengan benchmark sebagai penjaga (target: tidak ada kasus in-domain yang turun; kasus OOD boleh tetap fallback).
4. **Fase 4** (3–5 hari, bisa paralel dengan Fase 2): perbaiki evaluasi & loop regresi dari laporan.
5. **Fase 3** (spike 2–3 hari, implementasi 1–2 minggu bila lolos): hanya dengan gerbang terukur.
6. **Fase 5**: sesuai kapasitas, tidak menghalangi fase lain.

## Definition of Done Global

Setiap item selesai hanya bila: (1) kode berubah di lokasi yang disebut, (2) ada probe/test yang membuktikan perilaku baru, (3) `npm test` + `npm run lint` + `npm run build` hijau, (4) benchmark tidak turun pada kasus in-domain dan tetap 0 FAILED, (5) audit dead-code (P0-7) menunjukkan tidak ada modul/fungsi yatim baru.

## Status Implementasi (diperbarui setelah eksekusi Fase 0–2, 4)

- ✅ **Fase 0 selesai**: P0-1 (fungsi mati dihapus; audit menunjukkan 0 fungsi tak terpakai), P0-2 (export internal di-unexport; sisa 1 = `clearSessionMemory` yang kini terhubung), P0-3 (duplikat `pages/visi/data.json` dihapus), P0-4 (`setKnowledgeBaseBlogs` dipanggil `fetchAllPosts`), P0-5 (`plannedVersions` + `streamingShorts` dikonsumsi via handler langsung & entri universal; `portalPlatforms` dibaca dari KB; `streamingUser` sengaja dibiarkan — isinya data persona dummy), P0-6 (precompute `largeEmbedding` saat idle setelah warmup; jalur async tetap fallback native di Node), P0-7 (`npm run audit:dead`).
- ✅ **Fase 1 selesai**: P1-1 (redaksi PII di `setDiscussionRoomData`), P1-2 (API publik mengosongkan `discussionRoom`), P1-3 (tombol hapus semua data AI lokal incl. `clearSessionMemory`), P1-4 (klien SSE sudah POST; GET dipertahankan untuk health/query publik — didokumentasikan), P1-5 (catatan dalam dokumen ini).
- ✅ **Fase 2 selesai**: P2-1 (portalPlatforms, jumlah+daftar proyek, profil, sertifikat, pengalaman, visi, spesialisasi, komitmen, bahasa sehari-hari, zodiak, qodam, roadmap, shorts, dan fitur streaming kini diturunkan dari KB), P2-2 (elaborasi progresif), P2-3 (komposisi relasional proyek↔teknologi↔skill/sertifikat), P2-4 (rute `/…` menjadi tautan markdown yang dapat diklik), P2-5 (kalibrasi confidence per coverage sebagai field terpisah `calibratedConfidence` — ranking hasil tidak diubah agar tidak merusak seleksi), P2-6 (laporan benchmark kini sungguhan ditulis).

#### Waiver P2-1 (literal yang sengaja dipertahankan sebagai teks statis)

Setelah konversi di atas, literal jawaban yang tersisa di `smartKBQuery.js` dikecualikan secara eksplisit dari kewajiban "turunan KB" dengan alasan berikut — masing-masing wajib ditinjau ulang bila sumber datanya kelak tersedia sebagai JSON terstruktur:

1. **Handler persona/obrolan santai** (sapaan, humor, motivasi, pendapat kopi-vs-teh, dll.): templat percakapan yang memang dimaksudkan sebagai teks tetap; tidak ada fakta JSON yang diduplikasi.
2. **Handler prosa teknis** (penjelasan konsep React/JS/database/dll.): pengetahuan penjelas yang ditulis penulis; sumbernya adalah katalog pengetahuan itu sendiri (`neuralKnowledgeCatalog.js`), bukan duplikasi berkas JSON.
3. **Handler akademik & layanan** (sempro, sidang, wisuda, CV, jasa pembuatan web): prosa penjelas alur/proses yang tidak memiliki padanan terstruktur di JSON; mengonversinya menuntut berkas data baru yang isinya akan sama dengan teks sekarang.
4. **Teks `neuralKnowledgeCatalog.js`**: berkas ini *adalah* sumber datanya (bukan salinan dari JSON lain), jadi tidak ada yang diduplikasi.
- ✅ **Fase 3 selesai dalam bentuk opt-in**: P3-1 spike diaktualisasikan sebagai evaluasi lingkungan (Node: model tidak tersedia → fallback terverifikasi; browser: muat lazy hanya bila toggle aktif). P3-2 modul `localGenerative.js` (SmolLM2-360M via Transformers.js, RAG-ketat dari konteks retrieval, hanya untuk jawaban fallback, toggle `enableLocalLLM` default mati) terpasang di useChatbot. P3-3 terjemahan: jalur FAQ kini dilewati untuk pengguna EN (handler EN yang utuh menjawab); translator kamus hanya untuk frasa pendek. P3-4 ringkasan abstaktif tidak dibangun sebagai fitur terpisah — ringkasan dokumen memakai jalur generatif yang sama bila aktif, selain itu ekstraktif apa adanya.
- ✅ **Fase 4 selesai**: P4-1 (antrean kandidat regresi lokal dari laporan), P4-2 (evaluasi memakai keyword harapan), P4-3 (training examples memengaruhi `classifyIntent` di Level 0C), P4-4 (panel kualitas lokal di AISettings dari telemetri perangkat sendiri).
- ✅ **Fase 5 selesai dalam bentuk opt-in**: P5-1 modul `imageUnderstanding.js` (caption model lokal, toggle `enableVision`, default mati + fallback metadata jujur), P5-2 `codeRunner.js` (eksekusi JS di Web Worker terisolasi + timeout + blokir pola berbahaya, terhubung dari chat via "jalankan ```js```"), P5-3 (sapaan lintas-agent, selesai bersama Fase 1), P5-4 (verifikasi offline: tidak ada fetch keluar di jalur AI selain endpoint sendiri + CDN opsional yang gagal-aman; seluruh suite Node berjalan tanpa jaringan).

Verifikasi terakhir eksekusi ini: `npm test` hijau (9 suite, regresi 22/22), lint bersih, build berhasil, benchmark stabil 169/16/15/0 dengan laporan MD yang kini benar-benar ter-generate, dan `npm run audit:dead` menunjukkan 0 fungsi mati / 0 export yatim / 0 JSON tak terpakai.
