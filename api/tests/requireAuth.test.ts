import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { RevokedToken } from '../src/models/index.js';
import { clearTestDb, connectTestDb, disconnectTestDb } from './testDb.js';

const app = createApp({ clientUrls: ['http://localhost:3000'] });

beforeAll(connectTestDb);
beforeEach(clearTestDb);
afterAll(disconnectTestDb);

const SAM = { name: 'Sam', email: 'sam@example.com', password: 'password123' };
const secret = () => process.env.JWT_SECRET!;

async function signUp() {
  const res = await request(app).post('/api/auth/signup').send(SAM);
  return res.body as { token: string; user: { id: string } };
}
const logIn = async () => (await request(app).post('/api/auth/login').send(SAM)).body.token as string;

// A protected route. Anything but 401 means the token check let the request through.
const callWith = (authorization?: string) => {
  const req = request(app).get('/api/topics');
  return authorization === undefined ? req : req.set('Authorization', authorization);
};

// A token shaped like the real ones, with any fields or options changed.
function tokenWith(payload: object, options: jwt.SignOptions = {}, key: string = secret()) {
  const merged: jwt.SignOptions = {
    algorithm: 'HS256',
    subject: '66f1aaaaaaaaaaaaaaaaaaaa',
    expiresIn: '1d',
    jwtid: 'test-token-id',
    ...options,
  };
  // An option set to undefined means "leave it out" (jsonwebtoken refuses undefined values).
  for (const key of Object.keys(merged) as (keyof jwt.SignOptions)[]) {
    if (merged[key] === undefined) delete merged[key];
  }
  return jwt.sign({ email: SAM.email, role: 'user', ...payload }, key, merged);
}

const b64 = (value: object | string) =>
  Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url');

describe('requireAuth', () => {
  it('lets a real token through', async () => {
    const { token } = await signUp();
    expect((await callWith(`Bearer ${token}`)).status).not.toBe(401);
  });

  it('accepts "bearer" in any letter case', async () => {
    const { token } = await signUp();
    expect((await callWith(`bEaReR ${token}`)).status).not.toBe(401);
  });

  it('refuses a request with no token (401)', async () => {
    const res = await callWith();
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'Authorization header missing' });
  });

  it.each(['Token abc', 'Bearer', 'Bearer a b', 'abc'])('refuses the header "%s" (401)', async (header) => {
    const res = await callWith(header);
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'Authorization header must be in the format: Bearer <token>' });
  });

  const invalid: [string, () => string | Promise<string>][] = [
    ['random text', () => 'not.a.token'],
    ['a token signed with a different secret', () => tokenWith({}, {}, 'some-other-secret')],
    ['a token signed with HS512 instead of HS256', () => tokenWith({}, { algorithm: 'HS512' })],
    ['an unsigned token (alg "none")', () => `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: 'x', email: SAM.email, role: 'admin', jti: 'x', exp: 9_999_999_999 })}.`],
    ['a token without an id (jti)', () => tokenWith({}, { jwtid: undefined })],
    ['a token with a role that does not exist', () => tokenWith({ role: 'superuser' })],
    [
      'a real token whose middle part was changed to make the user an admin',
      async () => {
        const [head, , signature] = (await signUp()).token.split('.');
        return `${head}.${b64({ sub: 'x', email: SAM.email, role: 'admin', jti: 'x', exp: 9_999_999_999 })}.${signature}`;
      },
    ],
    [
      'a real token whose middle part was changed into broken JSON',
      async () => {
        const [head, , signature] = (await signUp()).token.split('.');
        return `${head}.${b64('{"sub":')}.${signature}`;
      },
    ],
  ];

  it.each(invalid)('refuses %s with 401, never 500', async (_label, makeToken) => {
    const res = await callWith(`Bearer ${await makeToken()}`);
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'Invalid token' });
  });

  it('refuses an expired token, saying so (401)', async () => {
    const expired = tokenWith({ exp: Math.floor(Date.now() / 1000) - 60 }, { expiresIn: undefined });
    const res = await callWith(`Bearer ${expired}`);
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'Token expired' });
  });

  it('answers 500 with no details when JWT_SECRET is missing: the server’s fault, not the token’s', async () => {
    const { token } = await signUp();
    const saved = process.env.JWT_SECRET;
    delete process.env.JWT_SECRET;
    try {
      const res = await callWith(`Bearer ${token}`);
      expect(res.status).toBe(500);
      expect(res.body).toEqual({ error: 'Internal server error' });
    } finally {
      process.env.JWT_SECRET = saved;
    }
  });
});

describe('POST /api/auth/logout', () => {
  it('ends the session: the same token is refused afterwards, even a copy of it', async () => {
    const { token } = await signUp();
    const out = await request(app).post('/api/auth/logout').set('Authorization', `Bearer ${token}`);
    expect(out.status).toBe(200);
    expect(out.body).toEqual({ message: 'Logged out' });

    const replay = await callWith(`Bearer ${token}`);
    expect(replay.status).toBe(401);
    expect(replay.body).toEqual({ error: 'Logged out. Please log in again.' });
  });

  it('remembers the token only until it would have expired anyway', async () => {
    const { token } = await signUp();
    await request(app).post('/api/auth/logout').set('Authorization', `Bearer ${token}`);
    const { jti, exp } = jwt.decode(token) as jwt.JwtPayload;
    const record = await RevokedToken.findOne({ jti });
    expect(record?.expiresAt.getTime()).toBe(exp! * 1000);
  });

  it('ends only this session: another login keeps working', async () => {
    await signUp();
    const laptop = await logIn();
    const phone = await logIn();
    await request(app).post('/api/auth/logout').set('Authorization', `Bearer ${laptop}`);
    expect((await callWith(`Bearer ${laptop}`)).status).toBe(401);
    expect((await callWith(`Bearer ${phone}`)).status).not.toBe(401);
  });

  it('needs a login (401 with no token)', async () => {
    const res = await request(app).post('/api/auth/logout');
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'Authorization header missing' });
  });

  it('logging out twice is harmless: the second time the token is already refused', async () => {
    const { token } = await signUp();
    const first = await request(app).post('/api/auth/logout').set('Authorization', `Bearer ${token}`);
    const second = await request(app).post('/api/auth/logout').set('Authorization', `Bearer ${token}`);
    expect(first.status).toBe(200);
    expect(second.status).toBe(401);
    expect(await RevokedToken.countDocuments()).toBe(1);
  });
});
