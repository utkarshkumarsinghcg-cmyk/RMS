import mongoose, { Schema, Document } from 'mongoose';
import { DefaultKitchenStations, RestaurantUsageType } from '@rms/constants';

export interface IBusiness extends Document {
  name: string;
  usageType: RestaurantUsageType;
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
  branding: {
    tagline?: string;
    logoUrl?: string;
    primaryColor: string;
    receiptFooter?: string;
  };
  features: {
    dineIn: boolean;
    qsr: boolean;
    qrOrdering: boolean;
    kitchenDisplay: boolean;
    reservations: boolean;
    reports: boolean;
  };
  kitchenStations: { id: string; label: string }[];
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
    usageType: {
      type: String,
      enum: Object.values(RestaurantUsageType),
      default: RestaurantUsageType.DINE_IN,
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
    branding: {
      tagline: { type: String, trim: true, default: 'Freshly Prepared · Made to Order' },
      logoUrl: { type: String, trim: true, default: '' },
      primaryColor: { type: String, trim: true, default: '#4f46e5' },
      receiptFooter: { type: String, trim: true, default: 'Thank you for dining with us!' },
    },
    features: {
      dineIn: { type: Boolean, default: true },
      qsr: { type: Boolean, default: true },
      qrOrdering: { type: Boolean, default: true },
      kitchenDisplay: { type: Boolean, default: true },
      reservations: { type: Boolean, default: false },
      reports: { type: Boolean, default: true },
    },
    kitchenStations: {
      type: [
        {
          _id: false,
          id: { type: String, required: true, trim: true },
          label: { type: String, required: true, trim: true },
        },
      ],
      default: () => DefaultKitchenStations.map((s) => ({ ...s })),
    },
  },
  {
    timestamps: true,
  }
);

export const BusinessModel =
  (mongoose.models.Business as mongoose.Model<IBusiness> | undefined) || mongoose.model<IBusiness>('Business', BusinessSchema);
