import { Schema, model, type InferSchemaType } from 'mongoose';
const photoSchema = new Schema({ url: { type: String, required: true, trim: true }, caption: { type: String, trim: true, maxlength: 240, default: null } }, { _id: false });
const journalSchema = new Schema({ coupleId: { type: Schema.Types.ObjectId, ref: 'Couple', required: true, index: true }, createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true }, title: { type: String, required: true, trim: true, maxlength: 120 }, content: { type: String, required: true, trim: true, maxlength: 10000 }, date: { type: Date, required: true, index: true }, mood: { type: String, trim: true, maxlength: 40, default: null }, photos: { type: [photoSchema], default: [] }, voiceNoteUrl: { type: String, trim: true, maxlength: 2048, default: null }, visibility: { type: String, enum: ['private', 'shared'], required: true, default: 'shared' } }, { timestamps: true });
journalSchema.index({ coupleId: 1, visibility: 1, date: -1 });
export type JournalEntry = InferSchemaType<typeof journalSchema>;
export const JournalEntryModel = model('JournalEntry', journalSchema);
