import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../formatters.dart';
import '../models.dart';
import '../state/auth_state.dart';
import '../theme.dart';
import '../widgets/common.dart';

class BillScreen extends StatefulWidget {
  const BillScreen({super.key, required this.orderId});

  final String orderId;

  @override
  State<BillScreen> createState() => _BillScreenState();
}

class _BillScreenState extends State<BillScreen> {
  OrderSummary? _order;
  Invoice? _invoice;
  String? _invoiceNote;
  bool _loading = true;
  String? _error;
  String? _busy;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final auth = context.read<AuthState>();
    try {
      final orderResult = await auth.api.get('/orders/${widget.orderId}');
      Invoice? invoice;
      String? invoiceNote;
      try {
        final invoiceResult = await auth.api.get('/invoices?orderId=${widget.orderId}&limit=20');
        final invoices = listFrom(invoiceResult).map((e) => Invoice.fromJson(asMap(e))).toList();
        invoice = invoices.isEmpty ? null : invoices.first;
      } catch (error) {
        invoiceNote = 'Invoice ledger unavailable: $error';
      }
      if (!mounted) return;
      setState(() {
        _order = OrderSummary.fromJson(asMap(orderResult));
        _invoice = invoice;
        _invoiceNote = invoiceNote;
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

  Future<void> _requestSettlement() async {
    final tableId = _order?.tableId;
    if (tableId == null) return;
    setState(() => _busy = 'settle');
    try {
      await context.read<AuthState>().api.patch('/tables/$tableId/status', <String, dynamic>{'status': 'bill_requested'});
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Bill requested · the cashier has been alerted')),
      );
    } catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error.toString())));
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }

  Future<void> _checkout() async {
    setState(() => _busy = 'checkout');
    try {
      await context.read<AuthState>().api.post('/orders/${widget.orderId}/checkout', <String, dynamic>{});
      await _load();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Invoice created')));
    } catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error.toString())));
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }

  Future<void> _recordPayment() async {
    final invoice = _invoice;
    if (invoice == null) return;
    final result = await showModalBottomSheet<_PaymentDraft>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: MiseColors.card,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (_) => _PaymentSheet(balance: invoice.balance),
    );
    if (result == null) return;
    if (!mounted) return;
    setState(() => _busy = 'payment');
    try {
      await context.read<AuthState>().api.post('/invoices/${invoice.id}/payments', <String, dynamic>{
        'method': result.method,
        'amount': result.amountInPaise,
        'reference': result.reference.isEmpty ? null : result.reference,
        'idempotencyKey': 'mobile-pay-${DateTime.now().microsecondsSinceEpoch}',
      });
      await _load();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('${titleCase(result.method)} payment recorded')),
      );
    } catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error.toString())));
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthState>();
    final invoice = _invoice;
    final order = _order;
    final canPay = auth.can('payments.record');
    final canCheckout = auth.can('invoice.create');

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          onPressed: () => Navigator.of(context).pop(),
          icon: const Icon(Icons.arrow_back, size: 20),
        ),
        title: const Text('Bill'),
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
                : ListView(
                    padding: const EdgeInsets.fromLTRB(16, 6, 16, 30),
                    children: <Widget>[
                      MiseCard(
                        padding: EdgeInsets.zero,
                        color: MiseColors.card,
                        child: Column(
                          children: <Widget>[
                            Container(
                              width: double.infinity,
                              padding: const EdgeInsets.fromLTRB(18, 18, 18, 14),
                              decoration: const BoxDecoration(
                                border: Border(bottom: BorderSide(color: MiseColors.line)),
                              ),
                              child: Column(
                                children: <Widget>[
                                  Text(auth.business?.name ?? 'Mise', style: MiseTheme.display(size: 25)),
                                  const SizedBox(height: 2),
                                  Text(
                                    auth.business?.tagline ?? 'Every table, ticket, and room in place.',
                                    textAlign: TextAlign.center,
                                    style: const TextStyle(fontSize: 9.5, color: MiseColors.muted),
                                  ),
                                  const SizedBox(height: 6),
                                  Text(
                                    '${auth.activeBranch?.name ?? ''}${auth.business?.gstin == null ? '' : ' · GSTIN ${auth.business?.gstin}'}',
                                    textAlign: TextAlign.center,
                                    style: const TextStyle(fontSize: 9, color: MiseColors.muted),
                                  ),
                                ],
                              ),
                            ),
                            Padding(
                              padding: const EdgeInsets.fromLTRB(16, 12, 16, 14),
                              child: Column(
                                children: <Widget>[
                                  _MetaRow(label: 'Order', value: order.orderNumber),
                                  _MetaRow(label: 'Table', value: order.tableName == null ? 'Counter' : order.tableName!),
                                  _MetaRow(label: 'Date', value: formatDateTime(order.createdAt)),
                                  if (invoice != null) _MetaRow(label: 'Invoice', value: invoice.invoiceNumber),
                                  const SizedBox(height: 8),
                                  Align(
                                    alignment: Alignment.centerLeft,
                                    child: StatusPill(
                                      label: invoice == null
                                          ? (order.status == 'closed' ? 'Settled' : 'Not invoiced')
                                          : invoice.isPaid
                                              ? 'Paid in full'
                                              : titleCase(invoice.status),
                                      tone: invoice != null && invoice.isPaid
                                          ? MiseTone.sage
                                          : invoice != null
                                              ? MiseTone.saffron
                                              : MiseTone.neutral,
                                    ),
                                  ),
                                  if (_invoiceNote != null) ...<Widget>[
                                    const SizedBox(height: 8),
                                    Container(
                                      width: double.infinity,
                                      padding: const EdgeInsets.all(8),
                                      decoration: BoxDecoration(
                                        color: MiseColors.bone,
                                        borderRadius: BorderRadius.circular(7),
                                      ),
                                      child: Text(
                                        _invoiceNote!,
                                        style: const TextStyle(fontSize: 9.5, height: 1.4, color: MiseColors.muted),
                                      ),
                                    ),
                                  ],
                                ],
                              ),
                            ),
                            const Padding(
                              padding: EdgeInsets.symmetric(horizontal: 16),
                              child: MiseDivider(label: 'Consumption'),
                            ),
                            Padding(
                              padding: const EdgeInsets.fromLTRB(16, 10, 16, 12),
                              child: Column(
                                children: <Widget>[
                                  ...order.items.map(
                                    (item) => Padding(
                                      padding: const EdgeInsets.only(bottom: 7),
                                      child: Row(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: <Widget>[
                                          SizedBox(
                                            width: 24,
                                            child: Text(
                                              '${item.quantity}×',
                                              style: MiseTheme.mono(size: 10.5, color: MiseColors.muted),
                                            ),
                                          ),
                                          Expanded(
                                            child: Column(
                                              crossAxisAlignment: CrossAxisAlignment.start,
                                              children: <Widget>[
                                                Text(item.name, style: const TextStyle(fontSize: 11.5)),
                                                if (item.modifiers.isNotEmpty)
                                                  Text(
                                                    item.modifiers.map((m) => m.optionName).join(' · '),
                                                    style: const TextStyle(fontSize: 9, color: MiseColors.muted),
                                                  ),
                                              ],
                                            ),
                                          ),
                                          Text(
                                            auth.formatMoney(item.priceInPaise * item.quantity),
                                            style: MiseTheme.mono(size: 10.5),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const Padding(
                              padding: EdgeInsets.symmetric(horizontal: 16),
                              child: MiseDivider(),
                            ),
                            Padding(
                              padding: const EdgeInsets.fromLTRB(16, 10, 16, 14),
                              child: Column(
                                children: <Widget>[
                                  _Line(label: 'Subtotal', value: auth.formatMoney(invoice?.subtotal ?? order.subtotal)),
                                  const SizedBox(height: 4),
                                  _Line(label: 'Tax', value: auth.formatMoney(invoice?.taxTotal ?? order.taxTotal)),
                                  if ((invoice?.serviceCharge ?? order.serviceCharge) > 0) ...<Widget>[
                                    const SizedBox(height: 4),
                                    _Line(
                                      label: 'Service charge',
                                      value: auth.formatMoney(invoice?.serviceCharge ?? order.serviceCharge),
                                    ),
                                  ],
                                  if ((invoice?.discountTotal ?? order.discountTotal) > 0) ...<Widget>[
                                    const SizedBox(height: 4),
                                    _Line(
                                      label: 'Discount',
                                      value: '−${auth.formatMoney(invoice?.discountTotal ?? order.discountTotal)}',
                                    ),
                                  ],
                                  const Padding(
                                    padding: EdgeInsets.symmetric(vertical: 8),
                                    child: Divider(height: 1),
                                  ),
                                  _Line(
                                    label: 'Total',
                                    value: auth.formatMoney(invoice?.grandTotal ?? order.grandTotal),
                                    strong: true,
                                  ),
                                  if (invoice != null) ...<Widget>[
                                    const SizedBox(height: 4),
                                    _Line(label: 'Paid', value: auth.formatMoney(invoice.paidAmount)),
                                    const SizedBox(height: 4),
                                    _Line(label: 'Balance', value: auth.formatMoney(invoice.balance), strong: true),
                                  ],
                                ],
                              ),
                            ),
                            if (invoice != null && invoice.payments.isNotEmpty) ...<Widget>[
                              const Padding(
                                padding: EdgeInsets.symmetric(horizontal: 16),
                                child: MiseDivider(label: 'Payments'),
                              ),
                              Padding(
                                padding: const EdgeInsets.fromLTRB(16, 8, 16, 14),
                                child: Column(
                                  children: invoice.payments
                                      .map(
                                        (payment) => Padding(
                                          padding: const EdgeInsets.only(bottom: 4),
                                          child: Row(
                                            children: <Widget>[
                                              Expanded(
                                                child: Text(
                                                  '${titleCase(payment.method)} · ${formatTime(payment.createdAt)}'
                                                  '${payment.reference == null ? '' : ' · ${payment.reference}'}',
                                                  style: const TextStyle(fontSize: 10, color: MiseColors.muted),
                                                ),
                                              ),
                                              Text(
                                                auth.formatMoney(payment.amount),
                                                style: MiseTheme.mono(size: 10.5, color: MiseColors.inkSoft),
                                              ),
                                            ],
                                          ),
                                        ),
                                      )
                                      .toList(),
                                ),
                              ),
                            ],
                            Container(
                              width: double.infinity,
                              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                              decoration: const BoxDecoration(
                                color: MiseColors.bone,
                                border: Border(top: BorderSide(color: MiseColors.line)),
                              ),
                              child: Text(
                                auth.business?.receiptFooter ?? 'Thank you. Please visit again.',
                                textAlign: TextAlign.center,
                                style: const TextStyle(fontSize: 9.5, color: MiseColors.muted),
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 16),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: <Widget>[
                          if (order.tableId != null && order.isOpen)
                            MiseButton(
                              label: 'Request settlement',
                              icon: Icons.receipt_outlined,
                              variant: MiseButtonVariant.secondary,
                              compact: true,
                              loading: _busy == 'settle',
                              onPressed: _requestSettlement,
                            ),
                          if (invoice == null && canCheckout)
                            MiseButton(
                              label: 'Generate invoice',
                              icon: Icons.description_outlined,
                              compact: true,
                              loading: _busy == 'checkout',
                              onPressed: _checkout,
                            ),
                          if (invoice != null && canPay && invoice.balance > 0)
                            MiseButton(
                              label: 'Record payment',
                              icon: Icons.payments_outlined,
                              compact: true,
                              loading: _busy == 'payment',
                              onPressed: _recordPayment,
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
    );
  }
}

class _PaymentDraft {
  const _PaymentDraft({required this.method, required this.amountInPaise, required this.reference});

  final String method;
  final int amountInPaise;
  final String reference;
}

class _PaymentSheet extends StatefulWidget {
  const _PaymentSheet({required this.balance});

  final int balance;

  @override
  State<_PaymentSheet> createState() => _PaymentSheetState();
}

class _PaymentSheetState extends State<_PaymentSheet> {
  String _method = 'cash';
  late final TextEditingController _amount;
  final TextEditingController _reference = TextEditingController();
  String? _error;

  @override
  void initState() {
    super.initState();
    _amount = TextEditingController(text: (widget.balance / 100).toStringAsFixed(2));
  }

  @override
  void dispose() {
    _amount.dispose();
    _reference.dispose();
    super.dispose();
  }

  void _submit() {
    final value = double.tryParse(_amount.text);
    if (value == null || value <= 0) {
      setState(() => _error = 'Enter a valid amount.');
      return;
    }
    final paise = (value * 100).round();
    if (paise > widget.balance) {
      setState(() => _error = 'Amount is more than the outstanding balance.');
      return;
    }
    Navigator.of(context).pop(
      _PaymentDraft(method: _method, amountInPaise: paise, reference: _reference.text.trim()),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(18, 16, 18, 18),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Text('Record a payment', style: MiseTheme.display(size: 24)),
            const SizedBox(height: 3),
            Text(
              'Outstanding ${formatPaise(widget.balance)}',
              style: const TextStyle(fontSize: 11, color: MiseColors.muted),
            ),
            const SizedBox(height: 16),
            Row(
              children: <String>['cash', 'card', 'upi'].map((method) {
                final active = _method == method;
                return Expanded(
                  child: Padding(
                    padding: const EdgeInsets.only(right: 6),
                    child: InkWell(
                      onTap: () => setState(() => _method = method),
                      borderRadius: BorderRadius.circular(10),
                      child: Container(
                        padding: const EdgeInsets.symmetric(vertical: 11),
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: active ? MiseColors.bottle : MiseColors.card,
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: active ? MiseColors.bottle : MiseColors.line),
                        ),
                        child: Text(
                          titleCase(method),
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: active ? MiseColors.paper : MiseColors.ink,
                          ),
                        ),
                      ),
                    ),
                  ),
                );
              }).toList(),
            ),
            const SizedBox(height: 14),
            TextField(
              controller: _amount,
              keyboardType: const TextInputType.numberWithOptions(decimal: true),
              decoration: const InputDecoration(labelText: 'Amount', prefixText: '₹ '),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _reference,
              decoration: InputDecoration(
                labelText: 'Reference',
                hintText: _method == 'cash' ? 'Optional' : 'UTR / approval code',
              ),
            ),
            if (_error != null) ...<Widget>[
              const SizedBox(height: 10),
              Text(_error!, style: const TextStyle(fontSize: 11, color: MiseColors.oxblood)),
            ],
            const SizedBox(height: 16),
            MiseButton(label: 'Record payment', expand: true, onPressed: _submit),
          ],
        ),
      ),
    );
  }
}

class _MetaRow extends StatelessWidget {
  const _MetaRow({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 3),
      child: Row(
        children: <Widget>[
          SizedBox(
            width: 54,
            child: Text(label.toUpperCase(), style: MiseTheme.eyebrow.copyWith(fontSize: 8.5)),
          ),
          Expanded(
            child: Text(value, style: MiseTheme.mono(size: 10.5, color: MiseColors.inkSoft)),
          ),
        ],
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
