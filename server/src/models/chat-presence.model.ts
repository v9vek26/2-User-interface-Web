import { Schema, model, type InferSchemaType } from 'mongoose';

const chatPresenceSchema = new Schema(
  {
    coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    lastSeenAt: { type: Date, required: true, default: Date.now, index: true },
    typingUntil: { type: Date, default: null },
  },
  { timestamps: true },
);

export type ChatPresence = InferSchemaType<typeof chatPresenceSchema>;
export const ChatPresenceModel = model('ChatPresence', chatPresenceSchema);
