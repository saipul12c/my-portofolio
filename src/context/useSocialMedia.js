import { useContext } from 'react';
import { SocialMediaContext } from './socialMediaContextObject';

export function useSocialMedia() {
  return useContext(SocialMediaContext);
}
