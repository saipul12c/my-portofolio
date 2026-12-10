/**
 * Netlify Function Wrapper for Contact Proxy (/api/contact)
 * Endpoint: /.netlify/functions/contact -> diproksikan dari /api/contact
 *
 * Sengaja memakai named import/export `handler` (bukan default):
 * bundler Netlify (esbuild -> CJS) membungkus default-import ESM sehingga
 * `import_contact.default` bukan function dan memicu 502 di produksi.
 */

import { handleContactEvent } from '../../api/contact.js';

export const handler = async (event) => {
  return await handleContactEvent(event);
};
