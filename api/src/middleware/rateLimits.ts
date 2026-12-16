// Rate limits: see docs/api-design.md, "Rate limits". Each limit counts in its own store, so
// logging in doesn't use up signup attempts, and a weather check doesn't use up city lookups.
import type { Request } from 'express';
import { MemoryStore, rateLimit } from 'express-rate-limit';

const ONE_MINUTE = 60_000;

const stores: MemoryStore[] = [];

/**
 * Allows `limit` requests a minute. Counted per IP address, or per account (perAccount) on
 * routes that need a login, so everyone behind one school or office network isn't sharing a count.
 * Limited answers are 429 with the message, plus RateLimit and RateLimit-Policy headers.
 */
function perMinute(limit: number, error: string, perAccount = false) {
  const store = new MemoryStore();
  stores.push(store);
  return rateLimit({
    windowMs: ONE_MINUTE,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error },
    store,
    // Per account: the id from the login token. These limiters run after requireAuth.
    ...(perAccount ? { keyGenerator: (req: Request) => req.user!.id } : {}),
  });
}

const TOO_MANY_ATTEMPTS = 'Too many attempts. Please wait a minute and try again.';

/** POST /api/auth/signup: slows down mass signups. */
export const signupLimit = perMinute(5, TOO_MANY_ATTEMPTS);
/** POST /api/auth/login: slows down password guessing. */
export const loginLimit = perMinute(5, TOO_MANY_ATTEMPTS);

/** PUT /api/weather/location: each lookup is a call to the outside weather service. */
export const cityLookupLimit = perMinute(10, 'Too many city lookups. Please wait a minute and try again.', true);
/** GET /api/weather */
export const weatherLimit = perMinute(30, 'Too many weather requests. Please wait a minute and try again.', true);
/** PUT /api/profile/password: slows down guessing the current password from a logged-in session. */
export const passwordChangeLimit = perMinute(5, TOO_MANY_ATTEMPTS, true);
/** PUT /api/profile/avatar */
export const avatarUploadLimit = perMinute(10, 'Too many uploads. Please wait a minute and try again.', true);

/**
 * Clears every count. Tests call this before each test, the way they empty the database,
 * so a test starts with fresh attempts instead of inheriting the last test's count.
 */
export async function resetRateLimits() {
  await Promise.all(stores.map((store) => store.resetAll()));
}
