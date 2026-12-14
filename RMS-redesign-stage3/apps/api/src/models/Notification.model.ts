import mongoose, { Schema, model, Document, Types } from 'mongoose';

export type NotificationStatus = 'open' | 'acknowledged';

export interface INotification extends Document {
  businessId: Types.ObjectId;
  branchId: Types.ObjectId;
  /** Producer category. Only `service_request` exists today; new producers add a value here. */
  type: 'service_request';
  /** Sub-kind from the producer (e.g. water, call_waiter, bill). */
  kind: string;
  title: string;
  body?: string;
  tableId?: Types.ObjectId;
  tableNumber?: string;
  floor?: string;
  status: NotificationStatus;
  acknowledgedBy?: Types.ObjectId;
  acknowledgedAt?: Date;
  createdAt: Date;
  /** TTL: documents are removed automatically after this moment. */
  expiresAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
    type: { type: String, enum: ['service_request'], required: true },
    kind: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    body: { type: String, trim: true, maxlength: 500 },
    tableId: { type: Schema.Types.ObjectId, ref: 'Table' },
    tableNumber: { type: String },
    floor: { type: String },
    status: { type: String, enum: ['open', 'acknowledged'], default: 'open' },
    acknowledgedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    acknowledgedAt: { type: Date },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

NotificationSchema.index({ businessId: 1, branchId: 1, status: 1, createdAt: -1 });
NotificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const NotificationModel =
  (mongoose.models.Notification as mongoose.Model<INotification>) ||
  model<INotification>('Notification', NotificationSchema);
