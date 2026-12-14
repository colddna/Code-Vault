import mongoose, { type InferSchemaType } from 'mongoose';
import { LANGUAGES, LIMITS } from '@code-vault/shared';

const { entry } = LIMITS;

/** Today at midnight UTC: the default for an entry's date (a calendar day, no time). */
const todayUtc = () => new Date(new Date().toISOString().slice(0, 10));

const entrySchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [entry.titleMax, `Title must be ${entry.titleMax} characters or fewer`],
    },
    // The code snippet itself.
    code: {
      type: String,
      required: [true, 'Code is required'],
      maxlength: [entry.codeMax, `Code must be ${entry.codeMax.toLocaleString('en-US')} characters or fewer`],
    },
    language: {
      type: String,
      enum: { values: LANGUAGES, message: `Language must be one of: ${LANGUAGES.join(', ')}` },
      default: 'js',
    },
    // The prompt that produced the code.
    prompt: {
      type: String,
      trim: true,
      maxlength: [entry.promptMax, `Prompt must be ${entry.promptMax.toLocaleString('en-US')} characters or fewer`],
      default: '',
    },
    // What the code does and when to use it.
    notes: {
      type: String,
      trim: true,
      maxlength: [entry.notesMax, `Notes must be ${entry.notesMax.toLocaleString('en-US')} characters or fewer`],
      default: '',
    },
    tags: {
      type: [{ type: String, maxlength: [entry.tagMax, `Each tag must be ${entry.tagMax} characters or fewer`] }],
      default: [],
      validate: {
        validator: (tags: string[]) => tags.length <= entry.tagsMax,
        message: `An entry can have at most ${entry.tagsMax} tags`,
      },
    },
    // The calendar day the entry is for (Week 6 had a week number here). Picked from the
    // form's drop-down calendar; today when not given.
    date: {
      type: Date,
      required: [true, 'date is required'],
      default: todayUtc,
    },
    topicId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Topic',
      required: [true, 'topicId is required'],
    },
    // The owner, stored on every entry so every query can filter by it directly.
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'userId is required'],
    },
  },
  { timestamps: true }
);

// Listing a topic's entries: "this user's entries in this topic, most recently changed first".
entrySchema.index({ userId: 1, topicId: 1, updatedAt: -1 });

// Ranked search. MongoDB splits these fields into words, and a $text query scores each entry
// by where they match: a word in the title counts 10 times as much as one in the code.
entrySchema.index(
  { title: 'text', tags: 'text', prompt: 'text', notes: 'text', code: 'text' },
  {
    name: 'entry_search',
    weights: { title: 10, tags: 6, prompt: 3, notes: 2, code: 1 },
    default_language: 'english',
    // By default MongoDB reads a field called "language" as the human language of the text
    // ("english", "spanish"). Ours holds "js" or "css", which would make every save fail,
    // so point that setting at a field we never use.
    language_override: 'searchLanguage',
  }
);

export type EntryDoc = InferSchemaType<typeof entrySchema>;
export const Entry = mongoose.model('Entry', entrySchema);
