import { Router, type Request, type Response } from 'express';
import { User } from '../models/index.js';
import { isValidId } from '../lib/ids.js';
import { send } from '../lib/send.js';
import { searchEntries } from '../lib/searchEntries.js';
import { getEntry, listEntries, listTopics, type Reply } from '../lib/vaultReads.js';

// /api/public: see docs/api-design.md, "Guest browsing". No login, read-only: there are
// deliberately no POST, PUT or DELETE routes here, so a guest cannot change anything.
//
// The routes only read the showcase vault: the account in SHOWCASE_USER_ID, and only if that
// account has the "showcase" role. So even if SHOWCASE_USER_ID were pointed at a real person
// by mistake, guests would see nothing of theirs.
export const publicRouter = Router();

const NOT_SET_UP = { error: 'Guest browsing is not set up yet' };

/** The showcase account's id, or null if guest browsing isn't set up. */
async function showcaseOwner(): Promise<string | null> {
  // Read on every request (not once at start-up), so a new seed or a test's setting is picked up.
  const id = process.env.SHOWCASE_USER_ID;
  if (!isValidId(id)) return null;
  return (await User.exists({ _id: id, role: 'showcase' })) ? id : null;
}

/** Runs one of the shared reads against the showcase account. */
function guestRead(read: (ownerId: string, req: Request) => Promise<Reply>) {
  return async (req: Request, res: Response) => {
    const ownerId = await showcaseOwner();
    if (!ownerId) {
      res.status(503).json(NOT_SET_UP);
      return;
    }
    send(res, await read(ownerId, req));
  };
}

publicRouter.get(
  '/topics',
  guestRead(async (ownerId) => ({ status: 200, body: await listTopics(ownerId) })),
);
publicRouter.get('/entries', guestRead((ownerId, req) => listEntries(ownerId, req.query.topic)));
// Registered before /entries/:id, or Express would read "search" as an id.
publicRouter.get('/entries/search', guestRead((ownerId, req) => searchEntries(ownerId, req.query.q)));
publicRouter.get('/entries/:id', guestRead((ownerId, req) => getEntry(ownerId, req.params.id)));
