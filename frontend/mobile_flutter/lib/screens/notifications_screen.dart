import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../formatters.dart';
import '../models.dart';
import '../state/auth_state.dart';
import '../theme.dart';
import '../widgets/common.dart';

class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key, this.standalone = false});

  final bool standalone;

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  List<KotTicket> _tickets = <KotTicket>[];
  bool _loading = true;
  String? _error;
  String? _busyId;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _load();
    _timer = Timer.periodic(const Duration(seconds: 15), (_) => _load(silent: true));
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
      final result = await auth.api.get('/kitchen/tickets');
      if (!mounted) return;
      setState(() {
        _tickets = listFrom(result).map((e) => KotTicket.fromJson(asMap(e))).toList();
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

  Future<void> _bump(KotTicket ticket) async {
    setState(() => _busyId = ticket.id);
    try {
      await context.read<AuthState>().api.patch(
        '/kitchen/tickets/${ticket.id}/status',
        <String, dynamic>{'status': 'served'},
      );
      await _load(silent: true);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('${ticket.ticketNumber} picked up')),
      );
    } catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error.toString())));
    } finally {
      if (mounted) setState(() => _busyId = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthState>();
    final ready = _tickets.where((ticket) => ticket.status == 'ready').toList();
    final cooking = _tickets.where((ticket) => ticket.status != 'ready').toList();
    final canBump = auth.can('kitchen.status_update');

    final body = RefreshIndicator(
      color: MiseColors.saffron,
      onRefresh: () => _load(silent: true),
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: EdgeInsets.fromLTRB(16, widget.standalone ? 6 : 10, 16, widget.standalone ? 28 : 110),
        children: <Widget>[
          if (!widget.standalone) ...<Widget>[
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
          Text('KITCHEN ALERTS', style: MiseTheme.eyebrow),
          const SizedBox(height: 5),
          Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: <Widget>[
              Expanded(child: Text('The pass', style: MiseTheme.display(size: 30, height: 1))),
              StatusPill(
                label: ready.isEmpty ? 'all clear' : '${ready.length} ready',
                tone: ready.isEmpty ? MiseTone.sage : MiseTone.saffron,
                compact: true,
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            'Tickets routed to ${auth.activeBranch?.name ?? 'this branch'}. Pull down to refresh; the list also refreshes every 15 seconds.',
            style: const TextStyle(fontSize: 11.5, height: 1.5, color: MiseColors.muted),
          ),
          const SizedBox(height: 16),
          if (_loading && _tickets.isEmpty)
            const LoadingList(count: 4, height: 110)
          else if (_error != null && _tickets.isEmpty)
            ErrorState(message: _error!, onRetry: () => _load())
          else if (_tickets.isEmpty)
            MiseCard(
              child: EmptyState(
                icon: Icons.notifications_none_rounded,
                title: 'No kitchen alerts',
                description: 'New tickets will ring in here as the kitchen fires them.',
              ),
            )
          else ...<Widget>[
            if (ready.isNotEmpty) ...<Widget>[
              const SectionHeading(eyebrow: 'Pick up', title: 'Ready to run'),
              const SizedBox(height: 8),
              ...ready.map(
                (ticket) => _TicketCard(
                  ticket: ticket,
                  ready: true,
                  busy: _busyId == ticket.id,
                  canBump: canBump,
                  onBump: () => _bump(ticket),
                ),
              ),
              const SizedBox(height: 16),
            ],
            if (cooking.isNotEmpty) ...<Widget>[
              const SectionHeading(eyebrow: 'On the fire', title: 'In the kitchen'),
              const SizedBox(height: 8),
              ...cooking.map(
                (ticket) => _TicketCard(
                  ticket: ticket,
                  ready: false,
                  busy: _busyId == ticket.id,
                  canBump: false,
                  onBump: () {},
                ),
              ),
            ],
          ],
        ],
      ),
    );

    if (widget.standalone) {
      return Scaffold(
        appBar: AppBar(title: const Text('Kitchen alerts')),
        body: SafeArea(top: false, child: body),
      );
    }
    return Scaffold(body: SafeArea(bottom: false, child: body));
  }
}

class _TicketCard extends StatelessWidget {
  const _TicketCard({
    required this.ticket,
    required this.ready,
    required this.busy,
    required this.canBump,
    required this.onBump,
  });

  final KotTicket ticket;
  final bool ready;
  final bool busy;
  final bool canBump;
  final VoidCallback onBump;

  @override
  Widget build(BuildContext context) {
    final age = elapsedSeconds(ticket.createdAt);
    final late = age > 15 * 60;
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: MiseCard(
        padding: EdgeInsets.zero,
        borderColor: ready ? MiseColors.sage.withOpacity(0.5) : MiseColors.line,
        color: ready ? MiseColors.sageSoft.withOpacity(0.35) : MiseColors.card,
        child: Column(
          children: <Widget>[
            Padding(
              padding: const EdgeInsets.fromLTRB(13, 10, 13, 8),
              child: Row(
                children: <Widget>[
                  Container(
                    width: 36,
                    height: 36,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: ready ? MiseColors.sage : MiseColors.bottle,
                      borderRadius: BorderRadius.circular(9),
                    ),
                    child: Text(
                      ticket.tableNumber ?? '·',
                      style: MiseTheme.mono(size: 11, weight: FontWeight.w700, color: MiseColors.paper),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: <Widget>[
                        Text(
                          ticket.ticketNumber,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: MiseTheme.mono(size: 11, weight: FontWeight.w600),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          '${titleCase(ticket.station)} · ${titleCase(ticket.orderType)}',
                          style: const TextStyle(fontSize: 9.5, color: MiseColors.muted),
                        ),
                      ],
                    ),
                  ),
                  StatusPill(
                    label: titleCase(ticket.status),
                    tone: toneForStatus(ticket.status),
                    compact: true,
                  ),
                ],
              ),
            ),
            const Divider(height: 1),
            Padding(
              padding: const EdgeInsets.fromLTRB(13, 7, 13, 7),
              child: Column(
                children: ticket.items.map(
                  (item) => Padding(
                    padding: const EdgeInsets.only(bottom: 3),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: <Widget>[
                        SizedBox(
                          width: 24,
                          child: Text(
                            '${item.quantity}×',
                            style: MiseTheme.mono(size: 10.5, color: MiseColors.saffron, weight: FontWeight.w700),
                          ),
                        ),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: <Widget>[
                              Text(item.name, style: const TextStyle(fontSize: 11.5)),
                              if (item.modifiers.isNotEmpty)
                                Text(
                                  item.modifiers.join(' · '),
                                  style: const TextStyle(fontSize: 9, color: MiseColors.muted),
                                ),
                              if (item.notes != null)
                                Text(
                                  '“${item.notes}”',
                                  style: const TextStyle(fontSize: 9, fontStyle: FontStyle.italic, color: MiseColors.muted),
                                ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ).toList(),
              ),
            ),
            Container(
              padding: const EdgeInsets.fromLTRB(13, 6, 10, 6),
              decoration: const BoxDecoration(
                border: Border(top: BorderSide(color: MiseColors.line)),
              ),
              child: Row(
                children: <Widget>[
                  Icon(Icons.schedule, size: 12, color: late ? MiseColors.oxblood : MiseColors.muted),
                  const SizedBox(width: 4),
                  Text(
                    formatDuration(age),
                    style: MiseTheme.mono(
                      size: 10,
                      color: late ? MiseColors.oxblood : MiseColors.muted,
                      weight: late ? FontWeight.w700 : FontWeight.w500,
                    ),
                  ),
                  const Spacer(),
                  if (ready && canBump)
                    MiseButton(
                      label: 'Picked up',
                      icon: Icons.check,
                      compact: true,
                      loading: busy,
                      onPressed: onBump,
                    )
                  else if (ready)
                    const Text(
                      'Waiting for a runner',
                      style: TextStyle(fontSize: 9.5, color: MiseColors.sage),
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
