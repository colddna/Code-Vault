import { z } from 'zod';
import { LIMITS } from '../limits.js';

const { user } = LIMITS;
const REQUIRED = 'Email, password, and name are required';

// Something@something.something, with no spaces. Catches typos; not a full RFC check.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const byteLength = (text: string) => new TextEncoder().encode(text).length;

/** POST /api/auth/signup. Any other field in the body (role, _id…) is dropped. */
export const signupSchema = z.object({
  name: z
    .string(REQUIRED)
    .trim()
    .min(1, REQUIRED)
    .max(user.nameMax, `Name must be ${user.nameMax} characters or fewer`),
  email: z
    .string(REQUIRED)
    .trim()
    .toLowerCase()
    .min(1, REQUIRED)
    .max(user.emailMax, `Email must be ${user.emailMax} characters or fewer`)
    .regex(EMAIL_PATTERN, 'Email must be a valid email address'),
  password: z
    .string(REQUIRED)
    .min(1, REQUIRED)
    .min(user.passwordMin, `Password must be at least ${user.passwordMin} characters`)
    .refine((p) => byteLength(p) <= user.passwordMaxBytes, `Password must be ${user.passwordMaxBytes} characters or fewer`),
});
export type SignupInput = z.infer<typeof signupSchema>;

/**
 * POST /api/auth/login. Only checks that both are non-empty text: an object like
 * { "$ne": null } is refused here, before it can reach a database query.
 */
export const loginSchema = z.object({
  email: z.string('Email and password are required').trim().toLowerCase().min(1, 'Email and password are required'),
  password: z.string('Email and password are required').min(1, 'Email and password are required'),
});
export type LoginInput = z.infer<typeof loginSchema>;

// The same name and password rules as signup, with messages for one field at a time.
const nameRule = z
  .string('Name is required')
  .trim()
  .min(1, 'Name is required')
  .max(user.nameMax, `Name must be ${user.nameMax} characters or fewer`);

const newPasswordRule = z
  .string('New password is required')
  .min(1, 'New password is required')
  .min(user.passwordMin, `New password must be at least ${user.passwordMin} characters`)
  .refine(
    (p) => byteLength(p) <= user.passwordMaxBytes,
    `New password must be ${user.passwordMaxBytes} characters or fewer`,
  );

/** PUT /api/profile: change the account's name. Any other field (email, role…) is dropped. */
export const profileUpdateSchema = z.object({ name: nameRule });
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;

/**
 * PUT /api/profile/password. The current password proves it's really the owner, not someone
 * at a computer left logged in. The new one follows the signup rules and must be different.
 */
export const passwordChangeSchema = z
  .object({
    currentPassword: z.string('Current password is required').min(1, 'Current password is required'),
    newPassword: newPasswordRule,
  })
  .refine((d) => d.newPassword !== d.currentPassword, {
    message: 'New password must be different from the current one',
    path: ['newPassword'],
  });
export type PasswordChangeInput = z.infer<typeof passwordChangeSchema>;
