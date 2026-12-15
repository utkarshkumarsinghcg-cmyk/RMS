import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../formatters.dart';
import '../models.dart';
import '../state/auth_state.dart';
import '../state/cart_state.dart';
import '../theme.dart';
import '../widgets/common.dart';

class MenuScreen extends StatefulWidget {
  const MenuScreen({super.key});

  @override
  State<MenuScreen> createState() => _MenuScreenState();
}

class _MenuScreenState extends State<MenuScreen> {
  final TextEditingController _search = TextEditingController();
  List<MenuItem> _items = <MenuItem>[];
  bool _loading = true;
  String? _error;
  String _category = 'All';
  String _query = '';

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final auth = context.read<AuthState>();
    if (!_loading) setState(() => _loading = true);
    try {
      final result = await auth.api.get('/menu/ordering');
      if (!mounted) return;
      setState(() {
        _items = listFrom(result).map((e) => MenuItem.fromJson(asMap(e))).toList();
        _loading = false;
        _error = null;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _error = error.toString();
        _loading = false;
      });
    }
  }

  List<MenuItem> get _visible {
    final query = _query.trim().toLowerCase();
    return _items.where((item) {
      if (_category != 'All' && item.categoryName != _category) return false;
      if (query.isEmpty) return true;
      return item.name.toLowerCase().contains(query) ||
          item.description.toLowerCase().contains(query) ||
          item.categoryName.toLowerCase().contains(query);
    }).toList();
  }

  Map<String, List<MenuItem>> get _grouped {
    final map = <String, List<MenuItem>>{};
    for (final item in _visible) {
      map.putIfAbsent(item.categoryName, () => <MenuItem>[]).add(item);
    }
    return map;
  }

  Future<void> _addItem(MenuItem item) async {
    final cart = context.read<CartState>();
    if (!item.hasModifiers) {
      cart.addItem(
        menuItemId: item.id,
        name: item.name,
        basePriceInPaise: item.priceInPaise,
        quantity: 1,
        modifiers: const <SelectedModifier>[],
      );
      _toast('${item.name} added');
      return;
    }

    final result = await showModalBottomSheet<_ModifierResult>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: MiseColors.card,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (_) => _ModifierSheet(item: item),
    );

    if (result == null) return;
    cart.addItem(
      menuItemId: item.id,
      name: item.name,
      basePriceInPaise: item.priceInPaise,
      quantity: result.quantity,
      modifiers: result.modifiers,
      notes: result.notes,
    );
    _toast('${result.quantity} × ${item.name} added');
  }

  void _toast(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(message), duration: const Duration(milliseconds: 1400)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthState>();
    final cart = context.watch<CartState>();
    final categories = <String>['All', ..._items.map((item) => item.categoryName).toSet()];

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          onPressed: () => Navigator.of(context).pop(),
          icon: const Icon(Icons.arrow_back, size: 20),
        ),
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            const Text('Menu', style: TextStyle(fontSize: 19)),
            Text(
              cart.activeTableNumber == null ? 'Choose a table first' : 'Table ${cart.activeTableNumber}',
              style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w500, color: MiseColors.muted),
            ),
          ],
        ),
        actions: <Widget>[
          IconButton(
            onPressed: _loading ? null : _load,
            icon: const Icon(Icons.refresh, size: 20),
            tooltip: 'Refresh menu',
          ),
          const SizedBox(width: 4),
        ],
      ),
      body: SafeArea(
        top: false,
        child: Column(
          children: <Widget>[
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 6, 16, 8),
              child: TextField(
                controller: _search,
                onChanged: (value) => setState(() => _query = value),
                decoration: InputDecoration(
                  hintText: 'Search dishes, drinks, categories',
                  prefixIcon: const Icon(Icons.search, size: 19),
                  suffixIcon: _query.isEmpty
                      ? null
                      : IconButton(
                          onPressed: () {
                            _search.clear();
                            setState(() => _query = '');
                          },
                          icon: const Icon(Icons.close, size: 17),
                        ),
                ),
              ),
            ),
            SizedBox(
              height: 30,
              child: ListView(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.symmetric(horizontal: 16),
                children: categories.map((category) {
                  final active = _category == category;
                  return Padding(
                    padding: const EdgeInsets.only(right: 6),
                    child: ChoiceChip(
                      selected: active,
                      onSelected: (_) => setState(() => _category = category),
                      label: Text(category),
                      labelStyle: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                        color: active ? MiseColors.paper : MiseColors.inkSoft,
                      ),
                      selectedColor: MiseColors.ink,
                      backgroundColor: MiseColors.card,
                      side: const BorderSide(color: MiseColors.line),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(99)),
                      visualDensity: VisualDensity.compact,
                    ),
                  );
                }).toList(),
              ),
            ),
            Expanded(
              child: _loading && _items.isEmpty
                  ? const LoadingList(count: 6, height: 84)
                  : _error != null && _items.isEmpty
                      ? ErrorState(message: _error!, onRetry: () => _load())
                      : _visible.isEmpty
                          ? const EmptyState(
                              icon: Icons.restaurant_menu,
                              title: 'Nothing matches',
                              description: 'Try another category or search term.',
                            )
                          : RefreshIndicator(
                              color: MiseColors.saffron,
                              onRefresh: _load,
                              child: ListView(
                                physics: const AlwaysScrollableScrollPhysics(),
                                padding: const EdgeInsets.fromLTRB(16, 10, 16, 24),
                                children: <Widget>[
                                  ..._grouped.entries.expand((entry) => <Widget>[
                                        Padding(
                                          padding: const EdgeInsets.only(top: 6, bottom: 8),
                                          child: SectionHeading(
                                            title: entry.key,
                                            trailing: Text(
                                              '${entry.value.length}',
                                              style: const TextStyle(fontSize: 10, color: MiseColors.muted),
                                            ),
                                          ),
                                        ),
                                        ...entry.value.map(
                                          (item) => Padding(
                                            padding: const EdgeInsets.only(bottom: 8),
                                            child: _MenuTile(
                                              item: item,
                                              formatMoney: auth.formatMoney,
                                              onAdd: () => _addItem(item),
                                            ),
                                          ),
                                        ),
                                      ]),
                                ],
                              ),
                            ),
            ),
            if (cart.itemCount > 0)
              SafeArea(
                top: false,
                child: Container(
                  padding: const EdgeInsets.fromLTRB(14, 10, 14, 10),
                  decoration: const BoxDecoration(
                    color: MiseColors.card,
                    border: Border(top: BorderSide(color: MiseColors.line)),
                  ),
                  child: Row(
                    children: <Widget>[
                      Container(
                        width: 38,
                        height: 38,
                        alignment: Alignment.center,
                        decoration: const BoxDecoration(color: MiseColors.bottle, shape: BoxShape.circle),
                        child: Text(
                          '${cart.itemCount}',
                          style: MiseTheme.mono(size: 12, color: MiseColors.paper, weight: FontWeight.w700),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: <Widget>[
                            Text(auth.formatMoney(cart.subtotalInPaise), style: MiseTheme.mono(size: 14, weight: FontWeight.w700)),
                            const Text(
                              'Before taxes · one table',
                              style: TextStyle(fontSize: 9.5, color: MiseColors.muted),
                            ),
                          ],
                        ),
                      ),
                      MiseButton(
                        label: 'Review order',
                        compact: true,
                        onPressed: () => Navigator.of(context).pushNamed('/cart'),
                      ),
                    ],
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _MenuTile extends StatelessWidget {
  const _MenuTile({required this.item, required this.formatMoney, required this.onAdd});

  final MenuItem item;
  final String Function(int paise) formatMoney;
  final VoidCallback onAdd;

  @override
  Widget build(BuildContext context) {
    return MiseCard(
      padding: const EdgeInsets.fromLTRB(12, 11, 10, 11),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    Padding(
                      padding: const EdgeInsets.only(top: 3),
                      child: VegMark(isVeg: item.isVeg),
                    ),
                    const SizedBox(width: 6),
                    Expanded(
                      child: Text(
                        item.name,
                        style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, height: 1.25),
                      ),
                    ),
                    if (item.isPopular) ...<Widget>[
                      const SizedBox(width: 6),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 2),
                        decoration: BoxDecoration(
                          color: MiseColors.saffronSoft,
                          borderRadius: BorderRadius.circular(99),
                        ),
                        child: const Text(
                          'POPULAR',
                          style: TextStyle(fontSize: 7, fontWeight: FontWeight.w800, letterSpacing: 0.5, color: Color(0xFF6B4710)),
                        ),
                      ),
                    ],
                  ],
                ),
                if (item.description.isNotEmpty) ...<Widget>[
                  const SizedBox(height: 3),
                  Text(
                    item.description,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 10.5, height: 1.4, color: MiseColors.muted),
                  ),
                ],
                const SizedBox(height: 6),
                Row(
                  children: <Widget>[
                    Text(
                      formatMoney(item.priceInPaise),
                      style: MiseTheme.mono(size: 12.5, weight: FontWeight.w700),
                    ),
                    if (item.prepTimeMinutes > 0) ...<Widget>[
                      const SizedBox(width: 10),
                      const Icon(Icons.schedule, size: 11, color: MiseColors.muted),
                      const SizedBox(width: 3),
                      Text(
                        '${item.prepTimeMinutes} min',
                        style: const TextStyle(fontSize: 9.5, color: MiseColors.muted),
                      ),
                    ],
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Padding(
            padding: const EdgeInsets.only(top: 2),
            child: Material(
              color: MiseColors.bone,
              borderRadius: BorderRadius.circular(9),
              child: InkWell(
                onTap: onAdd,
                borderRadius: BorderRadius.circular(9),
                child: Container(
                  width: 36,
                  height: 36,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    border: Border.all(color: MiseColors.line),
                    borderRadius: BorderRadius.circular(9),
                  ),
                  child: const Icon(Icons.add, size: 18),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ModifierResult {
  const _ModifierResult({required this.modifiers, required this.quantity, this.notes});

  final List<SelectedModifier> modifiers;
  final int quantity;
  final String? notes;
}

class _ModifierSheet extends StatefulWidget {
  const _ModifierSheet({required this.item});

  final MenuItem item;

  @override
  State<_ModifierSheet> createState() => _ModifierSheetState();
}

class _ModifierSheetState extends State<_ModifierSheet> {
  final Map<String, Set<String>> _selected = <String, Set<String>>{};
  final TextEditingController _notes = TextEditingController();
  int _quantity = 1;
  String? _error;

  @override
  void dispose() {
    _notes.dispose();
    super.dispose();
  }

  void _toggle(ModifierGroup group, ModifierOption option) {
    final current = _selected.putIfAbsent(group.id, () => <String>{});
    setState(() {
      _error = null;
      if (group.isSingle) {
        current
          ..clear()
          ..add(option.id);
        return;
      }
      if (current.contains(option.id)) {
        current.remove(option.id);
      } else if (current.length < group.maxSelections) {
        current.add(option.id);
      }
    });
  }

  int get _modifierTotal {
    var total = 0;
    for (final group in widget.item.modifierGroups) {
      final chosen = _selected[group.id] ?? <String>{};
      for (final option in group.options) {
        if (chosen.contains(option.id)) total += option.priceInPaise;
      }
    }
    return total;
  }

  void _submit() {
    final modifiers = <SelectedModifier>[];
    for (final group in widget.item.modifierGroups) {
      final chosen = _selected[group.id] ?? <String>{};
      if (chosen.length < group.minSelections) {
        setState(() => _error = 'Choose ${group.minSelections} for ${group.name}.');
        return;
      }
      for (final option in group.options) {
        if (!chosen.contains(option.id)) continue;
        modifiers.add(
          SelectedModifier(
            groupId: group.id,
            groupName: group.name,
            optionName: option.name,
            priceInPaise: option.priceInPaise,
          ),
        );
      }
    }
    Navigator.of(context).pop(
      _ModifierResult(
        modifiers: modifiers,
        quantity: _quantity,
        notes: _notes.text.trim().isEmpty ? null : _notes.text.trim(),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final item = widget.item;
    final unit = item.priceInPaise + _modifierTotal;
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: DraggableScrollableSheet(
        expand: false,
        initialChildSize: 0.72,
        minChildSize: 0.4,
        maxChildSize: 0.95,
        builder: (context, controller) => Column(
          children: <Widget>[
            Container(
              width: 38,
              height: 4,
              margin: const EdgeInsets.only(top: 9, bottom: 6),
              decoration: BoxDecoration(
                color: MiseColors.lineStrong,
                borderRadius: BorderRadius.circular(99),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(18, 4, 12, 10),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: <Widget>[
                        Text(item.name, style: MiseTheme.display(size: 23)),
                        const SizedBox(height: 2),
                        Text(
                          'Customise your dish · ${item.categoryName}',
                          style: const TextStyle(fontSize: 10.5, color: MiseColors.muted),
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    onPressed: () => Navigator.of(context).pop(),
                    icon: const Icon(Icons.close, size: 19),
                  ),
                ],
              ),
            ),
            const Divider(height: 1),
            Expanded(
              child: ListView(
                controller: controller,
                padding: const EdgeInsets.fromLTRB(18, 14, 18, 20),
                children: <Widget>[
                  ...item.modifierGroups.map((group) {
                    final chosen = _selected[group.id] ?? <String>{};
                    return Padding(
                      padding: const EdgeInsets.only(bottom: 18),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: <Widget>[
                          Row(
                            children: <Widget>[
                              Expanded(child: Text(group.name, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700))),
                              Text(
                                group.isSingle
                                    ? 'CHOOSE ONE'
                                    : 'UP TO ${group.maxSelections}',
                                style: MiseTheme.eyebrow.copyWith(fontSize: 8.5),
                              ),
                            ],
                          ),
                          if (group.minSelections > 0)
                            Padding(
                              padding: const EdgeInsets.only(top: 1),
                              child: Text(
                                'Required · choose ${group.minSelections}',
                                style: const TextStyle(fontSize: 9.5, color: MiseColors.oxblood),
                              ),
                            ),
                          const SizedBox(height: 7),
                          ...group.options.map((option) {
                            final active = chosen.contains(option.id);
                            return Padding(
                              padding: const EdgeInsets.only(bottom: 6),
                              child: InkWell(
                                onTap: () => _toggle(group, option),
                                borderRadius: BorderRadius.circular(10),
                                child: Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 10),
                                  decoration: BoxDecoration(
                                    color: active ? MiseColors.bone : MiseColors.card,
                                    borderRadius: BorderRadius.circular(10),
                                    border: Border.all(
                                      color: active ? MiseColors.ink : MiseColors.line,
                                      width: active ? 1.2 : 1,
                                    ),
                                  ),
                                  child: Row(
                                    children: <Widget>[
                                      Container(
                                        width: 16,
                                        height: 16,
                                        alignment: Alignment.center,
                                        decoration: BoxDecoration(
                                          shape: group.isSingle ? BoxShape.circle : BoxShape.rectangle,
                                          borderRadius: group.isSingle ? null : BorderRadius.circular(4),
                                          border: Border.all(
                                            color: active ? MiseColors.bottle : MiseColors.lineStrong,
                                          ),
                                          color: active ? MiseColors.bottle : Colors.transparent,
                                        ),
                                        child: active
                                            ? const Icon(Icons.check, size: 11, color: MiseColors.paper)
                                            : null,
                                      ),
                                      const SizedBox(width: 9),
                                      Expanded(
                                        child: Text(
                                          option.name,
                                          style: const TextStyle(fontSize: 12),
                                        ),
                                      ),
                                      if (option.priceInPaise > 0)
                                        Text(
                                          '+${formatPaise(option.priceInPaise)}',
                                          style: MiseTheme.mono(size: 10.5, color: MiseColors.muted),
                                        ),
                                    ],
                                  ),
                                ),
                              ),
                            );
                          }),
                        ],
                      ),
                    );
                  }),
                  TextField(
                    controller: _notes,
                    maxLength: 200,
                    maxLines: 2,
                    decoration: const InputDecoration(
                      labelText: 'Special instructions',
                      hintText: 'Less spice, no onion, extra napkins…',
                      counterText: '',
                    ),
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: <Widget>[
                      const Text('Quantity', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600)),
                      const Spacer(),
                      _QtyButton(
                        icon: Icons.remove,
                        onTap: () => setState(() => _quantity = (_quantity - 1).clamp(1, 50).toInt()),
                      ),
                      SizedBox(
                        width: 34,
                        child: Text(
                          '$_quantity',
                          textAlign: TextAlign.center,
                          style: MiseTheme.mono(size: 14, weight: FontWeight.w700),
                        ),
                      ),
                      _QtyButton(
                        icon: Icons.add,
                        onTap: () => setState(() => _quantity = (_quantity + 1).clamp(1, 50).toInt()),
                      ),
                    ],
                  ),
                  if (_error != null) ...<Widget>[
                    const SizedBox(height: 12),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(9),
                      decoration: BoxDecoration(
                        color: MiseColors.redSoft,
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        _error!,
                        style: const TextStyle(fontSize: 11, color: Color(0xFF6E2427)),
                      ),
                    ),
                  ],
                ],
              ),
            ),
            SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(18, 8, 18, 12),
                child: MiseButton(
                  label: 'Add ${formatPaise(unit * _quantity)}',
                  expand: true,
                  onPressed: _submit,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _QtyButton extends StatelessWidget {
  const _QtyButton({required this.icon, required this.onTap});

  final IconData icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(99),
      child: Container(
        width: 30,
        height: 30,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          border: Border.all(color: MiseColors.line),
          borderRadius: BorderRadius.circular(99),
          color: MiseColors.card,
        ),
        child: Icon(icon, size: 15),
      ),
    );
  }
}
