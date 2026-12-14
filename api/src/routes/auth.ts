import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { LIMITS, loginSchema, signupSchema } from '@code-vault/shared';
import { RevokedToken, STARTER_TOPICS, Topic, User } from '../models/index.js';
import { publicUser, signToken } from '../auth/tokens.js';
import { validate } from '../lib/validate.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { loginLimit, signupLimit } from '../middleware/rateLimits.js';

// /api/auth: see docs/api-design.md, "Auth".
export const authRouter = Router();

// Same message for "no such user" and "wrong password", so nobody can find out which emails are registered.
const INVALID_LOGIN = 'Invalid email or password';

// A real bcrypt hash (same cost as real ones) to compare against when the email isn't found.
// A missing user then takes as long as a wrong password, so the response time gives nothing away.
const DUMMY_HASH = bcrypt.hashSync('dummy-password-never-matches', 10);

// MongoDB's code for a duplicate key on a unique index.
const DUPLICATE_KEY = 11000;

authRouter.post('/signup', signupLimit, async (req, res) => {
  // Only name, email and password are read: anything else (role, _id…) is dropped by the schema.
  const input = validate(signupSchema, req.body);
  if (!input.ok) {
    res.status(400).json({ error: input.error });
    return;
  }
  const { name, email, password } = input.data;

  if (await User.exists({ email })) {
    res.status(409).json({ error: 'Email already registered' });
    return;
  }

  let user;
  try {
    // The model hashes the password before saving.
    user = await User.create({ name, email, password });
  } catch (err) {
    // Two signups with the same email at the same moment can both pass the check above;
    // the unique index then refuses the second one.
    if ((err as { code?: number }).code === DUPLICATE_KEY) {
      res.status(409).json({ error: 'Email already registered' });
      return;
    }
    throw err;
  }

  // Every new account starts with three topics, so the sidebar is never empty.
  await Topic.insertMany(STARTER_TOPICS.map((t, i) => ({ ...t, order: i, userId: user._id })));

  // Logged straight in.
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
});

authRouter.post('/login', loginLimit, async (req, res) => {
  // Both must be text: an object like { "$ne": null } is refused here, before any query.
  const input = validate(loginSchema, req.body);
  if (!input.ok) {
    res.status(400).json({ error: input.error });
    return;
  }
  const { email, password } = input.data;

  // Signup never allows more than 72 bytes, so a longer password can't be right.
  // Answered like any wrong password, without hashing it.
  if (Buffer.byteLength(password) > LIMITS.user.passwordMaxBytes) {
    res.status(401).json({ error: INVALID_LOGIN });
    return;
  }

  const user = await User.findOne({ email });
  // With no user, still compare against the dummy hash (see DUMMY_HASH).
  const matches = await bcrypt.compare(password, user ? user.password : DUMMY_HASH);
  // The showcase account is never a login, even if someone learned its password.
  if (!user || !matches || user.role === 'showcase') {
    res.status(401).json({ error: INVALID_LOGIN });
    return;
  }

  res.json({ token: signToken(user), user: publicUser(user) });
});

// Ends this session on the server, not only in the browser. A JWT would otherwise keep working
// until it expires, so a copied token could still be used after logging out.
authRouter.post('/logout', requireAuth, async (req, res) => {
  const { jti, expiresAt } = req.user!;
  // Remembered until the token would have expired anyway; then MongoDB deletes the record (TTL index).
  // An upsert, so logging out twice with the same token is harmless.
  await RevokedToken.updateOne({ jti }, { $setOnInsert: { jti, expiresAt } }, { upsert: true });
  res.json({ message: 'Logged out' });
});
