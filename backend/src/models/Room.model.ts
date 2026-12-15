import mongoose, { Document, Schema, Types } from 'mongoose';
import { RoomStatus } from '@rms/constants';

export interface IRoom extends Document {
  businessId: Types.ObjectId;
  branchId: Types.ObjectId;
  roomNumber: string;
  floor: string;
  roomTypeId: Types.ObjectId;
  status: RoomStatus;
  keyCardCode?: string;
  notes?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const RoomSchema = new Schema<IRoom>(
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
      required: true,
      index: true,
    },
    roomNumber: {
      type: String,
      required: true,
      trim: true,
    },
    floor: {
      type: String,
      required: true,
      default: '1st Floor',
      trim: true,
    },
    roomTypeId: {
      type: Schema.Types.ObjectId,
      ref: 'RoomType',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: Object.values(RoomStatus),
      default: RoomStatus.AVAILABLE,
      index: true,
    },
    keyCardCode: {
      type: String,
      trim: true,
    },
    notes: {
      type: String,
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

// Unique roomNumber per branch within a business
RoomSchema.index({ businessId: 1, branchId: 1, roomNumber: 1 }, { unique: true });
RoomSchema.index({ businessId: 1, branchId: 1, status: 1 });
RoomSchema.index({ businessId: 1, branchId: 1, floor: 1 });

export const RoomModel =
  (mongoose.models.Room as mongoose.Model<IRoom> | undefined) || mongoose.model<IRoom>('Room', RoomSchema);
