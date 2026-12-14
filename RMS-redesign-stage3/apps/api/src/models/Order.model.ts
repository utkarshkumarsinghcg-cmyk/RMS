import mongoose, { Schema, Document, Types } from 'mongoose';
import { OrderStatus, KotStatus } from '@rms/constants';

export interface IOrderItemSnapshot {
  menuItemId: Types.ObjectId;
  nameSnapshot: string;
  priceSnapshot: number; // Integer paise
  taxRateSnapshot: number;
  quantity: number;
  modifiers: {
    name: string;
    optionName: string;
    priceInPaise: number;
  }[];
  notes?: string;
  kitchenStatus: KotStatus;
}

export interface IOrder extends Document {
  businessId: Types.ObjectId;
  branchId: Types.ObjectId;
  tableId?: Types.ObjectId;
  roomId?: Types.ObjectId;
  reservationId?: Types.ObjectId;
  orderNumber: string;
  orderType: 'dine_in' | 'takeaway' | 'delivery' | 'room_service';
  status: OrderStatus;
  items: IOrderItemSnapshot[];
  subtotal: number; // Integer paise
  taxTotal: number; // Integer paise
  serviceCharge: number; // Integer paise
  discountTotal: number; // Integer paise
  grandTotal: number; // Integer paise
  /**
   * Present only when a discount has been applied. `base*` keep the pre-discount tax and service
   * charge so a discount can be replaced or removed without drift.
   */
  discount?: {
    type: 'percent' | 'flat';
    value: number; // percent (0-100, 2dp) or integer paise
    amount: number; // integer paise actually deducted from the subtotal
    reason: string;
    appliedBy: Types.ObjectId;
    appliedAt: Date;
    approvedBy?: Types.ObjectId;
    baseTaxTotal: number;
    baseServiceCharge: number;
  };
  idempotencyKey?: string;
  createdBy: Types.ObjectId;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const OrderItemSnapshotSchema = new Schema<IOrderItemSnapshot>(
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
    priceSnapshot: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'priceSnapshot must be an integer (paise)',
      },
    },
    taxRateSnapshot: {
      type: Number,
      default: 5,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'quantity must be an integer',
      },
    },
    modifiers: [
      {
        name: { type: String, required: true },
        optionName: { type: String, required: true },
        priceInPaise: {
          type: Number,
          required: true,
          default: 0,
          validate: {
            validator: Number.isInteger,
            message: 'modifier price must be integer paise',
          },
        },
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

const OrderSchema = new Schema<IOrder>(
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
    tableId: {
      type: Schema.Types.ObjectId,
      ref: 'Table',
      index: true,
    },
    roomId: {
      type: Schema.Types.ObjectId,
      ref: 'Room',
      index: true,
    },
    reservationId: {
      type: Schema.Types.ObjectId,
      ref: 'Reservation',
      index: true,
    },
    orderNumber: {
      type: String,
      required: true,
      trim: true,
    },
    orderType: {
      type: String,
      enum: ['dine_in', 'takeaway', 'delivery', 'room_service'],
      default: 'dine_in',
    },
    status: {
      type: String,
      enum: Object.values(OrderStatus),
      default: OrderStatus.PLACED,
      index: true,
    },
    items: {
      type: [OrderItemSnapshotSchema],
      required: true,
      validate: {
        validator: (v: IOrderItemSnapshot[]) => Array.isArray(v) && v.length > 0,
        message: 'Order must contain at least one item',
      },
    },
    subtotal: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'subtotal must be integer paise',
      },
    },
    taxTotal: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
      validate: {
        validator: Number.isInteger,
        message: 'taxTotal must be integer paise',
      },
    },
    serviceCharge: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
      validate: {
        validator: Number.isInteger,
        message: 'serviceCharge must be integer paise',
      },
    },
    discountTotal: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
      validate: {
        validator: Number.isInteger,
        message: 'discountTotal must be integer paise',
      },
    },
    grandTotal: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'grandTotal must be integer paise',
      },
    },
    discount: {
      type: new Schema(
        {
          type: { type: String, enum: ['percent', 'flat'], required: true },
          value: { type: Number, required: true, min: 0 },
          amount: { type: Number, required: true, min: 0 },
          reason: { type: String, required: true, trim: true },
          appliedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
          appliedAt: { type: Date, required: true },
          approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
          baseTaxTotal: { type: Number, required: true, min: 0 },
          baseServiceCharge: { type: Number, required: true, min: 0 },
        },
        { _id: false }
      ),
      required: false,
    },
    idempotencyKey: {
      type: String,
      trim: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    notes: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

OrderSchema.index({ businessId: 1, branchId: 1, status: 1 });
OrderSchema.index({ businessId: 1, branchId: 1, createdAt: -1 });
OrderSchema.index({ businessId: 1, branchId: 1, status: 1, createdAt: -1 });
OrderSchema.index({ businessId: 1, branchId: 1, tableId: 1, createdAt: -1 });
OrderSchema.index({ businessId: 1, branchId: 1, orderNumber: 1 }, { unique: true });
OrderSchema.index(
  { businessId: 1, branchId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

export const OrderModel =
  mongoose.models.Order || mongoose.model<IOrder>('Order', OrderSchema);
