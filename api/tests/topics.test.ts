import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Topic as TopicJson } from '@code-vault/shared';
import { createApp } from '../src/app.js';
import { Entry, Topic } from '../src/models/index.js';
import { clearTestDb, connectTestDb, disconnectTestDb } from './testDb.js';
import { signUp } from './helpers.js';

const app = createApp({ clientUrls: ['http://localhost:3000'] });

beforeAll(connectTestDb);
beforeEach(clearTestDb);
afterAll(disconnectTestDb);

const MISSING_ID = '66f1aaaaaaaaaaaaaaaaaaaa';

const list = async (auth: string) => (await request(app).get('/api/topics').set('Authorization', auth)).body as TopicJson[];
const create = (auth: string, body: object) => request(app).post('/api/topics').set('Authorization', auth).send(body);
const update = (auth: string, id: string, body: object) => request(app).put(`/api/topics/${id}`).set('Authorization', auth).send(body);
const remove = (auth: string, id: string) => request(app).delete(`/api/topics/${id}`).set('Authorization', auth);

// Entries aren't routed yet, so tests put them straight into the database.
const addEntry = (userId: string, topicId: string, title = 'Example') =>
  Entry.create({ title, code: 'console.log(1)', language: 'js', topicId, userId });

describe('GET /api/topics', () => {
  it('lists my starter topics in sidebar order', async () => {
    const { auth } = await signUp(app);
    const topics = await list(auth);
    expect(topics.map((t) => [t.name, t.order])).toEqual([
      ['EXPO', 0],
      ['ASTRO', 1],
      ['NEXT.JS', 2],
    ]);
  });

  it('sends exactly the designed fields, with an entry count', async () => {
    const { auth, user } = await signUp(app);
    const [expo] = await list(auth);
    expect(expo).toEqual({
      _id: expect.any(String),
      name: 'EXPO',
      description: expect.any(String),
      order: 0,
      userId: user.id,
      entryCount: 0,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
  });

  it('counts the entries in each topic', async () => {
    const { auth, user } = await signUp(app);
    const [expo, astro] = await list(auth);
    await addEntry(user.id, expo!._id);
    await addEntry(user.id, expo!._id);
    await addEntry(user.id, astro!._id);
    const counts = (await list(auth)).map((t) => t.entryCount);
    expect(counts).toEqual([2, 1, 0]);
  });
});

describe('POST /api/topics', () => {
  it('adds a topic at the bottom, with no entries yet', async () => {
    const { auth, user } = await signUp(app);
    const res = await create(auth, { name: '  Express & MongoDB ', description: 'Servers and APIs' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ name: 'Express & MongoDB', description: 'Servers and APIs', order: 3, entryCount: 0, userId: user.id });
    expect((await list(auth)).at(-1)?.name).toBe('Express & MongoDB');
  });

  it('makes the description empty when none is sent', async () => {
    const { auth } = await signUp(app);
    const res = await create(auth, { name: 'Express' });
    expect(res.body.description).toBe('');
  });

  it('takes the owner from the token, never from the body', async () => {
    const sam = await signUp(app, 'Sam');
    const alex = await signUp(app, 'Alex');
    const res = await create(alex.auth, { name: 'Sneaky', userId: sam.user.id });
    expect(res.body.userId).toBe(alex.user.id);
    expect((await list(sam.auth)).map((t) => t.name)).not.toContain('Sneaky');
  });

  it.each([
    ['no name', {}, 'Name is required'],
    ['a blank name', { name: '   ' }, 'Name is required'],
    ['a name that is not text', { name: { $gt: '' } }, 'Name is required'],
    ['a name over 60 characters', { name: 'n'.repeat(61) }, 'Name must be 60 characters or fewer'],
    ['a description over 300 characters', { name: 'Express', description: 'd'.repeat(301) }, 'Description must be 300 characters or fewer'],
  ])('refuses %s with 400', async (_label, body, message) => {
    const { auth } = await signUp(app);
    const res = await create(auth, body);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: message });
    expect(await Topic.countDocuments()).toBe(3);
  });

  it('refuses a name I already have, ignoring case (409)', async () => {
    const { auth } = await signUp(app);
    const res = await create(auth, { name: 'expo' });
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: 'You already have a topic with that name' });
  });
});

describe('PUT /api/topics/:id', () => {
  it('renames a topic and keeps its entry count', async () => {
    const { auth, user } = await signUp(app);
    const [expo] = await list(auth);
    await addEntry(user.id, expo!._id);
    const res = await update(auth, expo!._id, { name: 'Expo Router' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ _id: expo!._id, name: 'Expo Router', description: expo!.description, entryCount: 1 });
  });

  it('changes only the fields sent', async () => {
    const { auth } = await signUp(app);
    const [expo] = await list(auth);
    const res = await update(auth, expo!._id, { description: 'Phones' });
    expect(res.body).toMatchObject({ name: 'EXPO', description: 'Phones' });
  });

  it('lets a topic change the case of its own name', async () => {
    const { auth } = await signUp(app);
    const [expo] = await list(auth);
    const res = await update(auth, expo!._id, { name: 'Expo' });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Expo');
  });

  it('refuses a name another of my topics has (409)', async () => {
    const { auth } = await signUp(app);
    const [expo] = await list(auth);
    const res = await update(auth, expo!._id, { name: 'astro' });
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: 'You already have a topic with that name' });
  });

  it.each([
    ['an empty name', { name: '  ' }, 'Name cannot be empty'],
    ['a name that is not text', { name: 42 }, 'Name must be text'],
    ['a name over 60 characters', { name: 'n'.repeat(61) }, 'Name must be 60 characters or fewer'],
  ])('refuses %s with 400', async (_label, body, message) => {
    const { auth } = await signUp(app);
    const [expo] = await list(auth);
    const res = await update(auth, expo!._id, body);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: message });
  });

  it('refuses an id that is not a MongoDB id (400), and one that does not exist (404)', async () => {
    const { auth } = await signUp(app);
    const bad = await update(auth, 'not-an-id', { name: 'X' });
    expect(bad.status).toBe(400);
    expect(bad.body).toEqual({ error: 'Invalid ID format' });
    const missing = await update(auth, MISSING_ID, { name: 'X' });
    expect(missing.status).toBe(404);
    expect(missing.body).toEqual({ error: 'Topic not found' });
  });
});

describe('DELETE /api/topics/:id', () => {
  it('deletes the topic and every entry in it, and nothing else', async () => {
    const { auth, user } = await signUp(app);
    const [expo, astro] = await list(auth);
    await addEntry(user.id, expo!._id);
    await addEntry(user.id, expo!._id);
    await addEntry(user.id, astro!._id);

    const res = await remove(auth, expo!._id);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: 'Topic deleted', topicId: expo!._id, entriesDeleted: 2 });
    expect((await list(auth)).map((t) => t.name)).toEqual(['ASTRO', 'NEXT.JS']);
    expect(await Entry.countDocuments({ topicId: astro!._id })).toBe(1);
  });

  it('answers 404 the second time, and 400 for an id that is not a MongoDB id', async () => {
    const { auth } = await signUp(app);
    const [expo] = await list(auth);
    await remove(auth, expo!._id);
    expect((await remove(auth, expo!._id)).status).toBe(404);
    expect((await remove(auth, 'not-an-id')).status).toBe(400);
  });
});

describe('a second account cannot see or touch my topics', () => {
  it('only lists its own topics', async () => {
    const sam = await signUp(app, 'Sam');
    const alex = await signUp(app, 'Alex');
    await create(sam.auth, { name: 'Private' });
    const alexTopics = await list(alex.auth);
    expect(alexTopics.map((t) => t.name)).toEqual(['EXPO', 'ASTRO', 'NEXT.JS']);
    expect(alexTopics.every((t) => t.userId === alex.user.id)).toBe(true);
  });

  it('gets 404 (not 403) renaming or deleting my topic, and my topic is unchanged', async () => {
    const sam = await signUp(app, 'Sam');
    const alex = await signUp(app, 'Alex');
    const [expo] = await list(sam.auth);
    await addEntry(sam.user.id, expo!._id);

    const renamed = await update(alex.auth, expo!._id, { name: 'Hacked' });
    expect(renamed.status).toBe(404);
    expect(renamed.body).toEqual({ error: 'Topic not found' });

    const deleted = await remove(alex.auth, expo!._id);
    expect(deleted.status).toBe(404);

    const [stillExpo] = await list(sam.auth);
    expect(stillExpo).toMatchObject({ _id: expo!._id, name: 'EXPO', entryCount: 1 });
  });

  it('can have a topic with the same name as mine', async () => {
    const sam = await signUp(app, 'Sam');
    const alex = await signUp(app, 'Alex');
    await create(sam.auth, { name: 'Express' });
    expect((await create(alex.auth, { name: 'Express' })).status).toBe(201);
  });
});
