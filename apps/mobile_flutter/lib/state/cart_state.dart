import 'package:flutter/foundation.dart';

class SelectedModifier {
  const SelectedModifier({
    required this.groupId,
    required this.groupName,
    required this.optionName,
    required this.priceInPaise,
  });

  final String groupId;
  final String groupName;
  final String optionName;
  final int priceInPaise;
}

class CartLine {
  CartLine({
    required this.id,
    required this.menuItemId,
    required this.name,
    required this.basePriceInPaise,
    required this.unitPriceInPaise,
    required this.quantity,
    required this.modifiers,
    this.notes,
  });

  final String id;
  final String menuItemId;
  final String name;
  final int basePriceInPaise;
  final int unitPriceInPaise;
  int quantity;
  final List<SelectedModifier> modifiers;
  final String? notes;

  int get lineTotal => unitPriceInPaise * quantity;

  String get modifierSummary => modifiers.map((m) => m.optionName).join(' · ');
}

/// The waiter's draft order, tied to one table at a time.
class CartState extends ChangeNotifier {
  String? _activeTableId;
  String? _activeTableNumber;
  final List<CartLine> _lines = <CartLine>[];

  String? get activeTableId => _activeTableId;
  String? get activeTableNumber => _activeTableNumber;
  List<CartLine> get lines => List<CartLine>.unmodifiable(_lines);
  int get itemCount => _lines.fold(0, (sum, line) => sum + line.quantity);
  int get subtotalInPaise => _lines.fold(0, (sum, line) => sum + line.lineTotal);
  bool get isEmpty => _lines.isEmpty;

  void setActiveTable(String? tableId, String? tableNumber) {
    if (_activeTableId != null && tableId != null && _activeTableId != tableId) {
      _lines.clear();
    }
    _activeTableId = tableId;
    _activeTableNumber = tableNumber;
    notifyListeners();
  }

  void addItem({
    required String menuItemId,
    required String name,
    required int basePriceInPaise,
    required int quantity,
    required List<SelectedModifier> modifiers,
    String? notes,
  }) {
    final modifierSum = modifiers.fold(0, (sum, modifier) => sum + modifier.priceInPaise);
    final unitPrice = basePriceInPaise + modifierSum;
    final signature =
        '$menuItemId|${modifiers.map((m) => '${m.groupId}:${m.optionName}').join(',')}|${notes ?? ''}';

    for (final line in _lines) {
      final existingSignature =
          '${line.menuItemId}|${line.modifiers.map((m) => '${m.groupId}:${m.optionName}').join(',')}|${line.notes ?? ''}';
      if (existingSignature == signature) {
        line.quantity += quantity;
        notifyListeners();
        return;
      }
    }

    _lines.add(
      CartLine(
        id: '$menuItemId-${DateTime.now().microsecondsSinceEpoch}',
        menuItemId: menuItemId,
        name: name,
        basePriceInPaise: basePriceInPaise,
        unitPriceInPaise: unitPrice,
        quantity: quantity,
        modifiers: List<SelectedModifier>.unmodifiable(modifiers),
        notes: notes,
      ),
    );
    notifyListeners();
  }

  void updateQuantity(String lineId, int delta) {
    for (final line in _lines) {
      if (line.id != lineId) continue;
      line.quantity += delta;
    }
    _lines.removeWhere((line) => line.quantity <= 0);
    notifyListeners();
  }

  void removeItem(String lineId) {
    _lines.removeWhere((line) => line.id == lineId);
    notifyListeners();
  }

  void clear() {
    _lines.clear();
    notifyListeners();
  }

  void finishOrder() {
    _lines.clear();
    _activeTableId = null;
    _activeTableNumber = null;
    notifyListeners();
  }
}
