import mongoose, { Document, Schema, Types } from 'mongoose';
import { ReservationStatus, ReservationSource, GuestIdProofType } from '@rms/constants';

export interface IReservation extends Document {
  businessId: Types.ObjectId;
  branchId: Types.ObjectId;
  reservationNumber: string;
  guestId: Types.ObjectId;
  guestSnapshot: {
    name: string;
    phone: string;
    email?: string;
    idProofType?: GuestIdProofType;
    idProofNumber?: string;
  };
  roomTypeId: Types.ObjectId;
  roomId?: Types.ObjectId;
  checkInDate: Date;
  checkOutDate: Date;
  adults: number;
  children: number;
  status: ReservationStatus;
  source: ReservationSource;
  roomRateInPaise: number;
  totalNights: number;
  totalAmountInPaise: number;
  advancePaidInPaise: number;
  balanceAmountInPaise: number;
  specialRequests?: string;
  actualCheckInAt?: Date;
  actualCheckOutAt?: Date;
  invoiceId?: Types.ObjectId;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ReservationSchema = new Schema<IReservation>(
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
    reservationNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    guestId: {
      type: Schema.Types.ObjectId,
      ref: 'Guest',
      required: true,
      index: true,
    },
    guestSnapshot: {
      name: { type: String, required: true },
      phone: { type: String, required: true },
      email: { type: String },
      idProofType: { type: String, enum: Object.values(GuestIdProofType) },
      idProofNumber: { type: String },
    },
    roomTypeId: {
      type: Schema.Types.ObjectId,
      ref: 'RoomType',
      required: true,
      index: true,
    },
    roomId: {
      type: Schema.Types.ObjectId,
      ref: 'Room',
      index: true,
    },
    checkInDate: {
      type: Date,
      required: true,
      index: true,
    },
    checkOutDate: {
      type: Date,
      required: true,
      index: true,
    },
    adults: {
      type: Number,
      required: true,
      default: 1,
      min: 1,
    },
    children: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: Object.values(ReservationStatus),
      default: ReservationStatus.UNCONFIRMED,
      index: true,
    },
    source: {
      type: String,
      enum: Object.values(ReservationSource),
      default: ReservationSource.WALK_IN,
    },
    roomRateInPaise: {
      type: Number,
      required: true,
      min: 0,
    },
    totalNights: {
      type: Number,
      required: true,
      min: 1,
    },
    totalAmountInPaise: {
      type: Number,
      required: true,
      min: 0,
    },
    advancePaidInPaise: {
      type: Number,
      default: 0,
      min: 0,
    },
    balanceAmountInPaise: {
      type: Number,
      required: true,
      min: 0,
    },
    specialRequests: {
      type: String,
      trim: true,
    },
    actualCheckInAt: {
      type: Date,
    },
    actualCheckOutAt: {
      type: Date,
    },
    invoiceId: {
      type: Schema.Types.ObjectId,
      ref: 'Invoice',
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

// Indexes for conflict checking, availability querying, and multi-tenancy (Rule #1, Rule #2)
ReservationSchema.index({ businessId: 1, branchId: 1, reservationNumber: 1 }, { unique: true });
ReservationSchema.index({ businessId: 1, branchId: 1, status: 1 });
ReservationSchema.index({ businessId: 1, branchId: 1, checkInDate: 1, checkOutDate: 1 });
ReservationSchema.index({ businessId: 1, branchId: 1, roomId: 1, status: 1 });
ReservationSchema.index({ businessId: 1, branchId: 1, roomTypeId: 1, status: 1 });

export const ReservationModel =
  (mongoose.models.Reservation as mongoose.Model<IReservation> | undefined) || mongoose.model<IReservation>('Reservation', ReservationSchema);
