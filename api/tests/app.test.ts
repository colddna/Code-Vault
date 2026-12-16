import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

const app = createApp({ clientUrls: ['http://localhost:3000'] });

describe('health check', () => {
  it('GET /api/health answers { ok: true }', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });

  it('GET / says what this is', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Code Vault API');
  });

  it('GET / says which commit is running ("local" when not deployed)', async () => {
    const res = await request(app).get('/');
    expect(res.body.version).toBe(process.env.RENDER_GIT_COMMIT?.slice(0, 7) ?? 'local');
  });
});

describe('errors', () => {
  it('an unknown route is 404 { error: "Not found" }', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Not found' });
  });

  it('broken JSON is 400 "Invalid JSON", not a 500', async () => {
    const res = await request(app).post('/api/health').set('Content-Type', 'application/json').send('{"oops"');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Invalid JSON' });
  });

  it('a JSON body over 200 KB is 413', async () => {
    const res = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ big: 'x'.repeat(210 * 1024) }));
    expect(res.status).toBe(413);
    expect(res.body).toEqual({ error: 'Request body too large' });
  });
});

describe('headers', () => {
  it('does not advertise Express', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('allows the website origin and no other', async () => {
    const allowed = await request(app).get('/api/health').set('Origin', 'http://localhost:3000');
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    const other = await request(app).get('/api/health').set('Origin', 'https://evil.example');
    expect(other.headers['access-control-allow-origin']).toBeUndefined();
  });
});
