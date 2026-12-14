import mongoose, { Document, Schema, Types } from 'mongoose';
import { InvoiceStatus } from '@rms/constants';
import { InvoiceItemSnapshot } from '@rms/types';

export interface IInvoice extends Document {
  businessId: Types.ObjectId;
  branchId: Types.ObjectId;
  orderId: Types.ObjectId;
  invoiceNumber: string;
  customerName?: string;
  customerPhone?: string;
  items: InvoiceItemSnapshot[];
  subtotal: number; // Integer paise
  taxTotal: number; // Integer paise
  serviceCharge: number; // Integer paise
  discountTotal: number; // Integer paise
  grandTotal: number; // Integer paise
  paidAmount: number; // Integer paise
  status: InvoiceStatus;
  issuedAt: Date;
  settledAt?: Date;
  idempotencyKey?: string;
  voidedAt?: Date;
  voidedBy?: Types.ObjectId;
  voidReason?: string;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const InvoiceItemSnapshotSchema = new Schema<InvoiceItemSnapshot>(
  {
    menuItemId: { type: String, required: true },
    nameSnapshot: { type: String, required: true },
    priceSnapshot: { type: Number, required: true },
    taxRateSnapshot: { type: Number, required: true },
    quantity: { type: Number, required: true },
    modifiers: [
      {
        name: { type: String, required: true },
        optionName: { type: String, required: true },
        priceInPaise: { type: Number, required: true },
      },
    ],
    lineSubtotal: { type: Number, required: true },
    lineTax: { type: Number, required: true },
    lineTotal: { type: Number, required: true },
  },
  { _id: false }
);

const InvoiceSchema = new Schema<IInvoice>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true, index: true },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    invoiceNumber: { type: String, required: true },
    customerName: { type: String },
    customerPhone: { type: String },
    items: { type: [InvoiceItemSnapshotSchema], required: true },
    subtotal: { type: Number, required: true },
    taxTotal: { type: Number, required: true },
    serviceCharge: { type: Number, default: 0 },
    discountTotal: { type: Number, default: 0 },
    grandTotal: { type: Number, required: true },
    paidAmount: { type: Number, default: 0 },
    status: {
      type: String,
      enum: Object.values(InvoiceStatus),
      default: InvoiceStatus.PENDING,
      index: true,
    },
    issuedAt: { type: Date, default: Date.now },
    settledAt: { type: Date },
    voidedAt: { type: Date },
    voidedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    voidReason: { type: String, trim: true },
    idempotencyKey: { type: String },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

InvoiceSchema.index({ businessId: 1, invoiceNumber: 1 }, { unique: true });
InvoiceSchema.index(
  { businessId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);
InvoiceSchema.index({ businessId: 1, branchId: 1, status: 1 });
InvoiceSchema.index({ businessId: 1, branchId: 1, createdAt: -1 });
InvoiceSchema.index({ businessId: 1, branchId: 1, orderId: 1, status: 1 });

export const InvoiceModel =
  mongoose.models.Invoice || mongoose.model<IInvoice>('Invoice', InvoiceSchema);
