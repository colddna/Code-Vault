import { z } from 'zod';
import { LANGUAGES, LIMITS } from '../limits.js';
import { hasAField, NOTHING_TO_UPDATE, objectId } from './common.js';

const { entry } = LIMITS;

const notBlank = (text: string) => text.trim().length > 0;

/** "Title is required" when the field is missing; "title must be text" when it's something else. */
const textOr = (missing: string, notText: string) => ({
  error: (issue: { input?: unknown }) => (issue.input === undefined ? missing : notText),
});

/**
 * Tags arrive as a list (["jwt", "auth"]) or as the form's text ("jwt, auth").
 * Either way they're stored trimmed, lowercase and without repeats.
 */
const tags = z
  .union([z.string(), z.array(z.string())], 'tags must be a list of words')
  .transform((raw) => {
    const list = typeof raw === 'string' ? raw.split(',') : raw;
    return [...new Set(list.map((t) => t.trim().toLowerCase()).filter(Boolean))];
  })
  .pipe(
    z
      .array(z.string().max(entry.tagMax, `Each tag must be ${entry.tagMax} characters or fewer`))
      .max(entry.tagsMax, `An entry can have at most ${entry.tagsMax} tags`)
  );

/**
 * The latest date an entry can have: tomorrow by UTC's calendar. Every time zone's "today" is
 * at most UTC's tomorrow (the furthest ahead is UTC+14), so this refuses real future dates
 * without refusing anyone's today. Worked out on every check, so it moves on by itself.
 */
export function latestEntryDate(now = new Date()): string {
  return new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/**
 * The calendar date, YYYY-MM-DD (what <input type="date"> gives). Past dates are allowed on
 * purpose (notes saved from earlier in the course); future and impossible years are not.
 * Both are YYYY-MM-DD, so comparing them as text compares them as dates.
 */
const date = z.iso
  .date('date must be a valid date')
  .refine((d) => d >= entry.dateMin, `Date must be in ${entry.dateMin.slice(0, 4)} or later`)
  .refine((d) => d <= latestEntryDate(), 'Date cannot be in the future');

// The rules shared by POST and PUT. Title and code are written out in each, because their
// "missing" and "empty" messages differ ("Title is required" / "Title cannot be empty").
const fields = {
  language: z.enum(LANGUAGES, `Language must be one of: ${LANGUAGES.join(', ')}`),
  prompt: z
    .string('prompt must be text')
    .trim()
    .max(entry.promptMax, `Prompt must be ${entry.promptMax.toLocaleString('en-US')} characters or fewer`),
  notes: z
    .string('notes must be text')
    .trim()
    .max(entry.notesMax, `Notes must be ${entry.notesMax.toLocaleString('en-US')} characters or fewer`),
  tags,
  date,
  // A wrong id gets the same answer as someone else's topic: it doesn't exist for you.
  topicId: objectId('That topic does not exist'),
};

/**
 * POST /api/entries. title, code and topicId are required; the rest have defaults.
 * date is optional here: the server fills in today when it's missing.
 */
export const entryCreateSchema = z.object({
  title: z
    .string(textOr('Title is required', 'title must be text'))
    .trim()
    .min(1, 'Title is required')
    .max(entry.titleMax, `Title must be ${entry.titleMax} characters or fewer`),
  code: z
    .string(textOr('Code is required', 'code must be text'))
    .refine(notBlank, 'Code is required')
    .refine((c) => c.length <= entry.codeMax, `Code must be ${entry.codeMax.toLocaleString('en-US')} characters or fewer`),
  topicId: z.string(textOr('Pick a topic', 'That topic does not exist')).trim().min(1, 'Pick a topic').pipe(fields.topicId),
  language: fields.language.default('js'),
  prompt: fields.prompt.default(''),
  notes: fields.notes.default(''),
  tags: fields.tags.default([]),
  date: fields.date.optional(),
});
export type EntryCreateInput = z.input<typeof entryCreateSchema>;
export type EntryCreateData = z.output<typeof entryCreateSchema>;

/** PUT /api/entries/:id: send only the fields to change, with the same rules. */
export const entryUpdateSchema = z
  .object({
    title: z
      .string('title must be text')
      .trim()
      .min(1, 'Title cannot be empty')
      .max(entry.titleMax, `Title must be ${entry.titleMax} characters or fewer`),
    code: z
      .string('code must be text')
      .refine(notBlank, 'Code cannot be empty')
      .refine((c) => c.length <= entry.codeMax, `Code must be ${entry.codeMax.toLocaleString('en-US')} characters or fewer`),
    topicId: fields.topicId,
    language: fields.language,
    prompt: fields.prompt,
    notes: fields.notes,
    tags: fields.tags,
    date: fields.date,
  })
  .partial()
  .refine(hasAField, NOTHING_TO_UPDATE);
export type EntryUpdateInput = z.input<typeof entryUpdateSchema>;
export type EntryUpdateData = z.output<typeof entryUpdateSchema>;

/** GET /api/entries/search?q= */
export const searchQuerySchema = z
  .string('Search text is required (?q=...)')
  .trim()
  .min(1, 'Search text is required (?q=...)')
  .max(LIMITS.searchMax, `Search text must be ${LIMITS.searchMax} characters or fewer`);
