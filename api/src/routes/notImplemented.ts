import type { RequestHandler } from 'express';

/** Stub for a route that exists in the design but isn't built yet. */
export const notImplemented: RequestHandler = (_req, res) => {
  res.status(501).json({ error: 'Not implemented yet' });
};
