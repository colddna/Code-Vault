import { Router } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { notImplemented } from './notImplemented.js';

// /api/profile: see docs/api-design.md, "Profile picture". Every route needs a login.
export const profileRouter = Router();
profileRouter.use(requireAuth);

profileRouter.put('/avatar', notImplemented);
profileRouter.get('/avatar', notImplemented);
profileRouter.delete('/avatar', notImplemented);
