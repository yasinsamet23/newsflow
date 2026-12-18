import { afterEach, describe, expect, test, vi } from 'vitest';
import { ApiError, api, setSessionEndedHandler } from './client.js';

function respondWith(status, body) {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response(body === undefined ? null : JSON.stringify(body), { status }))),
  );
}

describe('API client', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    setSessionEndedHandler(null);
  });

  test('sends JSON to /api and returns the parsed response', async () => {
    respondWith(200, { user: { id: 'u1' } });
    const result = await api.login({ email: 'a@b.co', password: 'secret123' });
    expect(result).toEqual({ user: { id: 'u1' } });
    const [url, options] = fetch.mock.calls[0];
    expect(url).toBe('/api/auth/login');
    expect(options.method).toBe('POST');
    expect(JSON.parse(options.body)).toEqual({ email: 'a@b.co', password: 'secret123' });
  });

  test('server errors become ApiError with the message and field details', async () => {
    respondWith(400, { error: { message: 'Bad input.', details: [{ field: 'email', message: 'Bad email.' }] } });
    const error = await api.register({}).catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(400);
    expect(error.message).toBe('Bad input.');
    expect(error.details).toEqual([{ field: 'email', message: 'Bad email.' }]);
  });

  test('a 401 outside /auth means the session ended; a 401 from sign-in does not', async () => {
    const onEnded = vi.fn();
    setSessionEndedHandler(onEnded);

    respondWith(401, { error: { message: 'Invalid email or password.' } });
    await api.login({}).catch(() => {});
    expect(onEnded).not.toHaveBeenCalled();

    respondWith(401, { error: { message: 'You need to sign in to do that.' } });
    await api.feed({ page: 1 }).catch(() => {});
    expect(onEnded).toHaveBeenCalledTimes(1);
  });

  test('a network failure gives a friendly message', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))));
    const error = await api.categories().catch((e) => e);
    expect(error.status).toBe(0);
    expect(error.message).toMatch(/could not reach the server/i);
  });
});
