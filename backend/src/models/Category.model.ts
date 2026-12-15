import mongoose, { Schema, Document, Types } from 'mongoose';

export interface ICategory extends Document {
  businessId: Types.ObjectId;
  branchId?: Types.ObjectId;
  name: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CategorySchema = new Schema<ICategory>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      index: true,
    },
    branchId: {
      type: Schema.Types.ObjectId,
      ref: 'Branch',
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

CategorySchema.index({ businessId: 1, sortOrder: 1, name: 1 });

export const CategoryModel =
  (mongoose.models.Category as mongoose.Model<ICategory> | undefined) || mongoose.model<ICategory>('Category', CategorySchema);
