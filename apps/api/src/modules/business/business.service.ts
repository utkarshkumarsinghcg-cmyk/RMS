import { BusinessModel } from '../../models/Business.model';
import { AuthScope } from '@rms/types';
import { AppError } from '../../utils/errors';
import { AuditService } from '../../services/audit.service';

export interface UpdateBusinessDTO {
  name?: string;
  currency?: string;
  timezone?: string;
  taxSettings?: {
    gstin?: string;
    taxRatePercent?: number;
    serviceChargePercent?: number;
  };
  modules?: {
    restaurant?: boolean;
    hotel?: boolean;
    cafe?: boolean;
  };
}

export class BusinessService {
  public static async getCurrentBusiness(scope: AuthScope) {
    const business = await BusinessModel.findById(scope.businessId);
    if (!business) {
      throw new AppError('Business profile not found', 404, 'BUSINESS_NOT_FOUND');
    }

    return {
      id: business._id.toString(),
      name: business.name,
      currency: business.currency,
      timezone: business.timezone,
      taxSettings: business.taxSettings,
      modules: business.modules,
    };
  }

  public static async updateBusiness(dto: UpdateBusinessDTO, scope: AuthScope) {
    const business = await BusinessModel.findById(scope.businessId);
    if (!business) {
      throw new AppError('Business profile not found', 404, 'BUSINESS_NOT_FOUND');
    }

    const before = business.toObject();

    if (dto.name) business.name = dto.name;
    if (dto.currency) business.currency = dto.currency;
    if (dto.timezone) business.timezone = dto.timezone;
    if (dto.taxSettings) {
      business.taxSettings = {
        ...business.taxSettings,
        ...dto.taxSettings,
      };
    }
    if (dto.modules) {
      business.modules = {
        ...business.modules,
        ...dto.modules,
      };
    }

    await business.save();

    // Non-negotiable rule #8: write audit log
    await AuditService.logAction({
      businessId: scope.businessId,
      actorId: scope.userId,
      action: 'business.settings.update',
      entityType: 'business',
      entityId: scope.businessId,
      before,
      after: business.toObject(),
      reason: 'Owner updated business configuration settings',
    });

    return {
      id: business._id.toString(),
      name: business.name,
      currency: business.currency,
      timezone: business.timezone,
      taxSettings: business.taxSettings,
      modules: business.modules,
    };
  }
}
