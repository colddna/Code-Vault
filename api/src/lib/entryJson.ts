// Turns saved entries into exactly the shapes in docs/api-design.md (Entry and Entry card).
// Used by the logged-in routes now, and by the guest (showcase) routes later.
import type { Entry as EntryJson, EntryCard, Language, TopicRef } from '@code-vault/shared';

type Id = { toString(): string };

/** An entry as read from MongoDB, with its topic filled in (populated) or left as an id. */
export type SavedEntry = {
  _id: Id;
  title: string;
  code: string;
  language?: string | null;
  prompt?: string | null;
  notes?: string | null;
  tags: string[];
  date: Date;
  topicId: Id | { _id: Id; name: string } | null;
  userId: Id;
  createdAt: Date;
  updatedAt: Date;
};

/** The fields a list needs. Lists leave out the prompt and notes, and send a preview of the code. */
export const CARD_FIELDS = 'title code language tags date topicId createdAt updatedAt';

/** The topic's id and name, or null if the topic no longer exists. */
function topicRef(topic: SavedEntry['topicId']): TopicRef {
  if (topic && typeof topic === 'object' && 'name' in topic) return { _id: topic._id.toString(), name: topic.name };
  return null;
}

/** The calendar day as YYYY-MM-DD. Dates are stored at midnight UTC, so this never shifts a day. */
const day = (date: Date) => date.toISOString().slice(0, 10);

/** The code's first 4 lines, 300 characters at most. */
export const preview = (code: string) => code.split('\n').slice(0, 4).join('\n').slice(0, 300);

export function toEntry(entry: SavedEntry): EntryJson {
  return {
    _id: entry._id.toString(),
    title: entry.title,
    code: entry.code,
    language: (entry.language ?? 'js') as Language,
    prompt: entry.prompt ?? '',
    notes: entry.notes ?? '',
    tags: [...entry.tags],
    date: day(entry.date),
    topicId: topicRef(entry.topicId),
    userId: entry.userId.toString(),
    createdAt: entry.createdAt.toISOString(),
    updatedAt: entry.updatedAt.toISOString(),
  };
}

export function toCard(entry: Omit<SavedEntry, 'prompt' | 'notes' | 'userId'>): EntryCard {
  return {
    _id: entry._id.toString(),
    title: entry.title,
    language: (entry.language ?? 'js') as Language,
    tags: [...entry.tags],
    date: day(entry.date),
    topicId: topicRef(entry.topicId),
    createdAt: entry.createdAt.toISOString(),
    updatedAt: entry.updatedAt.toISOString(),
    preview: preview(entry.code),
  };
}
