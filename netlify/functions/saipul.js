/**
 * Netlify Function Wrapper for SaipulAI API
 * Endpoint: /.netlify/functions/saipul -> diproksikan dari /api/saipul
 *
 * Sengaja memakai named import/export `handler` (bukan default) agar
 * bundler Netlify (esbuild -> CJS) tidak salah membungkus default-import.
 */

import { handleNetlifyEvent } from '../../api/saipul.js';

export const handler = async (event) => {
  return await handleNetlifyEvent(event);
};
