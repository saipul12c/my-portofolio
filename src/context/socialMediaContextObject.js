import { createContext } from 'react';
import { DEFAULT_SOCIAL_MEDIA_CONFIG } from '../services/socialMediaCore';

export const SocialMediaContext = createContext({
  socialConfig: DEFAULT_SOCIAL_MEDIA_CONFIG,
  links: DEFAULT_SOCIAL_MEDIA_CONFIG.links,
  loading: false,
  source: 'default',
  lastSyncedAt: null,
  refreshSocialMedia: async () => ({ config: DEFAULT_SOCIAL_MEDIA_CONFIG, source: 'default' }),
  getLinksForPlacement: () => [],
  getLinkByPlatform: () => null,
});
