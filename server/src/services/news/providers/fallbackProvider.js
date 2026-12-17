/**
 * Chains several providers behind the same interface (fetchByCategory, search).
 * Each request goes to the first provider; if it fails, the next one is tried.
 *
 * After a failure the provider is skipped for `cooldownMs`, so that when the
 * primary API is down or its daily quota is used up, every request does not
 * first wait for it to fail again.
 */
export function createFallbackProvider(providers, { cooldownMs = 5 * 60_000, now = Date.now } = {}) {
  if (providers.length === 0) throw new Error('At least one provider is required.');
  if (providers.length === 1) return providers[0];

  const skipUntil = new Map();

  async function run(method, args) {
    const available = providers.filter((p) => (skipUntil.get(p) ?? 0) <= now());
    // If every provider is cooling down, try them all anyway instead of failing outright.
    const candidates = available.length > 0 ? available : providers;

    let lastError;
    for (const [i, provider] of candidates.entries()) {
      try {
        const result = await provider[method](...args);
        skipUntil.delete(provider);
        return result;
      } catch (err) {
        lastError = err;
        skipUntil.set(provider, now() + cooldownMs);
        const next = candidates[i + 1];
        if (next) console.warn(`[news] ${provider.name} failed; switching to ${next.name}.`);
      }
    }
    throw lastError;
  }

  return {
    name: providers.map((p) => p.name).join('+'),
    fetchByCategory: (...args) => run('fetchByCategory', args),
    search: (...args) => run('search', args),
  };
}
