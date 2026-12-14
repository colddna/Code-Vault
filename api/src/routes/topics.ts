import { Router, type Request, type Response } from 'express';
import { topicCreateSchema, topicUpdateSchema } from '@code-vault/shared';
import { Entry, Topic } from '../models/index.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { isValidId } from '../lib/ids.js';
import { validate } from '../lib/validate.js';
import { listTopics, topicToJson } from '../lib/vaultReads.js';

// /api/topics: see docs/api-design.md, "Topics". Every route needs a login, and only ever
// touches the caller's own topics: the owner always comes from the token, never the body.
export const topicsRouter = Router();
topicsRouter.use(requireAuth);

const DUPLICATE_NAME = 'You already have a topic with that name';
const DUPLICATE_KEY = 11000;

type TopicDocument = InstanceType<typeof Topic>;

const isDuplicate = (err: unknown) => (err as { code?: number }).code === DUPLICATE_KEY;

/**
 * The topic in :id, only if it belongs to the caller. Anyone else's topic looks exactly
 * like a missing one (404), so nobody can find out which ids exist.
 */
async function findOwnTopic(req: Request, res: Response): Promise<TopicDocument | null> {
  const { id } = req.params;
  if (!isValidId(id)) {
    res.status(400).json({ error: 'Invalid ID format' });
    return null;
  }
  const topic = await Topic.findOne({ _id: id, userId: req.user!.id });
  if (!topic) {
    res.status(404).json({ error: 'Topic not found' });
    return null;
  }
  return topic;
}

// GET /api/topics: my topics in sidebar order, each with its entry count.
topicsRouter.get('/', async (req, res) => {
  res.json(await listTopics(req.user!.id));
});

// POST /api/topics: add a topic at the bottom of the sidebar.
topicsRouter.post('/', async (req, res) => {
  const input = validate(topicCreateSchema, req.body);
  if (!input.ok) {
    res.status(400).json({ error: input.error });
    return;
  }
  const userId = req.user!.id;
  const last = await Topic.findOne({ userId }).sort({ order: -1 });
  try {
    const topic = await Topic.create({ ...input.data, order: (last?.order ?? -1) + 1, userId });
    res.status(201).json(topicToJson(topic, 0));
  } catch (err) {
    // The unique index compares names ignoring case, so "express" clashes with "Express".
    if (isDuplicate(err)) {
      res.status(409).json({ error: DUPLICATE_NAME });
      return;
    }
    throw err;
  }
});

// PUT /api/topics/:id: rename or change the description. Only the fields sent change.
topicsRouter.put('/:id', async (req, res) => {
  const topic = await findOwnTopic(req, res);
  if (!topic) return;
  const input = validate(topicUpdateSchema, req.body);
  if (!input.ok) {
    res.status(400).json({ error: input.error });
    return;
  }
  topic.set(input.data);
  try {
    await topic.save();
  } catch (err) {
    if (isDuplicate(err)) {
      res.status(409).json({ error: DUPLICATE_NAME });
      return;
    }
    throw err;
  }
  const count = await Entry.countDocuments({ topicId: topic._id, userId: req.user!.id });
  res.json(topicToJson(topic, count));
});

// DELETE /api/topics/:id: delete the topic and every entry in it.
topicsRouter.delete('/:id', async (req, res) => {
  const topic = await findOwnTopic(req, res);
  if (!topic) return;
  // Entries first: if this stopped halfway, the topic would still be there to delete again,
  // rather than entries left pointing at a topic that no longer exists.
  const { deletedCount } = await Entry.deleteMany({ topicId: topic._id, userId: req.user!.id });
  await topic.deleteOne();
  res.json({ message: 'Topic deleted', topicId: topic._id.toString(), entriesDeleted: deletedCount });
});
