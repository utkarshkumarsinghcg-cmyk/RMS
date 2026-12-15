import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IRoomType extends Document {
  businessId: Types.ObjectId;
  name: string;
  code: string;
  description?: string;
  basePriceInPaise: number;
  maxAdults: number;
  maxChildren: number;
  amenities: string[];
  photos: string[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const RoomTypeSchema = new Schema<IRoomType>(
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
      trim: true,
      uppercase: true,
    },
    description: {
      type: String,
      trim: true,
    },
    basePriceInPaise: {
      type: Number,
      required: true,
      min: 0,
    },
    maxAdults: {
      type: Number,
      required: true,
      default: 2,
      min: 1,
    },
    maxChildren: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    amenities: {
      type: [String],
      default: [],
    },
    photos: {
      type: [String],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

// Unique code per business
RoomTypeSchema.index({ businessId: 1, code: 1 }, { unique: true });
RoomTypeSchema.index({ businessId: 1, isActive: 1 });

export const RoomTypeModel =
  (mongoose.models.RoomType as mongoose.Model<IRoomType> | undefined) || mongoose.model<IRoomType>('RoomType', RoomTypeSchema);
