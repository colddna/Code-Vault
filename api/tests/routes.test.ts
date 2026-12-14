import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

const app = createApp({ clientUrls: ['http://localhost:3000'] });
const ID = '66f1aaaaaaaaaaaaaaaaaaaa';

type Method = 'get' | 'post' | 'put' | 'delete';

// Every endpoint in docs/api-design.md (besides GET / and /api/health), and whether it needs a login.
// Built so far: auth, topics, entries, search and the guest routes. The rest are stubs.
const ROUTES: [Method, string, boolean][] = [
  ['post', '/api/auth/signup', false],
  ['post', '/api/auth/login', false],
  ['post', '/api/auth/logout', true],
  ['get', '/api/topics', true],
  ['post', '/api/topics', true],
  ['put', `/api/topics/${ID}`, true],
  ['delete', `/api/topics/${ID}`, true],
  ['get', `/api/entries?topic=${ID}`, true],
  ['get', '/api/entries/search?q=jwt', true],
  ['get', `/api/entries/${ID}`, true],
  ['post', '/api/entries', true],
  ['put', `/api/entries/${ID}`, true],
  ['delete', `/api/entries/${ID}`, true],
  ['get', '/api/public/topics', false],
  ['get', `/api/public/entries?topic=${ID}`, false],
  ['get', '/api/public/entries/search?q=jwt', false],
  ['get', `/api/public/entries/${ID}`, false],
  ['get', '/api/weather/location', true],
  ['put', '/api/weather/location', true],
  ['delete', '/api/weather/location', true],
  ['get', '/api/weather', true],
  ['put', '/api/profile/avatar', true],
  ['get', '/api/profile/avatar', true],
  ['delete', '/api/profile/avatar', true],
];

// Routes that are built: no longer stubs.
const BUILT = [
  '/api/auth/signup',
  '/api/auth/login',
  '/api/public/topics',
  `/api/public/entries?topic=${ID}`,
  '/api/public/entries/search?q=jwt',
  `/api/public/entries/${ID}`,
];

describe('every designed route exists', () => {
  it('has all 24 routes', () => {
    expect(ROUTES).toHaveLength(24);
  });

  it.each(ROUTES.filter(([, , login]) => login))('%s %s needs a login (401 with no token)', async (method, path) => {
    const res = await request(app)[method](path);
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'Authorization header missing' });
  });

  it.each(ROUTES.filter(([, path, login]) => !login && !BUILT.includes(path)))('%s %s is a stub (501)', async (method, path) => {
    const res = await request(app)[method](path);
    expect(res.status).toBe(501);
    expect(res.body).toEqual({ error: 'Not implemented yet' });
  });
});

describe('guests can only read', () => {
  it.each(['post', 'put', 'delete'] as const)('%s on a guest route does not exist (404)', async (method) => {
    const res = await request(app)[method]('/api/public/topics');
    expect(res.status).toBe(404);
  });
});
