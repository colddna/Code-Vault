import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Entry, Topic, User } from '../src/models/index.js';
import { MAX_AVATAR_BYTES } from '../src/routes/profile.js';
import { clearTestDb, connectTestDb, disconnectTestDb } from './testDb.js';
import { signUp } from './helpers.js';

const app = createApp({ clientUrls: ['http://localhost:3000'] });

beforeAll(connectTestDb);
beforeEach(clearTestDb);
afterAll(disconnectTestDb);

// The first bytes of each allowed type, plus a little "image data".
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('png-pixels')]);
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('jpeg-pixels')]);
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0x10, 0, 0, 0]), Buffer.from('WEBPVP8 pixels')]);

const WRONG_TYPE = { error: 'Picture must be a PNG, JPEG or WebP image' };

const upload = (auth: string, bytes: Buffer | string, type: string) =>
  request(app).put('/api/profile/avatar').set('Authorization', auth).set('Content-Type', type).send(bytes);
const download = (auth: string) =>
  request(app).get('/api/profile/avatar').set('Authorization', auth).buffer(true).parse((res, done) => {
    const chunks: Buffer[] = [];
    res.on('data', (c: Buffer) => chunks.push(c));
    res.on('end', () => done(null, Buffer.concat(chunks)));
  });

describe('PUT then GET /api/profile/avatar', () => {
  it.each([
    ['PNG', PNG, 'image/png'],
    ['JPEG', JPEG, 'image/jpeg'],
    ['WebP', WEBP, 'image/webp'],
  ])('saves a %s and gives back the same bytes, locked down as an image', async (_, bytes, type) => {
    const { auth } = await signUp(app, 'Sam');
    const saved = await upload(auth, bytes, type);
    expect(saved.status).toBe(200);
    expect(saved.body).toEqual({ message: 'Picture saved', updatedAt: expect.any(String) });

    const res = await download(auth);
    expect(res.status).toBe(200);
    expect(Buffer.compare(res.body as Buffer, bytes)).toBe(0);
    expect(res.headers['content-type']).toBe(type);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toBe("default-src 'none'; sandbox");
    expect(res.headers['cache-control']).toBe('private, no-store');
  });

  it('a new picture replaces the old one', async () => {
    const { auth } = await signUp(app, 'Sam');
    await upload(auth, PNG, 'image/png');
    await upload(auth, JPEG, 'image/jpeg');
    const res = await download(auth);
    expect(res.headers['content-type']).toBe('image/jpeg');
    expect(Buffer.compare(res.body as Buffer, JPEG)).toBe(0);
  });

  it('no picture yet is a 404', async () => {
    const { auth } = await signUp(app, 'Sam');
    const res = await request(app).get('/api/profile/avatar').set('Authorization', auth);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'No profile picture' });
  });
});

describe('PUT /api/profile/avatar refuses anything but a real PNG, JPEG or WebP', () => {
  it.each([
    ['bytes that are not an image at all', Buffer.from('<script>alert(1)</script>'), 'image/png'],
    ['an SVG (it can hold scripts)', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'), 'image/svg+xml'],
    ['a GIF', Buffer.from('GIF89a......'), 'image/gif'],
    ['a PNG sent as a JPEG', PNG, 'image/jpeg'],
    ['JSON', JSON.stringify({ data: 'x' }), 'application/json'],
    ['a form upload', Buffer.from('--x\r\n'), 'multipart/form-data; boundary=x'],
  ])('%s: 415', async (_, bytes, type) => {
    const { auth } = await signUp(app, 'Sam');
    const res = await upload(auth, bytes, type);
    expect(res.status).toBe(415);
    expect(res.body).toEqual(WRONG_TYPE);
    // Nothing was saved.
    expect((await request(app).get('/api/profile/avatar').set('Authorization', auth)).status).toBe(404);
  });

  it('no Content-Type: 415', async () => {
    const { auth } = await signUp(app, 'Sam');
    const res = await request(app).put('/api/profile/avatar').set('Authorization', auth);
    expect(res.status).toBe(415);
  });

  it('an empty picture: 400', async () => {
    const { auth } = await signUp(app, 'Sam');
    const res = await upload(auth, Buffer.alloc(0), 'image/png');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'The picture is empty' });
  });

  it('over 512 KB: 413', async () => {
    const { auth } = await signUp(app, 'Sam');
    const big = Buffer.concat([PNG, Buffer.alloc(MAX_AVATAR_BYTES)]);
    const res = await upload(auth, big, 'image/png');
    expect(res.status).toBe(413);
    expect(res.body).toEqual({ error: 'Request body too large' });
  });

  it('exactly 512 KB is fine', async () => {
    const { auth } = await signUp(app, 'Sam');
    const exact = Buffer.concat([PNG, Buffer.alloc(MAX_AVATAR_BYTES - PNG.length)]);
    expect((await upload(auth, exact, 'image/png')).status).toBe(200);
  });
});

describe('DELETE /api/profile/avatar', () => {
  it('removes the picture', async () => {
    const { auth } = await signUp(app, 'Sam');
    await upload(auth, PNG, 'image/png');
    const res = await request(app).delete('/api/profile/avatar').set('Authorization', auth);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: 'Picture removed' });
    expect((await request(app).get('/api/profile/avatar').set('Authorization', auth)).status).toBe(404);
  });

  it('removing when there is none is fine', async () => {
    const { auth } = await signUp(app, 'Sam');
    const res = await request(app).delete('/api/profile/avatar').set('Authorization', auth);
    expect(res.status).toBe(200);
  });
});

describe('only my own picture', () => {
  it("another account never gets, replaces or removes my picture", async () => {
    const a = await signUp(app, 'A');
    const b = await signUp(app, 'B');
    await upload(a.auth, PNG, 'image/png');

    expect((await request(app).get('/api/profile/avatar').set('Authorization', b.auth)).status).toBe(404);
    await upload(b.auth, JPEG, 'image/jpeg');
    await request(app).delete('/api/profile/avatar').set('Authorization', b.auth);

    const mine = await download(a.auth);
    expect(mine.status).toBe(200);
    expect(Buffer.compare(mine.body as Buffer, PNG)).toBe(0);
  });

  it('the picture is never sent with the user (login or signup)', async () => {
    const { auth, user } = await signUp(app, 'Sam');
    await upload(auth, PNG, 'image/png');
    const login = await request(app).post('/api/auth/login').send({ email: user.email, password: 'password123' });
    expect(login.status).toBe(200);
    expect(login.body.user).not.toHaveProperty('avatar');
    // And not loaded by ordinary reads of the account.
    expect((await User.findById(user.id))?.avatar).toBeUndefined();
  });

  it('a valid token for a deleted account: 401', async () => {
    const { auth, user } = await signUp(app, 'Sam');
    await User.deleteOne({ _id: user.id });
    const res = await upload(auth, PNG, 'image/png');
    expect(res.status).toBe(401);
  });
});

describe('DELETE /api/profile: deleting my account', () => {
  const deleteAccount = (auth: string) => request(app).delete('/api/profile').set('Authorization', auth);
  const addEntry = async (auth: string, title: string) => {
    const topics = await request(app).get('/api/topics').set('Authorization', auth);
    const res = await request(app).post('/api/entries').set('Authorization', auth).send({ title, topicId: topics.body[0]._id, code: 'x' });
    expect(res.status).toBe(201);
  };

  it('deletes the account, its topics, its entries, its picture and its city', async () => {
    const { auth, user } = await signUp(app, 'Sam');
    await addEntry(auth, 'one');
    await addEntry(auth, 'two');
    await upload(auth, PNG, 'image/png');
    await User.updateOne({ _id: user.id }, { location: { name: 'Austin', lat: 30.27, lon: -97.74 } });

    const res = await deleteAccount(auth);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: 'Account deleted', deleted: { topics: 3, entries: 2 } });
    // Nothing of it is left: not the user (name, email, password hash, picture, city), not a topic, not an entry.
    expect(await User.exists({ _id: user.id })).toBeNull();
    expect(await User.exists({ email: user.email })).toBeNull();
    expect(await Topic.countDocuments({ userId: user.id })).toBe(0);
    expect(await Entry.countDocuments({ userId: user.id })).toBe(0);
  });

  it("leaves everyone else's account and data alone", async () => {
    const sam = await signUp(app, 'Sam');
    const alex = await signUp(app, 'Alex');
    await addEntry(alex.auth, 'alex keeps this');
    await deleteAccount(sam.auth);
    expect(await User.exists({ _id: alex.user.id })).not.toBeNull();
    expect(await Topic.countDocuments({ userId: alex.user.id })).toBe(3);
    const entries = await request(app).get('/api/entries').set('Authorization', alex.auth);
    expect(entries.body.map((e: { title: string }) => e.title)).toEqual(['alex keeps this']);
  });

  it('every token for the account stops working, including one from another device', async () => {
    const { auth, user } = await signUp(app, 'Sam');
    const other = await request(app).post('/api/auth/login').send({ email: user.email, password: 'password123' });
    await deleteAccount(auth);
    for (const token of [auth, `Bearer ${other.body.token}`]) {
      const read = await request(app).get('/api/topics').set('Authorization', token);
      expect(read.status).toBe(401);
      expect(read.body).toEqual({ error: 'This account no longer exists' });
      // And it can't add anything for the account that's gone.
      expect((await request(app).post('/api/topics').set('Authorization', token).send({ name: 'Ghost' })).status).toBe(401);
    }
    expect(await Topic.countDocuments({ userId: user.id })).toBe(0);
  });

  it('logging in afterwards fails, and the email can be used for a new account', async () => {
    const { auth, user } = await signUp(app, 'Sam');
    await deleteAccount(auth);
    const login = await request(app).post('/api/auth/login').send({ email: user.email, password: 'password123' });
    expect(login.status).toBe(401);
    const again = await request(app).post('/api/auth/signup').send({ name: 'Sam', email: user.email, password: 'password123' });
    expect(again.status).toBe(201);
    expect(again.body.user.id).not.toBe(user.id);
  });

  it('needs a login (401), and deleting twice: the second time the token is already refused', async () => {
    expect((await request(app).delete('/api/profile')).status).toBe(401);
    const { auth } = await signUp(app, 'Sam');
    expect((await deleteAccount(auth)).status).toBe(200);
    expect((await deleteAccount(auth)).status).toBe(401);
  });
});

describe('PUT /api/profile (change name)', () => {
  const rename = (auth: string, body: object) => request(app).put('/api/profile').set('Authorization', auth).send(body);

  it('changes the name and answers with the updated user', async () => {
    const { auth, user } = await signUp(app, 'Sam');
    const res = await rename(auth, { name: '  Samantha  ' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ user: { ...user, name: 'Samantha' } });
    expect((await User.findById(user.id))!.name).toBe('Samantha');
  });

  it('ignores email and role in the body', async () => {
    const { auth, user } = await signUp(app, 'Sam');
    const res = await rename(auth, { name: 'Sam', email: 'other@example.com', role: 'admin' });
    expect(res.body.user).toEqual(user);
  });

  it.each([
    ['an empty name', { name: '  ' }, 'Name is required'],
    ['no name', {}, 'Name is required'],
    ['a name that is not text', { name: { $ne: null } }, 'Name is required'],
    ['a name over 60 characters', { name: 'x'.repeat(61) }, 'Name must be 60 characters or fewer'],
  ])('refuses %s with 400, and changes nothing', async (_label, body, message) => {
    const { auth, user } = await signUp(app, 'Sam');
    const res = await rename(auth, body);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: message });
    expect((await User.findById(user.id))!.name).toBe('Sam');
  });

  it('needs a login', async () => {
    expect((await request(app).put('/api/profile').send({ name: 'x' })).status).toBe(401);
  });
});

describe('PUT /api/profile/password', () => {
  const change = (auth: string, body: object) =>
    request(app).put('/api/profile/password').set('Authorization', auth).send(body);
  const login = (email: string, password: string) => request(app).post('/api/auth/login').send({ email, password });
  const topics = (auth: string) => request(app).get('/api/topics').set('Authorization', auth);

  it('changes the password: the new one logs in, the old one no longer does', async () => {
    const { auth, user } = await signUp(app, 'Sam');
    const res = await change(auth, { currentPassword: 'password123', newPassword: 'new-password-456' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: 'Password changed', token: expect.any(String), user });
    expect((await login(user.email, 'new-password-456')).status).toBe(200);
    expect((await login(user.email, 'password123')).status).toBe(401);
    // Stored as a bcrypt hash, never as the text sent.
    expect((await User.findById(user.id))!.password).toMatch(/^\$2[aby]\$10\$/);
  });

  it('logs out every older token (other devices), and the new token works', async () => {
    const { auth, user } = await signUp(app, 'Sam');
    const otherDevice = `Bearer ${(await login(user.email, 'password123')).body.token}`;
    const res = await change(auth, { currentPassword: 'password123', newPassword: 'new-password-456' });

    for (const old of [auth, otherDevice]) {
      const refused = await topics(old);
      expect(refused.status).toBe(401);
      expect(refused.body).toEqual({ error: 'Your password was changed. Please log in again.' });
    }
    expect((await topics(`Bearer ${res.body.token}`)).status).toBe(200);
  });

  it('a wrong current password is a 400 (not a 401, which would log the website out), and changes nothing', async () => {
    const { auth, user } = await signUp(app, 'Sam');
    const res = await change(auth, { currentPassword: 'not-my-password', newPassword: 'new-password-456' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Current password is incorrect' });
    expect((await login(user.email, 'password123')).status).toBe(200);
    expect((await topics(auth)).status).toBe(200);
  });

  it.each([
    ['no current password', { newPassword: 'new-password-456' }, 'Current password is required'],
    ['no new password', { currentPassword: 'password123' }, 'New password is required'],
    ['a new password under 8 characters', { currentPassword: 'password123', newPassword: 'short' }, 'New password must be at least 8 characters'],
    ['a new password over 72 bytes', { currentPassword: 'password123', newPassword: 'x'.repeat(73) }, 'New password must be 72 characters or fewer'],
    ['the same password again', { currentPassword: 'password123', newPassword: 'password123' }, 'New password must be different from the current one'],
    ['an operator instead of text', { currentPassword: { $ne: null }, newPassword: 'new-password-456' }, 'Current password is required'],
  ])('refuses %s with 400', async (_label, body, message) => {
    const { auth, user } = await signUp(app, 'Sam');
    const res = await change(auth, body);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: message });
    expect((await login(user.email, 'password123')).status).toBe(200);
  });

  it('allows 5 tries a minute per account, then 429', async () => {
    const { auth } = await signUp(app, 'Sam');
    for (let i = 0; i < 5; i++) {
      expect((await change(auth, { currentPassword: 'wrong-guess', newPassword: 'new-password-456' })).status).toBe(400);
    }
    expect((await change(auth, { currentPassword: 'password123', newPassword: 'new-password-456' })).status).toBe(429);
  });

  it('needs a login', async () => {
    expect((await request(app).put('/api/profile/password').send({})).status).toBe(401);
  });
});
