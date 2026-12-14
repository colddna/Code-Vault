import { z } from 'zod';
import { LIMITS } from '../limits.js';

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
  .partial();
export type TopicUpdateInput = z.infer<typeof topicUpdateSchema>;
