import express, { Router } from 'express';
import bcrypt from 'bcryptjs';
import { passwordChangeSchema, profileUpdateSchema } from '@code-vault/shared';
import { Entry, Topic, User } from '../models/index.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { avatarUploadLimit, passwordChangeLimit } from '../middleware/rateLimits.js';
import { publicUser, signToken } from '../auth/tokens.js';
import { validate } from '../lib/validate.js';
import { detectImageType, IMAGE_TYPES } from '../lib/imageType.js';

// /api/profile: see docs/api-design.md, "Profile". Every route needs a login, and only ever
// touches the caller's own account: it always comes from the token.
export const profileRouter = Router();
profileRouter.use(requireAuth);

// PUT /api/profile   body: { name }   Changes the account's name. Email and role can't be changed here.
profileRouter.put('/', async (req, res) => {
  const input = validate(profileUpdateSchema, req.body);
  if (!input.ok) {
    res.status(400).json({ error: input.error });
    return;
  }
  const user = await User.findByIdAndUpdate(req.user!.id, { name: input.data.name }, { new: true, runValidators: true });
  // A valid token for an account that was deleted a moment ago.
  if (!user) {
    res.status(401).json({ error: 'Invalid token' });
    return;
  }
  res.json({ user: publicUser(user) });
});

// PUT /api/profile/password   body: { currentPassword, newPassword }
// A wrong current password is a 400, not a 401: a 401 means "your login is no good", and the
// website logs out on it. After a change, every older token is refused (User.tokenVersion), so
// other devices are logged out; this one gets a new token in the answer.
profileRouter.put('/password', passwordChangeLimit, async (req, res) => {
  const input = validate(passwordChangeSchema, req.body);
  if (!input.ok) {
    res.status(400).json({ error: input.error });
    return;
  }
  const user = await User.findById(req.user!.id);
  if (!user) {
    res.status(401).json({ error: 'Invalid token' });
    return;
  }
  if (!(await bcrypt.compare(input.data.currentPassword, user.password))) {
    res.status(400).json({ error: 'Current password is incorrect' });
    return;
  }
  user.password = input.data.newPassword; // hashed by the model's pre-save hook
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  await user.save();
  res.json({ message: 'Password changed', token: signToken(user), user: publicUser(user) });
});

/**
 * The website crops and shrinks the picture to 256×256 first (about 20–60 KB), so 512 KB leaves
 * plenty of room while stopping anyone from storing large files through the API directly.
 */
export const MAX_AVATAR_BYTES = 512 * 1024;

const WRONG_TYPE = 'Picture must be a PNG, JPEG or WebP image';

// Reads the body as raw bytes, but only when it claims to be one of the allowed image types.
// Anything else (a form upload, SVG, text…) is left unread and refused below. Over 512 KB is a
// 413 "Request body too large" from the error handler.
const readImage = express.raw({ type: [...IMAGE_TYPES], limit: MAX_AVATAR_BYTES });

// PUT /api/profile/avatar   body: the image bytes; Content-Type: image/png | image/jpeg | image/webp
profileRouter.put('/avatar', avatarUploadLimit, readImage, async (req, res) => {
  // express.raw only turns the body into bytes for an allowed Content-Type.
  if (!Buffer.isBuffer(req.body)) {
    res.status(415).json({ error: WRONG_TYPE });
    return;
  }
  if (req.body.length === 0) {
    res.status(400).json({ error: 'The picture is empty' });
    return;
  }
  // The bytes must really be an allowed image, and the type the client claimed.
  const actual = detectImageType(req.body);
  const claimed = req.headers['content-type']?.split(';')[0]?.trim().toLowerCase();
  if (!actual || actual !== claimed) {
    res.status(415).json({ error: WRONG_TYPE });
    return;
  }

  const updatedAt = new Date();
  const { matchedCount } = await User.updateOne(
    { _id: req.user!.id },
    { avatar: { data: req.body, contentType: actual, updatedAt } },
    { runValidators: true },
  );
  // A valid token for an account that no longer exists.
  if (matchedCount === 0) {
    res.status(401).json({ error: 'Invalid token' });
    return;
  }
  res.json({ message: 'Picture saved', updatedAt: updatedAt.toISOString() });
});

// GET /api/profile/avatar: the picture itself.
profileRouter.get('/avatar', async (req, res) => {
  const user = await User.findById(req.user!.id).select('+avatar');
  if (!user?.avatar?.data) {
    res.status(404).json({ error: 'No profile picture' });
    return;
  }
  // Only ever sent as the image type its bytes proved to be, and locked down so a browser
  // can't treat it as a page or a script even if something odd were stored.
  res.set({
    'Content-Type': user.avatar.contentType,
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'Content-Disposition': 'inline; filename="avatar"',
    'Cache-Control': 'private, no-store',
  });
  res.send(user.avatar.data);
});

// DELETE /api/profile/avatar: removing a picture that isn't there is fine too.
profileRouter.delete('/avatar', async (req, res) => {
  await User.updateOne({ _id: req.user!.id }, { $unset: { avatar: 1 } });
  res.json({ message: 'Picture removed' });
});

// DELETE /api/profile: deletes my account and everything in it, for good.
// Entries first, then topics, then the account itself (name, email, password hash, picture,
// saved city). If something fails partway, the account is still there and the same request can
// simply be sent again. After this, every token for the account is refused (requireAuth).
profileRouter.delete('/', async (req, res) => {
  const userId = req.user!.id;
  const entries = await Entry.deleteMany({ userId });
  const topics = await Topic.deleteMany({ userId });
  await User.deleteOne({ _id: userId });
  res.json({ message: 'Account deleted', deleted: { topics: topics.deletedCount, entries: entries.deletedCount } });
});
