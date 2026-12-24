import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useAds } from '../../context/useAds';
import { getAdPlacement } from '../../config/adsConfig';
import { claimAdImpression, dismissAd, pickAdForPlacement, readDismissedAdIds } from '../../services/adsService';
import AdCard from './AdCard';

/**
 * Slot iklan publik. Merender iklan aktif untuk sebuah placement,
 * atau tidak merender apa pun bila tidak ada iklan / placement nonaktif.
 *
 * Props integrasi SaipulAI:
 * - context: { intent, tags, sentiment, emotion } dari klasifikasi AI.
 *   Dipakai pickAdForPlacement untuk scoring & suppress (mis. intent
 *   complaint tidak pernah menampilkan iklan). Tanpa context = perilaku lama.
 * - maxPerSession: frequency cap per placement dalam satu sesi (0 = tanpa
 *   batas, perilaku lama). Dipakai slot chatbot (maks. 1 per sesi).
 */
export default function AdSlot({ placement, variant, className = '', containerClassName = '', context = null, maxPerSession = 0 }) {
  const adsContext = useAds();
  const config = adsContext?.adsConfig || null;
  const [dismissedIds, setDismissedIds] = useState(() => readDismissedAdIds());
  const [impressionClaimed, setImpressionClaimed] = useState(maxPerSession <= 0);
  const claimAttemptedRef = useRef(false);

  const meta = getAdPlacement(placement);
  const ad = useMemo(
    // Iklan yang sudah di-dismiss dilewati agar kandidat aktif berikutnya tampil.
    () => pickAdForPlacement(config, placement, Date.now(), dismissedIds, context),
    [config, placement, dismissedIds, context]
  );

  useEffect(() => {
    if (maxPerSession <= 0 || claimAttemptedRef.current || !ad) return;
    claimAttemptedRef.current = true;
    if (claimAdImpression(placement, maxPerSession)) {
      setImpressionClaimed(true);
    }
  }, [ad, placement, maxPerSession]);

  if (!ad || !meta) return null;
  // Slot ber-cap sesi menunggu klaim tayangan agar kuota tidak terlewati.
  if (maxPerSession > 0 && !impressionClaimed) return null;

  const handleDismiss = () => {
    setDismissedIds(dismissAd(ad.id));
  };

  const card = (
    <AdCard
      ad={ad}
      variant={variant || meta.variant}
      label={config?.label}
      dismissible={config?.dismissible !== false}
      onDismiss={handleDismiss}
      className={className}
    />
  );

  return containerClassName ? <div className={containerClassName}>{card}</div> : card;
}
