import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { clearTestDb, connectTestDb, disconnectTestDb } from './testDb.js';
import { signUp } from './helpers.js';

const app = createApp({ clientUrls: ['http://localhost:3000'] });

beforeAll(connectTestDb);
beforeEach(clearTestDb);
afterAll(disconnectTestDb);

const TOO_MANY = { error: 'Too many attempts. Please wait a minute and try again.' };
const wrongLogin = (target = app, forwardedFor?: string) => {
  const req = request(target).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'wrong-password' });
  return forwardedFor ? req.set('X-Forwarded-For', forwardedFor) : req;
};

/** Sends the same request n times, one after another, and gives back the statuses. */
async function statuses(n: number, send: () => request.Test) {
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push((await send()).status);
  return out;
}

describe('login and signup: 5 a minute per IP', () => {
  it('the 6th login in a minute is a 429, with headers saying when to try again', async () => {
    expect(await statuses(5, () => wrongLogin())).toEqual([401, 401, 401, 401, 401]);
    const sixth = await wrongLogin();
    expect(sixth.status).toBe(429);
    expect(sixth.body).toEqual(TOO_MANY);
    expect(sixth.headers['ratelimit-policy']).toMatch(/q=5; w=60/); // 5 requests per 60 seconds
    expect(sixth.headers.ratelimit).toMatch(/r=0; t=\d+/); // 0 left; try again in t seconds
  });

  it('a right password is limited too, so guessing can not slip through on the 6th try', async () => {
    const { user } = await signUp(app, 'Sam'); // 1 signup, not a login
    await statuses(5, () => wrongLogin());
    const res = await request(app).post('/api/auth/login').send({ email: user.email, password: 'correct-horse-battery' });
    expect(res.status).toBe(429);
  });

  it('the 6th signup in a minute is a 429', async () => {
    const signup = (i: number) =>
      request(app).post('/api/auth/signup').send({ name: 'Sam', email: `rate-${i}@example.com`, password: 'long-enough-1' });
    const codes: number[] = [];
    for (let i = 0; i < 6; i++) codes.push((await signup(i)).status);
    expect(codes).toEqual([201, 201, 201, 201, 201, 429]);
  });

  it('login and signup count separately', async () => {
    await statuses(5, () => wrongLogin());
    const res = await request(app).post('/api/auth/signup').send({ name: 'Sam', email: 'sep@example.com', password: 'long-enough-1' });
    expect(res.status).toBe(201);
  });

  it('other routes are not limited', async () => {
    expect(new Set(await statuses(12, () => request(app).get('/api/health')))).toEqual(new Set([200]));
  });
});

describe('the visitor address behind proxies', () => {
  it('trusting no proxies (local): a forged X-Forwarded-For does not dodge the limit', async () => {
    let i = 0;
    const codes = await statuses(6, () => wrongLogin(app, `10.0.0.${i++}`));
    expect(codes.at(-1)).toBe(429);
  });

  it('trusting 3 proxies (Render): each real visitor gets their own count', async () => {
    const behindRender = createApp({ clientUrls: ['http://localhost:3000'], trustProxyHops: 3 });
    // X-Forwarded-For as the app sees it on Render: visitor, Cloudflare, load balancer (the local proxy is the socket).
    const via = (visitor: string) => `${visitor}, 172.68.0.1, 10.1.2.3`;
    await statuses(5, () => wrongLogin(behindRender, via('203.0.113.7')));
    expect((await wrongLogin(behindRender, via('203.0.113.7'))).status).toBe(429);
    // A different visitor through the very same proxies is not blocked by the first one.
    expect((await wrongLogin(behindRender, via('198.51.100.9'))).status).toBe(401);
  });

  it('trusting 3 proxies: a visitor who forges extra addresses still counts as themselves', async () => {
    const behindRender = createApp({ clientUrls: ['http://localhost:3000'], trustProxyHops: 3 });
    let i = 0;
    // The forged address lands to the left of the real one, beyond the 3 trusted hops.
    const codes = await statuses(6, () => wrongLogin(behindRender, `6.6.6.${i++}, 203.0.113.7, 172.68.0.1, 10.1.2.3`));
    expect(codes.at(-1)).toBe(429);
  });

  it('how many proxies to trust comes from the environment', () => {
    expect(loadConfig({}).trustProxyHops).toBe(0);
    expect(loadConfig({ RENDER: 'true' }).trustProxyHops).toBe(3);
    expect(loadConfig({ RENDER: 'true', TRUST_PROXY_HOPS: '2' }).trustProxyHops).toBe(2);
  });
});

describe('weather and uploads: per account', () => {
  it.each([
    ['put', '/api/weather/location', 10, 'Too many city lookups. Please wait a minute and try again.'],
    ['get', '/api/weather', 30, 'Too many weather requests. Please wait a minute and try again.'],
    ['put', '/api/profile/avatar', 10, 'Too many uploads. Please wait a minute and try again.'],
  ] as const)('%s %s: %i a minute, then 429; another account still has its own', async (method, path, limit, message) => {
    const a = await signUp(app, 'A');
    const b = await signUp(app, 'B');
    const send = (auth: string) => request(app)[method](path).set('Authorization', auth);

    const codes = await statuses(limit, () => send(a.auth));
    expect(codes).not.toContain(429);
    const over = await send(a.auth);
    expect(over.status).toBe(429);
    expect(over.body).toEqual({ error: message });

    expect((await send(b.auth)).status).not.toBe(429);
  });

  it('without a token it is a 401 first, and does not use up anyone\'s count', async () => {
    const codes = await statuses(12, () => request(app).put('/api/weather/location'));
    expect(new Set(codes)).toEqual(new Set([401]));
  });
});
