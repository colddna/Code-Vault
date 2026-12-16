import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { User as PublicUser } from '@code-vault/shared';
import type { UserDoc } from '../models/User.js';

/** How long a login lasts. A day, so a study session doesn't get logged out mid-way. */
export const TOKEN_LIFETIME = '1d';

/** The only algorithm tokens are signed with, and (in requireAuth) the only one accepted. */
export const TOKEN_ALGORITHM = 'HS256';

type SavedUser = Pick<UserDoc, 'email' | 'name' | 'role'> & {
  _id: { toString(): string };
  tokenVersion?: number | null;
};

/**
 * The JWT secret, read when it's needed. A missing secret is the server's misconfiguration,
 * so it throws: the error handler turns that into a 500, never blaming the client.
 */
export function jwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is not set');
  return secret;
}

/** Signs a login token for this user. jwtid gives every token its own id, so logout can end one session. */
export function signToken(user: SavedUser): string {
  // ver: the account's token version (see User.tokenVersion). A password change makes it stale.
  return jwt.sign({ email: user.email, role: user.role, ver: user.tokenVersion ?? 0 }, jwtSecret(), {
    algorithm: TOKEN_ALGORITHM,
    subject: user._id.toString(),
    expiresIn: TOKEN_LIFETIME,
    jwtid: crypto.randomUUID(),
  });
}

/** Only the safe fields, built by hand, so the password hash can never be sent. */
export function publicUser(user: SavedUser): PublicUser {
  return { id: user._id.toString(), email: user.email, name: user.name, role: user.role };
}
