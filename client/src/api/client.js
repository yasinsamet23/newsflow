/**
 * The single layer that talks to the backend. The session lives in an httpOnly
 * cookie, so no token or API key is ever stored on the client.
 */
export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.status = status;
    this.details = details ?? [];
  }
}

// Called when the server says the session is gone (signed out in another tab,
// password changed on another device, account deleted, cookie expired).
let onSessionEnded = null;
export function setSessionEndedHandler(handler) {
  onSessionEnded = handler;
}

async function request(path, { method = 'GET', body, signal } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError('Could not reach the server. Please check your internet connection.', 0);
  }

  // A 401 from /auth/* is expected (wrong password, not signed in yet); anywhere else the session ended.
  if (res.status === 401 && !path.startsWith('/auth/')) onSessionEnded?.();

  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(data?.error?.message || 'Something went wrong.', res.status, data?.error?.details);
  }
  return data;
}

const qs = (params) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => v != null && v !== '' && search.set(k, v));
  const str = search.toString();
  return str ? `?${str}` : '';
};

export const api = {
  health: () => request('/health'),
  me: () => request('/auth/me'),
  login: (credentials) => request('/auth/login', { method: 'POST', body: credentials }),
  register: (payload) => request('/auth/register', { method: 'POST', body: payload }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  categories: () => request('/categories'),
  feed: ({ page }, signal) => request(`/news/feed${qs({ page })}`, { signal }),
  news: ({ category, q, page }, signal) => request(`/news${qs({ category, q, page })}`, { signal }),
  updatePreferences: (categories) => request('/users/me/preferences', { method: 'PUT', body: { categories } }),
  changePassword: (payload) => request('/users/me/password', { method: 'PUT', body: payload }),
  deleteAccount: (password) => request('/users/me', { method: 'DELETE', body: { password } }),
  history: (signal) => request('/history', { signal }),
  markRead: (article) => request('/history', { method: 'POST', body: article }),
  clearHistory: () => request('/history', { method: 'DELETE' }),
  bookmarks: (signal) => request('/bookmarks', { signal }),
  addBookmark: (article) => request('/bookmarks', { method: 'POST', body: article }),
  removeBookmark: (id) => request(`/bookmarks/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
