import { BusinessModel } from '../../models/Business.model';
import { AuthScope } from '@rms/types';
import { RestaurantUsageType } from '@rms/constants';
import { AppError } from '../../utils/errors';
import { AuditService } from '../../services/audit.service';

export interface UpdateBusinessDTO {
  name?: string;
  usageType?: RestaurantUsageType;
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
  branding?: {
    tagline?: string;
    logoUrl?: string;
    primaryColor?: string;
    receiptFooter?: string;
  };
  features?: {
    dineIn?: boolean;
    qsr?: boolean;
    qrOrdering?: boolean;
    kitchenDisplay?: boolean;
    reservations?: boolean;
    reports?: boolean;
  };
  kitchenStations?: { id: string; label: string }[];
}

export class BusinessService {
  private static formatBusiness(business: any) {
    return {
      id: business._id.toString(),
      name: business.name,
      usageType: business.usageType,
      currency: business.currency,
      timezone: business.timezone,
      taxSettings: business.taxSettings,
      modules: business.modules,
      branding: business.branding,
      features: business.features,
      kitchenStations: business.kitchenStations,
    };
  }

  public static async getCurrentBusiness(scope: AuthScope) {
    const business = await BusinessModel.findById(scope.businessId);
    if (!business) {
      throw new AppError('Business profile not found', 404, 'BUSINESS_NOT_FOUND');
    }

    return BusinessService.formatBusiness(business);
  }

  public static async updateBusiness(dto: UpdateBusinessDTO, scope: AuthScope) {
    const business = await BusinessModel.findById(scope.businessId);
    if (!business) {
      throw new AppError('Business profile not found', 404, 'BUSINESS_NOT_FOUND');
    }

    const before = business.toObject();

    if (dto.name) business.name = dto.name;
    if (dto.usageType) business.usageType = dto.usageType;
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
    if (dto.branding) {
      const rawBranding = business.branding as any;
      business.branding = {
        ...(typeof rawBranding?.toObject === 'function' ? rawBranding.toObject() : rawBranding),
        ...dto.branding,
      };
    }
    if (dto.features) {
      const rawFeatures = business.features as any;
      business.features = {
        ...(typeof rawFeatures?.toObject === 'function' ? rawFeatures.toObject() : rawFeatures),
        ...dto.features,
      };
    }
    if (dto.kitchenStations && dto.kitchenStations.length > 0) {
      business.kitchenStations = dto.kitchenStations;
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

    return BusinessService.formatBusiness(business);
  }
}
