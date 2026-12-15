import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IModifierOption {
  name: string;
  priceInPaise: number;
  isAvailable: boolean;
}

export interface IModifierGroup extends Document {
  businessId: Types.ObjectId;
  branchId?: Types.ObjectId;
  name: string;
  selectionType: 'single' | 'multiple';
  minSelections: number;
  maxSelections: number;
  options: IModifierOption[];
  createdAt: Date;
  updatedAt: Date;
}

const ModifierOptionSchema = new Schema<IModifierOption>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    priceInPaise: {
      type: Number,
      required: true,
      default: 0,
      min: [0, 'Modifier price cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'Modifier price must be integer paise',
      },
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
  },
  { _id: true }
);

const ModifierGroupSchema = new Schema<IModifierGroup>(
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
    name: {
      type: String,
      required: true,
      trim: true,
    },
    selectionType: {
      type: String,
      enum: ['single', 'multiple'],
      default: 'single',
    },
    minSelections: {
      type: Number,
      default: 0,
      min: 0,
    },
    maxSelections: {
      type: Number,
      default: 1,
      min: 1,
    },
    options: {
      type: [ModifierOptionSchema],
      required: true,
      validate: {
        validator: (v: IModifierOption[]) => Array.isArray(v) && v.length > 0,
        message: 'Modifier group must contain at least one option',
      },
    },
  },
  {
    timestamps: true,
  }
);

ModifierGroupSchema.index({ businessId: 1, name: 1 });

export const ModifierGroupModel =
  (mongoose.models.ModifierGroup as mongoose.Model<IModifierGroup> | undefined) ||
  mongoose.model<IModifierGroup>('ModifierGroup', ModifierGroupSchema);
