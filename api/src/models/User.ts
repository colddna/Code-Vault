import mongoose, { type InferSchemaType } from 'mongoose';
import bcrypt from 'bcryptjs';
import { LIMITS, ROLES } from '@code-vault/shared';

const SALT_ROUNDS = 10;

// The city chosen in Settings, as the weather service matched it. Saving the matched place
// (not the typed text) means a typo can't be stored, and weather is looked up by coordinates.
const locationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, maxlength: 100 },
    region: { type: String, maxlength: 100 },
    country: { type: String, maxlength: 2 },
    lat: { type: Number, required: true, min: -90, max: 90 },
    lon: { type: Number, required: true, min: -180, max: 180 },
  },
  { _id: false }
);

// The profile picture. Stored here, not on disk: Render's disk is wiped on every deploy.
const avatarSchema = new mongoose.Schema(
  {
    data: { type: Buffer, required: true },
    contentType: { type: String, required: true, enum: ['image/png', 'image/jpeg', 'image/webp'] },
    updatedAt: { type: Date, required: true },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: [LIMITS.user.nameMax, `Name must be ${LIMITS.user.nameMax} characters or fewer`],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: [LIMITS.user.emailMax, `Email must be ${LIMITS.user.emailMax} characters or fewer`],
    },
    // Stored only as a bcrypt hash (see the pre-save hook below), never as plain text.
    password: {
      type: String,
      required: [true, 'Password is required'],
    },
    role: {
      type: String,
      // "showcase" is the read-only account guests browse. It can never log in.
      enum: { values: ROLES, message: 'Role must be user, admin or showcase' },
      default: 'user',
    },
    location: { type: locationSchema, default: undefined },
    // Goes up by one when the password changes. Every login token carries the version it was
    // made with, and requireAuth refuses an older one: changing the password logs out every
    // other device, including anyone who copied a token. Missing (older accounts) counts as 0.
    tokenVersion: { type: Number, default: 0, min: 0 },
    // select: false keeps the image bytes out of every normal user query.
    avatar: { type: avatarSchema, default: undefined, select: false },
  },
  { timestamps: true }
);

// Hash the password before saving, but only when it was set or changed.
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, SALT_ROUNDS);
});

export type UserDoc = InferSchemaType<typeof userSchema>;
export const User = mongoose.model('User', userSchema);
