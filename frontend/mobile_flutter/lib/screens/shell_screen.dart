import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../state/cart_state.dart';
import '../theme.dart';
import 'floor_screen.dart';
import 'notifications_screen.dart';
import 'orders_screen.dart';
import 'shift_screen.dart';

class ShellScreen extends StatefulWidget {
  const ShellScreen({super.key});

  @override
  State<ShellScreen> createState() => _ShellScreenState();
}

class _ShellScreenState extends State<ShellScreen> {
  int _index = 0;

  @override
  Widget build(BuildContext context) {
    final cart = context.watch<CartState>();
    final pages = <Widget>[
      FloorScreen(onOpenShift: () => setState(() => _index = 3)),
      const OrdersScreen(embedded: true),
      const NotificationsScreen(),
      const ShiftScreen(),
    ];

    return Scaffold(
      body: IndexedStack(index: _index, children: pages),
      floatingActionButton: cart.itemCount == 0
          ? null
          : FloatingActionButton.extended(
              onPressed: () => Navigator.of(context).pushNamed('/cart'),
              backgroundColor: MiseColors.bottle,
              foregroundColor: MiseColors.paper,
              icon: Badge(
                backgroundColor: MiseColors.saffron,
                textColor: const Color(0xFF20180A),
                label: Text('${cart.itemCount}'),
                child: const Icon(Icons.shopping_bag_outlined, size: 19),
              ),
              label: Text(
                'Table ${cart.activeTableNumber ?? ''} · View order',
                style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
              ),
            ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: (next) => setState(() => _index = next),
        destinations: const <NavigationDestination>[
          NavigationDestination(
            icon: Icon(Icons.grid_view_outlined),
            selectedIcon: Icon(Icons.grid_view_rounded),
            label: 'Floor',
          ),
          NavigationDestination(
            icon: Icon(Icons.receipt_long_outlined),
            selectedIcon: Icon(Icons.receipt_long),
            label: 'Orders',
          ),
          NavigationDestination(
            icon: Icon(Icons.notifications_none_rounded),
            selectedIcon: Icon(Icons.notifications_rounded),
            label: 'Pass',
          ),
          NavigationDestination(
            icon: Icon(Icons.badge_outlined),
            selectedIcon: Icon(Icons.badge),
            label: 'Shift',
          ),
        ],
      ),
    );
  }
}
