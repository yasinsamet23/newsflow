import { useEffect, useState } from 'react';
import { api } from '../api/client.js';

// Categories rarely change; they are fetched once and shared for the app's lifetime.
let cache = null;
let pending = null;

export function useCategories() {
  const [categories, setCategories] = useState(cache ?? []);

  useEffect(() => {
    if (cache) return;
    pending ??= api.categories().then((data) => (cache = data.categories));
    let active = true;
    pending
      .then((list) => active && setCategories(list))
      .catch(() => {
        pending = null;
      });
    return () => {
      active = false;
    };
  }, []);

  return categories;
}

export function useCategoryLabel() {
  const categories = useCategories();
  return (id) => categories.find((c) => c.id === id)?.label ?? id;
}
