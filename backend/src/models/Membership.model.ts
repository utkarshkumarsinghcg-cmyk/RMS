import mongoose, { Schema, Document, Types } from 'mongoose';
import { SystemRoles, SystemRole } from '@rms/constants';

export interface IMembership extends Document {
  userId: Types.ObjectId;
  businessId: Types.ObjectId;
  role: SystemRole | string;
  assignedBranchIds: Types.ObjectId[];
  status: 'active' | 'invited' | 'suspended';
  createdAt: Date;
  updatedAt: Date;
}

const MembershipSchema = new Schema<IMembership>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    businessId: {
      type: Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      index: true,
    },
    role: {
      type: String,
      enum: Object.values(SystemRoles),
      default: SystemRoles.WAITER,
      required: true,
    },
    assignedBranchIds: [
      {
        type: Schema.Types.ObjectId,
        ref: 'Branch',
      },
    ],
    status: {
      type: String,
      enum: ['active', 'invited', 'suspended'],
      default: 'active',
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

MembershipSchema.index({ userId: 1, businessId: 1 }, { unique: true });

export const MembershipModel =
  (mongoose.models.Membership as mongoose.Model<IMembership> | undefined) || mongoose.model<IMembership>('Membership', MembershipSchema);
