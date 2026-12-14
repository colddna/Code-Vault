import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Entry, Topic, User } from '../src/models/index.js';
import { loadShowcase, parseTopicFile, type ShowcaseTopic } from '../src/showcase/parse.js';
import { SHOWCASE_EMAIL, localToday, seedShowcase } from '../src/showcase/seed.js';
import { clearTestDb, connectTestDb, disconnectTestDb } from './testDb.js';
import { signUp } from './helpers.js';

const SHOWCASE_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'showcase');

const file = (body: string) => `---\nname: EXPRESS\ndescription: Servers\n---\n\n${body}`;
const entry = (extra = '', code = 'requireAuth()') =>
  `## Protect a route\n\n${extra}### Code\n\n\`\`\`\`ts\n${code}\n\`\`\`\`\n`;

describe('parseTopicFile', () => {
  it('reads the topic and a full entry', () => {
    const text = file(
      '## Protect a route\n\ntags: JWT, express, jwt\n\n### Prompt\n\nAdd a login check.\n\n### Notes\n\nLine one.\nLine two.\n\n### Code\n\n````ts\nexport function requireAuth() {\n\n  return 1;\n}\n````\n',
    );
    expect(parseTopicFile(text, 'x.md')).toEqual({
      name: 'EXPRESS',
      description: 'Servers',
      entries: [
        {
          title: 'Protect a route',
          language: 'ts',
          // Same clean-up as the app: lowercase, no repeats.
          tags: ['jwt', 'express'],
          prompt: 'Add a login check.',
          notes: 'Line one.\nLine two.',
          code: 'export function requireAuth() {\n\n  return 1;\n}',
        },
      ],
    });
  });

  it('prompt, notes and tags are optional', () => {
    const [only] = parseTopicFile(file(entry()), 'x.md').entries;
    expect(only).toMatchObject({ prompt: '', notes: '', tags: [], code: 'requireAuth()' });
  });

  it('keeps "## " and "---" lines inside code as code', () => {
    const code = '## not a title\n---\n### not a section';
    expect(parseTopicFile(file(entry('', code)), 'x.md').entries[0]!.code).toBe(code);
  });

  it('reads Windows line endings', () => {
    const text = file(entry()).replace(/\n/g, '\r\n');
    expect(parseTopicFile(text, 'x.md').entries[0]!.code).toBe('requireAuth()');
  });

  it.each([
    ['no front matter', '## Protect a route\n', /must start with a "---" line/],
    ['no topic name', '---\ndescription: x\n---\n', /Name is required/],
    ['an entry with no code', file('## Protect a route\n\n### Notes\n\nhi\n'), /"Protect a route": Code is required/],
    ['a code block never closed', file('## Protect a route\n\n### Code\n\n````ts\nx\n'), /never closed/],
    ['code outside a block', file('## Protect a route\n\n### Code\n\nx = 1\n'), /must be inside a ```` block/],
    ['an unknown section', file('## Protect a route\n\n### Steps\n'), /unknown section "Steps"/],
    ['an unknown language', file(entry().replace('````ts', '````python')), /Language must be one of/],
    ['too many tags', file(entry('tags: a, b, c, d, e, f, g, h, i, j, k\n\n')), /at most 10 tags/],
    ['text before the first entry', file('hello\n'), /text before the first "## " entry title/],
  ])('stops on %s, naming the file', (_, text, message) => {
    expect(() => parseTopicFile(text, '9-bad.md')).toThrow(/^9-bad\.md: /);
    expect(() => parseTopicFile(text, '9-bad.md')).toThrow(message);
  });
});

describe('the showcase files in api/showcase', () => {
  it('all load, in file-number order, with every entry valid', () => {
    const topics = loadShowcase(SHOWCASE_DIR);
    expect(topics.map((t) => t.name)).toEqual(['EXPO', 'ASTRO', 'NEXT.JS', 'EXPRESS & MONGODB']);
    for (const topic of topics) expect(topic.entries.length).toBeGreaterThan(0);
  });
});

describe('seedShowcase', () => {
  const app = createApp({ clientUrls: ['http://localhost:3000'] });
  const topics: ShowcaseTopic[] = [
    parseTopicFile(file(entry() + '\n## Second\n\n### Code\n\n````js\nb()\n````\n'), 'a.md'),
    parseTopicFile('---\nname: ASTRO\n---\n\n' + entry(), 'b.md'),
  ];

  beforeAll(connectTestDb);
  beforeEach(clearTestDb);
  afterAll(disconnectTestDb);

  it('creates a showcase account nobody can log in as, with the topics and entries', async () => {
    const result = await seedShowcase(topics);
    expect(result).toEqual({ userId: expect.any(String), topics: 2, entries: 3 });

    const user = await User.findById(result.userId);
    expect(user).toMatchObject({ email: SHOWCASE_EMAIL, role: 'showcase' });
    const names = (await Topic.find({ userId: result.userId }).sort({ order: 1 })).map((t) => t.name);
    expect(names).toEqual(['EXPRESS', 'ASTRO']);

    const login = await request(app).post('/api/auth/login').send({ email: SHOWCASE_EMAIL, password: 'anything-at-all' });
    expect(login.status).toBe(401);
  });

  it('localToday is the calendar date where the seed runs, not in UTC', () => {
    // 9:30 PM on the 13th, local time, is already the 14th in UTC for anyone west of London.
    expect(localToday(new Date(2026, 11, 13, 21, 30)).toISOString()).toBe('2026-12-13T00:00:00.000Z');
    expect(localToday(new Date(2026, 11, 14, 0, 5)).toISOString()).toBe('2026-12-14T00:00:00.000Z');
  });

  it("gives every entry the run's date, and lists the file's first entry first", async () => {
    const { userId } = await seedShowcase(topics);
    const now = new Date();
    const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
    const entries = await Entry.find({ userId }).sort({ updatedAt: -1 });
    for (const e of entries) expect(e.date.toISOString().slice(0, 10)).toBe(today);

    const [express] = await Topic.find({ userId, name: 'EXPRESS' });
    const inTopic = await Entry.find({ topicId: express!._id }).sort({ updatedAt: -1 });
    expect(inTopic.map((e) => e.title)).toEqual(['Protect a route', 'Second']);
  });

  it('running it again replaces the showcase (same account, no copies)', async () => {
    const first = await seedShowcase(topics);
    const second = await seedShowcase(topics);
    expect(second.userId).toBe(first.userId);
    expect(await User.countDocuments({ email: SHOWCASE_EMAIL })).toBe(1);
    expect(await Topic.countDocuments({ userId: first.userId })).toBe(2);
    expect(await Entry.countDocuments({ userId: first.userId })).toBe(3);
  });

  it("never touches a real user's topics or entries", async () => {
    const real = await signUp(app, 'Sam');
    const before = await Topic.countDocuments({ userId: real.user._id });
    await seedShowcase(topics);
    await seedShowcase(topics);
    expect(await Topic.countDocuments({ userId: real.user._id })).toBe(before);
  });

  it('stops if the showcase email belongs to a normal account', async () => {
    await User.create({ name: 'Someone', email: SHOWCASE_EMAIL, password: 'a-real-password', role: 'user' });
    await expect(seedShowcase(topics)).rejects.toThrow(/not a showcase account/);
    expect(await Topic.countDocuments()).toBe(0);
  });

  it('serves the seeded showcase through the guest routes', async () => {
    const { userId } = await seedShowcase(loadShowcase(SHOWCASE_DIR));
    const saved = process.env.SHOWCASE_USER_ID;
    process.env.SHOWCASE_USER_ID = userId;
    try {
      const res = await request(app).get('/api/public/topics');
      expect(res.status).toBe(200);
      expect(res.body.map((t: { name: string }) => t.name)).toEqual(['EXPO', 'ASTRO', 'NEXT.JS', 'EXPRESS & MONGODB']);
    } finally {
      if (saved === undefined) delete process.env.SHOWCASE_USER_ID;
      else process.env.SHOWCASE_USER_ID = saved;
    }
  });
});
