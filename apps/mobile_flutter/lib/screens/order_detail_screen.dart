import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../formatters.dart';
import '../models.dart';
import '../state/auth_state.dart';
import '../theme.dart';
import '../widgets/common.dart';

class OrderDetailScreen extends StatefulWidget {
  const OrderDetailScreen({super.key, required this.orderId});

  final String orderId;

  @override
  State<OrderDetailScreen> createState() => _OrderDetailScreenState();
}

class _OrderDetailScreenState extends State<OrderDetailScreen> {
  OrderSummary? _order;
  bool _loading = true;
  String? _error;
  String? _busyAction;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final auth = context.read<AuthState>();
    try {
      final result = await auth.api.get('/orders/${widget.orderId}');
      if (!mounted) return;
      setState(() {
        _order = OrderSummary.fromJson(asMap(result));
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

  Future<bool> _run(String action, Future<void> Function(AuthState auth) task) async {
    setState(() => _busyAction = action);
    final auth = context.read<AuthState>();
    try {
      await task(auth);
      await _load();
      if (!mounted) return true;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('$action done')),
      );
      return true;
    } catch (error) {
      if (!mounted) return false;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error.toString())));
      return false;
    } finally {
      if (mounted) setState(() => _busyAction = null);
    }
  }

  Future<void> _markServed() async {
    await _run('Mark served', (auth) async {
      await auth.api.patch('/orders/${widget.orderId}/status', <String, dynamic>{'status': 'served'});
    });
  }

  Future<void> _requestBill() async {
    final order = _order;
    if (order?.tableId == null) return;
    await _run('Request bill', (auth) async {
      await auth.api.patch('/tables/${order!.tableId}/status', <String, dynamic>{'status': 'bill_requested'});
    });
  }

  Future<void> _checkout() async {
    final ok = await _run('Checkout', (auth) async {
      await auth.api.post('/orders/${widget.orderId}/checkout', <String, dynamic>{});
    });
    if (!ok || !mounted) return;
    await Navigator.of(context).pushNamed('/bill', arguments: widget.orderId);
    if (mounted) _load();
  }

  Future<void> _cancel() async {
    final controller = TextEditingController();
    final reason = await showDialog<String>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        backgroundColor: MiseColors.card,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: Text('Cancel this order?', style: MiseTheme.display(size: 22)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            const Text(
              'Cancelling releases the order. Add a short reason for the audit trail.',
              style: TextStyle(fontSize: 12, height: 1.5, color: MiseColors.muted),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: controller,
              autofocus: true,
              decoration: const InputDecoration(hintText: 'Guest left, wrong item…'),
            ),
          ],
        ),
        actions: <Widget>[
          TextButton(onPressed: () => Navigator.of(dialogContext).pop(), child: const Text('Keep order')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: MiseColors.oxblood),
            onPressed: () => Navigator.of(dialogContext).pop(controller.text.trim()),
            child: const Text('Cancel order'),
          ),
        ],
      ),
    );
    controller.dispose();
    if (reason == null) return;
    await _run('Cancel order', (auth) async {
      await auth.api.patch('/orders/${widget.orderId}/status', <String, dynamic>{
        'status': 'cancelled',
        'reason': reason.isEmpty ? 'Cancelled from staff app' : reason,
      });
    });
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthState>();
    final order = _order;
    final canUpdate = auth.can('orders.update');
    final canCancel = auth.can('orders.cancel');
    final canCheckout = auth.can('invoice.create');

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          onPressed: () => Navigator.of(context).pop(),
          icon: const Icon(Icons.arrow_back, size: 20),
        ),
        title: Text(order?.orderNumber ?? 'Order'),
        actions: <Widget>[
          IconButton(onPressed: _load, icon: const Icon(Icons.refresh, size: 20)),
          const SizedBox(width: 4),
        ],
      ),
      body: SafeArea(
        top: false,
        child: _loading && order == null
            ? const LoadingList(count: 4)
            : order == null
                ? ErrorState(message: _error ?? 'Order not found', onRetry: () => _load())
                : RefreshIndicator(
                    color: MiseColors.saffron,
                    onRefresh: _load,
                    child: ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: const EdgeInsets.fromLTRB(16, 6, 16, 28),
                      children: <Widget>[
                        MiseCard(
                          padding: EdgeInsets.zero,
                          child: Column(
                            children: <Widget>[
                              Padding(
                                padding: const EdgeInsets.fromLTRB(15, 14, 15, 12),
                                child: Row(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: <Widget>[
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: <Widget>[
                                          Text(
                                            order.tableName == null ? 'Takeaway / counter' : 'Table ${order.tableName}',
                                            style: MiseTheme.display(size: 25),
                                          ),
                                          const SizedBox(height: 3),
                                          Text(
                                            '${titleCase(order.orderType)} · opened ${relativeTime(order.createdAt)}',
                                            style: const TextStyle(fontSize: 10.5, color: MiseColors.muted),
                                          ),
                                        ],
                                      ),
                                    ),
                                    StatusPill(label: titleCase(order.status), tone: toneForStatus(order.status)),
                                  ],
                                ),
                              ),
                              const Divider(height: 1),
                              Padding(
                                padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 10),
                                child: Row(
                                  children: <Widget>[
                                    Expanded(
                                      child: KpiTile(
                                        label: 'Items',
                                        value: '${order.itemCount}',
                                        sub: '${order.items.length} lines',
                                      ),
                                    ),
                                    Expanded(
                                      child: KpiTile(
                                        label: 'Total',
                                        value: auth.formatMoney(order.grandTotal),
                                        sub: 'Incl. taxes',
                                      ),
                                    ),
                                    Expanded(
                                      child: KpiTile(
                                        label: 'Updated',
                                        value: formatTime(order.updatedAt),
                                        sub: formatShortDate(order.updatedAt),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 18),
                        const SectionHeading(eyebrow: 'Ticket', title: 'Items'),
                        const SizedBox(height: 8),
                        MiseCard(
                          padding: EdgeInsets.zero,
                          child: Column(
                            children: <Widget>[
                              ...order.items.asMap().entries.map((entry) {
                                final item = entry.value;
                                return Container(
                                  padding: const EdgeInsets.fromLTRB(14, 10, 14, 10),
                                  decoration: BoxDecoration(
                                    border: entry.key == order.items.length - 1
                                        ? null
                                        : const Border(bottom: BorderSide(color: MiseColors.line)),
                                  ),
                                  child: Row(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: <Widget>[
                                      SizedBox(
                                        width: 26,
                                        child: Text(
                                          '${item.quantity}×',
                                          style: MiseTheme.mono(size: 11.5, color: MiseColors.saffron, weight: FontWeight.w700),
                                        ),
                                      ),
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: <Widget>[
                                            Text(item.name, style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w500)),
                                            if (item.modifiers.isNotEmpty)
                                              Text(
                                                item.modifiers.map((m) => m.optionName).join(' · '),
                                                style: const TextStyle(fontSize: 9.5, color: MiseColors.muted),
                                              ),
                                            if (item.notes != null)
                                              Text(
                                                '“${item.notes}”',
                                                style: const TextStyle(fontSize: 9.5, fontStyle: FontStyle.italic, color: MiseColors.muted),
                                              ),
                                            const SizedBox(height: 3),
                                            StatusPill(
                                              label: titleCase(item.kitchenStatus),
                                              tone: toneForStatus(item.kitchenStatus),
                                              compact: true,
                                            ),
                                          ],
                                        ),
                                      ),
                                      Column(
                                        crossAxisAlignment: CrossAxisAlignment.end,
                                        children: <Widget>[
                                          Text(
                                            auth.formatMoney(item.priceInPaise * item.quantity),
                                            style: MiseTheme.mono(size: 11.5, weight: FontWeight.w600),
                                          ),
                                        ],
                                      ),
                                    ],
                                  ),
                                );
                              }),
                            ],
                          ),
                        ),
                        const SizedBox(height: 16),
                        MiseCard(
                          color: MiseColors.bone.withOpacity(0.45),
                          child: Column(
                            children: <Widget>[
                              _Line(label: 'Subtotal', value: auth.formatMoney(order.subtotal)),
                              const SizedBox(height: 5),
                              _Line(label: 'Tax', value: auth.formatMoney(order.taxTotal)),
                              if (order.serviceCharge > 0) ...<Widget>[
                                const SizedBox(height: 5),
                                _Line(label: 'Service charge', value: auth.formatMoney(order.serviceCharge)),
                              ],
                              if (order.discountTotal > 0) ...<Widget>[
                                const SizedBox(height: 5),
                                _Line(label: 'Discount', value: '−${auth.formatMoney(order.discountTotal)}'),
                              ],
                              const Padding(
                                padding: EdgeInsets.symmetric(vertical: 8),
                                child: Divider(height: 1),
                              ),
                              _Line(label: 'Grand total', value: auth.formatMoney(order.grandTotal), strong: true),
                            ],
                          ),
                        ),
                        if (order.notes.isNotEmpty) ...<Widget>[
                          const SizedBox(height: 12),
                          MiseCard(
                            padding: const EdgeInsets.all(12),
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: <Widget>[
                                const Icon(Icons.sticky_note_2_outlined, size: 15, color: MiseColors.muted),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Text(
                                    order.notes,
                                    style: const TextStyle(fontSize: 11.5, height: 1.5, color: MiseColors.inkSoft),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                        const SizedBox(height: 16),
                        Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children: <Widget>[
                            if (canUpdate && order.status == 'ready')
                              MiseButton(
                                label: 'Mark served',
                                icon: Icons.check,
                                compact: true,
                                loading: _busyAction == 'Mark served',
                                onPressed: _markServed,
                              ),
                            if (order.tableId != null && order.isOpen)
                              MiseButton(
                                label: 'Request bill',
                                icon: Icons.receipt_outlined,
                                variant: MiseButtonVariant.secondary,
                                compact: true,
                                loading: _busyAction == 'Request bill',
                                onPressed: _requestBill,
                              ),
                            if (canCheckout && order.isOpen)
                              MiseButton(
                                label: 'Checkout to bill',
                                icon: Icons.point_of_sale_outlined,
                                compact: true,
                                loading: _busyAction == 'Checkout',
                                onPressed: _checkout,
                              ),
                            if (canCancel && order.isOpen)
                              MiseButton(
                                label: 'Cancel order',
                                variant: MiseButtonVariant.ghost,
                                compact: true,
                                loading: _busyAction == 'Cancel order',
                                onPressed: _cancel,
                              ),
                          ],
                        ),
                        if (_error != null) ...<Widget>[
                          const SizedBox(height: 10),
                          ErrorState(message: _error!, onRetry: () => _load()),
                        ],
                      ],
                    ),
                  ),
      ),
    );
  }
}

class _Line extends StatelessWidget {
  const _Line({required this.label, required this.value, this.strong = false});

  final String label;
  final String value;
  final bool strong;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: <Widget>[
        Expanded(
          child: Text(
            label,
            style: TextStyle(
              fontSize: strong ? 12.5 : 11.5,
              fontWeight: strong ? FontWeight.w700 : FontWeight.w500,
              color: strong ? MiseColors.ink : MiseColors.muted,
            ),
          ),
        ),
        Text(
          value,
          style: strong
              ? MiseTheme.mono(size: 14, weight: FontWeight.w700)
              : MiseTheme.mono(size: 11.5, color: MiseColors.inkSoft),
        ),
      ],
    );
  }
}
