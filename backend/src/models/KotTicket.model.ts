import mongoose, { Schema, Document, Types } from 'mongoose';
import { KotStatus } from '@rms/constants';

export interface IKotItem {
  menuItemId: Types.ObjectId;
  nameSnapshot: string;
  quantity: number;
  modifiers: {
    name: string;
    optionName: string;
    priceInPaise: number;
  }[];
  notes?: string;
  kitchenStatus: KotStatus;
}

export interface IKotTicket extends Document {
  businessId: Types.ObjectId;
  branchId: Types.ObjectId;
  orderId: Types.ObjectId;
  ticketNumber: string;
  station: string;
  tableNumber?: string;
  orderType: string;
  items: IKotItem[];
  status: KotStatus;
  createdAt: Date;
  updatedAt: Date;
}

const KotItemSchema = new Schema<IKotItem>(
  {
    menuItemId: {
      type: Schema.Types.ObjectId,
      ref: 'MenuItem',
      required: true,
    },
    nameSnapshot: {
      type: String,
      required: true,
      trim: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    modifiers: [
      {
        name: { type: String, required: true },
        optionName: { type: String, required: true },
        priceInPaise: { type: Number, required: true, default: 0 },
      },
    ],
    notes: {
      type: String,
      trim: true,
    },
    kitchenStatus: {
      type: String,
      enum: Object.values(KotStatus),
      default: KotStatus.NEW,
    },
  },
  { _id: true }
);

const KotTicketSchema = new Schema<IKotTicket>(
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
    orderId: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      index: true,
    },
    ticketNumber: {
      type: String,
      required: true,
      trim: true,
    },
    station: {
      type: String,
      required: true,
      default: 'kitchen',
      trim: true,
      index: true,
    },
    tableNumber: {
      type: String,
      trim: true,
    },
    orderType: {
      type: String,
      default: 'dine_in',
    },
    items: {
      type: [KotItemSchema],
      required: true,
      validate: {
        validator: (v: IKotItem[]) => Array.isArray(v) && v.length > 0,
        message: 'KOT ticket must have at least one item',
      },
    },
    status: {
      type: String,
      enum: Object.values(KotStatus),
      default: KotStatus.NEW,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

KotTicketSchema.index({ businessId: 1, branchId: 1, status: 1 });
KotTicketSchema.index({ businessId: 1, branchId: 1, status: 1, createdAt: 1 });
KotTicketSchema.index({ businessId: 1, branchId: 1, orderId: 1 });
KotTicketSchema.index({ businessId: 1, branchId: 1, station: 1, status: 1 });

export const KotTicketModel =
  (mongoose.models.KotTicket as mongoose.Model<IKotTicket> | undefined) ||
  mongoose.model<IKotTicket>('KotTicket', KotTicketSchema);
