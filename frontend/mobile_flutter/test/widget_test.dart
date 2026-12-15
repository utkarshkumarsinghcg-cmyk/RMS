import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mise_mobile/config.dart';

void main() {
  testWidgets('AppConfig branding renders in widget tree', (WidgetTester tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: Center(
            child: Text(AppConfig.appName),
          ),
        ),
      ),
    );

    expect(find.text('Mise'), findsOneWidget);
    expect(AppConfig.productionBaseUrl, startsWith('https://'));
  });
}
