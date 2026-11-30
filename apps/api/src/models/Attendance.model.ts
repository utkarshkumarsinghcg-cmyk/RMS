import { Schema, model, Document } from 'mongoose';

export interface IAttendance extends Document {
  staffId: string;
  staffName: string;
  staffEmail: string;
  staffRole: string;
  branchId: string;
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
    staffId: { type: String, required: true, index: true },
    staffName: { type: String, required: true },
    staffEmail: { type: String, required: true },
    staffRole: { type: String, default: 'waiter' },
    branchId: { type: String, required: true, index: true },
    branchName: { type: String, required: true },
    photoUrl: { type: String, required: true },
    location: {
      address: { type: String, default: '42 Gourmet Way, Floor 1 (Downtown Bistro)' },
      latitude: { type: Number, default: 19.076 },
      longitude: { type: Number, default: 72.8777 },
    },
    punchInTime: { type: Date, default: Date.now },
    punchOutTime: { type: Date },
    status: { type: String, enum: ['ON_DUTY', 'COMPLETED'], default: 'ON_DUTY' },
    notes: { type: String },
  },
  { timestamps: true }
);

export const Attendance = model<IAttendance>('Attendance', AttendanceSchema);
