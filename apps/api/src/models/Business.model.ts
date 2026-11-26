import mongoose, { Schema, Document } from 'mongoose';

export interface IBusiness extends Document {
  name: string;
  currency: string;
  timezone: string;
  taxSettings: {
    gstin?: string;
    taxRatePercent: number;
    serviceChargePercent: number;
  };
  modules: {
    restaurant: boolean;
    hotel: boolean;
    cafe: boolean;
  };
  createdAt: Date;
  updatedAt: Date;
}

const BusinessSchema = new Schema<IBusiness>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    currency: {
      type: String,
      default: 'INR',
    },
    timezone: {
      type: String,
      default: 'Asia/Kolkata',
    },
    taxSettings: {
      gstin: { type: String, trim: true },
      taxRatePercent: { type: Number, default: 5 },
      serviceChargePercent: { type: Number, default: 0 },
    },
    modules: {
      restaurant: { type: Boolean, default: true },
      hotel: { type: Boolean, default: false },
      cafe: { type: Boolean, default: false },
    },
  },
  {
    timestamps: true,
  }
);

export const BusinessModel =
  mongoose.models.Business || mongoose.model<IBusiness>('Business', BusinessSchema);
