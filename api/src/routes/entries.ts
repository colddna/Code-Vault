import { Router } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { notImplemented } from './notImplemented.js';

// /api/entries: see docs/api-design.md, "Entries". Every route needs a login.
export const entriesRouter = Router();
entriesRouter.use(requireAuth);

entriesRouter.get('/', notImplemented); // ?topic=<id>
// Before /:id, or Express would read "search" as an id.
entriesRouter.get('/search', notImplemented); // ?q=<text>
entriesRouter.get('/:id', notImplemented);
entriesRouter.post('/', notImplemented);
entriesRouter.put('/:id', notImplemented);
entriesRouter.delete('/:id', notImplemented);
