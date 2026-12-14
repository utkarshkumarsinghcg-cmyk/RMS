import { Attendance } from '../../models/Attendance.model';
import { AuthScope } from '@rms/types';
import { Permissions, SystemRoles } from '@rms/constants';
import { AppError } from '../../utils/errors';
import { AuditService } from '../../services/audit.service';

/**
 * Shift check-out.
 *
 * - `checkOut` ends the caller's own open shift (the most recent ON_DUTY record).
 * - `closeShift` lets a manager end a colleague's forgotten shift; it needs a reason and is audited.
 *
 * Both use a single atomic compare-and-set on `status = ON_DUTY`, so a double tap or two devices
 * cannot close the same shift twice or overwrite the first punch-out time.
 */
export class AttendanceCheckoutService {
  public static async checkOut(data: { notes?: string }, scope: AuthScope) {
    const update: Record<string, unknown> = { punchOutTime: new Date(), status: 'COMPLETED' };
    if (data.notes) update.notes = data.notes;

    const record = await Attendance.findOneAndUpdate(
      { businessId: scope.businessId, staffId: scope.userId, status: 'ON_DUTY' },
      { $set: update },
      { new: true, sort: { punchInTime: -1 } }
    );
    if (!record) {
      throw new AppError('You are not checked in', 409, 'NOT_CHECKED_IN');
    }
    return record;
  }

  public static async closeShift(attendanceId: string, data: { reason: string }, scope: AuthScope) {
    if (!scope.permissions.includes(Permissions.STAFF_VIEW)) {
      throw new AppError('Only managers can close another staff member\'s shift', 403, 'FORBIDDEN');
    }

    const existing = await Attendance.findOne({ _id: attendanceId, businessId: scope.businessId });
    if (!existing) throw new AppError('Attendance record not found', 404, 'ATTENDANCE_NOT_FOUND');

    const unrestricted = scope.role === SystemRoles.OWNER || scope.role === SystemRoles.PLATFORM_ADMIN;
    if (!unrestricted && !scope.branchIds.includes(existing.branchId.toString())) {
      throw new AppError('You cannot manage attendance for an unassigned branch', 403, 'FORBIDDEN_BRANCH');
    }

    const record = await Attendance.findOneAndUpdate(
      { _id: attendanceId, businessId: scope.businessId, status: 'ON_DUTY' },
      { $set: { punchOutTime: new Date(), status: 'COMPLETED', notes: `Closed by manager: ${data.reason.trim()}` } },
      { new: true }
    );
    if (!record) throw new AppError('This shift is already closed', 409, 'SHIFT_ALREADY_CLOSED');

    await AuditService.logAction({
      businessId: scope.businessId,
      branchId: record.branchId.toString(),
      actorId: scope.userId,
      action: 'attendance.close_shift',
      entityType: 'attendance',
      entityId: record._id.toString(),
      before: { status: 'ON_DUTY', staffName: record.staffName },
      after: { status: 'COMPLETED' },
      reason: data.reason.trim(),
    });
    return record;
  }
}
