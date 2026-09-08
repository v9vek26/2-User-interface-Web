import { Schema, model, type InferSchemaType } from 'mongoose';

export const userRoles = ['owner', 'partner'] as const;
export type UserRole = (typeof userRoles)[number];

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    profilePhoto: { type: String, trim: true, default: null },
    nickname: { type: String, trim: true, maxlength: 50, default: null },
    bio: { type: String, trim: true, maxlength: 280, default: null },
    preferences: { type: Schema.Types.Mixed, default: {} },
    chatLockHash: { type: String, select: false, default: null },
    passwordResetTokenHash: { type: String, select: false, default: null },
    passwordResetExpiresAt: { type: Date, select: false, default: null },
    tokenVersion: { type: Number, required: true, default: 0, min: 0 },
    role: { type: String, enum: userRoles, required: true },
    coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', required: true, index: true },
  },
  { timestamps: true },
);

export type User = InferSchemaType<typeof userSchema>;
export const UserModel = model('User', userSchema);
