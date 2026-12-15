import mongoose, { Document, Schema, Types } from 'mongoose';
import { GuestIdProofType } from '@rms/constants';

export interface IGuest extends Document {
  businessId: Types.ObjectId;
  name: string;
  phone: string;
  email?: string;
  idProofType?: GuestIdProofType;
  idProofNumber?: string;
  address?: string;
  nationality?: string;
  vipStatus: boolean;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const GuestSchema = new Schema<IGuest>(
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
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
    },
    idProofType: {
      type: String,
      enum: Object.values(GuestIdProofType),
    },
    idProofNumber: {
      type: String,
      trim: true,
    },
    address: {
      type: String,
      trim: true,
    },
    nationality: {
      type: String,
      default: 'Indian',
      trim: true,
    },
    vipStatus: {
      type: Boolean,
      default: false,
    },
    notes: {
      type: String,
      trim: true,
    },
  },
  { timestamps: true }
);

// Indexes for fast lookup and multi-tenant isolation (Rule #1, Rule #2)
GuestSchema.index({ businessId: 1, phone: 1 });
GuestSchema.index({ businessId: 1, name: 1 });
GuestSchema.index({ businessId: 1, vipStatus: 1 });

export const GuestModel =
  (mongoose.models.Guest as mongoose.Model<IGuest> | undefined) || mongoose.model<IGuest>('Guest', GuestSchema);
