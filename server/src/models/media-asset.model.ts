import { Schema, model, type InferSchemaType } from 'mongoose';

const mediaAssetSchema = new Schema({
  coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', required: true, index: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  scope: { type: String, enum: ['chat', 'memory', 'journal', 'profile', 'magic'], default: 'chat', required: true, index: true },
  visibility: { type: String, enum: ['shared', 'private'], default: 'shared', required: true, index: true },
  kind: { type: String, enum: ['image', 'video', 'audio'], required: true, index: true },
  originalName: { type: String, required: true, trim: true, maxlength: 240 },
  mimeType: { type: String, required: true, trim: true, maxlength: 120 },
  size: { type: Number, required: true, min: 1 },
  storageDriver: { type: String, enum: ['local', 'gridfs'], default: 'local', required: true, index: true },
  storageKey: { type: String, required: true, unique: true, select: false },
}, { timestamps: true });

mediaAssetSchema.index({ coupleId: 1, scope: 1, visibility: 1, createdAt: -1 });
mediaAssetSchema.index({ coupleId: 1, storageDriver: 1, createdAt: -1 });

export type MediaAsset = InferSchemaType<typeof mediaAssetSchema>;
export const MediaAssetModel = model('MediaAsset', mediaAssetSchema);
