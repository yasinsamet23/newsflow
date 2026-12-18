import { vi } from 'vitest';

export const sampleUser = {
  id: 'u1',
  name: 'Jane Doe',
  email: 'jane@example.com',
  categories: ['general', 'technology'],
  createdAt: '2026-12-01T10:00:00.000Z',
};

export const sampleCategories = [
  { id: 'general', label: 'Top Stories' },
  { id: 'technology', label: 'Technology' },
  { id: 'sports', label: 'Sports' },
];

export const sampleArticle = {
  id: 'a1b2c3d4e5f60718',
  title: 'A new chip breaks records',
  description: 'Short summary of the story.',
  url: 'https://example.com/news/chip',
  imageUrl: null,
  source: 'Example News',
  author: null,
  publishedAt: new Date().toISOString(),
  category: 'technology',
};

/**
 * Replaces the real API module in tests: no network requests are made, and each
 * test can check which calls the UI made or change what a call returns.
 * Usage: vi.mock('../api/client.js', () => mockApiModule());
 */
export async function mockApiModule() {
  const actual = await vi.importActual('../api/client.js');
  const notSignedIn = () => Promise.reject(new actual.ApiError('You need to sign in to do that.', 401));
  return {
    ...actual,
    setSessionEndedHandler: vi.fn(),
    api: {
      health: vi.fn(() => Promise.resolve({ status: 'ok', demoMode: false })),
      me: vi.fn(notSignedIn),
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(() => Promise.resolve(null)),
      categories: vi.fn(() => Promise.resolve({ categories: sampleCategories })),
      feed: vi.fn(() => Promise.resolve({ articles: [], page: 1, hasMore: false })),
      news: vi.fn(() => Promise.resolve({ articles: [], page: 1, hasMore: false })),
      updatePreferences: vi.fn(),
      changePassword: vi.fn(),
      deleteAccount: vi.fn(),
      history: vi.fn(() => Promise.resolve({ history: [] })),
      markRead: vi.fn((article) => Promise.resolve({ entry: article })),
      clearHistory: vi.fn(() => Promise.resolve(null)),
      bookmarks: vi.fn(() => Promise.resolve({ bookmarks: [] })),
      addBookmark: vi.fn((article) => Promise.resolve({ bookmark: article })),
      removeBookmark: vi.fn(() => Promise.resolve(null)),
    },
  };
}
