/** Visual representation (color/icon) of categories. The category list itself comes from the backend. */
export const CATEGORY_META = {
  general: { emoji: '📰', color: '#64748b' },
  technology: { emoji: '💻', color: '#6366f1' },
  business: { emoji: '📈', color: '#10b981' },
  sports: { emoji: '⚽', color: '#f97316' },
  science: { emoji: '🔬', color: '#06b6d4' },
  health: { emoji: '🩺', color: '#ef4444' },
  entertainment: { emoji: '🎬', color: '#d946ef' },
};

export const metaFor = (id) => CATEGORY_META[id] ?? { emoji: '📰', color: '#64748b' };
