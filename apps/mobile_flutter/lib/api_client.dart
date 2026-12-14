import 'dart:convert';

import 'package:http/http.dart' as http;

import 'config.dart';
import 'storage.dart';

typedef UnauthorizedHandler = void Function();

/// A failed API call with the server's error code and message.
class ApiException implements Exception {
  ApiException(this.message, this.statusCode, this.code, [this.details]);

  final String message;
  final int statusCode;
  final String code;
  final dynamic details;

  @override
  String toString() => message;
}

/// HTTP client for the Mise API.
///
/// Uses bearer tokens, sends the active branch on every request, refreshes
/// an expired access token once, and reports a lost session to the app.
class ApiClient {
  ApiClient({this.onUnauthorized});

  final UnauthorizedHandler? onUnauthorized;

  Future<String> resolveBaseUrl() async {
    return await Storage.apiBaseUrl() ?? AppConfig.defaultBaseUrl;
  }

  Future<dynamic> get(String path) => _request(path);

  Future<dynamic> post(String path, [Object? body]) =>
      _request(path, method: 'POST', body: body);

  Future<dynamic> patch(String path, [Object? body]) =>
      _request(path, method: 'PATCH', body: body);

  Future<dynamic> put(String path, [Object? body]) =>
      _request(path, method: 'PUT', body: body);

  Future<dynamic> delete(String path) => _request(path, method: 'DELETE');

  Map<String, dynamic> _errorPayload(dynamic decoded) {
    if (decoded is Map) {
      final error = decoded['error'];
      if (error is Map) return Map<String, dynamic>.from(error);
      if (decoded['message'] != null) {
        return <String, dynamic>{'message': decoded['message']};
      }
    }
    return <String, dynamic>{};
  }

  Future<dynamic> _request(
    String path, {
    String method = 'GET',
    Object? body,
    bool retry = true,
  }) async {
    final root = await resolveBaseUrl();
    final normalizedPath = path.startsWith('/') ? path : '/$path';
    final uri = Uri.parse('$root/api/v1$normalizedPath');

    final headers = <String, String>{'Accept': 'application/json'};
    if (body != null) headers['Content-Type'] = 'application/json';

    final token = await Storage.accessToken();
    if (token != null && token.isNotEmpty) {
      headers['Authorization'] = 'Bearer $token';
    }
    final branchId = await Storage.activeBranchId();
    if (branchId != null && branchId.isNotEmpty) {
      headers['x-branch-id'] = branchId;
    }

    http.Response response;
    try {
      final request = http.Request(method, uri)..headers.addAll(headers);
      if (body != null) request.body = jsonEncode(body);
      final streamed = await request.send().timeout(const Duration(seconds: 30));
      response = await http.Response.fromStream(streamed);
    } catch (_) {
      throw ApiException(
        'Cannot reach the server at $root. Check Wi-Fi and the server address.',
        0,
        'NETWORK_ERROR',
      );
    }

    final isAuthPath = normalizedPath.contains('/auth/login') ||
        normalizedPath.contains('/auth/refresh') ||
        normalizedPath.contains('/auth/register');

    if (response.statusCode == 401 && retry && !isAuthPath) {
      final refreshed = await _refreshToken(root);
      if (refreshed) {
        return _request(path, method: method, body: body, retry: false);
      }
      await Storage.clearAuth();
      onUnauthorized?.call();
    }

    dynamic decoded;
    try {
      decoded = response.body.isEmpty ? null : jsonDecode(response.body);
    } catch (_) {
      throw ApiException(
        'The server returned an unreadable response.',
        response.statusCode,
        'INVALID_RESPONSE',
      );
    }

    final successFlag = decoded is Map ? decoded['success'] : true;
    final ok = response.statusCode >= 200 &&
        response.statusCode < 300 &&
        successFlag != false;

    if (!ok) {
      final error = _errorPayload(decoded);
      throw ApiException(
        error['message']?.toString() ?? 'Request failed (${response.statusCode})',
        response.statusCode,
        error['code']?.toString() ?? 'REQUEST_FAILED',
        error['details'],
      );
    }

    if (decoded is Map && decoded.containsKey('data')) return decoded['data'];
    return decoded;
  }

  Future<bool> _refreshToken(String root) async {
    final refresh = await Storage.refreshToken();
    if (refresh == null || refresh.isEmpty) return false;
    try {
      final response = await http
          .post(
            Uri.parse('$root/api/v1/auth/refresh'),
            headers: <String, String>{
              'Content-Type': 'application/json',
              'Accept': 'application/json',
            },
            body: jsonEncode(<String, String>{'refreshToken': refresh}),
          )
          .timeout(const Duration(seconds: 20));

      if (response.statusCode < 200 || response.statusCode >= 300) return false;

      final decoded = jsonDecode(response.body);
      final data = decoded is Map && decoded['data'] is Map
          ? Map<String, dynamic>.from(decoded['data'] as Map)
          : <String, dynamic>{};
      final access = data['accessToken']?.toString();
      if (access == null || access.isEmpty) return false;
      await Storage.setAccessToken(access);
      final nextRefresh = data['refreshToken']?.toString();
      if (nextRefresh != null && nextRefresh.isNotEmpty) {
        await Storage.setRefreshToken(nextRefresh);
      }
      return true;
    } catch (_) {
      return false;
    }
  }
}
