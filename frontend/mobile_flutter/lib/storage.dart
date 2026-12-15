import 'package:shared_preferences/shared_preferences.dart';

/// Device-local session storage for the Mise staff app.
class Storage {
  Storage._();

  static const String _accessKey = 'mise.accessToken';
  static const String _refreshKey = 'mise.refreshToken';
  static const String _branchKey = 'mise.activeBranchId';
  static const String _apiKey = 'mise.apiBaseUrl';

  static SharedPreferences? _cached;

  static Future<SharedPreferences> get _prefs async {
    return _cached ??= await SharedPreferences.getInstance();
  }

  static Future<String?> accessToken() async => (await _prefs).getString(_accessKey);
  static Future<String?> refreshToken() async => (await _prefs).getString(_refreshKey);
  static Future<String?> activeBranchId() async => (await _prefs).getString(_branchKey);
  static Future<String?> apiBaseUrl() async => (await _prefs).getString(_apiKey);

  static Future<void> setAccessToken(String value) async =>
      (await _prefs).setString(_accessKey, value);
  static Future<void> setRefreshToken(String value) async =>
      (await _prefs).setString(_refreshKey, value);
  static Future<void> setActiveBranchId(String value) async =>
      (await _prefs).setString(_branchKey, value);
  static Future<void> setApiBaseUrl(String value) async =>
      (await _prefs).setString(_apiKey, value);

  static Future<void> clearAuth() async {
    final prefs = await _prefs;
    await prefs.remove(_accessKey);
    await prefs.remove(_refreshKey);
    await prefs.remove(_branchKey);
  }
}
