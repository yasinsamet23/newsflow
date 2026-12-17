import { AppError } from '../../../utils/AppError.js';

/**
 * Sends a GET request with a timeout to an external news API.
 * On failure the request URL (which may contain an API key) is never logged or returned.
 */
export async function getJson(url, { headers, providerName, timeoutMs = 8000 }) {
  let res;
  try {
    res = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': 'newsflow/1.0', ...headers },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    console.error(`[${providerName}] connection error:`, err.name);
    throw new AppError(504, 'The news source is unreachable right now. Please try again shortly.');
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    console.error(`[${providerName}] HTTP ${res.status}:`, data?.code || data?.message || 'unknown error');
    const message =
      res.status === 429
        ? 'The news source rate limit has been reached. Please try again later.'
        : 'Could not fetch data from the news source.';
    throw new AppError(502, message);
  }
  return data;
}
