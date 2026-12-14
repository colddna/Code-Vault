import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/index.js';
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
