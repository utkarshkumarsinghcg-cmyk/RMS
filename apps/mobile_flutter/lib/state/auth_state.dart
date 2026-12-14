import 'package:flutter/foundation.dart';

import '../api_client.dart';
import '../config.dart';
import '../formatters.dart';
import '../models.dart';
import '../storage.dart';

/// Owns the signed-in staff session, active branch, and device settings.
class AuthState extends ChangeNotifier {
  AuthState() {
    _api = ApiClient(onUnauthorized: _handleUnauthorized);
  }

  late final ApiClient _api;

  ApiClient get api => _api;

  AppUser? _user;
  AuthScope? _scope;
  BusinessProfile? _business;
  List<Branch> _branches = const <Branch>[];
  Branch? _activeBranch;
  bool _bootstrapped = false;
  bool _busy = false;
  String? _error;
  String _baseUrl = AppConfig.defaultBaseUrl;

  AppUser? get user => _user;
  AuthScope? get scope => _scope;
  BusinessProfile? get business => _business;
  List<Branch> get branches => _branches;
  Branch? get activeBranch => _activeBranch;
  bool get bootstrapped => _bootstrapped;
  bool get busy => _busy;
  String? get error => _error;
  String get baseUrl => _baseUrl;
  bool get isAuthenticated => _user != null;
  String get currency => _business?.currency ?? 'INR';

  bool can(String permission) => _scope?.can(permission) ?? false;

  bool feature(String key) => _business?.feature(key) ?? true;

  String formatMoney(int paise, {bool showZeroDecimals = false}) {
    return formatPaise(paise, currency: currency, showZeroDecimals: showZeroDecimals);
  }

  Branch? _findBranch(List<Branch> list, String? id) {
    if (id == null) return null;
    for (final branch in list) {
      if (branch.id == id) return branch;
    }
    return null;
  }

  void _handleUnauthorized() {
    _reset();
    notifyListeners();
  }

  void _reset() {
    _user = null;
    _scope = null;
    _business = null;
    _branches = const <Branch>[];
    _activeBranch = null;
  }

  String _message(Object error) {
    if (error is ApiException) return error.message;
    return error.toString();
  }

  Future<void> bootstrap() async {
    _baseUrl = await _api.resolveBaseUrl();
    final token = await Storage.accessToken();
    if (token == null || token.isEmpty) {
      _bootstrapped = true;
      notifyListeners();
      return;
    }
    try {
      await _loadSession();
    } catch (_) {
      await Storage.clearAuth();
      _reset();
    }
    _bootstrapped = true;
    notifyListeners();
  }

  Future<void> _loadSession() async {
    final data = SessionData.fromJson(asMap(await _api.get('/auth/me')));
    _user = data.user;
    _scope = data.scope;
    _business = data.business;
    _branches = data.branches;

    final saved = await Storage.activeBranchId();
    final resolved = _findBranch(_branches, saved) ??
        _findBranch(_branches, data.scope.activeBranchId) ??
        (_branches.isEmpty ? null : _branches.first);
    _activeBranch = resolved;
    if (resolved != null) {
      await Storage.setActiveBranchId(resolved.id);
    }
  }

  Future<bool> login(String email, String password) async {
    _busy = true;
    _error = null;
    notifyListeners();
    try {
      final data = asMap(
        await _api.post('/auth/login', <String, dynamic>{
          'email': email.trim(),
          'password': password,
        }),
      );
      final tokens = asMap(data['tokens']);
      final access = asString(tokens['accessToken']);
      if (access.isEmpty) {
        throw ApiException('Sign in did not return a session.', 0, 'NO_TOKEN');
      }
      await Storage.setAccessToken(access);
      final refresh = asString(tokens['refreshToken']);
      if (refresh.isNotEmpty) await Storage.setRefreshToken(refresh);

      final scope = AuthScope.fromJson(asMap(data['scope']));
      final branchId = scope.activeBranchId;
      if (branchId != null && branchId.isNotEmpty) {
        await Storage.setActiveBranchId(branchId);
      }

      await _loadSession();
      return true;
    } catch (error) {
      _error = _message(error);
      return false;
    } finally {
      _busy = false;
      notifyListeners();
    }
  }

  Future<bool> selectBranch(Branch branch) async {
    _busy = true;
    _error = null;
    notifyListeners();
    try {
      final data = asMap(
        await _api.post('/auth/switch-branch', <String, dynamic>{'branchId': branch.id}),
      );
      final access = asString(data['accessToken']);
      if (access.isNotEmpty) await Storage.setAccessToken(access);
      final branchId = asString(data['activeBranchId'], branch.id);
      await Storage.setActiveBranchId(branchId);
      _activeBranch = _findBranch(_branches, branchId) ?? branch;
      await _loadSession();
      return true;
    } catch (error) {
      _error = _message(error);
      return false;
    } finally {
      _busy = false;
      notifyListeners();
    }
  }

  Future<void> refreshSession() async {
    try {
      await _loadSession();
      notifyListeners();
    } catch (error) {
      _error = _message(error);
      notifyListeners();
    }
  }

  Future<void> logout() async {
    _busy = true;
    notifyListeners();
    try {
      await _api.post('/auth/logout');
    } catch (_) {
      // Local session is cleared even if the server is unreachable.
    } finally {
      await Storage.clearAuth();
      _reset();
      _busy = false;
      notifyListeners();
    }
  }

  Future<void> setServerUrl(String value) async {
    _baseUrl = AppConfig.normalizeBaseUrl(value);
    await Storage.setApiBaseUrl(_baseUrl);
    notifyListeners();
  }

  void clearError() {
    _error = null;
    notifyListeners();
  }
}
