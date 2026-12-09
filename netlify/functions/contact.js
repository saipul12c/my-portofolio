/**
 * Netlify Function Wrapper for Contact Proxy (/api/contact)
 * Endpoint: /.netlify/functions/contact -> diproksikan dari /api/contact
 */

import contactHandler from '../../api/contact.js';

export const handler = async (event, context) => {
  return await contactHandler(event, context);
};

export default contactHandler;
