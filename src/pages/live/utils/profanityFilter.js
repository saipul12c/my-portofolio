/**
 * Utilitas Filter Kata Kasar (Profanity Filter)
 * Membantu menjaga komunitas tetap bersih dan profesional.
 */

const BAD_WORDS = [
  // Indonesian (Extreme)
  'anjing', 'babi', 'monyet', 'bangsat', 'memek', 'kontol', 'jembut', 'asu', 'perek', 'lonte', 'bajingan', 'pelacur',
  'setan', 'iblis', 'pukimak', 'bodoh', 'tolol', 'goblok', 'idiot', 'gila', 'sinting', 'sarap',
  // English (Extreme)
  'fuck', 'shit', 'asshole', 'bitch', 'cunt', 'dick', 'pussy', 'bastard', 'piss', 'nigger', 'faggot'
];

/**
 * Memeriksa apakah teks mengandung kata-kata terlarang.
 * @param {string} text 
 * @returns {boolean}
 */
export const sanitizeCustomWords = (words) => (Array.isArray(words) ? words : [])
  .map((w) => String(w || '').toLowerCase().trim())
  .filter((w) => /^[a-z0-9]+$/.test(w));

export const containsProfanity = (text, customWords = []) => {
  if (!text) return false;
  const words = [...BAD_WORDS, ...sanitizeCustomWords(customWords)];
  return words.some(word => {
    // Gunakan word boundary regex agar tidak salah mendeteksi substring dalam kata legal (misal "asuransi" memuat "asu")
    const regex = new RegExp(`\\b${word}\\b`, 'i');
    return regex.test(text);
  });
};

/**
 * Membersihkan teks dengan mengganti kata terlarang dengan asteris (*).
 * @param {string} text 
 * @returns {string}
 */
export const cleanProfanity = (text) => {
  if (!text) return text;
  let cleaned = text;
  BAD_WORDS.forEach(word => {
    const regex = new RegExp(`\\b${word}\\b`, 'gi');
    cleaned = cleaned.replace(regex, '*'.repeat(word.length));
  });
  return cleaned;
};
