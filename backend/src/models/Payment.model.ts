import mongoose, { Document, Schema, Types } from 'mongoose';
import { PaymentStatus, PaymentMethod } from '@rms/constants';

export interface IPayment extends Document {
  businessId: Types.ObjectId;
  branchId: Types.ObjectId;
  invoiceId: Types.ObjectId;
  orderId: Types.ObjectId;
  method: PaymentMethod;
  amount: number; // Integer paise
  refundedAmount?: number; // Cumulative refunded paise
  status: PaymentStatus;
  reference?: string;
  recordedBy: Types.ObjectId;
  idempotencyKey?: string;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentSchema = new Schema<IPayment>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true, index: true },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', required: true, index: true },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    method: {
      type: String,
      enum: Object.values(PaymentMethod),
      required: true,
    },
    amount: { type: Number, required: true },
    refundedAmount: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: Object.values(PaymentStatus),
      default: PaymentStatus.RECORDED,
      index: true,
    },
    reference: { type: String },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    idempotencyKey: { type: String },
  },
  { timestamps: true }
);

PaymentSchema.index(
  { businessId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);
PaymentSchema.index({ businessId: 1, invoiceId: 1, createdAt: 1 });
PaymentSchema.index({ businessId: 1, branchId: 1, createdAt: -1 });
PaymentSchema.index({ businessId: 1, branchId: 1, status: 1, createdAt: -1 });

export const PaymentModel =
  (mongoose.models.Payment as mongoose.Model<IPayment> | undefined) || mongoose.model<IPayment>('Payment', PaymentSchema);
