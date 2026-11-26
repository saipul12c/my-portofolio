/**
 * Shared filter utilities for gallery media
 * Uses precomputed _searchText and _tagSet when available for O(N) zero-allocation filtering.
 */

export function filterMediaItems(items, searchTerm = "", selectedTags = []) {
  if (!Array.isArray(items) || items.length === 0) return [];

  const term = (searchTerm || "").toLowerCase().trim();
  const hasTags = Array.isArray(selectedTags) && selectedTags.length > 0;
  if (!term && !hasTags) return items;

  const result = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];

    if (term) {
      if (item._searchText !== undefined) {
        if (!item._searchText.includes(term)) continue;
      } else {
        const matched =
          item.title?.toLowerCase().includes(term) ||
          item.desc?.toLowerCase().includes(term) ||
          item.category?.toLowerCase().includes(term) ||
          item.tags?.some((tag) => tag.toLowerCase().includes(term));
        if (!matched) continue;
      }
    }

    if (hasTags) {
      const tagMatch = item._tagSet
        ? selectedTags.some((tag) => item._tagSet.has(tag))
        : selectedTags.some((tag) => item.tags?.includes(tag));
      if (!tagMatch) continue;
    }

    result.push(item);
  }

  return result;
}

export function shuffleArray(array) {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}
