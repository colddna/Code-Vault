// Creates (or resets) the showcase vault that guests browse.
import crypto from 'node:crypto';
import { Entry, Topic, User } from '../models/index.js';
import type { ShowcaseTopic } from './parse.js';

/** The showcase account's email. ".invalid" can never be a real address. */
export const SHOWCASE_EMAIL = 'showcase@code-vault.invalid';

export type SeedResult = { userId: string; topics: number; entries: number };

/**
 * Today's calendar date where the seed runs, stored like every entry date: that day at
 * midnight UTC. (Today in UTC can already be tomorrow in the evening in the Americas.)
 */
export const localToday = (now = new Date()) => new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));

/**
 * The showcase is its own account, separate from every real user:
 * - its password is long, random, and never printed or stored anywhere, and its role
 *   "showcase" is refused by login, so nobody can log in as it;
 * - each run wipes its topics and entries and loads them fresh, so every entry gets the
 *   date of this run.
 * It never touches any other account.
 */
export async function seedShowcase(topics: ShowcaseTopic[], date = localToday()): Promise<SeedResult> {
  let user = await User.findOne({ email: SHOWCASE_EMAIL });
  if (!user) {
    user = await User.create({
      name: 'Code Vault Showcase',
      email: SHOWCASE_EMAIL,
      password: crypto.randomBytes(32).toString('hex'),
      role: 'showcase',
    });
  } else if (user.role !== 'showcase') {
    throw new Error(`${SHOWCASE_EMAIL} exists but is not a showcase account: stopping, nothing changed`);
  }
  const userId = user._id;

  await Entry.deleteMany({ userId });
  await Topic.deleteMany({ userId });

  let entries = 0;
  for (const [order, { entries: list, ...fields }] of topics.entries()) {
    const topic = await Topic.create({ ...fields, order, userId });
    // Oldest first, so the first entry in the file is the most recently updated (top of the list).
    for (const entry of [...list].reverse()) {
      await Entry.create({ ...entry, date, topicId: topic._id, userId });
      entries += 1;
    }
  }
  return { userId: userId.toString(), topics: topics.length, entries };
}
