import { Router, type Request, type Response } from 'express';
import mongoose from 'mongoose';
import { topicCreateSchema, topicUpdateSchema, type Topic as TopicJson } from '@code-vault/shared';
import { Entry, Topic } from '../models/index.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { isValidId } from '../lib/ids.js';
import { validate } from '../lib/validate.js';

// /api/topics: see docs/api-design.md, "Topics". Every route needs a login, and only ever
// touches the caller's own topics: the owner always comes from the token, never the body.
export const topicsRouter = Router();
topicsRouter.use(requireAuth);

const DUPLICATE_NAME = 'You already have a topic with that name';
const DUPLICATE_KEY = 11000;

type TopicDocument = InstanceType<typeof Topic>;

/** Exactly the fields in docs/api-design.md, so nothing internal (like __v) is sent. */
function toJson(topic: TopicDocument, entryCount: number): TopicJson {
  return {
    _id: topic._id.toString(),
    name: topic.name,
    description: topic.description ?? '',
    order: topic.order ?? 0,
    userId: topic.userId.toString(),
    entryCount,
    createdAt: topic.createdAt.toISOString(),
    updatedAt: topic.updatedAt.toISOString(),
  };
}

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

/** How many entries each of this user's topics holds, by topic id. */
async function entryCounts(userId: string): Promise<Map<string, number>> {
  // aggregate() doesn't turn text into an ObjectId the way find() does, so convert it here.
  const counts = await Entry.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
    { $match: { userId: new mongoose.Types.ObjectId(userId) } },
    { $group: { _id: '$topicId', count: { $sum: 1 } } },
  ]);
  return new Map(counts.map((c) => [c._id.toString(), c.count]));
}

// GET /api/topics: my topics in sidebar order, each with its entry count.
topicsRouter.get('/', async (req, res) => {
  const userId = req.user!.id;
  const [topics, counts] = await Promise.all([
    Topic.find({ userId }).sort({ order: 1, createdAt: 1 }),
    entryCounts(userId),
  ]);
  res.json(topics.map((t) => toJson(t, counts.get(t._id.toString()) ?? 0)));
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
    res.status(201).json(toJson(topic, 0));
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
  res.json(toJson(topic, count));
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
