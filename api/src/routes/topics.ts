import { Router } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { notImplemented } from './notImplemented.js';

// /api/topics: see docs/api-design.md, "Topics". Every route needs a login.
export const topicsRouter = Router();
topicsRouter.use(requireAuth);

topicsRouter.get('/', notImplemented);
topicsRouter.post('/', notImplemented);
topicsRouter.put('/:id', notImplemented);
topicsRouter.delete('/:id', notImplemented);
