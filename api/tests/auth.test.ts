import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Topic, User } from '../src/models/index.js';
import { clearTestDb, connectTestDb, disconnectTestDb } from './testDb.js';

const app = createApp({ clientUrls: ['http://localhost:3000'] });

beforeAll(connectTestDb);
beforeEach(clearTestDb);
afterAll(disconnectTestDb);

const SAM = { name: 'Sam', email: 'sam@example.com', password: 'password123' };

const signup = (body: object) => request(app).post('/api/auth/signup').send(body);
const login = (body: object) => request(app).post('/api/auth/login').send(body);

describe('POST /api/auth/signup', () => {
  it('creates the account, logs in straight away, and never sends the password', async () => {
    const res = await signup(SAM);
    expect(res.status).toBe(201);
    expect(res.body.user).toEqual({ id: expect.any(String), email: 'sam@example.com', name: 'Sam', role: 'user' });
    expect(res.body.token).toEqual(expect.any(String));
    expect(JSON.stringify(res.body)).not.toContain('password');
  });

  it('stores only a bcrypt hash of the password', async () => {
    await signup(SAM);
    const user = await User.findOne({ email: SAM.email });
    expect(user?.password).not.toBe(SAM.password);
    expect(user?.password).toMatch(/^\$2[aby]\$10\$/);
  });

  it('gives the new account its three starter topics', async () => {
    const res = await signup(SAM);
    const topics = await Topic.find({ userId: res.body.user.id }).sort({ order: 1 });
    expect(topics.map((t) => t.name)).toEqual(['EXPO', 'ASTRO', 'NEXT.JS']);
  });

  it('ignores a role (or any other extra field) in the body', async () => {
    const res = await signup({ ...SAM, role: 'admin', _id: '66f1aaaaaaaaaaaaaaaaaaaa' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('user');
    expect(res.body.user.id).not.toBe('66f1aaaaaaaaaaaaaaaaaaaa');
  });

  it('trims the name and stores the email lowercase', async () => {
    const res = await signup({ ...SAM, name: '  Sam  ', email: '  Sam@Example.COM ' });
    expect(res.body.user).toMatchObject({ name: 'Sam', email: 'sam@example.com' });
  });

  it.each([
    ['nothing at all', {}, 'Email, password, and name are required'],
    ['a missing name', { email: SAM.email, password: SAM.password }, 'Email, password, and name are required'],
    ['a blank name', { ...SAM, name: '   ' }, 'Email, password, and name are required'],
    ['an email that is not text', { ...SAM, email: { $ne: null } }, 'Email, password, and name are required'],
    ['a bad email', { ...SAM, email: 'not-an-email' }, 'Email must be a valid email address'],
    ['a short password', { ...SAM, password: 'short' }, 'Password must be at least 8 characters'],
    ['a password over 72 bytes', { ...SAM, password: 'é'.repeat(37) }, 'Password must be 72 characters or fewer'],
    ['an email over 254 characters', { ...SAM, email: `${'a'.repeat(250)}@example.com` }, 'Email must be 254 characters or fewer'],
    ['a name over 60 characters', { ...SAM, name: 'n'.repeat(61) }, 'Name must be 60 characters or fewer'],
  ])('refuses %s with 400', async (_label, body, message) => {
    const res = await signup(body);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: message });
    expect(await User.countDocuments()).toBe(0);
  });

  it('refuses an email that is already registered, in any letter case (409)', async () => {
    await signup(SAM);
    const res = await signup({ ...SAM, email: 'SAM@example.com' });
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: 'Email already registered' });
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(async () => {
    await signup(SAM);
  });

  it('logs in with the right password', async () => {
    const res = await login({ email: SAM.email, password: SAM.password });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ email: 'sam@example.com', name: 'Sam', role: 'user' });
    expect(JSON.stringify(res.body)).not.toContain('password');
  });

  it('accepts the email in any letter case, with spaces around it', async () => {
    const res = await login({ email: '  SAM@Example.com ', password: SAM.password });
    expect(res.status).toBe(200);
  });

  it('signs an HS256 token for this user, lasting a day, with its own id', async () => {
    const { body } = await login({ email: SAM.email, password: SAM.password });
    const payload = jwt.verify(body.token, process.env.JWT_SECRET!, { algorithms: ['HS256'] }) as jwt.JwtPayload;
    expect(payload).toMatchObject({ sub: body.user.id, email: 'sam@example.com', role: 'user' });
    expect(payload.jti).toEqual(expect.any(String));
    expect(payload.exp! - payload.iat!).toBe(24 * 60 * 60);
  });

  it('gives every login a different token id', async () => {
    const a = await login({ email: SAM.email, password: SAM.password });
    const b = await login({ email: SAM.email, password: SAM.password });
    expect(jwt.decode(a.body.token)).not.toMatchObject({ jti: (jwt.decode(b.body.token) as jwt.JwtPayload).jti });
  });

  it.each([
    ['a wrong password', { email: SAM.email, password: 'wrong-password' }],
    ['an email nobody registered', { email: 'nobody@example.com', password: SAM.password }],
    ['a password over 72 bytes', { email: SAM.email, password: 'x'.repeat(73) }],
  ])('answers %s with the same 401', async (_label, body) => {
    const res = await login(body);
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'Invalid email or password' });
  });

  it('never lets the showcase account log in, even with its password', async () => {
    await User.create({ name: 'Showcase', email: 'showcase@example.com', password: 'password123', role: 'showcase' });
    const res = await login({ email: 'showcase@example.com', password: 'password123' });
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'Invalid email or password' });
  });

  it.each([
    ['nothing at all', {}],
    ['a blank email', { email: ' ', password: SAM.password }],
    ['an object instead of an email ({ $ne: null })', { email: { $ne: null }, password: SAM.password }],
    ['an object instead of a password', { email: SAM.email, password: { $gt: '' } }],
  ])('refuses %s with 400', async (_label, body) => {
    const res = await login(body);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Email and password are required' });
  });
});

describe('a missing JWT_SECRET', () => {
  it('is the server’s fault (500), with no details sent', async () => {
    const saved = process.env.JWT_SECRET;
    delete process.env.JWT_SECRET;
    try {
      const res = await signup(SAM);
      expect(res.status).toBe(500);
      expect(res.body).toEqual({ error: 'Internal server error' });
    } finally {
      process.env.JWT_SECRET = saved;
    }
  });
});
