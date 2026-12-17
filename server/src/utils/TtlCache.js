/**
 * A simple, size-bounded in-memory cache with expiry.
 * Used to protect news API quotas and reduce response times.
 */
export class TtlCache {
  #store = new Map();

  constructor({ ttlMs, maxEntries = 500 }) {
    this.ttlMs = ttlMs;
    this.maxEntries = maxEntries;
  }

  get(key) {
    const entry = this.#store.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= Date.now()) {
      this.#store.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key, value) {
    if (this.#store.size >= this.maxEntries) {
      // Evict the oldest entry (Map preserves insertion order).
      this.#store.delete(this.#store.keys().next().value);
    }
    this.#store.set(key, { value, expiresAt: Date.now() + this.ttlMs });
  }

  delete(key) {
    this.#store.delete(key);
  }
}
