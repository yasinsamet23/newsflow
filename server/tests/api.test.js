import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.DATA_FILE = ':memory:';

const { default: request } = await import('supertest');
const { createApp } = await import('../src/app.js');
const { JsonStore } = await import('../src/db/JsonStore.js');
const { createUserRepository } = await import('../src/repositories/userRepository.js');
const { createBookmarkRepository } = await import('../src/repositories/bookmarkRepository.js');
const { createHistoryRepository } = await import('../src/repositories/historyRepository.js');
const { createNewsService } = await import('../src/services/news/newsService.js');
const { createMockProvider } = await import('../src/services/news/providers/mockProvider.js');

async function buildApp() {
  const store = new JsonStore(':memory:', { users: [], bookmarks: [], history: [] });
  await store.init();
  return createApp({
    userRepository: createUserRepository(store),
    bookmarkRepository: createBookmarkRepository(store),
    historyRepository: createHistoryRepository(store),
    newsService: createNewsService({ provider: createMockProvider() }),
  });
}

const validUser = { name: 'Jane Doe', email: 'Jane@Example.com', password: 'secure123' };

describe('Authentication', () => {
  let app;
  before(async () => {
    app = await buildApp();
  });

  test('registers, returns an httpOnly cookie and never leaks the password hash', async () => {
    const res = await request(app).post('/api/auth/register').send(validUser).expect(201);
    assert.equal(res.body.user.email, 'jane@example.com');
    assert.equal(res.body.user.passwordHash, undefined);
    assert.deepEqual(res.body.user.categories, ['general', 'technology']);
    const cookie = res.headers['set-cookie'][0];
    assert.match(cookie, /nf_session=/);
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Strict/);
  });

  test('a second registration with the same email returns 409', async () => {
    await request(app).post('/api/auth/register').send(validUser).expect(409);
  });

  test('a weak password returns 400 with a field-level error', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...validUser, email: 'b@example.com', password: 'short' })
      .expect(400);
    assert.equal(res.body.error.details[0].field, 'password');
  });

  test('login with a wrong password returns 401', async () => {
    await request(app).post('/api/auth/login').send({ email: validUser.email, password: 'wrong1234' }).expect(401);
  });

  test('login with valid credentials works and /me returns the user', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({ email: validUser.email, password: validUser.password }).expect(200);
    const res = await agent.get('/api/auth/me').expect(200);
    assert.equal(res.body.user.name, 'Jane Doe');
  });

  test('an invalid token is rejected', async () => {
    await request(app).get('/api/auth/me').set('Cookie', 'nf_session=fake.token.value').expect(401);
  });
});

describe('News and preferences', () => {
  let agent;
  before(async () => {
    const app = await buildApp();
    agent = request.agent(app);
    await agent.post('/api/auth/register').send(validUser).expect(201);
  });

  test('the feed requires authentication', async () => {
    const app = await buildApp();
    await request(app).get('/api/news/feed').expect(401);
  });

  test('the personal feed only contains selected categories, newest first', async () => {
    const res = await agent.get('/api/news/feed').expect(200);
    const cats = new Set(res.body.articles.map((a) => a.category));
    assert.deepEqual([...cats].sort(), ['general', 'technology']);
    const dates = res.body.articles.map((a) => new Date(a.publishedAt).getTime());
    assert.deepEqual(dates, [...dates].sort((a, b) => b - a));
  });

  test('updating preferences changes the feed', async () => {
    const res = await agent.put('/api/users/me/preferences').send({ categories: ['sports', 'sports'] }).expect(200);
    assert.deepEqual(res.body.user.categories, ['sports']);
    const feed = await agent.get('/api/news/feed').expect(200);
    assert.ok(feed.body.articles.every((a) => a.category === 'sports'));
  });

  test('invalid categories and empty lists are rejected', async () => {
    await agent.put('/api/users/me/preferences').send({ categories: ['hacking'] }).expect(400);
    await agent.put('/api/users/me/preferences').send({ categories: [] }).expect(400);
  });

  test('category listing and pagination work', async () => {
    const res = await agent.get('/api/news?category=business&page=2').expect(200);
    assert.equal(res.body.page, 2);
    assert.ok(res.body.articles.length > 0);
    await agent.get('/api/news?category=business&page=99').expect(400);
  });

  test('search returns results', async () => {
    const res = await agent.get('/api/news').query({ q: 'stocks' }).expect(200);
    assert.ok(res.body.articles.length > 0);
  });

  test('health reports demo mode when the sample provider is used', async () => {
    const res = await agent.get('/api/health').expect(200);
    assert.equal(res.body.demoMode, true);
  });

  test('categories are public', async () => {
    const app = await buildApp();
    const res = await request(app).get('/api/categories').expect(200);
    assert.ok(res.body.categories.some((c) => c.id === 'technology' && c.label === 'Technology'));
  });
});

describe('Bookmarks', () => {
  let app;
  let agent;
  const article = {
    title: 'A story worth keeping',
    description: '<b>Short</b> summary',
    url: 'https://example.com/news/story-1',
    imageUrl: 'javascript:alert(1)',
    source: 'Example News',
    author: null,
    publishedAt: '2026-12-01T10:00:00Z',
    category: 'technology',
    id: 'client-side-id-is-ignored',
  };

  before(async () => {
    app = await buildApp();
    agent = request.agent(app);
    await agent.post('/api/auth/register').send(validUser).expect(201);
  });

  test('bookmarks require authentication', async () => {
    await request(app).get('/api/bookmarks').expect(401);
    await request(app).post('/api/bookmarks').send(article).expect(401);
  });

  test('saving an article returns a cleaned copy with a server-side id', async () => {
    const res = await agent.post('/api/bookmarks').send(article).expect(201);
    const { bookmark } = res.body;
    assert.match(bookmark.id, /^[a-f0-9]{16}$/);
    assert.equal(bookmark.title, article.title);
    assert.equal(bookmark.description, 'Short summary');
    assert.equal(bookmark.imageUrl, null);
    assert.equal(bookmark.userId, undefined);
    assert.ok(bookmark.savedAt);
  });

  test('saving the same article again does not create a duplicate', async () => {
    await agent.post('/api/bookmarks').send(article).expect(200);
    const res = await agent.get('/api/bookmarks').expect(200);
    assert.equal(res.body.bookmarks.length, 1);
  });

  test('the list is newest first and private to each user', async () => {
    await agent.post('/api/bookmarks').send({ ...article, url: 'https://example.com/news/story-2' }).expect(201);
    const res = await agent.get('/api/bookmarks').expect(200);
    assert.deepEqual(
      res.body.bookmarks.map((b) => b.url),
      ['https://example.com/news/story-2', 'https://example.com/news/story-1'],
    );

    const other = request.agent(app);
    await other.post('/api/auth/register').send({ ...validUser, email: 'other@example.com' }).expect(201);
    assert.deepEqual((await other.get('/api/bookmarks').expect(200)).body.bookmarks, []);
    // Another user cannot delete someone else's bookmark.
    await other.delete(`/api/bookmarks/${res.body.bookmarks[0].id}`).expect(204);
    assert.equal((await agent.get('/api/bookmarks').expect(200)).body.bookmarks.length, 2);
  });

  test('unsafe or invalid input is rejected', async () => {
    await agent.post('/api/bookmarks').send({ ...article, url: 'javascript:alert(1)' }).expect(400);
    await agent.post('/api/bookmarks').send({ ...article, title: '' }).expect(400);
    await agent.post('/api/bookmarks').send({ ...article, category: 'hacking' }).expect(400);
    await agent.delete('/api/bookmarks/not-an-id').expect(400);
  });

  test('a bookmark can be removed, and removing it again is harmless', async () => {
    const { bookmarks } = (await agent.get('/api/bookmarks').expect(200)).body;
    await agent.delete(`/api/bookmarks/${bookmarks[0].id}`).expect(204);
    await agent.delete(`/api/bookmarks/${bookmarks[0].id}`).expect(204);
    const res = await agent.get('/api/bookmarks').expect(200);
    assert.deepEqual(res.body.bookmarks.map((b) => b.id), [bookmarks[1].id]);
  });
});

describe('Account management', () => {
  let app;
  const user = { name: 'Sam Lee', email: 'sam@example.com', password: 'secure123' };
  const newPassword = 'better456';
  const story = { title: 'Saved story', url: 'https://example.com/saved-story' };

  before(async () => {
    app = await buildApp();
  });

  test('changing the password checks the current one and the new password rules', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send(user).expect(201);

    let res = await agent.put('/api/users/me/password').send({ currentPassword: 'wrong999', newPassword }).expect(400);
    assert.equal(res.body.error.details[0].field, 'currentPassword');
    res = await agent.put('/api/users/me/password').send({ currentPassword: user.password, newPassword: 'short' }).expect(400);
    assert.equal(res.body.error.details[0].field, 'newPassword');
    await agent
      .put('/api/users/me/password')
      .send({ currentPassword: user.password, newPassword: user.password })
      .expect(400);
    await request(app).put('/api/users/me/password').send({ currentPassword: user.password, newPassword }).expect(401);
  });

  test('after a password change this device stays signed in, other devices are signed out', async () => {
    const thisDevice = request.agent(app);
    const otherDevice = request.agent(app);
    await thisDevice.post('/api/auth/login').send(user).expect(200);
    await otherDevice.post('/api/auth/login').send(user).expect(200);

    const res = await thisDevice
      .put('/api/users/me/password')
      .send({ currentPassword: user.password, newPassword })
      .expect(200);
    assert.equal(res.body.user.passwordHash, undefined);
    assert.equal(res.body.user.tokenVersion, undefined);

    await thisDevice.get('/api/auth/me').expect(200);
    await otherDevice.get('/api/auth/me').expect(401);
    await request(app).post('/api/auth/login').send(user).expect(401);
    await request(app).post('/api/auth/login').send({ email: user.email, password: newPassword }).expect(200);
  });

  test('deleting the account needs the password and removes the user, bookmarks and history', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({ email: user.email, password: newPassword }).expect(200);
    await agent.post('/api/bookmarks').send(story).expect(201);
    await agent.post('/api/history').send(story).expect(201);

    await agent.delete('/api/users/me').send({ password: 'wrong999' }).expect(400);
    await agent.delete('/api/users/me').send({}).expect(400);
    await agent.get('/api/auth/me').expect(200);

    const res = await agent.delete('/api/users/me').send({ password: newPassword }).expect(204);
    assert.match(res.headers['set-cookie'][0], /nf_session=;/);
    await agent.get('/api/auth/me').expect(401);
    await request(app).post('/api/auth/login').send({ email: user.email, password: newPassword }).expect(401);

    // Signing up again with the same email starts from nothing: no saved articles are left.
    const again = request.agent(app);
    await again.post('/api/auth/register').send(user).expect(201);
    assert.deepEqual((await again.get('/api/bookmarks').expect(200)).body.bookmarks, []);
    assert.deepEqual((await again.get('/api/history').expect(200)).body.history, []);
  });
});

describe('Reading history', () => {
  let app;
  let agent;
  const story = (n) => ({ title: `Story ${n}`, url: `https://example.com/read/${n}`, category: 'sports' });

  before(async () => {
    app = await buildApp();
    agent = request.agent(app);
    await agent.post('/api/auth/register').send(validUser).expect(201);
  });

  test('reading history requires authentication', async () => {
    await request(app).get('/api/history').expect(401);
    await request(app).post('/api/history').send(story(1)).expect(401);
    await request(app).delete('/api/history').expect(401);
  });

  test('opened articles are listed most recent first, once each', async () => {
    const res = await agent.post('/api/history').send(story(1)).expect(201);
    assert.match(res.body.entry.id, /^[a-f0-9]{16}$/);
    assert.ok(res.body.entry.readAt);
    await agent.post('/api/history').send(story(2)).expect(201);
    await agent.post('/api/history').send(story(1)).expect(201);
    const { history } = (await agent.get('/api/history').expect(200)).body;
    assert.deepEqual(history.map((e) => e.title), ['Story 1', 'Story 2']);
    assert.equal(history[0].userId, undefined);
  });

  test('unsafe links are rejected', async () => {
    await agent.post('/api/history').send({ ...story(3), url: 'javascript:alert(1)' }).expect(400);
  });

  test('history is private and can be cleared', async () => {
    const other = request.agent(app);
    await other.post('/api/auth/register').send({ ...validUser, email: 'reader@example.com' }).expect(201);
    assert.deepEqual((await other.get('/api/history').expect(200)).body.history, []);
    await other.delete('/api/history').expect(204);
    assert.equal((await agent.get('/api/history').expect(200)).body.history.length, 2);

    await agent.delete('/api/history').expect(204);
    assert.deepEqual((await agent.get('/api/history').expect(200)).body.history, []);
  });
});
