/**
 * Netlify Function Wrapper untuk Dynamic Sitemap (/sitemap.xml)
 * Endpoint: /.netlify/functions/sitemap -> dipetakan dari /sitemap.xml via netlify.toml
 *
 * Sengaja memakai named import/export `handler` (bukan default) agar
 * bundler Netlify (esbuild -> CJS) tidak salah membungkus default-import
 * (`import_sitemap.default is not a function` -> 502 di produksi).
 */

import { handler } from '../../api/sitemap.js';

export { handler };
