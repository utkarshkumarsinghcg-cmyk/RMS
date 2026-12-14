import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../formatters.dart';
import '../models.dart';
import '../state/auth_state.dart';
import '../theme.dart';
import '../widgets/common.dart';

class FloorScreen extends StatefulWidget {
  const FloorScreen({super.key, required this.onOpenShift});

  final VoidCallback onOpenShift;

  @override
  State<FloorScreen> createState() => _FloorScreenState();
}

class _FloorScreenState extends State<FloorScreen> {
  List<RestaurantTable> _tables = <RestaurantTable>[];
  List<KotTicket> _tickets = <KotTicket>[];
  List<OrderSummary> _orders = <OrderSummary>[];
  bool _loading = true;
  String? _error;
  DateTime? _lastSync;
  String _floor = 'All';
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _load();
    _timer = Timer.periodic(const Duration(seconds: 30), (_) => _load(silent: true));
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _load({bool silent = false}) async {
    if (!silent && !_loading) setState(() => _loading = true);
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
        auth.api.get('/tables'),
        optional(auth.api.get('/kitchen/tickets')),
        optional(auth.api.get('/orders?status=placed,preparing,ready,served&limit=100')),
      ]);
      if (!mounted) return;
      setState(() {
        _tables = listFrom(results[0]).map((e) => RestaurantTable.fromJson(asMap(e))).toList();
        _tickets = listFrom(results[1]).map((e) => KotTicket.fromJson(asMap(e))).toList();
        _orders = listFrom(results[2]).map((e) => OrderSummary.fromJson(asMap(e))).toList();
        _error = null;
        _loading = false;
        _lastSync = DateTime.now();
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _error = error.toString();
        _loading = false;
      });
    }
  }

  Map<String, OrderSummary> get _orderByTable {
    final map = <String, OrderSummary>{};
    for (final order in _orders) {
      final tableId = order.tableId;
      if (tableId == null || tableId.isEmpty) continue;
      final existing = map[tableId];
      if (existing == null ||
          (order.updatedAt?.millisecondsSinceEpoch ?? 0) >
              (existing.updatedAt?.millisecondsSinceEpoch ?? 0)) {
        map[tableId] = order;
      }
    }
    return map;
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthState>();
    final floors = <String>{'All'};
    for (final table in _tables) {
      floors.add(table.floor);
    }
    final visible = _floor == 'All'
        ? _tables
        : _tables.where((table) => table.floor == _floor).toList();
    final free = _tables.where((table) => table.isFree).length;
    final occupied = _tables.where((table) => table.isOccupied).length;
    final bill = _tables.where((table) => table.needsBill).length;
    final ready = _tickets.where((ticket) => ticket.status == 'ready').length;
    final byTable = _orderByTable;
    final firstName = (auth.user?.name ?? 'there').split(' ').first;

    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: RefreshIndicator(
          color: MiseColors.saffron,
          onRefresh: () => _load(silent: true),
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(16, 10, 16, 110),
            children: <Widget>[
              Row(
                children: <Widget>[
                  const MiseLogo(size: 24),
                  const Spacer(),
                  IconButton(
                    onPressed: () => _load(silent: true),
                    tooltip: 'Refresh floor',
                    icon: Icon(
                      Icons.refresh,
                      size: 20,
                      color: _loading ? MiseColors.saffron : MiseColors.muted,
                    ),
                  ),
                  GestureDetector(
                    onTap: widget.onOpenShift,
                    child: MiseAvatar(name: auth.user?.name, size: 34),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              Row(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: <Widget>[
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: <Widget>[
                        Text(
                          '${auth.activeBranch?.name ?? 'Floor'} · ${auth.business?.name ?? 'Mise'}',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: MiseTheme.eyebrow,
                        ),
                        const SizedBox(height: 5),
                        Text.rich(
                          TextSpan(
                            style: MiseTheme.display(size: 30, height: 1.02, letterSpacing: -1.1),
                            children: <TextSpan>[
                              TextSpan(text: 'Good service,\n$firstName.'),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  StatusPill(
                    label: _lastSync == null ? 'syncing' : 'live · ${formatTime(_lastSync)}',
                    tone: _error == null ? MiseTone.sage : MiseTone.oxblood,
                    compact: true,
                  ),
                ],
              ),
              const SizedBox(height: 16),
              MiseCard(
                padding: const EdgeInsets.symmetric(vertical: 13, horizontal: 8),
                child: Row(
                  children: <Widget>[
                    Expanded(child: KpiTile(label: 'Free', value: '$free', sub: 'Ready to seat', tone: MiseColors.sage)),
                    _kpiDivider(),
                    Expanded(child: KpiTile(label: 'Seated', value: '$occupied', sub: 'In service', tone: MiseColors.saffron)),
                    _kpiDivider(),
                    Expanded(child: KpiTile(label: 'Bill', value: '$bill', sub: 'Waiting to settle', tone: MiseColors.oxblood)),
                    _kpiDivider(),
                    Expanded(child: KpiTile(label: 'Pass', value: '$ready', sub: 'Ready to run')),
                  ],
                ),
              ),
              const SizedBox(height: 18),
              SectionHeading(
                eyebrow: 'Live floor plan',
                title: 'Tables',
                trailing: Text(
                  '${_tables.length} total',
                  style: const TextStyle(fontSize: 10.5, color: MiseColors.muted),
                ),
              ),
              const SizedBox(height: 9),
              SizedBox(
                height: 30,
                child: ListView(
                  scrollDirection: Axis.horizontal,
                  children: floors.map((floor) {
                    final active = _floor == floor;
                    final count = floor == 'All'
                        ? _tables.length
                        : _tables.where((table) => table.floor == floor).length;
                    return Padding(
                      padding: const EdgeInsets.only(right: 6),
                      child: ChoiceChip(
                        selected: active,
                        onSelected: (_) => setState(() => _floor = floor),
                        label: Text('$floor  $count'),
                        labelStyle: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          color: active ? MiseColors.paper : MiseColors.inkSoft,
                        ),
                        selectedColor: MiseColors.bottle,
                        backgroundColor: MiseColors.card,
                        side: const BorderSide(color: MiseColors.line),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(99)),
                        padding: const EdgeInsets.symmetric(horizontal: 8),
                        visualDensity: VisualDensity.compact,
                      ),
                    );
                  }).toList(),
                ),
              ),
              const SizedBox(height: 10),
              if (_loading && _tables.isEmpty)
                const LoadingList(count: 6, height: 116)
              else if (_error != null && _tables.isEmpty)
                ErrorState(message: _error!, onRetry: () => _load())
              else if (_tables.isEmpty)
                MiseCard(
                  child: EmptyState(
                    icon: Icons.table_restaurant_outlined,
                    title: 'The floor is empty',
                    description: 'Tables added in the web dashboard will appear here instantly.',
                  ),
                )
              else
                GridView.builder(
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  itemCount: visible.length,
                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: 2,
                    mainAxisSpacing: 9,
                    crossAxisSpacing: 9,
                    childAspectRatio: 1.25,
                  ),
                  itemBuilder: (context, index) {
                    final table = visible[index];
                    final order = byTable[table.id];
                    return _TableTile(
                      table: table,
                      order: order,
                      onTap: () async {
                        await Navigator.of(context).pushNamed('/table', arguments: table);
                        if (mounted) _load(silent: true);
                      },
                    );
                  },
                ),
              if (_tickets.isNotEmpty) ...<Widget>[
                const SizedBox(height: 22),
                SectionHeading(
                  eyebrow: 'Kitchen',
                  title: 'At the pass',
                  trailing: Text(
                    '${_tickets.length} ticket${_tickets.length == 1 ? '' : 's'}',
                    style: const TextStyle(fontSize: 10.5, color: MiseColors.muted),
                  ),
                ),
                const SizedBox(height: 9),
                ..._tickets.take(4).map((ticket) => _TicketRow(ticket: ticket)),
              ],
              const SizedBox(height: 18),
              MiseCard(
                color: MiseColors.bottle,
                borderColor: MiseColors.bottle,
                child: Row(
                  children: <Widget>[
                    Container(
                      width: 40,
                      height: 40,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: MiseColors.paper.withOpacity(0.1),
                        shape: BoxShape.circle,
                        border: Border.all(color: MiseColors.paper.withOpacity(0.2)),
                      ),
                      child: const Icon(Icons.badge_outlined, size: 18, color: MiseColors.saffron),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: <Widget>[
                          Text(
                            'Shift & attendance',
                            style: MiseTheme.display(size: 18, color: MiseColors.paper),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            'Check in with a selfie before service.',
                            style: TextStyle(fontSize: 10.5, color: MiseColors.paper.withOpacity(0.6)),
                          ),
                        ],
                      ),
                    ),
                    IconButton(
                      onPressed: widget.onOpenShift,
                      icon: const Icon(Icons.arrow_forward, color: MiseColors.paper),
                      tooltip: 'Open shift',
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              Center(
                child: Text(
                  'MISE · IN PLACE',
                  style: MiseTheme.eyebrow.copyWith(letterSpacing: 2.6, color: MiseColors.muted.withOpacity(0.7)),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _kpiDivider() => Container(width: 1, height: 34, color: MiseColors.line.withOpacity(0.7));
}

class _TableTile extends StatelessWidget {
  const _TableTile({required this.table, required this.onTap, this.order});

  final RestaurantTable table;
  final OrderSummary? order;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final tone = table.isFree
        ? MiseTone.sage
        : table.isOccupied
            ? MiseTone.saffron
            : MiseTone.oxblood;
    final colors = MiseToneColors.of(tone);
    final label = table.isFree ? 'Free' : table.isOccupied ? 'Seated' : 'Bill';

    return MiseCard(
      padding: EdgeInsets.zero,
      onTap: onTap,
      color: table.isFree ? MiseColors.card : colors.background.withOpacity(0.32),
      borderColor: table.isFree ? MiseColors.line : colors.border,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(14),
        child: Stack(
          children: <Widget>[
            Positioned(
              left: 0,
              top: 0,
              bottom: 0,
              width: 3,
              child: ColoredBox(color: colors.foreground.withOpacity(table.isFree ? 0.55 : 0.9)),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(14, 11, 12, 10),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[
                  Row(
                    children: <Widget>[
                      Expanded(
                        child: Text(
                          table.floor.toUpperCase(),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: MiseTheme.eyebrow.copyWith(fontSize: 8.5),
                        ),
                      ),
                      StatusPill(label: label, tone: tone, compact: true),
                    ],
                  ),
                  const Spacer(),
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: <Widget>[
                      Text(
                        table.number.replaceFirst(RegExp(r'^T-?'), ''),
                        style: MiseTheme.display(size: 36, height: 0.9, letterSpacing: -1.4),
                      ),
                      const Spacer(),
                      Padding(
                        padding: const EdgeInsets.only(bottom: 4),
                        child: Row(
                          children: <Widget>[
                            const Icon(Icons.people_outline, size: 12, color: MiseColors.muted),
                            const SizedBox(width: 3),
                            Text(
                              '${table.capacity}',
                              style: const TextStyle(fontSize: 10.5, color: MiseColors.muted),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const Spacer(),
                  if (order != null)
                    Text(
                      '${order!.orderNumber} · ${order!.itemCount} item${order!.itemCount == 1 ? '' : 's'}',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: MiseTheme.mono(size: 10, color: MiseColors.inkSoft),
                    )
                  else
                    Text(
                      table.isFree ? 'Tap to seat & order' : 'Tap to open table',
                      style: const TextStyle(fontSize: 10, color: MiseColors.muted),
                    ),
                  const SizedBox(height: 3),
                  if (order != null)
                    Text(
                      formatPaise(order!.grandTotal),
                      style: MiseTheme.mono(size: 12, weight: FontWeight.w600),
                    )
                  else
                    Text(
                      table.isFree ? 'Ready for guests' : 'In service',
                      style: TextStyle(fontSize: 9.5, color: colors.foreground.withOpacity(0.75)),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _TicketRow extends StatelessWidget {
  const _TicketRow({required this.ticket});

  final KotTicket ticket;

  @override
  Widget build(BuildContext context) {
    final age = elapsedSeconds(ticket.createdAt);
    final late = age > 15 * 60;
    final ready = ticket.status == 'ready';
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: MiseCard(
        padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
        child: Row(
          children: <Widget>[
            Container(
              width: 36,
              height: 36,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: ready ? MiseColors.sageSoft : MiseColors.amberSoft,
                borderRadius: BorderRadius.circular(9),
              ),
              child: Text(
                ticket.tableNumber ?? '·',
                style: MiseTheme.mono(
                  size: 11,
                  weight: FontWeight.w700,
                  color: ready ? const Color(0xFF3D5233) : const Color(0xFF7A5310),
                ),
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
                          ticket.ticketNumber,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600),
                        ),
                      ),
                      StatusPill(
                        label: ready ? 'Ready' : titleCase(ticket.status),
                        tone: ready ? MiseTone.sage : MiseTone.saffron,
                        compact: true,
                      ),
                    ],
                  ),
                  const SizedBox(height: 2),
                  Text(
                    ticket.items.map((item) => '${item.quantity}× ${item.name}').join(' · '),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 10, color: MiseColors.muted),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            Text(
              formatDuration(age),
              style: MiseTheme.mono(
                size: 10,
                color: late ? MiseColors.oxblood : MiseColors.muted,
                weight: late ? FontWeight.w700 : FontWeight.w500,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
