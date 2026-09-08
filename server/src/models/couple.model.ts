import { Schema, model, type InferSchemaType } from 'mongoose';

const coupleSchema = new Schema(
  {
    memberIds: {
      type: [{ type: Schema.Types.ObjectId, ref: 'User' }],
      required: true,
      validate: {
        validator: (members: unknown[]) => members.length <= 2,
        message: 'A couple can have no more than two members.',
      },
    },
    provisioningKey: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },
    relationshipStartDate: { type: Date, default: null },
    homeMessage: { type: String, trim: true, maxlength: 500, default: null },
    featuredMemoryId: { type: Schema.Types.ObjectId, ref: 'Memory', default: null },
  },
  { timestamps: true },
);

export type Couple = InferSchemaType<typeof coupleSchema>;
export const CoupleModel = model('Couple', coupleSchema);
