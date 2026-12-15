import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IMenuItem extends Document {
  businessId: Types.ObjectId;
  branchId?: Types.ObjectId;
  categoryId: Types.ObjectId;
  name: string;
  description?: string;
  priceInPaise: number;
  taxCategory: 'standard' | 'exempt' | 'special';
  imageUrl?: string;
  isAvailable: boolean;
  modifierGroupIds: Types.ObjectId[];
  station?: string;
  isVeg: boolean;
  prepTimeMinutes: number;
  calories?: number;
  isPopular: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const MenuItemSchema = new Schema<IMenuItem>(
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
      index: true,
    },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    priceInPaise: {
      type: Number,
      required: true,
      min: [0, 'Price must be non-negative integer paise'],
      validate: {
        validator: Number.isInteger,
        message: 'priceInPaise must be an integer (paise)',
      },
    },
    taxCategory: {
      type: String,
      enum: ['standard', 'exempt', 'special'],
      default: 'standard',
    },
    imageUrl: {
      type: String,
      trim: true,
    },
    isAvailable: {
      type: Boolean,
      default: true,
      index: true,
    },
    modifierGroupIds: [
      {
        type: Schema.Types.ObjectId,
        ref: 'ModifierGroup',
      },
    ],
    station: {
      type: String,
      trim: true,
      default: 'kitchen',
    },
    isVeg: {
      type: Boolean,
      default: true,
    },
    prepTimeMinutes: {
      type: Number,
      default: 15,
      min: 1,
    },
    calories: {
      type: Number,
      min: 0,
    },
    isPopular: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

MenuItemSchema.index({ businessId: 1, categoryId: 1, isAvailable: 1 });
MenuItemSchema.index({ businessId: 1, name: 1 });

export const MenuItemModel =
  (mongoose.models.MenuItem as mongoose.Model<IMenuItem> | undefined) || mongoose.model<IMenuItem>('MenuItem', MenuItemSchema);
