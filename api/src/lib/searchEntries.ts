// Ranked search across one account's entries. Used by GET /api/entries/search and by
// the guest (showcase) search. It takes the owner first, so a search can never
// return someone else's entries.
import { searchQuerySchema, type SearchResult } from '@code-vault/shared';
import { Entry } from '../models/index.js';
import { CARD_FIELDS, toCard, type SavedEntry } from './entryJson.js';
import { validate } from './validate.js';
import type { Reply } from './vaultReads.js';

/** The most results one search sends back. */
const SEARCH_LIMIT = 20;

/** Makes the search text safe to use inside a regular expression: "a.b" matches "a.b", not "axb". */
const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * 1. Whole-word text search with the weighted text index on Entry (title 10, tags 6,
 *    prompt 3, notes 2, code 1), best match first.
 * 2. Text search only matches whole words ("useSta" won't find "useState"), so if it finds
 *    nothing, a plain "contains" search on the title, tags and code, newest change first.
 */
export async function searchEntries(ownerId: string, rawQuery: unknown): Promise<Reply> {
  const input = validate(searchQuerySchema, rawQuery);
  if (!input.ok) return { status: 400, body: { error: input.error } };
  const query = input.data;

  const ranked = await Entry.find({ userId: ownerId, $text: { $search: query } }, { score: { $meta: 'textScore' } })
    .select(CARD_FIELDS)
    .sort({ score: { $meta: 'textScore' } })
    .limit(SEARCH_LIMIT)
    .populate('topicId', 'name')
    .lean();
  if (ranked.length > 0) {
    const body: SearchResult = { query, mode: 'ranked', results: ranked.map((e) => toCard(e as unknown as SavedEntry)) };
    return { status: 200, body };
  }

  const pattern = new RegExp(escapeRegex(query), 'i');
  const partial = await Entry.find({ userId: ownerId, $or: [{ title: pattern }, { tags: pattern }, { code: pattern }] })
    .select(CARD_FIELDS)
    .sort({ updatedAt: -1 })
    .limit(SEARCH_LIMIT)
    .populate('topicId', 'name')
    .lean();
  const body: SearchResult = { query, mode: 'partial', results: partial.map((e) => toCard(e as unknown as SavedEntry)) };
  return { status: 200, body };
}
