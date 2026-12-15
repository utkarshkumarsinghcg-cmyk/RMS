Map<String, dynamic> asMap(dynamic value) {
  if (value is Map<String, dynamic>) return value;
  if (value is Map) return Map<String, dynamic>.from(value);
  return <String, dynamic>{};
}

List<dynamic> asList(dynamic value) => value is List ? value : const <dynamic>[];

/// Accepts either a raw array or a `{ items, meta }` paginated envelope.
List<dynamic> listFrom(dynamic value) {
  if (value is List) return value;
  if (value is Map && value['items'] is List) return value['items'] as List;
  return const <dynamic>[];
}

String asString(dynamic value, [String fallback = '']) {
  if (value == null) return fallback;
  final text = value.toString();
  return text.isEmpty ? fallback : text;
}

int asInt(dynamic value, [int fallback = 0]) {
  if (value is int) return value;
  if (value is num) return value.toInt();
  return int.tryParse(value?.toString() ?? '') ?? fallback;
}

double asDouble(dynamic value, [double fallback = 0]) {
  if (value is num) return value.toDouble();
  return double.tryParse(value?.toString() ?? '') ?? fallback;
}

bool asBool(dynamic value, [bool fallback = false]) {
  if (value is bool) return value;
  if (value is num) return value != 0;
  if (value is String) return value == 'true';
  return fallback;
}

DateTime? asDate(dynamic value) {
  if (value == null) return null;
  return DateTime.tryParse(value.toString())?.toLocal();
}

class AppUser {
  const AppUser({required this.id, required this.email, required this.name, this.phone});

  final String id;
  final String email;
  final String name;
  final String? phone;

  factory AppUser.fromJson(Map<String, dynamic> json) => AppUser(
        id: asString(json['id'] ?? json['_id']),
        email: asString(json['email']),
        name: asString(json['name'], asString(json['email'], 'Staff')),
        phone: json['phone'] == null ? null : asString(json['phone']),
      );
}

class AuthScope {
  const AuthScope({
    required this.userId,
    required this.businessId,
    required this.branchIds,
    required this.activeBranchId,
    required this.role,
    required this.permissions,
  });

  final String userId;
  final String businessId;
  final List<String> branchIds;
  final String? activeBranchId;
  final String role;
  final List<String> permissions;

  bool can(String permission) => permissions.contains(permission);

  factory AuthScope.fromJson(Map<String, dynamic> json) => AuthScope(
        userId: asString(json['userId']),
        businessId: asString(json['businessId']),
        branchIds: asList(json['branchIds']).map((e) => e.toString()).toList(),
        activeBranchId: json['activeBranchId'] == null ? null : asString(json['activeBranchId']),
        role: asString(json['role'], 'staff'),
        permissions: asList(json['permissions']).map((e) => e.toString()).toList(),
      );
}

class KitchenStation {
  const KitchenStation({required this.id, required this.label});

  final String id;
  final String label;

  factory KitchenStation.fromJson(Map<String, dynamic> json) => KitchenStation(
        id: asString(json['id']),
        label: asString(json['label'], asString(json['id'])),
      );
}

class BusinessProfile {
  const BusinessProfile({
    required this.id,
    required this.name,
    required this.currency,
    required this.usageType,
    required this.timezone,
    required this.taxRatePercent,
    required this.serviceChargePercent,
    required this.gstin,
    required this.primaryColor,
    required this.tagline,
    required this.receiptFooter,
    required this.logoUrl,
    required this.features,
    required this.modules,
    required this.kitchenStations,
  });

  final String id;
  final String name;
  final String currency;
  final String usageType;
  final String timezone;
  final double taxRatePercent;
  final double serviceChargePercent;
  final String? gstin;
  final String primaryColor;
  final String tagline;
  final String receiptFooter;
  final String? logoUrl;
  final Map<String, bool> features;
  final Map<String, bool> modules;
  final List<KitchenStation> kitchenStations;

  bool feature(String key) => features[key] ?? true;

  bool hasModule(String key) => modules[key] ?? false;

  factory BusinessProfile.fromJson(Map<String, dynamic> json) {
    final tax = asMap(json['taxSettings']);
    final branding = asMap(json['branding']);
    final rawFeatures = asMap(json['features']);
    final rawModules = asMap(json['modules']);
    return BusinessProfile(
      id: asString(json['id'] ?? json['_id']),
      name: asString(json['name'], 'Mise'),
      currency: asString(json['currency'], 'INR'),
      usageType: asString(json['usageType'], 'dine_in'),
      timezone: asString(json['timezone'], 'Asia/Kolkata'),
      taxRatePercent: asDouble(tax['taxRatePercent'], 5),
      serviceChargePercent: asDouble(tax['serviceChargePercent'], 0),
      gstin: tax['gstin'] == null ? null : asString(tax['gstin']),
      primaryColor: asString(branding['primaryColor'], '#4f46e5'),
      tagline: asString(branding['tagline'], 'Every table, ticket, and room in place.'),
      receiptFooter: asString(branding['receiptFooter'], 'Thank you. Please visit again.'),
      logoUrl: branding['logoUrl'] == null ? null : asString(branding['logoUrl']),
      features: rawFeatures.map((key, value) => MapEntry(key.toString(), asBool(value, true))),
      modules: rawModules.map((key, value) => MapEntry(key.toString(), asBool(value))),
      kitchenStations: asList(json['kitchenStations'])
          .map((e) => KitchenStation.fromJson(asMap(e)))
          .where((station) => station.id.isNotEmpty)
          .toList(),
    );
  }
}

class Branch {
  const Branch({
    required this.id,
    required this.name,
    required this.code,
    required this.address,
  });

  final String id;
  final String name;
  final String code;
  final String address;

  factory Branch.fromJson(Map<String, dynamic> json) => Branch(
        id: asString(json['id'] ?? json['_id']),
        name: asString(json['name'], 'Branch'),
        code: asString(json['code']),
        address: asString(json['address']),
      );
}

class SessionData {
  const SessionData({
    required this.user,
    required this.scope,
    required this.business,
    required this.branches,
  });

  final AppUser user;
  final AuthScope scope;
  final BusinessProfile? business;
  final List<Branch> branches;

  factory SessionData.fromJson(Map<String, dynamic> json) => SessionData(
        user: AppUser.fromJson(asMap(json['user'])),
        scope: AuthScope.fromJson(asMap(json['scope'])),
        business: json['business'] == null ? null : BusinessProfile.fromJson(asMap(json['business'])),
        branches: asList(json['branches']).map((e) => Branch.fromJson(asMap(e))).toList(),
      );
}

class RestaurantTable {
  const RestaurantTable({
    required this.id,
    required this.number,
    required this.capacity,
    required this.floor,
    required this.status,
    this.currentOrderId,
  });

  final String id;
  final String number;
  final int capacity;
  final String floor;
  final String status;
  final String? currentOrderId;

  bool get isFree => status == 'free';
  bool get isOccupied => status == 'occupied';
  bool get needsBill => status == 'bill_requested';

  factory RestaurantTable.fromJson(Map<String, dynamic> json) => RestaurantTable(
        id: asString(json['id'] ?? json['_id']),
        number: asString(json['number'], 'T'),
        capacity: asInt(json['capacity'], 4),
        floor: asString(json['floor'], 'Main Floor'),
        status: asString(json['status'], 'free'),
        currentOrderId: json['currentOrderId'] == null ? null : asString(json['currentOrderId']),
      );
}

class ModifierOption {
  const ModifierOption({
    required this.id,
    required this.name,
    required this.priceInPaise,
    required this.isAvailable,
  });

  final String id;
  final String name;
  final int priceInPaise;
  final bool isAvailable;

  factory ModifierOption.fromJson(Map<String, dynamic> json) => ModifierOption(
        id: asString(json['id'] ?? json['_id']),
        name: asString(json['name'], 'Option'),
        priceInPaise: asInt(json['priceInPaise']),
        isAvailable: asBool(json['isAvailable'], true),
      );
}

class ModifierGroup {
  const ModifierGroup({
    required this.id,
    required this.name,
    required this.selectionType,
    required this.minSelections,
    required this.maxSelections,
    required this.options,
  });

  final String id;
  final String name;
  final String selectionType;
  final int minSelections;
  final int maxSelections;
  final List<ModifierOption> options;

  bool get isSingle => selectionType == 'single';

  factory ModifierGroup.fromJson(Map<String, dynamic> json) {
    final options = asList(json['options'])
        .map((e) => ModifierOption.fromJson(asMap(e)))
        .where((option) => option.isAvailable)
        .toList();
    return ModifierGroup(
      id: asString(json['id'] ?? json['_id']),
      name: asString(json['name'], 'Choice'),
      selectionType: asString(json['selectionType'], 'multiple'),
      minSelections: asInt(json['minSelections']),
      maxSelections: asInt(json['maxSelections'], options.isEmpty ? 1 : options.length),
      options: options,
    );
  }
}

class MenuItem {
  const MenuItem({
    required this.id,
    required this.categoryId,
    required this.categoryName,
    required this.name,
    required this.description,
    required this.priceInPaise,
    required this.taxCategory,
    required this.station,
    required this.isVeg,
    required this.prepTimeMinutes,
    required this.calories,
    required this.isPopular,
    required this.imageUrl,
    required this.modifierGroups,
  });

  final String id;
  final String categoryId;
  final String categoryName;
  final String name;
  final String description;
  final int priceInPaise;
  final String taxCategory;
  final String station;
  final bool isVeg;
  final int prepTimeMinutes;
  final int? calories;
  final bool isPopular;
  final String? imageUrl;
  final List<ModifierGroup> modifierGroups;

  bool get hasModifiers => modifierGroups.isNotEmpty;

  factory MenuItem.fromJson(Map<String, dynamic> json) => MenuItem(
        id: asString(json['id'] ?? json['_id']),
        categoryId: asString(json['categoryId']),
        categoryName: asString(json['categoryName'], 'Menu'),
        name: asString(json['name'], 'Dish'),
        description: asString(json['description']),
        priceInPaise: asInt(json['priceInPaise']),
        taxCategory: asString(json['taxCategory'], 'standard'),
        station: asString(json['station'], 'kitchen'),
        isVeg: asBool(json['isVeg'], true),
        prepTimeMinutes: asInt(json['prepTimeMinutes'], 15),
        calories: json['calories'] == null ? null : asInt(json['calories']),
        isPopular: asBool(json['isPopular']),
        imageUrl: json['imageUrl'] == null ? null : asString(json['imageUrl']),
        modifierGroups: asList(json['modifierGroups'])
            .map((e) => ModifierGroup.fromJson(asMap(e)))
            .where((group) => group.options.isNotEmpty)
            .toList(),
      );
}

class OrderLineModifier {
  const OrderLineModifier({
    required this.name,
    required this.optionName,
    required this.priceInPaise,
  });

  final String name;
  final String optionName;
  final int priceInPaise;

  factory OrderLineModifier.fromJson(Map<String, dynamic> json) => OrderLineModifier(
        name: asString(json['name']),
        optionName: asString(json['optionName'], asString(json['name'])),
        priceInPaise: asInt(json['priceInPaise']),
      );
}

class OrderItem {
  const OrderItem({
    required this.menuItemId,
    required this.name,
    required this.priceInPaise,
    required this.quantity,
    required this.modifiers,
    required this.notes,
    required this.kitchenStatus,
  });

  final String menuItemId;
  final String name;
  final int priceInPaise;
  final int quantity;
  final List<OrderLineModifier> modifiers;
  final String? notes;
  final String kitchenStatus;

  factory OrderItem.fromJson(Map<String, dynamic> json) => OrderItem(
        menuItemId: asString(json['menuItemId']),
        name: asString(json['name'] ?? json['nameSnapshot'], 'Item'),
        priceInPaise: asInt(json['priceInPaise'] ?? json['priceSnapshot']),
        quantity: asInt(json['quantity'], 1),
        modifiers: asList(json['modifiers']).map((e) => OrderLineModifier.fromJson(asMap(e))).toList(),
        notes: json['notes'] == null ? null : asString(json['notes']),
        kitchenStatus: asString(json['kitchenStatus'], 'new'),
      );
}

class OrderSummary {
  const OrderSummary({
    required this.id,
    required this.orderNumber,
    required this.orderType,
    required this.status,
    required this.tableId,
    required this.tableName,
    required this.items,
    required this.subtotal,
    required this.taxTotal,
    required this.serviceCharge,
    required this.discountTotal,
    required this.grandTotal,
    required this.notes,
    required this.createdAt,
    required this.updatedAt,
  });

  final String id;
  final String orderNumber;
  final String orderType;
  final String status;
  final String? tableId;
  final String? tableName;
  final List<OrderItem> items;
  final int subtotal;
  final int taxTotal;
  final int serviceCharge;
  final int discountTotal;
  final int grandTotal;
  final String notes;
  final DateTime? createdAt;
  final DateTime? updatedAt;

  int get itemCount => items.fold(0, (sum, item) => sum + item.quantity);

  bool get isOpen => !<String>['closed', 'cancelled'].contains(status);

  factory OrderSummary.fromJson(Map<String, dynamic> json) {
    final tableId = json['tableId'];
    return OrderSummary(
      id: asString(json['id'] ?? json['_id']),
      orderNumber: asString(json['orderNumber'], 'ORD'),
      orderType: asString(json['orderType'], 'dine_in'),
      status: asString(json['status'], 'placed'),
      tableId: tableId == null
          ? null
          : tableId is Map
              ? asString(tableId['id'] ?? tableId['_id'])
              : asString(tableId),
      tableName: json['tableName'] == null
          ? (tableId is Map ? asString(tableId['number']) : null)
          : asString(json['tableName']),
      items: asList(json['items']).map((e) => OrderItem.fromJson(asMap(e))).toList(),
      subtotal: asInt(json['subtotal']),
      taxTotal: asInt(json['taxTotal']),
      serviceCharge: asInt(json['serviceCharge']),
      discountTotal: asInt(json['discountTotal']),
      grandTotal: asInt(json['grandTotal']),
      notes: asString(json['notes']),
      createdAt: asDate(json['createdAt']),
      updatedAt: asDate(json['updatedAt']),
    );
  }
}

class PaymentRecord {
  const PaymentRecord({
    required this.id,
    required this.method,
    required this.amount,
    required this.reference,
    required this.status,
    required this.createdAt,
  });

  final String id;
  final String method;
  final int amount;
  final String? reference;
  final String status;
  final DateTime? createdAt;

  factory PaymentRecord.fromJson(Map<String, dynamic> json) => PaymentRecord(
        id: asString(json['id'] ?? json['_id']),
        method: asString(json['method'], 'cash'),
        amount: asInt(json['amount']),
        reference: json['reference'] == null ? null : asString(json['reference']),
        status: asString(json['status'], 'success'),
        createdAt: asDate(json['createdAt']),
      );
}

class InvoiceItem {
  const InvoiceItem({
    required this.name,
    required this.quantity,
    required this.lineTotal,
  });

  final String name;
  final int quantity;
  final int lineTotal;

  factory InvoiceItem.fromJson(Map<String, dynamic> json) => InvoiceItem(
        name: asString(json['nameSnapshot'] ?? json['name'], 'Item'),
        quantity: asInt(json['quantity'], 1),
        lineTotal: asInt(json['lineTotal']),
      );
}

class Invoice {
  const Invoice({
    required this.id,
    required this.orderId,
    required this.invoiceNumber,
    required this.customerName,
    required this.customerPhone,
    required this.items,
    required this.subtotal,
    required this.taxTotal,
    required this.serviceCharge,
    required this.discountTotal,
    required this.grandTotal,
    required this.paidAmount,
    required this.status,
    required this.issuedAt,
    required this.payments,
  });

  final String id;
  final String orderId;
  final String invoiceNumber;
  final String customerName;
  final String customerPhone;
  final List<InvoiceItem> items;
  final int subtotal;
  final int taxTotal;
  final int serviceCharge;
  final int discountTotal;
  final int grandTotal;
  final int paidAmount;
  final String status;
  final DateTime? issuedAt;
  final List<PaymentRecord> payments;

  int get balance => (grandTotal - paidAmount).clamp(0, grandTotal).toInt();

  bool get isPaid => status == 'paid' || balance == 0;

  factory Invoice.fromJson(Map<String, dynamic> json) => Invoice(
        id: asString(json['id'] ?? json['_id']),
        orderId: asString(json['orderId']),
        invoiceNumber: asString(json['invoiceNumber'], 'INV'),
        customerName: asString(json['customerName']),
        customerPhone: asString(json['customerPhone']),
        items: asList(json['items']).map((e) => InvoiceItem.fromJson(asMap(e))).toList(),
        subtotal: asInt(json['subtotal']),
        taxTotal: asInt(json['taxTotal']),
        serviceCharge: asInt(json['serviceCharge']),
        discountTotal: asInt(json['discountTotal']),
        grandTotal: asInt(json['grandTotal']),
        paidAmount: asInt(json['paidAmount']),
        status: asString(json['status'], 'pending'),
        issuedAt: asDate(json['issuedAt'] ?? json['createdAt']),
        payments: asList(json['payments']).map((e) => PaymentRecord.fromJson(asMap(e))).toList(),
      );
}

class KotItem {
  const KotItem({
    required this.name,
    required this.quantity,
    required this.modifiers,
    required this.notes,
  });

  final String name;
  final int quantity;
  final List<String> modifiers;
  final String? notes;

  factory KotItem.fromJson(Map<String, dynamic> json) => KotItem(
        name: asString(json['name'], 'Item'),
        quantity: asInt(json['quantity'], 1),
        modifiers: asList(json['modifiers'])
            .map((e) => asString(asMap(e)['optionName']))
            .where((e) => e.isNotEmpty)
            .toList(),
        notes: json['notes'] == null ? null : asString(json['notes']),
      );
}

class KotTicket {
  const KotTicket({
    required this.id,
    required this.orderId,
    required this.ticketNumber,
    required this.station,
    required this.tableNumber,
    required this.orderType,
    required this.items,
    required this.status,
    required this.createdAt,
  });

  final String id;
  final String orderId;
  final String ticketNumber;
  final String station;
  final String? tableNumber;
  final String orderType;
  final List<KotItem> items;
  final String status;
  final DateTime? createdAt;

  factory KotTicket.fromJson(Map<String, dynamic> json) => KotTicket(
        id: asString(json['id'] ?? json['_id']),
        orderId: asString(json['orderId']),
        ticketNumber: asString(json['ticketNumber'], 'KOT'),
        station: asString(json['station'], 'kitchen'),
        tableNumber: json['tableNumber'] == null ? null : asString(json['tableNumber']),
        orderType: asString(json['orderType'], 'dine_in'),
        items: asList(json['items']).map((e) => KotItem.fromJson(asMap(e))).toList(),
        status: asString(json['status'], 'new'),
        createdAt: asDate(json['createdAt']),
      );
}

class AttendanceRecord {
  const AttendanceRecord({
    required this.id,
    required this.branchName,
    required this.staffName,
    required this.staffRole,
    required this.photoUrl,
    required this.punchInTime,
    required this.status,
  });

  final String id;
  final String branchName;
  final String staffName;
  final String staffRole;
  final String photoUrl;
  final DateTime? punchInTime;
  final String status;

  factory AttendanceRecord.fromJson(Map<String, dynamic> json) => AttendanceRecord(
        id: asString(json['_id'] ?? json['id']),
        branchName: asString(json['branchName']),
        staffName: asString(json['staffName']),
        staffRole: asString(json['staffRole']),
        photoUrl: asString(json['photoUrl']),
        punchInTime: asDate(json['punchInTime']),
        status: asString(json['status'], 'ON_DUTY'),
      );
}
