import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Topic as TopicJson } from '@code-vault/shared';
import { createApp } from '../src/app.js';
import { Entry, Topic, User } from '../src/models/index.js';
import { clearTestDb, connectTestDb, disconnectTestDb } from './testDb.js';
import { signUp } from './helpers.js';

const app = createApp({ clientUrls: ['http://localhost:3000'] });
const MISSING_ID = '66f1aaaaaaaaaaaaaaaaaaaa';
const savedShowcaseId = process.env.SHOWCASE_USER_ID;

beforeAll(connectTestDb);
beforeEach(clearTestDb);
afterEach(() => {
  if (savedShowcaseId === undefined) delete process.env.SHOWCASE_USER_ID;
  else process.env.SHOWCASE_USER_ID = savedShowcaseId;
});
afterAll(disconnectTestDb);

const get = (path: string) => request(app).get(path);

/** A showcase account with one topic and two entries, set as SHOWCASE_USER_ID. */
async function seedShowcase() {
  const user = await User.create({
    name: 'Code Vault Showcase',
    email: `showcase-${Date.now()}@example.com`,
    password: 'never-used-to-log-in',
    role: 'showcase',
  });
  const topic = await Topic.create({ name: 'EXPRESS', description: 'Servers', order: 0, userId: user._id });
  const jwt = await Entry.create({ title: 'JWT middleware', code: 'requireAuth()', topicId: topic._id, userId: user._id });
  const hook = await Entry.create({ title: 'State hook', code: 'useState(0)', topicId: topic._id, userId: user._id });
  process.env.SHOWCASE_USER_ID = user.id;
  return { user, topic, jwt, hook };
}

const GUEST_ROUTES = [
  '/api/public/topics',
  `/api/public/entries?topic=${MISSING_ID}`,
  '/api/public/entries/search?q=jwt',
  `/api/public/entries/${MISSING_ID}`,
];

describe('guest browsing that is not set up answers 503', () => {
  const notSetUp = { error: 'Guest browsing is not set up yet' };

  it.each(GUEST_ROUTES)('no SHOWCASE_USER_ID: %s', async (path) => {
    delete process.env.SHOWCASE_USER_ID;
    const res = await get(path);
    expect(res.status).toBe(503);
    expect(res.body).toEqual(notSetUp);
  });

  it('SHOWCASE_USER_ID is not an id', async () => {
    process.env.SHOWCASE_USER_ID = 'not-an-id';
    expect((await get('/api/public/topics')).status).toBe(503);
  });

  it('SHOWCASE_USER_ID points at an account that does not exist', async () => {
    process.env.SHOWCASE_USER_ID = MISSING_ID;
    expect((await get('/api/public/topics')).status).toBe(503);
  });

  it("SHOWCASE_USER_ID points at a real user: their data is never shown", async () => {
    const real = await signUp(app, 'Sam');
    process.env.SHOWCASE_USER_ID = real.user._id;
    const res = await get('/api/public/topics');
    expect(res.status).toBe(503);
    expect(res.body).toEqual(notSetUp);
  });
});

describe('GET /api/public/topics', () => {
  it('lists the showcase topics with entry counts, in the same shape as /api/topics', async () => {
    const { user, topic } = await seedShowcase();
    const res = await get('/api/public/topics');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    const [only] = res.body as TopicJson[];
    expect(only).toEqual({
      _id: topic.id,
      name: 'EXPRESS',
      description: 'Servers',
      order: 0,
      userId: user.id,
      entryCount: 2,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
  });

  it("never includes a real user's topics", async () => {
    await seedShowcase();
    await signUp(app, 'Sam'); // gets EXPO, ASTRO, NEXT.JS
    const names = (await get('/api/public/topics')).body.map((t: TopicJson) => t.name);
    expect(names).toEqual(['EXPRESS']);
  });
});

describe('GET /api/public/entries', () => {
  it('lists one showcase topic as entry cards', async () => {
    const { topic } = await seedShowcase();
    const res = await get(`/api/public/entries?topic=${topic.id}`);
    expect(res.status).toBe(200);
    expect(res.body.map((e: { title: string }) => e.title)).toEqual(['State hook', 'JWT middleware']);
    expect(res.body[0]).toHaveProperty('preview', 'useState(0)');
    expect(res.body[0]).not.toHaveProperty('code');
  });

  it('without ?topic: the most recently updated showcase entries', async () => {
    await seedShowcase();
    const res = await get('/api/public/entries');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
  });

  it("a real user's topic id lists nothing", async () => {
    await seedShowcase();
    const real = await signUp(app, 'Sam');
    const [expo] = (await request(app).get('/api/topics').set('Authorization', real.auth)).body as TopicJson[];
    await request(app)
      .post('/api/entries')
      .set('Authorization', real.auth)
      .send({ title: 'Private', code: 'secret', topicId: expo!._id });
    const res = await get(`/api/public/entries?topic=${expo!._id}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('a bad topic id is a 400', async () => {
    await seedShowcase();
    const res = await get('/api/public/entries?topic=nope');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Invalid topic id' });
  });
});

describe('GET /api/public/entries/search', () => {
  it('searches the showcase only, ranked then partial', async () => {
    await seedShowcase();
    const real = await signUp(app, 'Sam');
    const [expo] = (await request(app).get('/api/topics').set('Authorization', real.auth)).body as TopicJson[];
    await request(app)
      .post('/api/entries')
      .set('Authorization', real.auth)
      .send({ title: 'My private JWT notes', code: 'secret', topicId: expo!._id });

    const ranked = await get('/api/public/entries/search?q=jwt');
    expect(ranked.status).toBe(200);
    expect(ranked.body.mode).toBe('ranked');
    expect(ranked.body.results.map((r: { title: string }) => r.title)).toEqual(['JWT middleware']);

    const partial = await get('/api/public/entries/search?q=useSta');
    expect(partial.body.mode).toBe('partial');
    expect(partial.body.results.map((r: { title: string }) => r.title)).toEqual(['State hook']);
  });

  it('no search text is a 400', async () => {
    await seedShowcase();
    const res = await get('/api/public/entries/search');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Search text is required (?q=...)' });
  });
});

describe('GET /api/public/entries/:id', () => {
  it('sends the whole showcase entry', async () => {
    const { jwt, topic } = await seedShowcase();
    const res = await get(`/api/public/entries/${jwt.id}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ _id: jwt.id, title: 'JWT middleware', code: 'requireAuth()' });
    expect(res.body.topicId).toEqual({ _id: topic.id, name: 'EXPRESS' });
  });

  it("a real user's entry is a 404, like a missing one", async () => {
    await seedShowcase();
    const real = await signUp(app, 'Sam');
    const [expo] = (await request(app).get('/api/topics').set('Authorization', real.auth)).body as TopicJson[];
    const mine = await request(app)
      .post('/api/entries')
      .set('Authorization', real.auth)
      .send({ title: 'Private', code: 'secret', topicId: expo!._id });
    const res = await get(`/api/public/entries/${mine.body._id}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Entry not found' });
  });

  it('a bad id is a 400', async () => {
    await seedShowcase();
    const res = await get('/api/public/entries/nope');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Invalid ID format' });
  });
});

describe('guests can never change anything', () => {
  it.each([
    ['post', '/api/public/entries'],
    ['put', `/api/public/entries/${MISSING_ID}`],
    ['delete', `/api/public/entries/${MISSING_ID}`],
    ['post', '/api/public/topics'],
  ] as const)('%s %s does not exist (404)', async (method, path) => {
    await seedShowcase();
    const res = await request(app)[method](path).send({ title: 'x', code: 'x' });
    expect(res.status).toBe(404);
  });
});
