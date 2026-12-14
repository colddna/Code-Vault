import { Router } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { avatarUploadLimit } from '../middleware/rateLimits.js';
import { notImplemented } from './notImplemented.js';

// /api/profile: see docs/api-design.md, "Profile picture". Every route needs a login.
export const profileRouter = Router();
profileRouter.use(requireAuth);

profileRouter.put('/avatar', avatarUploadLimit, notImplemented);
profileRouter.get('/avatar', notImplemented);
profileRouter.delete('/avatar', notImplemented);
