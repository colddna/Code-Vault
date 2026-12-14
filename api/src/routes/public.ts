import { Router } from 'express';
import { notImplemented } from './notImplemented.js';

// /api/public: see docs/api-design.md, "Guest browsing". No login, read-only:
// there are deliberately no POST, PUT or DELETE routes here.
export const publicRouter = Router();

publicRouter.get('/topics', notImplemented);
publicRouter.get('/entries', notImplemented); // ?topic=<id>
publicRouter.get('/entries/search', notImplemented); // ?q=<text>
publicRouter.get('/entries/:id', notImplemented);
