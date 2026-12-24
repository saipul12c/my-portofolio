import { useContext } from 'react';
import { AdsContext } from './adsContextObject';

export function useAds() {
  return useContext(AdsContext);
}
