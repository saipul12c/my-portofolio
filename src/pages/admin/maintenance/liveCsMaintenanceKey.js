/**
 * KUNCI DEKRIPSI konteks maintenance untuk /live-cs/privacy & /live-cs/security.
 *
 * File ini SENGAJA hanya diimpor oleh MaintenanceAdminLogin (halaman login
 * console maintenance yang tersembunyi) dan tidak oleh file publik mana pun,
 * sehingga kunci ini hanya ikut terbundel ke chunk lazy halaman login
 * maintenance. Halaman transparansi publik hanya menerima ciphertext
 * (src/data/liveCsContexts.js) dan tidak akan pernah bisa mendekripsinya
 * dari URL langsung — kunci hanya berpindah lewat sessionStorage saat
 * tautan diklik dari halaman login maintenance.
 *
 * Jangan impor file ini dari komponen lain. Bila kunci perlu dirotasi,
 * generate pasangan AES-GCM baru dan perbarui ciphertext payload-nya.
 */
export const LIVE_CS_MAINTENANCE_KEY_B64 = 'ckUpApnamK+WBRD8A53Mjs0EG+/em9HApV3wliAxvC8=';
