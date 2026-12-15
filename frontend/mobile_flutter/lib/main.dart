import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import 'models.dart';
import 'screens/bootstrap_screen.dart';
import 'screens/bill_screen.dart';
import 'screens/cart_screen.dart';
import 'screens/menu_screen.dart';
import 'screens/notifications_screen.dart';
import 'screens/order_detail_screen.dart';
import 'screens/table_detail_screen.dart';
import 'state/auth_state.dart';
import 'state/cart_state.dart';
import 'theme.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const MiseApp());
}

class MiseApp extends StatelessWidget {
  const MiseApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider<AuthState>(create: (_) => AuthState()..bootstrap()),
        ChangeNotifierProvider<CartState>(create: (_) => CartState()),
      ],
      child: MaterialApp(
        title: 'Mise',
        debugShowCheckedModeBanner: false,
        theme: MiseTheme.light(),
        home: const BootstrapScreen(),
        onGenerateRoute: (RouteSettings settings) {
          switch (settings.name) {
            case '/table':
              final table = settings.arguments as RestaurantTable;
              return MaterialPageRoute<dynamic>(
                builder: (_) => TableDetailScreen(table: table),
                settings: settings,
              );
            case '/menu':
              return MaterialPageRoute<dynamic>(
                builder: (_) => const MenuScreen(),
                settings: settings,
              );
            case '/cart':
              return MaterialPageRoute<dynamic>(
                builder: (_) => const CartScreen(),
                settings: settings,
              );
            case '/order':
              final orderId = settings.arguments as String;
              return MaterialPageRoute<dynamic>(
                builder: (_) => OrderDetailScreen(orderId: orderId),
                settings: settings,
              );
            case '/bill':
              final orderId = settings.arguments as String;
              return MaterialPageRoute<dynamic>(
                builder: (_) => BillScreen(orderId: orderId),
                settings: settings,
              );
            case '/notifications':
              return MaterialPageRoute<dynamic>(
                builder: (_) => const NotificationsScreen(standalone: true),
                settings: settings,
              );
          }
          return null;
        },
      ),
    );
  }
}
