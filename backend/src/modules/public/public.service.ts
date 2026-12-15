import { TableModel } from '../../models/Table.model';
import { BusinessModel } from '../../models/Business.model';
import { BranchModel } from '../../models/Branch.model';
import { CategoryModel } from '../../models/Category.model';
import { MenuItemModel } from '../../models/MenuItem.model';
import { MembershipModel } from '../../models/Membership.model';
import { OrderModel } from '../../models/Order.model';
import { OrderService } from '../order/order.service';
import { DefaultRolePermissions, SocketEvents, SystemRoles } from '@rms/constants';
import { AuthScope } from '@rms/types';
import { AppError } from '../../utils/errors';
import { escapeRegex } from '../../utils/regex';
import { emitToBranchRoom } from '../../realtime/socket';

const MONGO_ID_REGEX = /^[0-9a-fA-F]{24}$/;

export interface PublicCreateOrderDTO {
  customerName?: string;
  customerPhone?: string;
  notes?: string;
  idempotencyKey?: string;
  items: {
    menuItemId: string;
    quantity: number;
    modifiers?: {
      modifierGroupId?: string;
      modifierOptionId?: string;
      name?: string;
      optionName?: string;
    }[];
    notes?: string;
  }[];
}

export interface PublicServiceRequestDTO {
  type: 'water' | 'call_waiter' | 'bill' | 'cutlery' | 'clean' | 'other';
  label: string;
  note?: string;
}

export class PublicService {
  private static async resolveTableContext(tableIdentifier: string, branchIdParam?: string) {
    const cleanId = decodeURIComponent(tableIdentifier || '').trim();
    if (!cleanId) {
      throw new AppError('Table identifier is required', 400, 'INVALID_TABLE_IDENTIFIER');
    }

    let table: any = null;
    if (MONGO_ID_REGEX.test(cleanId)) {
      table = await TableModel.findById(cleanId);
    } else if (branchIdParam && MONGO_ID_REGEX.test(branchIdParam)) {
      table = await TableModel.findOne({
        branchId: branchIdParam,
        number: { $regex: new RegExp(`^${escapeRegex(cleanId)}$`, 'i') },
      });
    } else {
      const matches = await TableModel.find({
        number: { $regex: new RegExp(`^${escapeRegex(cleanId)}$`, 'i') },
      }).limit(2);
      if (matches.length > 1) {
        throw new AppError(
          'Multiple restaurants share this table code. Please scan the branch-specific QR code.',
          400,
          'AMBIGUOUS_TABLE_CODE'
        );
      }
      table = matches[0] || null;
    }

    if (!table) {
      throw new AppError('Table not found for QR menu', 404, 'TABLE_NOT_FOUND');
    }

    const [business, branch] = await Promise.all([
      BusinessModel.findById(table.businessId),
      BranchModel.findOne({ _id: table.branchId, businessId: table.businessId, isActive: true }),
    ]);

    if (!business || !branch) {
      throw new AppError('Restaurant or branch is currently unavailable', 404, 'BRANCH_NOT_FOUND');
    }

    return { table, business, branch };
  }

  public static async getPublicTableMenu(tableIdentifier: string, branchIdParam?: string) {
    const { table, business, branch } = await this.resolveTableContext(tableIdentifier, branchIdParam);

    const [categories, items] = await Promise.all([
      CategoryModel.find({
        businessId: business._id,
        isActive: { $ne: false },
      }).sort({ sortOrder: 1, name: 1 }),
      MenuItemModel.find({
        businessId: business._id,
        isAvailable: true,
      })
        .populate([{ path: 'categoryId', select: 'name sortOrder isActive' }, { path: 'modifierGroupIds' }])
        .sort({ name: 1 }),
    ]);

    const activeCategories = categories.map((c: any) => ({
      id: c._id.toString(),
      name: c.name,
      sortOrder: c.sortOrder ?? 0,
    }));

    const availableItems = items
      .filter((item: any) => item.categoryId?.isActive !== false)
      .map((item: any) => ({
        id: item._id.toString(),
        categoryId: item.categoryId?._id?.toString() || item.categoryId?.toString(),
        categoryName: item.categoryId?.name || 'Menu',
        name: item.name,
        description: item.description || '',
        priceInPaise: item.priceInPaise,
        taxCategory: item.taxCategory || 'standard',
        station: item.station || 'kitchen',
        isVeg: item.isVeg !== false,
        prepTimeMinutes: item.prepTimeMinutes ?? 15,
        calories: item.calories,
        isPopular: Boolean(item.isPopular),
        imageUrl: item.imageUrl || '',
        modifierGroups: (item.modifierGroupIds || [])
          .filter((m: any) => m && m._id && typeof m === 'object')
          .map((m: any) => ({
            id: m._id.toString(),
            name: m.name,
            selectionType: m.selectionType || 'single',
            minSelections: m.minSelections ?? 0,
            maxSelections: m.maxSelections ?? 1,
            options: (m.options || [])
              .filter((o: any) => o.isAvailable !== false)
              .map((o: any) => ({
                id: o._id?.toString(),
                name: o.name,
                priceInPaise: o.priceInPaise,
              })),
          })),
      }));

    return {
      restaurant: {
        businessId: business._id.toString(),
        name: business.name,
        usageType: business.usageType || 'dine_in',
        currency: business.currency || 'INR',
        taxSettings: {
          taxRatePercent: business.taxSettings?.taxRatePercent ?? 5,
          serviceChargePercent: business.taxSettings?.serviceChargePercent ?? 0,
        },
        branding: {
          tagline: business.branding?.tagline || '',
          logoUrl: business.branding?.logoUrl || '',
          primaryColor: business.branding?.primaryColor || '#4f46e5',
          receiptFooter: business.branding?.receiptFooter || '',
        },
        features: {
          qrOrdering: business.features?.qrOrdering !== false,
        },
      },
      branch: {
        id: branch._id.toString(),
        name: branch.name,
        code: branch.code,
        address: branch.address,
      },
      table: {
        id: table._id.toString(),
        number: table.number,
        floor: table.floor,
        capacity: table.capacity,
        status: table.status,
      },
      categories: activeCategories,
      items: availableItems,
    };
  }

  public static async placePublicTableOrder(
    tableIdentifier: string,
    branchIdParam: string | undefined,
    dto: PublicCreateOrderDTO
  ) {
    const { table, business, branch } = await this.resolveTableContext(tableIdentifier, branchIdParam);

    if (business.features?.qrOrdering === false) {
      throw new AppError(
        'QR self-ordering is disabled by this restaurant. Please call your server.',
        403,
        'QR_ORDERING_DISABLED'
      );
    }

    // Resolve an active member in this business as createdBy attribution for audit schema validity
    const actorMembership =
      (await MembershipModel.findOne({
        businessId: business._id,
        role: SystemRoles.OWNER,
        status: 'active',
      }).select('userId')) ||
      (await MembershipModel.findOne({
        businessId: business._id,
        status: 'active',
      }).select('userId'));

    if (!actorMembership?.userId) {
      throw new AppError('Restaurant ordering system is not initialized', 503, 'RESTAURANT_NOT_READY');
    }

    const syntheticScope: AuthScope = {
      userId: actorMembership.userId.toString(),
      businessId: business._id.toString(),
      branchIds: [branch._id.toString()],
      activeBranchId: branch._id.toString(),
      role: SystemRoles.OWNER,
      permissions: DefaultRolePermissions[SystemRoles.OWNER],
    };

    const guestTagParts = [
      dto.customerName ? `Guest: ${dto.customerName}` : 'QR Guest',
      dto.customerPhone ? `Tel: ${dto.customerPhone}` : null,
      dto.notes || null,
    ].filter(Boolean);

    const order = await OrderService.createOrder(
      {
        tableId: table._id.toString(),
        orderType: 'dine_in',
        items: dto.items,
        idempotencyKey: dto.idempotencyKey,
        notes: guestTagParts.join(' · '),
      },
      syntheticScope
    );

    return {
      ...order,
      currency: business.currency || 'INR',
      tableNumber: table.number,
    };
  }

  public static async getPublicOrderStatus(orderId: string, branchId: string) {
    if (!MONGO_ID_REGEX.test(orderId) || !MONGO_ID_REGEX.test(branchId)) {
      throw new AppError('Valid orderId and branchId are required', 400, 'INVALID_PARAMETERS');
    }

    const order = await OrderModel.findOne({
      _id: orderId,
      branchId,
    });

    if (!order) {
      throw new AppError('Order not found for this branch', 404, 'ORDER_NOT_FOUND');
    }

    return {
      id: order._id.toString(),
      orderNumber: order.orderNumber,
      status: order.status,
      subtotal: order.subtotal,
      taxTotal: order.taxTotal,
      serviceCharge: order.serviceCharge,
      grandTotal: order.grandTotal,
      items: (order.items || []).map((i: any) => ({
        name: i.nameSnapshot,
        quantity: i.quantity,
        priceInPaise: i.priceSnapshot,
        modifiers: i.modifiers || [],
        kitchenStatus: i.kitchenStatus,
      })),
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    };
  }

  public static async createPublicServiceRequest(
    tableIdentifier: string,
    branchIdParam: string | undefined,
    dto: PublicServiceRequestDTO
  ) {
    const { table, business, branch } = await this.resolveTableContext(tableIdentifier, branchIdParam);

    const payload = {
      id: `sr-${Date.now()}`,
      type: dto.type,
      label: dto.label,
      note: dto.note,
      tableId: table._id.toString(),
      tableNumber: table.number,
      floor: table.floor,
      createdAt: new Date().toISOString(),
    };

    emitToBranchRoom(
      business._id.toString(),
      branch._id.toString(),
      'floor',
      SocketEvents.NOTIFICATION_CREATED,
      payload
    );

    return {
      ...payload,
      status: 'sent',
    };
  }

  public static async listPublicVenues(tableCode?: string) {
    const cleanCode = tableCode?.trim();
    const tableFilter: Record<string, unknown> = cleanCode
      ? { number: { $regex: new RegExp(`^${escapeRegex(cleanCode)}$`, 'i') } }
      : {};

    const [branches, tables] = await Promise.all([
      BranchModel.find({ isActive: true }).sort({ createdAt: -1 }).limit(50).lean(),
      TableModel.find(tableFilter).sort({ number: 1 }).limit(300).lean(),
    ]);

    const businessIds = Array.from(new Set(branches.map((b: any) => b.businessId.toString())));
    const businesses = await BusinessModel.find({ _id: { $in: businessIds } }).lean();
    const bizMap = new Map(businesses.map((b: any) => [b._id.toString(), b]));

    const tablesByBranch = new Map<string, any[]>();
    for (const t of tables as any[]) {
      const bKey = t.branchId.toString();
      if (!tablesByBranch.has(bKey)) tablesByBranch.set(bKey, []);
      tablesByBranch.get(bKey)!.push({
        id: t._id.toString(),
        number: t.number,
        floor: t.floor,
        capacity: t.capacity,
      });
    }

    return branches
      .map((br: any) => {
        const biz: any = bizMap.get(br.businessId.toString());
        if (!biz || biz.features?.qrOrdering === false) return null;
        const brTables = tablesByBranch.get(br._id.toString()) || [];
        if (brTables.length === 0) return null;
        return {
          businessId: biz._id.toString(),
          businessName: biz.name,
          tagline: biz.branding?.tagline || '',
          primaryColor: biz.branding?.primaryColor || '#13251F',
          branchId: br._id.toString(),
          branchName: br.name,
          tables: brTables,
        };
      })
      .filter(Boolean);
  }
}
