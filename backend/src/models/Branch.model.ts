import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IBranch extends Document {
  businessId: Types.ObjectId;
  name: string;
  code: string;
  address: string;
  phone: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const BranchSchema = new Schema<IBranch>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    code: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    address: {
      type: String,
      required: true,
      trim: true,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

BranchSchema.index({ businessId: 1, code: 1 }, { unique: true });

export const BranchModel =
  (mongoose.models.Branch as mongoose.Model<IBranch> | undefined) || mongoose.model<IBranch>('Branch', BranchSchema);
