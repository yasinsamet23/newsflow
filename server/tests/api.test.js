import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.DATA_FILE = ':memory:';

const { default: request } = await import('supertest');
const { createApp } = await import('../src/app.js');
const { JsonStore } = await import('../src/db/JsonStore.js');
const { createUserRepository } = await import('../src/repositories/userRepository.js');
const { createNewsService } = await import('../src/services/news/newsService.js');
const { createMockProvider } = await import('../src/services/news/providers/mockProvider.js');

async function buildApp() {
  const store = new JsonStore(':memory:', { users: [] });
  await store.init();
  return createApp({
    userRepository: createUserRepository(store),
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
