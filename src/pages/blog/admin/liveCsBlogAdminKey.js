/**
 * KUNCI DEKRIPSI konteks blog-admin untuk /live-cs/privacy & /live-cs/security.
 *
 * File ini SENGAJA hanya diimpor oleh BlogAdminLogin (dan tab dashboard
 * admin maintenance untuk mengelola ciphertext-nya). Kunci ini tidak
 * ikut terbundel ke halaman transparansi publik: halaman tersebut hanya
 * menerima ciphertext (src/data/liveCsContexts.js) dan tidak akan pernah
 * bisa mendekripsinya dari URL langsung — kunci hanya berpindah lewat
 * sessionStorage saat tautan diklik dari halaman login blog admin.
 */
export const LIVE_CS_BLOG_ADMIN_KEY_B64 = '+q7Vhm353FEYWAGfATUvGXFFi9O/iMAWb8rolmzvSlA=';
