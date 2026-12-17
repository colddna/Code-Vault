import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { latestEntryDate, type Entry as EntryJson, type EntryCard, type Topic as TopicJson } from '@code-vault/shared';
import { createApp } from '../src/app.js';
import { Entry } from '../src/models/index.js';
import { clearTestDb, connectTestDb, disconnectTestDb } from './testDb.js';
import { signUp } from './helpers.js';
import { today, todayIn } from '../src/lib/today.js';

const app = createApp({ clientUrls: ['http://localhost:3000'] });

beforeAll(connectTestDb);
beforeEach(clearTestDb);
afterAll(disconnectTestDb);

const MISSING_ID = '66f1aaaaaaaaaaaaaaaaaaaa';

const topicsOf = async (auth: string) => (await request(app).get('/api/topics').set('Authorization', auth)).body as TopicJson[];
const create = (auth: string, body: object) => request(app).post('/api/entries').set('Authorization', auth).send(body);
const getOne = (auth: string, id: string) => request(app).get(`/api/entries/${id}`).set('Authorization', auth);
const update = (auth: string, id: string, body: object) => request(app).put(`/api/entries/${id}`).set('Authorization', auth).send(body);
const remove = (auth: string, id: string) => request(app).delete(`/api/entries/${id}`).set('Authorization', auth);
const listAll = async (auth: string, query = '') =>
  request(app).get(`/api/entries${query}`).set('Authorization', auth);

/** A user with their EXPO topic, ready to add entries. */
async function userWithTopic(name = 'Sam') {
  const user = await signUp(app, name);
  const [expo, astro] = await topicsOf(user.auth);
  return { ...user, expo: expo!, astro: astro! };
}

const valid = (topicId: string) => ({ title: 'Protect a route', code: 'requireAuth()', topicId });

describe('POST /api/entries', () => {
  it('saves every field and answers with the whole entry and its topic name', async () => {
    const { auth, user, expo } = await userWithTopic();
    const res = await create(auth, {
      title: '  Protect a route with JWT ',
      code: 'export function requireAuth() {}',
      language: 'ts',
      prompt: 'Write Express middleware',
      notes: 'Before any protected route',
      tags: 'JWT, express, jwt',
      date: '2026-12-01',
      topicId: expo._id,
    });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      _id: expect.any(String),
      title: 'Protect a route with JWT',
      code: 'export function requireAuth() {}',
      language: 'ts',
      prompt: 'Write Express middleware',
      notes: 'Before any protected route',
      tags: ['jwt', 'express'],
      date: '2026-12-01',
      topicId: { _id: expo._id, name: 'EXPO' },
      userId: user.id,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
  });

  it('fills in the defaults: language js, empty prompt, notes and tags, and today’s date', async () => {
    const { auth, expo } = await userWithTopic();
    const res = await create(auth, valid(expo._id));
    expect(res.body).toMatchObject({ language: 'js', prompt: '', notes: '', tags: [] });
    expect(res.body.date).toBe(today().toISOString().slice(0, 10));
  });

  it("dates an entry sent without a date by APP_TIME_ZONE's calendar, not UTC's", async () => {
    // Kiritimati is UTC+14 and Pago Pago UTC-11: for most of every day they're on different dates.
    const { auth, expo } = await userWithTopic();
    for (const zone of ['Pacific/Kiritimati', 'Pacific/Pago_Pago']) {
      vi.stubEnv('APP_TIME_ZONE', zone);
      const res = await create(auth, valid(expo._id));
      expect(res.body.date).toBe(todayIn(zone).toISOString().slice(0, 10));
    }
    vi.unstubAllEnvs();
  });

  // Past dates are allowed on purpose: notes from earlier in the course can be backdated.
  it.each([
    ['the earliest allowed day', '1970-01-01'],
    ['a past date', '2024-03-15'],
    ['today', today().toISOString().slice(0, 10)],
    // The furthest-ahead time zone (UTC+14) is already on this day while UTC is still on today.
    ['today in the furthest-ahead time zone', todayIn('Pacific/Kiritimati').toISOString().slice(0, 10)],
    ['the latest allowed day (tomorrow by UTC)', latestEntryDate()],
  ])('accepts %s', async (_label, date) => {
    const { auth, expo } = await userWithTopic();
    const res = await create(auth, { ...valid(expo._id), date });
    expect(res.status).toBe(201);
    expect(res.body.date).toBe(date);
  });

  it('the latest allowed day is tomorrow by UTC, at any time of day', () => {
    expect(latestEntryDate(new Date('2026-12-16T00:00:00Z'))).toBe('2026-12-17');
    expect(latestEntryDate(new Date('2026-12-16T23:59:59Z'))).toBe('2026-12-17');
    expect(latestEntryDate(new Date('2026-12-31T12:00:00Z'))).toBe('2027-01-01');
  });

  it('accepts tags as a list', async () => {
    const { auth, expo } = await userWithTopic();
    const res = await create(auth, { ...valid(expo._id), tags: ['Auth', ' jwt '] });
    expect(res.body.tags).toEqual(['auth', 'jwt']);
  });

  it('takes the owner from the token, never from the body', async () => {
    const sam = await userWithTopic('Sam');
    const alex = await userWithTopic('Alex');
    const res = await create(alex.auth, { ...valid(alex.expo._id), userId: sam.user.id });
    expect(res.body.userId).toBe(alex.user.id);
  });

  it.each([
    ['no title', (t: string) => ({ code: 'x', topicId: t }), 'Title is required'],
    ['a blank title', (t: string) => ({ title: '  ', code: 'x', topicId: t }), 'Title is required'],
    ['no code', (t: string) => ({ title: 'x', topicId: t }), 'Code is required'],
    ['code that is not text', (t: string) => ({ title: 'x', code: 42, topicId: t }), 'code must be text'],
    ['a topic id that is not text', () => ({ title: 'x', code: 'x', topicId: { $ne: null } }), 'That topic does not exist'],
    ['blank code', (t: string) => ({ title: 'x', code: ' \n ', topicId: t }), 'Code is required'],
    ['no topic', () => ({ title: 'x', code: 'x' }), 'Pick a topic'],
    ['a topic id that is not a MongoDB id', () => ({ title: 'x', code: 'x', topicId: 'nope' }), 'That topic does not exist'],
    ['a topic that does not exist', () => ({ title: 'x', code: 'x', topicId: MISSING_ID }), 'That topic does not exist'],
    ['a title that is not text', (t: string) => ({ title: { $gt: '' }, code: 'x', topicId: t }), 'title must be text'],
    ['an unknown language', (t: string) => ({ ...valid(t), language: 'cobol' }), 'Language must be one of: js, jsx, ts, tsx, astro, html, css, json, bash, text'],
    ['a title over 120 characters', (t: string) => ({ ...valid(t), title: 't'.repeat(121) }), 'Title must be 120 characters or fewer'],
    ['code over 20,000 characters', (t: string) => ({ ...valid(t), code: 'c'.repeat(20_001) }), 'Code must be 20,000 characters or fewer'],
    ['a prompt over 5,000 characters', (t: string) => ({ ...valid(t), prompt: 'p'.repeat(5_001) }), 'Prompt must be 5,000 characters or fewer'],
    ['notes over 5,000 characters', (t: string) => ({ ...valid(t), notes: 'n'.repeat(5_001) }), 'Notes must be 5,000 characters or fewer'],
    ['tags that are not words', (t: string) => ({ ...valid(t), tags: 42 }), 'tags must be a list of words'],
    ['more than 10 tags', (t: string) => ({ ...valid(t), tags: 'a,b,c,d,e,f,g,h,i,j,k' }), 'An entry can have at most 10 tags'],
    ['a tag over 30 characters', (t: string) => ({ ...valid(t), tags: ['x'.repeat(31)] }), 'Each tag must be 30 characters or fewer'],
    ['a date that is not a date', (t: string) => ({ ...valid(t), date: 'yesterday' }), 'date must be a valid date'],
    ['a day that does not exist', (t: string) => ({ ...valid(t), date: '2026-02-30' }), 'date must be a valid date'],
    ['the day after the latest allowed one', (t: string) => ({ ...valid(t), date: new Date(Date.parse(latestEntryDate()) + 86_400_000).toISOString().slice(0, 10) }), 'Date cannot be in the future'],
    ['a date years ahead', (t: string) => ({ ...valid(t), date: '9999-12-31' }), 'Date cannot be in the future'],
    ['the day before 1970', (t: string) => ({ ...valid(t), date: '1969-12-31' }), 'Date must be in 1970 or later'],
    ['year 1', (t: string) => ({ ...valid(t), date: '0001-01-01' }), 'Date must be in 1970 or later'],
  ])('refuses %s with 400', async (_label, makeBody, message) => {
    const { auth, expo } = await userWithTopic();
    const res = await create(auth, makeBody(expo._id));
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: message });
    expect(await Entry.countDocuments()).toBe(0);
  });
});

describe('GET /api/entries', () => {
  it('lists one topic’s entries as cards, newest change first', async () => {
    const { auth, expo, astro } = await userWithTopic();
    await create(auth, { ...valid(expo._id), title: 'First' });
    await create(auth, { ...valid(expo._id), title: 'Second', code: 'line 1\nline 2\nline 3\nline 4\nline 5' });
    await create(auth, { ...valid(astro._id), title: 'Elsewhere' });

    const res = await listAll(auth, `?topic=${expo._id}`);
    expect(res.status).toBe(200);
    const cards = res.body as EntryCard[];
    expect(cards.map((c) => c.title)).toEqual(['Second', 'First']);
    expect(cards[0]).toEqual({
      _id: expect.any(String),
      title: 'Second',
      language: 'js',
      tags: [],
      date: expect.any(String),
      topicId: { _id: expo._id, name: 'EXPO' },
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
      preview: 'line 1\nline 2\nline 3\nline 4',
    });
  });

  it('without ?topic, lists the 12 most recently updated entries across all topics', async () => {
    const { auth, expo, astro } = await userWithTopic();
    for (let i = 1; i <= 13; i += 1) await create(auth, { ...valid(i % 2 ? expo._id : astro._id), title: `Entry ${i}` });
    const cards = (await listAll(auth)).body as EntryCard[];
    expect(cards).toHaveLength(12);
    expect(cards[0]!.title).toBe('Entry 13');
  });

  it('refuses a topic id that is not a MongoDB id (400)', async () => {
    const { auth } = await userWithTopic();
    const res = await listAll(auth, '?topic=nope');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Invalid topic id' });
  });
});

describe('GET /api/entries/:id', () => {
  it('sends the whole entry', async () => {
    const { auth, expo } = await userWithTopic();
    const created = (await create(auth, { ...valid(expo._id), prompt: 'the prompt' })).body as EntryJson;
    const res = await getOne(auth, created._id);
    expect(res.status).toBe(200);
    expect(res.body).toEqual(created);
  });

  it('answers 400 for an id that is not a MongoDB id, and 404 for one that does not exist', async () => {
    const { auth } = await userWithTopic();
    expect((await getOne(auth, 'nope')).body).toEqual({ error: 'Invalid ID format' });
    const missing = await getOne(auth, MISSING_ID);
    expect(missing.status).toBe(404);
    expect(missing.body).toEqual({ error: 'Entry not found' });
  });
});

describe('PUT /api/entries/:id', () => {
  it('changes only the fields sent', async () => {
    const { auth, expo } = await userWithTopic();
    const created = (await create(auth, { ...valid(expo._id), notes: 'keep me', date: '2026-12-01' })).body as EntryJson;
    const res = await update(auth, created._id, { title: 'Renamed', date: '2026-12-05' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: 'Renamed', notes: 'keep me', code: created.code, date: '2026-12-05' });
  });

  it('moves an entry to another of my topics', async () => {
    const { auth, expo, astro } = await userWithTopic();
    const created = (await create(auth, valid(expo._id))).body as EntryJson;
    const res = await update(auth, created._id, { topicId: astro._id });
    expect(res.body.topicId).toEqual({ _id: astro._id, name: 'ASTRO' });
  });

  it.each([
    ['an empty title', { title: ' ' }, 'Title cannot be empty'],
    ['empty code', { code: '' }, 'Code cannot be empty'],
    ['a topic that does not exist', { topicId: MISSING_ID }, 'That topic does not exist'],
    ['a bad date', { date: '2026-13-01' }, 'date must be a valid date'],
    ['a future date', { date: '9999-12-31' }, 'Date cannot be in the future'],
    ['a date before 1970', { date: '1900-01-01' }, 'Date must be in 1970 or later'],
    ['an empty body', {}, 'Send at least one field to change'],
    ['only a misspelled field', { titel: 'x' }, 'Send at least one field to change'],
    ['only operators and fields it can’t set', { $set: { userId: MISSING_ID }, $unset: { code: 1 }, userId: MISSING_ID }, 'Send at least one field to change'],
  ])('refuses %s with 400, and changes nothing', async (_label, body, message) => {
    const { auth, expo } = await userWithTopic();
    const created = (await create(auth, valid(expo._id))).body as EntryJson;
    const res = await update(auth, created._id, body);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: message });
    expect((await getOne(auth, created._id)).body).toEqual(created);
  });

  it('answers 400 for a bad id and 404 for a missing entry', async () => {
    const { auth } = await userWithTopic();
    expect((await update(auth, 'nope', { title: 'x' })).status).toBe(400);
    expect((await update(auth, MISSING_ID, { title: 'x' })).status).toBe(404);
  });
});

describe('DELETE /api/entries/:id', () => {
  it('deletes the entry, then answers 404', async () => {
    const { auth, expo } = await userWithTopic();
    const created = (await create(auth, valid(expo._id))).body as EntryJson;
    const res = await remove(auth, created._id);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: 'Entry deleted', entryId: created._id });
    expect((await getOne(auth, created._id)).status).toBe(404);
    expect((await remove(auth, created._id)).status).toBe(404);
  });
});

describe('a second account cannot see or touch my entries', () => {
  async function samAndAlex() {
    const sam = await userWithTopic('Sam');
    const alex = await userWithTopic('Alex');
    const entry = (await create(sam.auth, { ...valid(sam.expo._id), title: 'Sam’s secret' })).body as EntryJson;
    return { sam, alex, entry };
  }

  it('gets 404 (not 403) reading, editing or deleting my entry, and my entry is unchanged', async () => {
    const { sam, alex, entry } = await samAndAlex();
    for (const res of [
      await getOne(alex.auth, entry._id),
      await update(alex.auth, entry._id, { title: 'Hacked' }),
      await remove(alex.auth, entry._id),
    ]) {
      expect(res.status).toBe(404);
      expect(res.body).toEqual({ error: 'Entry not found' });
    }
    expect((await getOne(sam.auth, entry._id)).body).toEqual(entry);
  });

  it('never sees my entries in its lists, even when asking for my topic', async () => {
    const { sam, alex } = await samAndAlex();
    expect((await listAll(alex.auth)).body).toEqual([]);
    expect((await listAll(alex.auth, `?topic=${sam.expo._id}`)).body).toEqual([]);
  });

  it('cannot add an entry to my topic, or move its own entry into it', async () => {
    const { sam, alex } = await samAndAlex();
    const added = await create(alex.auth, valid(sam.expo._id));
    expect(added.status).toBe(400);
    expect(added.body).toEqual({ error: 'That topic does not exist' });

    const own = (await create(alex.auth, valid(alex.expo._id))).body as EntryJson;
    const moved = await update(alex.auth, own._id, { topicId: sam.expo._id });
    expect(moved.status).toBe(400);
    expect(moved.body).toEqual({ error: 'That topic does not exist' });
    expect(await Entry.countDocuments({ topicId: sam.expo._id })).toBe(1);
  });
});
