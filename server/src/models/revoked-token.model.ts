import { Schema, model } from 'mongoose';

const revokedTokenSchema = new Schema(
  {
    tokenId: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { timestamps: true },
);

export const RevokedTokenModel = model('RevokedToken', revokedTokenSchema);
