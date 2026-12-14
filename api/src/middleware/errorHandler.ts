import type { ErrorRequestHandler, RequestHandler } from 'express';

/** Any request that no route answered. */
export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({ error: 'Not found' });
};

// Fixed messages for client mistakes caught before a route runs (by express.json()).
const CLIENT_ERROR_MESSAGES: Record<string, string> = {
  'entity.parse.failed': 'Invalid JSON',
  'entity.too.large': 'Request body too large',
};

type HttpError = Error & { status?: number; statusCode?: number; expose?: boolean; type?: string };

/**
 * The last stop for every error. A client mistake gets its status and a fixed message;
 * anything else is a 500 with no details: the real error goes to the server log only.
 */
export const errorHandler: ErrorRequestHandler = (err: HttpError, _req, res, _next) => {
  const status = err.status ?? err.statusCode;
  if (err.expose && status && status >= 400 && status < 500) {
    res.status(status).json({ error: (err.type && CLIENT_ERROR_MESSAGES[err.type]) ?? 'Bad request' });
    return;
  }
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
};
