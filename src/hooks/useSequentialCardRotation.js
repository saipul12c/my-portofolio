import { useState, useEffect, useRef } from "react";

const DEFAULT_INTERVAL_MS = 3000;

/**
 * Mengganti card pada grid secara berurutan 1 per 1 dari pool item yang tersedia.
 * Otomatis berhenti saat hover, modal terbuka, di luar viewport, tab tersembunyi,
 * atau saat pengguna mengaktifkan prefers-reduced-motion.
 */
export default function useSequentialCardRotation({
  baseItems = [],
  allItems = [],
  startIndex = 0,
  containerRef,
  isPaused = false,
  intervalMs = DEFAULT_INTERVAL_MS,
  getItemKey = (item) => item?.id,
  onCycleFallback = null,
}) {
  const [displayedItems, setDisplayedItems] = useState(baseItems);
  const [isHovered, setIsHovered] = useState(false);
  const [isVisible, setIsVisible] = useState(true);

  const slotCursorRef = useRef(0);
  const nextItemCursorRef = useRef(0);
  const fallbackRef = useRef(onCycleFallback);
  const getKeyRef = useRef(getItemKey);

  fallbackRef.current = onCycleFallback;
  getKeyRef.current = getItemKey;

  useEffect(() => {
    setDisplayedItems(baseItems);
    slotCursorRef.current = 0;
    nextItemCursorRef.current =
      allItems.length > 0 ? (startIndex + baseItems.length) % allItems.length : 0;
  }, [baseItems, allItems.length, startIndex]);

  useEffect(() => {
    const el = containerRef?.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        setIsVisible(entries[0]?.isIntersecting ?? true);
      },
      { threshold: 0.05 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [containerRef]);

  useEffect(() => {
    if (!isVisible || isHovered || isPaused) return;
    if (displayedItems.length === 0) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (prefersReducedMotion) return;

    const hasExtraPool = allItems.length > displayedItems.length;
    if (!hasExtraPool && !fallbackRef.current) return;

    let intervalId;

    const rotateOneCard = () => {
      if (document.hidden) return;

      setDisplayedItems((prev) => {
        if (prev.length === 0) return prev;

        if (allItems.length > prev.length) {
          const slotIndex = slotCursorRef.current % prev.length;
          slotCursorRef.current = (slotIndex + 1) % prev.length;

          const getKey = getKeyRef.current;
          const activeKeys = new Set(prev.map(getKey));
          let candidate = null;
          const total = allItems.length;

          for (let attempt = 0; attempt < total; attempt++) {
            const idx = (nextItemCursorRef.current + attempt) % total;
            const item = allItems[idx];
            if (!activeKeys.has(getKey(item))) {
              candidate = item;
              nextItemCursorRef.current = (idx + 1) % total;
              break;
            }
          }

          if (!candidate) return prev;

          const next = [...prev];
          next[slotIndex] = candidate;
          return next;
        }

        if (fallbackRef.current) {
          return fallbackRef.current(prev, { slotCursorRef }) || prev;
        }

        return prev;
      });
    };

    const startInterval = () => {
      clearInterval(intervalId);
      intervalId = setInterval(rotateOneCard, intervalMs);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        clearInterval(intervalId);
      } else {
        startInterval();
      }
    };

    startInterval();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [isVisible, isHovered, isPaused, displayedItems.length, allItems, intervalMs]);

  return {
    displayedItems,
    isHovered,
    setIsHovered,
    hoverHandlers: {
      onMouseEnter: () => setIsHovered(true),
      onMouseLeave: () => setIsHovered(false),
    },
  };
}
