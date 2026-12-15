import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IRefund extends Document {
  businessId: Types.ObjectId;
  branchId: Types.ObjectId;
  invoiceId: Types.ObjectId;
  paymentId: Types.ObjectId;
  amount: number; // Integer paise
  reason: string; // Mandatory for audit trail (Rule #8)
  approvedBy: Types.ObjectId;
  idempotencyKey?: string;
  createdAt: Date;
  updatedAt: Date;
}

const RefundSchema = new Schema<IRefund>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true, index: true },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', required: true, index: true },
    paymentId: { type: Schema.Types.ObjectId, ref: 'Payment', required: true, index: true },
    amount: { type: Number, required: true },
    reason: { type: String, required: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    idempotencyKey: { type: String },
  },
  { timestamps: true }
);

RefundSchema.index({ businessId: 1, invoiceId: 1 });
RefundSchema.index({ businessId: 1, paymentId: 1 });
RefundSchema.index({ businessId: 1, branchId: 1, createdAt: -1 });
RefundSchema.index(
  { businessId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

export const RefundModel =
  (mongoose.models.Refund as mongoose.Model<IRefund> | undefined) || mongoose.model<IRefund>('Refund', RefundSchema);
