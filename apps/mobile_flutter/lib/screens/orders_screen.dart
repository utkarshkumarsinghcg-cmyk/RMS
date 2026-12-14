import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../formatters.dart';
import '../models.dart';
import '../state/auth_state.dart';
import '../theme.dart';
import '../widgets/common.dart';

class OrdersScreen extends StatefulWidget {
  const OrdersScreen({super.key, this.embedded = false});

  final bool embedded;

  @override
  State<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends State<OrdersScreen> {
  List<OrderSummary> _orders = <OrderSummary>[];
  bool _loading = true;
  String? _error;
  String _filter = 'All';
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _load();
    _timer = Timer.periodic(const Duration(seconds: 25), (_) => _load(silent: true));
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _load({bool silent = false}) async {
    if (!silent && !_loading) setState(() => _loading = true);
    final auth = context.read<AuthState>();
    try {
      final result = await auth.api.get('/orders?limit=100');
      if (!mounted) return;
      setState(() {
        _orders = listFrom(result).map((e) => OrderSummary.fromJson(asMap(e))).toList();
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

  List<OrderSummary> get _visible {
    switch (_filter) {
      case 'Open':
        return _orders.where((order) => order.isOpen).toList();
      case 'Served':
        return _orders.where((order) => order.status == 'served').toList();
      case 'Closed':
        return _orders.where((order) => !order.isOpen).toList();
      default:
        return _orders;
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthState>();
    final body = RefreshIndicator(
      color: MiseColors.saffron,
      onRefresh: () => _load(silent: true),
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: EdgeInsets.fromLTRB(16, widget.embedded ? 10 : 6, 16, widget.embedded ? 110 : 28),
        children: <Widget>[
          if (widget.embedded) ...<Widget>[
            Row(
              children: <Widget>[
                const MiseLogo(size: 24),
                const Spacer(),
                IconButton(
                  onPressed: () => _load(silent: true),
                  icon: const Icon(Icons.refresh, size: 20),
                  color: MiseColors.muted,
                ),
                MiseAvatar(name: auth.user?.name, size: 34),
              ],
            ),
            const SizedBox(height: 16),
          ],
          Text('SERVICE LEDGER', style: MiseTheme.eyebrow),
          const SizedBox(height: 5),
          Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: <Widget>[
              Expanded(child: Text('Orders', style: MiseTheme.display(size: 30, height: 1))),
              Text(
                '${_orders.length} loaded',
                style: const TextStyle(fontSize: 10.5, color: MiseColors.muted),
              ),
            ],
          ),
          const SizedBox(height: 12),
          SizedBox(
            height: 30,
            child: ListView(
              scrollDirection: Axis.horizontal,
              children: <String>['All', 'Open', 'Served', 'Closed'].map((filter) {
                final active = _filter == filter;
                final count = filter == 'All'
                    ? _orders.length
                    : filter == 'Open'
                        ? _orders.where((order) => order.isOpen).length
                        : filter == 'Served'
                            ? _orders.where((order) => order.status == 'served').length
                            : _orders.where((order) => !order.isOpen).length;
                return Padding(
                  padding: const EdgeInsets.only(right: 6),
                  child: ChoiceChip(
                    selected: active,
                    onSelected: (_) => setState(() => _filter = filter),
                    label: Text('$filter  $count'),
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
          const SizedBox(height: 12),
          if (_loading && _orders.isEmpty)
            const LoadingList(count: 5)
          else if (_error != null && _orders.isEmpty)
            ErrorState(message: _error!, onRetry: () => _load())
          else if (_visible.isEmpty)
            MiseCard(
              child: EmptyState(
                icon: Icons.receipt_long_outlined,
                title: 'No orders here',
                description: 'Orders placed from the floor and counter will land in this ledger.',
              ),
            )
          else
            ..._visible.map(
              (order) => Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: _OrderRow(
                  order: order,
                  formatMoney: auth.formatMoney,
                  onTap: () async {
                    await Navigator.of(context).pushNamed('/order', arguments: order.id);
                    if (mounted) _load(silent: true);
                  },
                ),
              ),
            ),
        ],
      ),
    );

    if (widget.embedded) return Scaffold(body: SafeArea(bottom: false, child: body));
    return Scaffold(
      appBar: AppBar(title: const Text('Orders')),
      body: SafeArea(top: false, child: body),
    );
  }
}

class _OrderRow extends StatelessWidget {
  const _OrderRow({required this.order, required this.formatMoney, required this.onTap});

  final OrderSummary order;
  final String Function(int paise) formatMoney;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return MiseCard(
      onTap: onTap,
      padding: const EdgeInsets.fromLTRB(13, 11, 13, 11),
      child: Row(
        children: <Widget>[
          Container(
            width: 42,
            height: 42,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: order.isOpen ? MiseColors.amberSoft : MiseColors.bone,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: MiseColors.line),
            ),
            child: Text(
              order.tableName ?? '·',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: MiseTheme.mono(size: 11, weight: FontWeight.w700),
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                Row(
                  children: <Widget>[
                    Expanded(
                      child: Text(
                        order.orderNumber,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600),
                      ),
                    ),
                    StatusPill(
                      label: titleCase(order.status),
                      tone: toneForStatus(order.status),
                      compact: true,
                    ),
                  ],
                ),
                const SizedBox(height: 3),
                Row(
                  children: <Widget>[
                    Text(
                      '${order.itemCount} item${order.itemCount == 1 ? '' : 's'}',
                      style: const TextStyle(fontSize: 10, color: MiseColors.muted),
                    ),
                    const SizedBox(width: 6),
                    const Text('·', style: TextStyle(fontSize: 10, color: MiseColors.muted)),
                    const SizedBox(width: 6),
                    Text(
                      relativeTime(order.createdAt),
                      style: const TextStyle(fontSize: 10, color: MiseColors.muted),
                    ),
                    const Spacer(),
                    Text(
                      formatMoney(order.grandTotal),
                      style: MiseTheme.mono(size: 12, weight: FontWeight.w700),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(width: 4),
          const Icon(Icons.chevron_right, size: 17, color: MiseColors.muted),
        ],
      ),
    );
  }
}
