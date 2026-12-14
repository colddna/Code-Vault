import mongoose, { type InferSchemaType } from 'mongoose';
import { LIMITS } from '@code-vault/shared';

/** The topics every new account starts with (created by POST /api/auth/signup). */
export const STARTER_TOPICS = [
  { name: 'EXPO', description: 'React Native apps with Expo: screens, gestures, storage, notifications.' },
  { name: 'ASTRO', description: 'Content sites with Astro: pages, layouts, content collections, islands.' },
  { name: 'NEXT.JS', description: 'React apps with Next.js: App Router, layouts, dynamic routes.' },
] as const;

const topicSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: [LIMITS.topic.nameMax, `Name must be ${LIMITS.topic.nameMax} characters or fewer`],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [LIMITS.topic.descriptionMax, `Description must be ${LIMITS.topic.descriptionMax} characters or fewer`],
      default: '',
    },
    // Position in the sidebar. A new topic goes last.
    order: { type: Number, default: 0 },
    // The owner. Always taken from the login token, never from the request body.
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'userId is required'],
    },
  },
  { timestamps: true }
);

// One user can't have two topics with the same name, ignoring case ("EXPO" and "expo").
// Two different users can both have "EXPO".
topicSchema.index({ userId: 1, name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

export type TopicDoc = InferSchemaType<typeof topicSchema>;
export const Topic = mongoose.model('Topic', topicSchema);
