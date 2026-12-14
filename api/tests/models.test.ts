import mongoose from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Entry, RevokedToken, Topic, User } from '../src/models/index.js';
import { clearTestDb, connectTestDb, disconnectTestDb } from './testDb.js';
import { today } from '../src/lib/today.js';

beforeAll(connectTestDb);
beforeEach(clearTestDb);
afterAll(disconnectTestDb);

const newUser = (fields: Record<string, unknown> = {}) =>
  User.create({ name: 'Sam', email: 'example@example.com', password: 'password1', ...fields });

describe('User', () => {
  it('stores the password as a bcrypt hash, not plain text', async () => {
    const user = await newUser();
    expect(user.password).not.toBe('password1');
    expect(user.password).toMatch(/^\$2[aby]\$10\$/);
  });

  it('does not hash the hash again when something else changes', async () => {
    const user = await newUser();
    const hash = user.password;
    user.name = 'Sam B';
    await user.save();
    expect(user.password).toBe(hash);
  });

  it('stores the email lowercase and refuses a second account with it', async () => {
    const user = await newUser({ email: '  Example@Example.COM ' });
    expect(user.email).toBe('example@example.com');
    await expect(newUser()).rejects.toMatchObject({ code: 11000 });
  });

  it('defaults the role to "user" and refuses unknown roles', async () => {
    expect((await newUser()).role).toBe('user');
    await expect(newUser({ email: 'b@example.com', role: 'boss' })).rejects.toThrow('Role must be user, admin or showcase');
  });

  it('refuses a name over 60 characters', async () => {
    await expect(newUser({ name: 'x'.repeat(61) })).rejects.toThrow('Name must be 60 characters or fewer');
  });

  it('never loads the picture unless asked for', async () => {
    const user = await newUser({
      avatar: { data: Buffer.from([0xff, 0xd8, 0xff]), contentType: 'image/jpeg', updatedAt: new Date() },
    });
    expect((await User.findById(user._id))?.avatar).toBeUndefined();
    expect((await User.findById(user._id).select('+avatar'))?.avatar?.contentType).toBe('image/jpeg');
  });
});

describe('Topic', () => {
  it('refuses the same name twice for one user, ignoring case', async () => {
    const user = await newUser();
    await Topic.create({ name: 'EXPO', userId: user._id });
    await expect(Topic.create({ name: 'expo', userId: user._id })).rejects.toMatchObject({ code: 11000 });
  });

  it('lets two different users have the same topic name', async () => {
    const a = await newUser();
    const b = await newUser({ email: 'b@example.com' });
    await Topic.create({ name: 'EXPO', userId: a._id });
    await expect(Topic.create({ name: 'EXPO', userId: b._id })).resolves.toBeTruthy();
  });

  it('defaults description to "" and order to 0', async () => {
    const topic = await Topic.create({ name: 'ASTRO', userId: new mongoose.Types.ObjectId() });
    expect(topic.description).toBe('');
    expect(topic.order).toBe(0);
  });
});

describe('Entry', () => {
  const base = () => ({
    title: 'Protect a route with JWT',
    code: 'export function requireAuth() {}',
    topicId: new mongoose.Types.ObjectId(),
    userId: new mongoose.Types.ObjectId(),
  });

  it('saves with language "js" (the text index ignores the language field)', async () => {
    const entry = await Entry.create({ ...base(), language: 'js' });
    expect(entry.language).toBe('js');
  });

  it("defaults the date to today in the app's time zone, as a calendar day", async () => {
    const entry = await Entry.create(base());
    expect(entry.date.toISOString()).toBe(today().toISOString());
  });

  it('keeps a date that was picked', async () => {
    const entry = await Entry.create({ ...base(), date: '2026-12-01' });
    expect(entry.date.toISOString()).toBe('2026-12-01T00:00:00.000Z');
  });

  it('refuses more than 10 tags', async () => {
    const tags = Array.from({ length: 11 }, (_, i) => `t${i}`);
    await expect(Entry.create({ ...base(), tags })).rejects.toThrow('An entry can have at most 10 tags');
  });

  it('refuses a language that is not on the list', async () => {
    await expect(Entry.create({ ...base(), language: 'py' })).rejects.toThrow('Language must be one of');
  });

  it('finds entries with a text search, title matches first', async () => {
    const userId = new mongoose.Types.ObjectId();
    const topicId = new mongoose.Types.ObjectId();
    await Entry.create({ title: 'Notes', code: 'const jwt = 1', topicId, userId });
    await Entry.create({ title: 'JWT login', code: 'x', topicId, userId });
    const found = await Entry.find({ userId, $text: { $search: 'jwt' } }, { score: { $meta: 'textScore' } }).sort({
      score: { $meta: 'textScore' },
    });
    expect(found.map((e) => e.title)).toEqual(['JWT login', 'Notes']);
  });
});

describe('RevokedToken', () => {
  it('has a TTL index that deletes a record when its token would expire', async () => {
    const indexes = await RevokedToken.collection.indexes();
    const ttl = indexes.find((i) => i.key.expiresAt === 1);
    expect(ttl?.expireAfterSeconds).toBe(0);
  });

  it('refuses the same token id twice', async () => {
    const expiresAt = new Date(Date.now() + 60_000);
    await RevokedToken.create({ jti: 'abc', expiresAt });
    await expect(RevokedToken.create({ jti: 'abc', expiresAt })).rejects.toMatchObject({ code: 11000 });
  });
});
