import { Router, type Request, type Response } from 'express';
import { entryCreateSchema, entryUpdateSchema } from '@code-vault/shared';
import { Entry, Topic } from '../models/index.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { isValidId } from '../lib/ids.js';
import { validate } from '../lib/validate.js';
import { CARD_FIELDS, toCard, toEntry, type SavedEntry } from '../lib/entryJson.js';
import { searchEntries } from '../lib/searchEntries.js';

// /api/entries: see docs/api-design.md, "Entries". Every route needs a login and only ever
// touches the caller's own entries: the owner always comes from the token, never the body.
export const entriesRouter = Router();
entriesRouter.use(requireAuth);

/** One topic's entries, at most. */
const TOPIC_LIMIT = 100;
/** The Library's "recently updated" list. */
const RECENT_LIMIT = 12;

const NO_TOPIC = 'That topic does not exist';

type EntryDocument = InstanceType<typeof Entry>;

/** A YYYY-MM-DD from the form's calendar, stored as that day at midnight UTC. */
const toDate = (day: string) => new Date(`${day}T00:00:00.000Z`);

/** Whether this topic is one of the caller's own. Someone else's topic "does not exist". */
const ownsTopic = (userId: string, topicId: string) => Topic.exists({ _id: topicId, userId });

/** The entry with its topic's name filled in, as the API sends it. */
async function sendEntry(res: Response, entry: EntryDocument, status = 200) {
  await entry.populate('topicId', 'name');
  res.status(status).json(toEntry(entry as unknown as SavedEntry));
}

/**
 * The entry in :id, only if it belongs to the caller. Anyone else's entry looks exactly
 * like a missing one (404), so nobody can find out which ids exist.
 */
async function findOwnEntry(req: Request, res: Response): Promise<EntryDocument | null> {
  const { id } = req.params;
  if (!isValidId(id)) {
    res.status(400).json({ error: 'Invalid ID format' });
    return null;
  }
  const entry = await Entry.findOne({ _id: id, userId: req.user!.id });
  if (!entry) {
    res.status(404).json({ error: 'Entry not found' });
    return null;
  }
  return entry;
}

// GET /api/entries?topic=<id>: one topic's entries; without ?topic, the most recently updated.
entriesRouter.get('/', async (req, res) => {
  const filter: Record<string, unknown> = { userId: req.user!.id };
  const { topic } = req.query;
  if (topic !== undefined) {
    if (!isValidId(topic)) {
      res.status(400).json({ error: 'Invalid topic id' });
      return;
    }
    filter.topicId = topic;
  }
  const entries = await Entry.find(filter)
    .select(CARD_FIELDS)
    .sort({ updatedAt: -1 })
    .limit(topic === undefined ? RECENT_LIMIT : TOPIC_LIMIT)
    .populate('topicId', 'name')
    .lean();
  res.json(entries.map((e) => toCard(e as unknown as SavedEntry)));
});

// GET /api/entries/search?q=<text>: ranked search across my entries.
// Registered before /:id, or Express would read "search" as an id.
entriesRouter.get('/search', async (req, res) => {
  const found = await searchEntries(req.user!.id, req.query.q);
  if (!found.ok) {
    res.status(400).json({ error: found.error });
    return;
  }
  res.json(found.body);
});

// GET /api/entries/:id: the whole entry.
entriesRouter.get('/:id', async (req, res) => {
  const entry = await findOwnEntry(req, res);
  if (entry) await sendEntry(res, entry);
});

// POST /api/entries: add an entry to one of my topics.
entriesRouter.post('/', async (req, res) => {
  const input = validate(entryCreateSchema, req.body);
  if (!input.ok) {
    res.status(400).json({ error: input.error });
    return;
  }
  const userId = req.user!.id;
  const { date, ...fields } = input.data;
  if (!(await ownsTopic(userId, fields.topicId))) {
    res.status(400).json({ error: NO_TOPIC });
    return;
  }
  // No date sent: the model fills in today.
  const entry = await Entry.create({ ...fields, ...(date ? { date: toDate(date) } : {}), userId });
  await sendEntry(res, entry, 201);
});

// PUT /api/entries/:id: change only the fields sent.
entriesRouter.put('/:id', async (req, res) => {
  const entry = await findOwnEntry(req, res);
  if (!entry) return;
  const input = validate(entryUpdateSchema, req.body);
  if (!input.ok) {
    res.status(400).json({ error: input.error });
    return;
  }
  const { date, ...fields } = input.data;
  // Moving to another topic only works if that topic is mine too.
  if (fields.topicId !== undefined && !(await ownsTopic(req.user!.id, fields.topicId))) {
    res.status(400).json({ error: NO_TOPIC });
    return;
  }
  entry.set({ ...fields, ...(date ? { date: toDate(date) } : {}) });
  await entry.save();
  await sendEntry(res, entry);
});

// DELETE /api/entries/:id
entriesRouter.delete('/:id', async (req, res) => {
  const entry = await findOwnEntry(req, res);
  if (!entry) return;
  await entry.deleteOne();
  res.json({ message: 'Entry deleted', entryId: entry._id.toString() });
});
