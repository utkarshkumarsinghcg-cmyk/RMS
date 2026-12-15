import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../state/auth_state.dart';
import '../theme.dart';
import '../widgets/common.dart';
import 'branch_screen.dart';
import 'login_screen.dart';
import 'shell_screen.dart';

/// Sends the staff member to sign-in, branch choice, or the floor.
class BootstrapScreen extends StatelessWidget {
  const BootstrapScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthState>();
    if (!auth.bootstrapped) return const SplashScreen();
    if (!auth.isAuthenticated) return const LoginScreen();
    if (auth.activeBranch == null) return const BranchScreen();
    return const ShellScreen();
  }
}

class SplashScreen extends StatelessWidget {
  const SplashScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: MiseColors.bottle,
      body: Stack(
        children: <Widget>[
          Positioned.fill(
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: RadialGradient(
                  center: const Alignment(-0.7, -0.8),
                  radius: 1.3,
                  colors: <Color>[
                    MiseColors.sage.withOpacity(0.28),
                    MiseColors.bottle,
                  ],
                ),
              ),
            ),
          ),
          Center(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                const MiseLogo(size: 34, light: true),
                const SizedBox(height: 18),
                Text(
                  'Every table, ticket, and room in place.',
                  style: TextStyle(fontSize: 12, color: MiseColors.paper.withOpacity(0.55)),
                ),
                const SizedBox(height: 28),
                SizedBox(
                  width: 22,
                  height: 22,
                  child: CircularProgressIndicator(
                    strokeWidth: 1.6,
                    color: MiseColors.saffron.withOpacity(0.9),
                  ),
                ),
              ],
            ),
          ),
          Positioned(
            left: 24,
            right: 24,
            bottom: 32,
            child: Text(
              'STAFF EDITION',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 9, letterSpacing: 3, color: MiseColors.paper.withOpacity(0.3)),
            ),
          ),
        ],
      ),
    );
  }
}
