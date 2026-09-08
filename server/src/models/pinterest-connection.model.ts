import { Schema, model, type InferSchemaType } from 'mongoose';

const pinterestConnectionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', required: true, index: true },
    accessTokenCiphertext: { type: String, select: false, default: null },
    refreshTokenCiphertext: { type: String, select: false, default: null },
    tokenExpiresAt: { type: Date, default: null },
    refreshExpiresAt: { type: Date, default: null },
    scopes: { type: [String], default: [] },
    username: { type: String, trim: true, maxlength: 120, default: null },
    accountName: { type: String, trim: true, maxlength: 160, default: null },
    profileImage: { type: String, trim: true, maxlength: 2048, default: null },
    connectedAt: { type: Date, default: null },
    pendingState: { type: String, select: false, default: null },
    pendingStateExpiresAt: { type: Date, select: false, default: null },
  },
  { timestamps: true },
);

pinterestConnectionSchema.index({ coupleId: 1, userId: 1 });

export type PinterestConnection = InferSchemaType<typeof pinterestConnectionSchema>;
export const PinterestConnectionModel = model('PinterestConnection', pinterestConnectionSchema);
