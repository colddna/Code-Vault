import request from 'supertest';
import type { Express } from 'express';
import type { AuthResponse } from '@code-vault/shared';

let count = 0;

/** Signs up a new user through the real route. Returns the token, the user, and the header to send. */
export async function signUp(app: Express, name = 'Sam') {
  count += 1;
  const res = await request(app)
    .post('/api/auth/signup')
    .send({ name, email: `${name.toLowerCase()}${count}@example.com`, password: 'password123' });
  if (res.status !== 201) throw new Error(`signup failed: ${res.status} ${JSON.stringify(res.body)}`);
  const body = res.body as AuthResponse;
  return { ...body, auth: `Bearer ${body.token}` };
}
