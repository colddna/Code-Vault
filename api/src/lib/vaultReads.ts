// The read queries behind both the logged-in routes (/api/topics, /api/entries) and the guest
// routes (/api/public). Every function takes the owner first, so a read can never return
// someone else's topics or entries.
import mongoose from 'mongoose';
import type { Topic as TopicJson } from '@code-vault/shared';
import { Entry, Topic } from '../models/index.js';
import { CARD_FIELDS, toCard, toEntry, type SavedEntry } from './entryJson.js';
import { isValidId } from './ids.js';

/** A status and the JSON to send with it. */
export type Reply = { status: number; body: unknown };

/** One topic's entries, at most. */
const TOPIC_LIMIT = 100;
/** The Library's "recently updated" list. */
const RECENT_LIMIT = 12;

type TopicDocument = InstanceType<typeof Topic>;

/** Exactly the fields in docs/api-design.md, so nothing internal (like __v) is sent. */
export function topicToJson(topic: TopicDocument, entryCount: number): TopicJson {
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

/** How many entries each of this owner's topics holds, by topic id. */
async function entryCounts(ownerId: string): Promise<Map<string, number>> {
  // aggregate() doesn't turn text into an ObjectId the way find() does, so convert it here.
  const counts = await Entry.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
    { $match: { userId: new mongoose.Types.ObjectId(ownerId) } },
    { $group: { _id: '$topicId', count: { $sum: 1 } } },
  ]);
  return new Map(counts.map((c) => [c._id.toString(), c.count]));
}

/** The owner's topics in sidebar order, each with its entry count. */
export async function listTopics(ownerId: string): Promise<TopicJson[]> {
  const [topics, counts] = await Promise.all([
    Topic.find({ userId: ownerId }).sort({ order: 1, createdAt: 1 }),
    entryCounts(ownerId),
  ]);
  return topics.map((t) => topicToJson(t, counts.get(t._id.toString()) ?? 0));
}

/** ?topic=<id>: one topic's entries. Without it: the most recently updated entries. */
export async function listEntries(ownerId: string, topic: unknown): Promise<Reply> {
  const filter: Record<string, unknown> = { userId: ownerId };
  if (topic !== undefined) {
    if (!isValidId(topic)) return { status: 400, body: { error: 'Invalid topic id' } };
    filter.topicId = topic;
  }
  const entries = await Entry.find(filter)
    .select(CARD_FIELDS)
    .sort({ updatedAt: -1 })
    .limit(topic === undefined ? RECENT_LIMIT : TOPIC_LIMIT)
    .populate('topicId', 'name')
    .lean();
  return { status: 200, body: entries.map((e) => toCard(e as unknown as SavedEntry)) };
}

/** One whole entry. Anyone else's entry looks exactly like a missing one (404). */
export async function getEntry(ownerId: string, id: unknown): Promise<Reply> {
  if (!isValidId(id)) return { status: 400, body: { error: 'Invalid ID format' } };
  const entry = await Entry.findOne({ _id: id, userId: ownerId }).populate('topicId', 'name').lean();
  if (!entry) return { status: 404, body: { error: 'Entry not found' } };
  return { status: 200, body: toEntry(entry as unknown as SavedEntry) };
}
