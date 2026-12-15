import mongoose, { Schema, Document, Types } from 'mongoose';
import { TableStatus } from '@rms/constants';

export interface ITable extends Document {
  businessId: Types.ObjectId;
  branchId: Types.ObjectId;
  number: string;
  capacity: number;
  floor: string;
  status: TableStatus;
  currentOrderId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const TableSchema = new Schema<ITable>(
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
    number: {
      type: String,
      required: true,
      trim: true,
    },
    capacity: {
      type: Number,
      required: true,
      min: [1, 'Capacity must be at least 1'],
    },
    floor: {
      type: String,
      required: true,
      default: 'Main Floor',
      trim: true,
    },
    status: {
      type: String,
      enum: Object.values(TableStatus),
      default: TableStatus.FREE,
      index: true,
    },
    currentOrderId: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
    },
  },
  {
    timestamps: true,
  }
);

// Unique table number within a business branch
TableSchema.index({ businessId: 1, branchId: 1, number: 1 }, { unique: true });
TableSchema.index({ businessId: 1, branchId: 1, status: 1 });

export const TableModel =
  (mongoose.models.Table as mongoose.Model<ITable> | undefined) || mongoose.model<ITable>('Table', TableSchema);
