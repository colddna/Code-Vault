import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { SearchResult, Topic as TopicJson } from '@code-vault/shared';
import { createApp } from '../src/app.js';
import { clearTestDb, connectTestDb, disconnectTestDb } from './testDb.js';
import { signUp } from './helpers.js';

const app = createApp({ clientUrls: ['http://localhost:3000'] });

beforeAll(connectTestDb);
beforeEach(clearTestDb);
afterAll(disconnectTestDb);

/** Sends ?q= exactly as written (already URL-encoded where needed). */
const search = (auth: string, query: string) => request(app).get(`/api/entries/search${query}`).set('Authorization', auth);
const q = (text: string) => `?q=${encodeURIComponent(text)}`;
const titles = (body: SearchResult) => body.results.map((r) => r.title);

/** A user and a helper that adds entries to their EXPO topic. */
async function userWithEntries(name = 'Sam') {
  const user = await signUp(app, name);
  const topics = (await request(app).get('/api/topics').set('Authorization', user.auth)).body as TopicJson[];
  const expo = topics[0]!;
  const add = async (fields: object) => {
    const res = await request(app)
      .post('/api/entries')
      .set('Authorization', user.auth)
      .send({ title: 'Untitled', code: 'x', topicId: expo._id, ...fields });
    expect(res.status).toBe(201);
    return res.body as { _id: string };
  };
  return { ...user, expo, add };
}

describe('GET /api/entries/search: bad search text is a 400', () => {
  it.each([
    ['no ?q at all', ''],
    ['an empty ?q', '?q='],
    ['only spaces', q('   ')],
  ])('%s', async (_, query) => {
    const { auth } = await signUp(app, 'Sam');
    const res = await search(auth, query);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Search text is required (?q=...)' });
  });

  it('more than 100 characters', async () => {
    const { auth } = await signUp(app, 'Sam');
    const res = await search(auth, q('a'.repeat(101)));
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Search text must be 100 characters or fewer' });
  });

  it('?q sent twice (an array, not text) is a 400, not a 500', async () => {
    const { auth } = await signUp(app, 'Sam');
    const res = await search(auth, '?q=jwt&q=express');
    expect(res.status).toBe(400);
  });

  it('allows exactly 100 characters', async () => {
    const { auth } = await signUp(app, 'Sam');
    const res = await search(auth, q('a'.repeat(100)));
    expect(res.status).toBe(200);
  });
});

describe('GET /api/entries/search: ranked (whole words)', () => {
  it('puts a title match above a code match, as entry cards', async () => {
    const { auth, add, expo } = await userWithEntries();
    await add({ title: 'Signing tokens', code: 'const jwt = sign(payload)' });
    await add({ title: 'JWT middleware', code: 'requireAuth()', prompt: 'secret prompt', notes: 'secret notes' });
    await add({ title: 'Unrelated', code: 'console.log(1)' });

    const res = await search(auth, q('jwt'));
    expect(res.status).toBe(200);
    expect(res.body.query).toBe('jwt');
    expect(res.body.mode).toBe('ranked');
    expect(titles(res.body)).toEqual(['JWT middleware', 'Signing tokens']);

    const card = res.body.results[0];
    expect(card.preview).toBe('requireAuth()');
    expect(card.topicId).toEqual({ _id: expo._id, name: 'EXPO' });
    for (const hidden of ['code', 'prompt', 'notes', 'userId', 'score', '__v']) expect(card).not.toHaveProperty(hidden);
  });

  it('finds words in tags, prompt and notes too', async () => {
    const { auth, add } = await userWithEntries();
    await add({ title: 'Tagged', tags: ['mongoose'] });
    await add({ title: 'Prompted', prompt: 'how do I use mongoose populate' });
    await add({ title: 'Noted', notes: 'mongoose needs a schema' });

    const res = await search(auth, q('mongoose'));
    expect(res.body.mode).toBe('ranked');
    // Tags weigh more than the prompt, and the prompt more than the notes.
    expect(titles(res.body)).toEqual(['Tagged', 'Prompted', 'Noted']);
  });

  it('trims the search text', async () => {
    const { auth, add } = await userWithEntries();
    await add({ title: 'JWT middleware' });
    const res = await search(auth, q('  jwt  '));
    expect(res.body.query).toBe('jwt');
    expect(titles(res.body)).toEqual(['JWT middleware']);
  });

  it('sends back 20 results at most', async () => {
    const { auth, add } = await userWithEntries();
    for (let i = 0; i < 22; i++) await add({ title: `jwt note ${i}` });
    const res = await search(auth, q('jwt'));
    expect(res.body.results).toHaveLength(20);
  });
});

describe('GET /api/entries/search: partial (contains) fallback', () => {
  it('finds part of a word when no whole word matches', async () => {
    const { auth, add } = await userWithEntries();
    await add({ title: 'State hook', code: 'const [n, setN] = useState(0)' });
    await add({ title: 'Effect hook', code: 'useEffect(() => {})' });

    const res = await search(auth, q('useSta'));
    expect(res.status).toBe(200);
    expect(res.body.mode).toBe('partial');
    expect(titles(res.body)).toEqual(['State hook']);
  });

  it('matches title, tags and code, ignoring case, newest change first', async () => {
    const { auth, add } = await userWithEntries();
    await add({ title: 'In the code', code: 'app.useRouter()' });
    await add({ title: 'In a tag', tags: ['userouter-tips'] });
    await add({ title: 'USEROUTER in the title' });
    await add({ title: 'Only in notes', notes: 'useRouter' });

    const res = await search(auth, q('userou'));
    expect(res.body.mode).toBe('partial');
    expect(titles(res.body)).toEqual(['USEROUTER in the title', 'In a tag', 'In the code']);
  });

  it('treats symbols as plain text, not as a pattern', async () => {
    const { auth, add } = await userWithEntries();
    await add({ title: 'Dotted', code: 'a.b' });
    await add({ title: 'Not dotted', code: 'axb' });

    const dot = await search(auth, q('a.b'));
    expect(titles(dot.body)).toEqual(['Dotted']);

    // An unclosed bracket would crash a pattern; here it's just text that matches nothing.
    const bracket = await search(auth, q('(['));
    expect(bracket.status).toBe(200);
    expect(bracket.body.results).toEqual([]);
  });

  it('nothing found is an empty list, not an error', async () => {
    const { auth } = await userWithEntries();
    const res = await search(auth, q('nothing-here'));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ query: 'nothing-here', mode: 'partial', results: [] });
  });
});

describe('GET /api/entries/search: only my own entries', () => {
  it("never returns another account's entries, ranked or partial", async () => {
    const a = await userWithEntries('A');
    const b = await userWithEntries('B');
    await a.add({ title: 'JWT middleware', code: 'useState()' });
    await b.add({ title: 'Mine', code: 'nothing' });

    for (const text of ['jwt', 'useSta']) {
      const res = await search(b.auth, q(text));
      expect(res.status).toBe(200);
      expect(res.body.results).toEqual([]);
    }
  });
});
