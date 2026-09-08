import { Schema, model, type InferSchemaType } from 'mongoose';

const photoSchema = new Schema(
  {
    url: { type: String, required: true, trim: true },
    caption: { type: String, trim: true, maxlength: 240, default: null },
  },
  { _id: false },
);

const reactionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    emoji: { type: String, required: true, trim: true, maxlength: 12 },
  },
  { _id: false, timestamps: true },
);

const commentSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true, trim: true, minlength: 1, maxlength: 600 },
  },
  { timestamps: true },
);

const memorySchema = new Schema(
  {
    coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', required: true, index: true },
    title: { type: String, required: true, trim: true, minlength: 1, maxlength: 120 },
    date: { type: Date, required: true, index: true },
    location: { type: String, trim: true, maxlength: 160, default: null },
    story: { type: String, required: true, trim: true, maxlength: 5_000 },
    mood: { type: String, trim: true, maxlength: 40, default: null },
    photos: { type: [photoSchema], default: [] },
    videoUrl: { type: String, trim: true, maxlength: 2_048, default: null },
    associatedSong: { type: String, trim: true, maxlength: 200, default: null },
    isFeatured: { type: Boolean, default: false, index: true },
    visibility: { type: String, enum: ['private', 'shared'], default: 'shared', index: true },
    reactions: { type: [reactionSchema], default: [] },
    comments: { type: [commentSchema], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

memorySchema.index({ coupleId: 1, visibility: 1, date: -1 });
memorySchema.index({ coupleId: 1, date: -1 });

export type Memory = InferSchemaType<typeof memorySchema>;
export const MemoryModel = model('Memory', memorySchema);
