import type { RequestHandler } from 'express';

/**
 * PLACEHOLDER until login is built. Routes that need a login refuse every request,
 * so nothing protected can be reached before real token checks exist.
 * The auth step replaces this with: verify the Bearer JWT (HS256 only), refuse
 * logged-out tokens, and put the user on req.user.
 */
export const requireAuth: RequestHandler = (_req, res) => {
  res.status(401).json({ error: 'Login is not built yet' });
};
