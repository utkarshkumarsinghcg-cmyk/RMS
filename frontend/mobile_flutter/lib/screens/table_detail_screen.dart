import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../formatters.dart';
import '../models.dart';
import '../state/auth_state.dart';
import '../state/cart_state.dart';
import '../theme.dart';
import '../widgets/common.dart';

class TableDetailScreen extends StatefulWidget {
  const TableDetailScreen({super.key, required this.table});

  final RestaurantTable table;

  @override
  State<TableDetailScreen> createState() => _TableDetailScreenState();
}

class _TableDetailScreenState extends State<TableDetailScreen> {
  RestaurantTable? _table;
  List<OrderSummary> _orders = <OrderSummary>[];
  bool _loading = true;
  bool _updating = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _table = widget.table;
    _load();
  }

  Future<void> _load() async {
    final auth = context.read<AuthState>();
    Future<dynamic> optional(Future<dynamic> future) async {
      try {
        return await future;
      } catch (_) {
        return null;
      }
    }

    try {
      final results = await Future.wait<dynamic>(<Future<dynamic>>[
        auth.api.get('/tables/${widget.table.id}'),
        optional(auth.api.get('/orders?tableId=${widget.table.id}&limit=20')),
      ]);
      if (!mounted) return;
      setState(() {
        _table = RestaurantTable.fromJson(asMap(results[0]));
        _orders = listFrom(results[1]).map((e) => OrderSummary.fromJson(asMap(e))).toList();
        _error = null;
        _loading = false;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _error = error.toString();
        _loading = false;
      });
    }
  }

  Future<void> _updateStatus(String status) async {
    setState(() => _updating = true);
    final auth = context.read<AuthState>();
    try {
      await auth.api.patch('/tables/${widget.table.id}/status', <String, dynamic>{'status': status});
      await _load();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Table ${_table?.number ?? ''} · ${titleCase(status)}')),
      );
    } catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error.toString())));
    } finally {
      if (mounted) setState(() => _updating = false);
    }
  }

  Future<void> _openMenu() async {
    final cart = context.read<CartState>();
    final table = _table;
    if (table == null) return;
    cart.setActiveTable(table.id, table.number);
    await Navigator.of(context).pushNamed('/menu');
    if (mounted) _load();
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthState>();
    final table = _table;
    final openOrders = _orders.where((order) => order.isOpen).toList();
    final activeOrder = openOrders.isNotEmpty
        ? openOrders.first
        : (_orders.isEmpty ? null : _orders.first);

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          onPressed: () => Navigator.of(context).pop(),
          icon: const Icon(Icons.arrow_back, size: 20),
        ),
        title: Text(table == null ? 'Table' : 'Table ${table.number}'),
        actions: <Widget>[
          IconButton(
            onPressed: _loading ? null : _load,
            tooltip: 'Refresh',
            icon: const Icon(Icons.refresh, size: 20),
          ),
          const SizedBox(width: 4),
        ],
      ),
      body: SafeArea(
        top: false,
        child: _loading && table == null
            ? const LoadingList(count: 4)
            : table == null
                ? ErrorState(message: _error ?? 'This table could not be loaded.', onRetry: () => _load())
                : RefreshIndicator(
                    color: MiseColors.saffron,
                    onRefresh: _load,
                    child: ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: const EdgeInsets.fromLTRB(16, 6, 16, 110),
                      children: <Widget>[
                        _TableHero(
                          table: table,
                          busy: _updating,
                          onChangeStatus: _updateStatus,
                        ),
                        if (_error != null) ...<Widget>[
                          const SizedBox(height: 10),
                          ErrorState(message: _error!, onRetry: () => _load()),
                        ],
                        const SizedBox(height: 20),
                        SectionHeading(
                          eyebrow: 'Consumption',
                          title: 'Active order',
                          trailing: activeOrder == null
                              ? null
                              : StatusPill(
                                  label: titleCase(activeOrder.status),
                                  tone: toneForStatus(activeOrder.status),
                                  compact: true,
                                ),
                        ),
                        const SizedBox(height: 9),
                        if (activeOrder == null)
                          MiseCard(
                            child: EmptyState(
                              icon: Icons.receipt_long_outlined,
                              title: 'No active order',
                              description: 'This table is ready for a fresh guest order.',
                            ),
                          )
                        else
                          _OrderCard(
                            order: activeOrder,
                            formatMoney: auth.formatMoney,
                            onOpen: () => Navigator.of(context).pushNamed('/order', arguments: activeOrder.id),
                            onBill: () => Navigator.of(context).pushNamed('/bill', arguments: activeOrder.id),
                          ),
                        const SizedBox(height: 16),
                        MiseCard(
                          padding: const EdgeInsets.all(12),
                          color: MiseColors.bone.withOpacity(0.5),
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: <Widget>[
                              const Icon(Icons.info_outline, size: 15, color: MiseColors.muted),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  'Seating a table marks it occupied. Sending an order links the ticket to this table, and checkout moves it to bill requested.',
                                  style: TextStyle(fontSize: 10.5, height: 1.5, color: MiseColors.muted.withOpacity(0.95)),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
      ),
      bottomNavigationBar: table == null
          ? null
          : SafeArea(
              child: Container(
                padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
                decoration: const BoxDecoration(
                  color: MiseColors.paper,
                  border: Border(top: BorderSide(color: MiseColors.line)),
                ),
                child: MiseButton(
                  label: activeOrder == null ? 'Take order · browse menu' : 'Add more items',
                  icon: Icons.restaurant_menu,
                  expand: true,
                  onPressed: _openMenu,
                ),
              ),
            ),
    );
  }
}

class _TableHero extends StatelessWidget {
  const _TableHero({
    required this.table,
    required this.busy,
    required this.onChangeStatus,
  });

  final RestaurantTable table;
  final bool busy;
  final Future<void> Function(String status) onChangeStatus;

  @override
  Widget build(BuildContext context) {
    final tone = table.isFree
        ? MiseTone.sage
        : table.isOccupied
            ? MiseTone.saffron
            : MiseTone.oxblood;
    final colors = MiseToneColors.of(tone);
    return MiseCard(
      padding: EdgeInsets.zero,
      color: colors.background.withOpacity(0.38),
      borderColor: colors.border,
      child: Column(
        children: <Widget>[
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 12),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      Text(table.floor.toUpperCase(), style: MiseTheme.eyebrow),
                      const SizedBox(height: 4),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: <Widget>[
                          Flexible(
                            child: Text(
                              table.number.replaceFirst(RegExp(r'^T-?'), ''),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: MiseTheme.display(size: 54, height: 0.9, letterSpacing: -2),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Padding(
                            padding: const EdgeInsets.only(bottom: 6),
                            child: Text(
                              'TABLE',
                              style: MiseTheme.eyebrow.copyWith(fontSize: 8.5),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 5),
                      Row(
                        children: <Widget>[
                          const Icon(Icons.people_outline, size: 13, color: MiseColors.muted),
                          const SizedBox(width: 4),
                          Text(
                            '${table.capacity} seats',
                            style: const TextStyle(fontSize: 11, color: MiseColors.muted),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                StatusPill(label: titleCase(table.status), tone: tone),
              ],
            ),
          ),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.fromLTRB(12, 10, 12, 12),
            decoration: BoxDecoration(
              color: MiseColors.card.withOpacity(0.72),
              borderRadius: const BorderRadius.vertical(bottom: Radius.circular(13)),
              border: const Border(top: BorderSide(color: MiseColors.line)),
            ),
            child: Wrap(
              spacing: 7,
              runSpacing: 7,
              children: <Widget>[
                if (table.isFree)
                  MiseButton(
                    label: 'Seat guests',
                    compact: true,
                    variant: MiseButtonVariant.saffron,
                    loading: busy,
                    onPressed: () => onChangeStatus('occupied'),
                  ),
                if (table.isOccupied)
                  MiseButton(
                    label: 'Request bill',
                    compact: true,
                    variant: MiseButtonVariant.secondary,
                    loading: busy,
                    onPressed: () => onChangeStatus('bill_requested'),
                  ),
                if (!table.isFree)
                  MiseButton(
                    label: 'Clear table',
                    compact: true,
                    variant: MiseButtonVariant.ghost,
                    loading: busy,
                    onPressed: () => onChangeStatus('free'),
                  ),
                if (table.needsBill)
                  MiseButton(
                    label: 'Mark settled',
                    compact: true,
                    variant: MiseButtonVariant.primary,
                    loading: busy,
                    onPressed: () => onChangeStatus('free'),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _OrderCard extends StatelessWidget {
  const _OrderCard({
    required this.order,
    required this.formatMoney,
    required this.onOpen,
    required this.onBill,
  });

  final OrderSummary order;
  final String Function(int paise) formatMoney;
  final VoidCallback onOpen;
  final VoidCallback onBill;

  @override
  Widget build(BuildContext context) {
    return MiseCard(
      padding: EdgeInsets.zero,
      child: Column(
        children: <Widget>[
          Padding(
            padding: const EdgeInsets.fromLTRB(14, 12, 14, 10),
            child: Row(
              children: <Widget>[
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      Text(order.orderNumber, style: MiseTheme.mono(size: 12, weight: FontWeight.w600)),
                      const SizedBox(height: 2),
                      Text(
                        '${order.itemCount} item${order.itemCount == 1 ? '' : 's'} · ${relativeTime(order.createdAt)}',
                        style: const TextStyle(fontSize: 10, color: MiseColors.muted),
                      ),
                    ],
                  ),
                ),
                Text(
                  formatMoney(order.grandTotal),
                  style: MiseTheme.mono(size: 15, weight: FontWeight.w700),
                ),
              ],
            ),
          ),
          const Divider(height: 1),
          ...order.items.map(
            (item) => Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[
                  SizedBox(
                    width: 24,
                    child: Text(item.quantity.toString(), style: MiseTheme.mono(size: 11, color: MiseColors.saffron)),
                  ),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: <Widget>[
                        Text(item.name, style: const TextStyle(fontSize: 12)),
                        if (item.modifiers.isNotEmpty)
                          Text(
                            item.modifiers.map((m) => m.optionName).join(' · '),
                            style: const TextStyle(fontSize: 9.5, color: MiseColors.muted),
                          ),
                      ],
                    ),
                  ),
                  Text(
                    formatMoney(item.priceInPaise * item.quantity),
                    style: MiseTheme.mono(size: 10.5, color: MiseColors.inkSoft),
                  ),
                ],
              ),
            ),
          ),
          Container(
            padding: const EdgeInsets.fromLTRB(14, 8, 14, 12),
            decoration: const BoxDecoration(
              border: Border(top: BorderSide(color: MiseColors.line)),
            ),
            child: Row(
              children: <Widget>[
                Expanded(
                  child: MiseButton(
                    label: 'Open order',
                    compact: true,
                    variant: MiseButtonVariant.secondary,
                    onPressed: onOpen,
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: MiseButton(
                    label: 'Bill',
                    compact: true,
                    icon: Icons.receipt_outlined,
                    onPressed: onBill,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
