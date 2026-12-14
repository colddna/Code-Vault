import { Router } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { notImplemented } from './notImplemented.js';

// /api/auth: see docs/api-design.md, "Auth".
export const authRouter = Router();

authRouter.post('/signup', notImplemented);
authRouter.post('/login', notImplemented);
authRouter.post('/logout', requireAuth, notImplemented);
