import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import type { Config } from './config.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';

/**
 * Builds the Express app without connecting to MongoDB or listening on a port,
 * so tests can send requests straight to it with Supertest.
 */
export function createApp(config: Pick<Config, 'clientUrls'>) {
  const app = express();

  // Don't advertise the framework: Express adds "X-Powered-By: Express" to every response by default.
  app.disable('x-powered-by');

  if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

  // Only the Code Vault website may call this API from a browser.
  app.use(cors({ origin: config.clientUrls }));

  app.use(express.json({ limit: '200kb' }));

  // The bare address has no page of its own (this is an API), so say what this is and where to go.
  app.get('/', (_req, res) => {
    res.json({
      name: 'Code Vault API',
      status: 'ok',
      website: process.env.SITE_URL ?? config.clientUrls[0],
      try: ['/api/health', '/api/public/topics', '/api/public/entries/search?q=jwt'],
    });
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
