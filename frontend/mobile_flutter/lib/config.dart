import 'package:flutter/foundation.dart';

/// Runtime configuration for the Mise staff app.
///
/// Pass a server address at build time with:
///   flutter run --dart-define=API_BASE_URL=http://192.168.1.20:5000
/// or change it at runtime from the sign-in screen's server setting.
class AppConfig {
  AppConfig._();

  static const String _definedBaseUrl = String.fromEnvironment('API_BASE_URL');
  static const String productionBaseUrl = 'https://rms-api-cmlv.onrender.com';

  static String get defaultBaseUrl {
    if (_definedBaseUrl.trim().isNotEmpty) return normalizeBaseUrl(_definedBaseUrl);
    if (kReleaseMode) return productionBaseUrl;
    if (defaultTargetPlatform == TargetPlatform.android) {
      // Android emulator reaches the host machine through 10.0.2.2.
      return 'http://10.0.2.2:5000';
    }
    return 'http://localhost:5000';
  }

  static String normalizeBaseUrl(String value) {
    return value.trim().replaceAll(RegExp(r'/+$'), '');
  }

  static const String appName = 'Mise';
  static const String tagline = 'Every table, ticket, and room in place.';
}
