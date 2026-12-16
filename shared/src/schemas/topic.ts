import { z } from 'zod';
import { LIMITS } from '../limits.js';
import { hasAField, NOTHING_TO_UPDATE, objectId } from './common.js';

const { topic } = LIMITS;

const nameMax = `Name must be ${topic.nameMax} characters or fewer`;

const description = z
  .string('Description must be text')
  .trim()
  .max(topic.descriptionMax, `Description must be ${topic.descriptionMax} characters or fewer`);

/** POST /api/topics */
export const topicCreateSchema = z.object({
  name: z.string('Name is required').trim().min(1, 'Name is required').max(topic.nameMax, nameMax),
  description: description.optional(),
});
export type TopicCreateInput = z.infer<typeof topicCreateSchema>;

/** PUT /api/topics/:id: send only the fields to change. */
export const topicUpdateSchema = z
  .object({
    name: z.string('Name must be text').trim().min(1, 'Name cannot be empty').max(topic.nameMax, nameMax),
    description,
  })
  .partial()
  .refine(hasAField, NOTHING_TO_UPDATE);
export type TopicUpdateInput = z.infer<typeof topicUpdateSchema>;

/** PUT /api/topics/order: every one of my topic ids, once each, in the new sidebar order. */
export const topicOrderSchema = z.object({
  ids: z
    .array(objectId('Each topic id must be a valid id'), 'ids must be a list of topic ids')
    .min(1, 'ids must list your topics')
    .max(500, 'Too many topics')
    .refine((ids) => new Set(ids.map((id) => id.toLowerCase())).size === ids.length, 'Each topic can only be listed once'),
});
export type TopicOrderInput = z.infer<typeof topicOrderSchema>;
