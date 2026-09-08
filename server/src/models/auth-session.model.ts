import { Schema, model, type InferSchemaType } from 'mongoose';

const authSessionSchema = new Schema(
  {
    sessionId: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', required: true, index: true },
    userAgent: { type: String, trim: true, maxlength: 500, default: null },
    ip: { type: String, trim: true, maxlength: 120, default: null },
    lastSeenAt: { type: Date, required: true, default: Date.now, index: true },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { timestamps: true },
);

authSessionSchema.index({ userId: 1, createdAt: -1 });

export type AuthSession = InferSchemaType<typeof authSessionSchema>;
export const AuthSessionModel = model('AuthSession', authSessionSchema);
