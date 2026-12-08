/**
 * Netlify Function Wrapper untuk Dynamic Sitemap (/sitemap.xml)
 * Endpoint: /.netlify/functions/sitemap -> dipetakan dari /sitemap.xml via netlify.toml
 */

import sitemapHandler from '../../api/sitemap.js';

export const handler = async (event, context) => {
  return await sitemapHandler(event, context);
};

export default sitemapHandler;
