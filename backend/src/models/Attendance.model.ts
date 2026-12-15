import mongoose, { Schema, model, Document, Types } from 'mongoose';

export interface IAttendance extends Document {
  businessId: Types.ObjectId;
  branchId: Types.ObjectId;
  staffId: Types.ObjectId;
  staffName: string;
  staffEmail: string;
  staffRole: string;
  branchName: string;
  photoUrl: string;
  location: {
    address: string;
    latitude: number;
    longitude: number;
  };
  punchInTime: Date;
  punchOutTime?: Date;
  status: 'ON_DUTY' | 'COMPLETED';
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const AttendanceSchema = new Schema<IAttendance>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true, index: true },
    staffId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    staffName: { type: String, required: true },
    staffEmail: { type: String, required: true },
    staffRole: { type: String, default: 'waiter' },
    branchName: { type: String, required: true },
    photoUrl: { type: String, required: true },
    location: {
      address: { type: String, default: '' },
      latitude: { type: Number, default: 0 },
      longitude: { type: Number, default: 0 },
    },
    punchInTime: { type: Date, default: Date.now },
    punchOutTime: { type: Date },
    status: { type: String, enum: ['ON_DUTY', 'COMPLETED'], default: 'ON_DUTY' },
    notes: { type: String },
  },
  { timestamps: true }
);

AttendanceSchema.index({ businessId: 1, branchId: 1, punchInTime: -1 });

export const Attendance =
  (mongoose.models.Attendance as mongoose.Model<IAttendance> | undefined) || model<IAttendance>('Attendance', AttendanceSchema);
