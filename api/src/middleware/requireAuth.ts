import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { ROLES, type Role } from '@code-vault/shared';
import { TOKEN_ALGORITHM, jwtSecret } from '../auth/tokens.js';
import { RevokedToken, User } from '../models/index.js';

/** Who is calling, from their login token. Always use this for the owner, never the request body. */
export type AuthUser = {
  /** The user's id. */
  id: string;
  email: string;
  role: Role;
  /** This token's own id, which logout records. */
  jti: string;
  /** When this token expires anyway, so logout knows how long to remember it. */
  expiresAt: Date;
};

declare global {
  namespace Express {
    interface Request {
      /** Set by requireAuth. */
      user?: AuthUser;
    }
  }
}

const unauthorized = (error: string) => ({ status: 401, body: { error } });

/**
 * Protects a route: needs "Authorization: Bearer <token>" with a valid, not logged-out JWT.
 * On success, req.user says who is calling.
 */
export const requireAuth: RequestHandler = async (req, res, next) => {
  const fail = ({ status, body }: ReturnType<typeof unauthorized>) => {
    res.status(status).json(body);
  };

  const header = req.headers.authorization;
  if (!header) return fail(unauthorized('Authorization header missing'));

  // Exactly "Bearer <token>" (the word Bearer in any letter case, as HTTP allows).
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  if (!match) return fail(unauthorized('Authorization header must be in the format: Bearer <token>'));

  // A missing secret throws here, before verifying: it's the server's fault (500), not a bad token.
  const secret = jwtSecret();

  let payload: jwt.JwtPayload;
  try {
    // Only HS256, the algorithm tokens are signed with, so a token can't choose a weaker one (or "none").
    const verified = jwt.verify(match[1]!, secret, { algorithms: [TOKEN_ALGORITHM] });
    if (typeof verified === 'string') return fail(unauthorized('Invalid token'));
    payload = verified;
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) return fail(unauthorized('Token expired'));
    // Anything else here is a bad token, never a server fault: the secret was checked above.
    // That includes a token whose middle part was edited, which can fail as a plain SyntaxError.
    return fail(unauthorized('Invalid token'));
  }

  // Every token we sign has all of these. One without them wasn't made by login, so it isn't accepted.
  const { sub, email, role, jti, exp, ver = 0 } = payload;
  if (
    typeof sub !== 'string' ||
    typeof email !== 'string' ||
    typeof jti !== 'string' ||
    typeof exp !== 'number' ||
    !ROLES.includes(role) ||
    typeof ver !== 'number'
  ) {
    return fail(unauthorized('Invalid token'));
  }

  // A logged-out token is refused, even though its signature and expiry are still fine. So is a
  // token for an account that was deleted (from another device, say): it must not add data for
  // an account that no longer exists. Both are lookups by index, run together.
  // (A database error here is a real server fault: Express sends it to the error handler as a 500.)
  const [revoked, account] = await Promise.all([
    RevokedToken.exists({ jti }),
    User.findById(sub).select('tokenVersion').lean(),
  ]);
  if (revoked) return fail(unauthorized('Logged out. Please log in again.'));
  if (!account) return fail(unauthorized('This account no longer exists'));
  // Made before the password was last changed (tokens from before versions existed count as 0).
  if (ver !== (account.tokenVersion ?? 0)) return fail(unauthorized('Your password was changed. Please log in again.'));

  req.user = { id: sub, email, role, jti, expiresAt: new Date(exp * 1000) };
  next();
};
