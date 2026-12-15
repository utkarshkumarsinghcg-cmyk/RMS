import mongoose, { Document, Schema, Types } from 'mongoose';
import {
  HousekeepingTaskType,
  HousekeepingTaskPriority,
  HousekeepingTaskStatus,
} from '@rms/constants';

export interface IChecklistItem {
  item: string;
  completed: boolean;
}

export interface IHousekeepingTask extends Document {
  businessId: Types.ObjectId;
  branchId: Types.ObjectId;
  roomId: Types.ObjectId;
  taskType: HousekeepingTaskType;
  priority: HousekeepingTaskPriority;
  status: HousekeepingTaskStatus;
  assignedTo?: Types.ObjectId;
  checklist: IChecklistItem[];
  notes?: string;
  startedAt?: Date;
  completedAt?: Date;
  verifiedBy?: Types.ObjectId;
  verifiedAt?: Date;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ChecklistItemSchema = new Schema<IChecklistItem>(
  {
    item: { type: String, required: true, trim: true },
    completed: { type: Boolean, default: false },
  },
  { _id: false }
);

const HousekeepingTaskSchema = new Schema<IHousekeepingTask>(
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
    roomId: {
      type: Schema.Types.ObjectId,
      ref: 'Room',
      required: true,
      index: true,
    },
    taskType: {
      type: String,
      enum: Object.values(HousekeepingTaskType),
      default: HousekeepingTaskType.CLEANING,
    },
    priority: {
      type: String,
      enum: Object.values(HousekeepingTaskPriority),
      default: HousekeepingTaskPriority.MEDIUM,
      index: true,
    },
    status: {
      type: String,
      enum: Object.values(HousekeepingTaskStatus),
      default: HousekeepingTaskStatus.PENDING,
      index: true,
    },
    assignedTo: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    checklist: {
      type: [ChecklistItemSchema],
      default: [
        { item: 'Change bed linen and pillowcases', completed: false },
        { item: 'Clean and sanitize bathroom & amenities', completed: false },
        { item: 'Vacuum floor and dust surfaces', completed: false },
        { item: 'Restock minibar, coffee, and water bottles', completed: false },
        { item: 'Inspect electronics, AC, and lights', completed: false },
      ],
    },
    notes: {
      type: String,
      trim: true,
    },
    startedAt: {
      type: Date,
    },
    completedAt: {
      type: Date,
    },
    verifiedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    verifiedAt: {
      type: Date,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

// Indexes for fast lookup and multi-tenant isolation (Rule #1, Rule #2)
HousekeepingTaskSchema.index({ businessId: 1, branchId: 1, status: 1 });
HousekeepingTaskSchema.index({ businessId: 1, branchId: 1, roomId: 1 });
HousekeepingTaskSchema.index({ businessId: 1, branchId: 1, assignedTo: 1 });
HousekeepingTaskSchema.index({ businessId: 1, branchId: 1, createdAt: -1 });

export const HousekeepingTaskModel =
  (mongoose.models.HousekeepingTask as mongoose.Model<IHousekeepingTask> | undefined) ||
  mongoose.model<IHousekeepingTask>('HousekeepingTask', HousekeepingTaskSchema);
