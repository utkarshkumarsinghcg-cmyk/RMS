import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../models.dart';
import '../state/auth_state.dart';
import '../state/cart_state.dart';
import '../theme.dart';
import '../widgets/common.dart';

class CartScreen extends StatefulWidget {
  const CartScreen({super.key});

  @override
  State<CartScreen> createState() => _CartScreenState();
}

class _CartScreenState extends State<CartScreen> {
  final TextEditingController _notes = TextEditingController();
  bool _sending = false;

  @override
  void dispose() {
    _notes.dispose();
    super.dispose();
  }

  Future<void> _sendOrder() async {
    final cart = context.read<CartState>();
    final auth = context.read<AuthState>();
    if (cart.activeTableId == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Choose a table before sending this order.')),
      );
      return;
    }
    setState(() => _sending = true);
    try {
      final order = asMap(
        await auth.api.post('/orders', <String, dynamic>{
          'tableId': cart.activeTableId,
          'orderType': 'dine_in',
          'idempotencyKey': 'mobile-${DateTime.now().microsecondsSinceEpoch}',
          'notes': _notes.text.trim().isEmpty ? null : _notes.text.trim(),
          'items': cart.lines
              .map(
                (line) => <String, dynamic>{
                  'menuItemId': line.menuItemId,
                  'quantity': line.quantity,
                  'notes': line.notes,
                  'modifiers': line.modifiers
                      .map(
                        (modifier) => <String, dynamic>{
                          'name': modifier.groupName,
                          'optionName': modifier.optionName,
                          'priceInPaise': modifier.priceInPaise,
                        },
                      )
                      .toList(),
                },
              )
              .toList(),
        }),
      );
      final orderId = asString(order['id'] ?? order['_id']);
      cart.finishOrder();
      if (!mounted) return;
      final navigator = Navigator.of(context);
      navigator.popUntil((route) => route.isFirst);
      navigator.pushNamed('/order', arguments: orderId);
    } catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error.toString())));
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cart = context.watch<CartState>();
    final auth = context.watch<AuthState>();
    final taxRate = auth.business?.taxRatePercent ?? 0;
    final serviceRate = auth.business?.serviceChargePercent ?? 0;
    final subtotal = cart.subtotalInPaise;
    final tax = ((subtotal * taxRate) / 100).round();
    final service = ((subtotal * serviceRate) / 100).round();
    final total = subtotal + tax + service;

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          onPressed: () => Navigator.of(context).pop(),
          icon: const Icon(Icons.arrow_back, size: 20),
        ),
        title: const Text('Draft order'),
        actions: <Widget>[
          if (cart.itemCount > 0)
            TextButton(
              onPressed: () => cart.clear(),
              child: const Text('Clear', style: TextStyle(fontSize: 12, color: MiseColors.oxblood)),
            ),
          const SizedBox(width: 6),
        ],
      ),
      body: SafeArea(
        top: false,
        child: cart.isEmpty
            ? EmptyState(
                icon: Icons.shopping_bag_outlined,
                title: 'Nothing on the tray',
                description: 'Browse the menu and add dishes to build the order.',
                action: MiseButton(
                  label: 'Back to menu',
                  variant: MiseButtonVariant.secondary,
                  onPressed: () => Navigator.of(context).pop(),
                ),
              )
            : ListView(
                padding: const EdgeInsets.fromLTRB(16, 6, 16, 130),
                children: <Widget>[
                  MiseCard(
                    color: MiseColors.bottle,
                    borderColor: MiseColors.bottle,
                    child: Row(
                      children: <Widget>[
                        Container(
                          width: 38,
                          height: 38,
                          alignment: Alignment.center,
                          decoration: BoxDecoration(
                            color: MiseColors.paper.withOpacity(0.12),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: const Icon(Icons.table_restaurant_outlined, size: 18, color: MiseColors.saffron),
                        ),
                        const SizedBox(width: 11),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: <Widget>[
                              Text(
                                cart.activeTableNumber == null ? 'No table selected' : 'Table ${cart.activeTableNumber}',
                                style: MiseTheme.display(size: 19, color: MiseColors.paper),
                              ),
                              Text(
                                '${cart.itemCount} item${cart.itemCount == 1 ? '' : 's'} · ${auth.user?.name ?? 'Staff'}',
                                style: TextStyle(fontSize: 10.5, color: MiseColors.paper.withOpacity(0.6)),
                              ),
                            ],
                          ),
                        ),
                        StatusPill(label: 'Draft', tone: MiseTone.saffron, compact: true),
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),
                  const SectionHeading(eyebrow: 'Review', title: 'On the tray'),
                  const SizedBox(height: 8),
                  ...cart.lines.map(
                    (line) => Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: MiseCard(
                        padding: const EdgeInsets.fromLTRB(12, 11, 10, 10),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: <Widget>[
                            Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: <Widget>[
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: <Widget>[
                                      Text(
                                        line.name,
                                        style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
                                      ),
                                      if (line.modifierSummary.isNotEmpty) ...<Widget>[
                                        const SizedBox(height: 2),
                                        Text(
                                          line.modifierSummary,
                                          style: const TextStyle(fontSize: 10, color: MiseColors.muted),
                                        ),
                                      ],
                                      if (line.notes != null) ...<Widget>[
                                        const SizedBox(height: 2),
                                        Text(
                                          '“${line.notes}”',
                                          style: const TextStyle(fontSize: 10, fontStyle: FontStyle.italic, color: MiseColors.muted),
                                        ),
                                      ],
                                    ],
                                  ),
                                ),
                                IconButton(
                                  onPressed: () => cart.removeItem(line.id),
                                  icon: const Icon(Icons.close, size: 15),
                                  tooltip: 'Remove item',
                                  visualDensity: VisualDensity.compact,
                                  color: MiseColors.muted,
                                ),
                              ],
                            ),
                            const SizedBox(height: 2),
                            Row(
                              children: <Widget>[
                                Text(
                                  auth.formatMoney(line.unitPriceInPaise),
                                  style: MiseTheme.mono(size: 11, color: MiseColors.muted),
                                ),
                                const Spacer(),
                                _QtyControl(
                                  quantity: line.quantity,
                                  onMinus: () => cart.updateQuantity(line.id, -1),
                                  onPlus: () => cart.updateQuantity(line.id, 1),
                                ),
                                const SizedBox(width: 10),
                                SizedBox(
                                  width: 66,
                                  child: Text(
                                    auth.formatMoney(line.lineTotal),
                                    textAlign: TextAlign.right,
                                    style: MiseTheme.mono(size: 12, weight: FontWeight.w700),
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 8),
                  TextField(
                    controller: _notes,
                    maxLines: 2,
                    maxLength: 300,
                    decoration: const InputDecoration(
                      labelText: 'Note for the kitchen',
                      hintText: 'Allergies, serving order, celebration…',
                      counterText: '',
                    ),
                  ),
                  const SizedBox(height: 12),
                  MiseCard(
                    color: MiseColors.bone.withOpacity(0.45),
                    child: Column(
                      children: <Widget>[
                        _TotalRow(label: 'Subtotal', value: auth.formatMoney(subtotal)),
                        const SizedBox(height: 5),
                        _TotalRow(label: 'GST $taxRate%', value: auth.formatMoney(tax)),
                        if (serviceRate > 0) ...<Widget>[
                          const SizedBox(height: 5),
                          _TotalRow(label: 'Service $serviceRate%', value: auth.formatMoney(service)),
                        ],
                        const Padding(
                          padding: EdgeInsets.symmetric(vertical: 8),
                          child: Divider(height: 1),
                        ),
                        _TotalRow(
                          label: 'Estimated total',
                          value: auth.formatMoney(total),
                          strong: true,
                        ),
                        const SizedBox(height: 4),
                        const Align(
                          alignment: Alignment.centerLeft,
                          child: Text(
                            'Final totals are confirmed by the server when the order is placed.',
                            style: TextStyle(fontSize: 9.5, height: 1.4, color: MiseColors.muted),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
      ),
      bottomNavigationBar: cart.isEmpty
          ? null
          : SafeArea(
              child: Container(
                padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
                decoration: const BoxDecoration(
                  color: MiseColors.paper,
                  border: Border(top: BorderSide(color: MiseColors.line)),
                ),
                child: MiseButton(
                  label: 'Send to kitchen · ${auth.formatMoney(total)}',
                  icon: Icons.send_outlined,
                  expand: true,
                  loading: _sending,
                  onPressed: _sendOrder,
                ),
              ),
            ),
    );
  }
}

class _QtyControl extends StatelessWidget {
  const _QtyControl({required this.quantity, required this.onMinus, required this.onPlus});

  final int quantity;
  final VoidCallback onMinus;
  final VoidCallback onPlus;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        border: Border.all(color: MiseColors.line),
        borderRadius: BorderRadius.circular(99),
        color: MiseColors.card,
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          InkWell(
            onTap: onMinus,
            borderRadius: const BorderRadius.horizontal(left: Radius.circular(99)),
            child: const SizedBox(width: 28, height: 28, child: Icon(Icons.remove, size: 14)),
          ),
          SizedBox(
            width: 20,
            child: Text(
              '$quantity',
              textAlign: TextAlign.center,
              style: MiseTheme.mono(size: 11.5, weight: FontWeight.w700),
            ),
          ),
          InkWell(
            onTap: onPlus,
            borderRadius: const BorderRadius.horizontal(right: Radius.circular(99)),
            child: const SizedBox(width: 28, height: 28, child: Icon(Icons.add, size: 14)),
          ),
        ],
      ),
    );
  }
}

class _TotalRow extends StatelessWidget {
  const _TotalRow({required this.label, required this.value, this.strong = false});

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
