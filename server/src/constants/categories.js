/** News categories supported by the app (single source of truth). */
export const CATEGORIES = Object.freeze([
  { id: 'general', label: 'Top Stories' },
  { id: 'technology', label: 'Technology' },
  { id: 'business', label: 'Business' },
  { id: 'sports', label: 'Sports' },
  { id: 'science', label: 'Science' },
  { id: 'health', label: 'Health' },
  { id: 'entertainment', label: 'Entertainment' },
]);

export const CATEGORY_IDS = Object.freeze(CATEGORIES.map((c) => c.id));

export const DEFAULT_CATEGORIES = Object.freeze(['general', 'technology']);

export const isValidCategory = (id) => CATEGORY_IDS.includes(id);
