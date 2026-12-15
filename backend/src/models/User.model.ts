import mongoose, { Schema, Document } from 'mongoose';

export interface IUser extends Document {
  email: string;
  passwordHash: string;
  name: string;
  phone?: string;
  isActive: boolean;
  tokenVersion: number;
  resetPasswordTokenHash?: string;
  resetPasswordExpires?: Date;
  inviteTokenHash?: string;
  inviteExpires?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    tokenVersion: {
      type: Number,
      default: 0,
    },
    resetPasswordTokenHash: {
      type: String,
      select: false,
      index: true,
    },
    resetPasswordExpires: {
      type: Date,
      select: false,
    },
    inviteTokenHash: {
      type: String,
      select: false,
      index: true,
    },
    inviteExpires: {
      type: Date,
      select: false,
    },
  },
  {
    timestamps: true,
  }
);

export const UserModel = (mongoose.models.User as mongoose.Model<IUser> | undefined) || mongoose.model<IUser>('User', UserSchema);
