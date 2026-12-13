import 'dart:async';
import 'dart:convert';
import 'package:flutter/foundation.dart';
import '../purchases/purchase_controller.dart';
import '../purchases/purchase_catalog.dart';
import '../l10n/app_notice.dart';

enum AquariumView { front, side, close }

enum AquariumScenery { garden, zen, reef, redSea, oasis }

enum RenderQuality { smooth, balanced, detailed }

typedef AquariumCommand = Future<void> Function(Map<String, Object?> command);
typedef TankFish = ({int id, String species});

/// Native preferences survive suspension; the renderer acknowledges every action.
class AquariumSession extends ChangeNotifier {
  AquariumSession({bool reducedMotion = false, this.purchases})
    : _userPaused = reducedMotion;

  PurchaseController? purchases;
  bool canUseFish(String id) =>
      purchases?.canUseFish(id) ?? PurchaseCatalog.freeFish.contains(id);
  bool canUseScenery(AquariumScenery value) =>
      purchases?.canUseScenery(value.name) ??
      PurchaseCatalog.freeScenery.contains(value.name);

  Future<void> syncAccess() {
    if (!canUseScenery(_preferredScenery)) {
      _preferredScenery = AquariumScenery.garden;
    }
    return _enqueue('access', {
      ...?purchases?.rendererAccess,
      if (purchases == null) ...{
        'fish': PurchaseCatalog.freeFish.toList(),
        'scenery': PurchaseCatalog.freeScenery.toList(),
      },
      'verified': purchases?.initialized ?? true,
    });
  }

  bool ready = false;
  bool paused = true;
  bool night = false;
  bool feeding = false;
  bool sound = false;
  int count = 0;
  List<TankFish> residents = const [];
  AppNotice? error;
  AppNotice? notice;
  int noticeId = 0;
  AquariumView view = AquariumView.front;
  AquariumScenery scenery = AquariumScenery.garden;
  AquariumScenery _preferredScenery = AquariumScenery.garden;
  RenderQuality quality = RenderQuality.balanced;

  bool _userPaused;
  bool _active = true;
  bool _disposed = false;
  int _requestId = 0;
  AquariumCommand? _send;
  Future<String> Function()? _inspect;
  Future<void> _queue = Future.value();
  final Map<int, Completer<void>> _pending = {};

  void attach(AquariumCommand send, Future<String> Function() inspect) {
    _send = send;
    _inspect = inspect;
  }

  void handleEvent(String raw) {
    if (_disposed) return;
    Object? decoded;
    try {
      decoded = jsonDecode(raw);
    } catch (_) {
      return;
    }
    if (decoded is! Map<String, dynamic>) return;
    final event = decoded;
    final type = decoded['type'];
    if (type == 'ready' || type == 'state') {
      ready = decoded['ready'] == true;
      if (decoded['residents'] case final List entries) {
        residents = List.unmodifiable([
          for (final entry in entries)
            if (entry case {
              'id': final int id,
              'species': final String species,
            })
              (id: id, species: species),
        ]);
        count = residents.length;
      } else if (decoded['count'] is num) {
        count = (decoded['count'] as num).toInt().clamp(0, 6);
      }
      paused = decoded['paused'] == true;
      night = decoded['night'] == true;
      feeding = decoded['feeding'] == true;
      sound = decoded['sound'] == true;
      view = AquariumView.values.firstWhere(
        (v) => v.name == event['view'],
        orElse: () => view,
      );
      scenery = AquariumScenery.values.firstWhere(
        (s) => s.name == event['scenery'],
        orElse: () => scenery,
      );
      quality = RenderQuality.values.firstWhere(
        (q) => q.name == event['quality'],
        orElse: () => quality,
      );
      error = null;
      final request = decoded['requestId'];
      if (request is int) _pending.remove(request)?.complete();
      notifyListeners();
      if (type == 'ready') {
        unawaited(syncAccess());
        unawaited(_enqueue('scenery', _preferredScenery.name));
        unawaited(_enqueue('quality', quality.name));
        unawaited(_enqueue('pause', _userPaused));
        unawaited(_enqueue('active', _active));
      }
    } else if (type == 'error') {
      fail(AppNotice.fromRenderer(decoded['code'], error: true));
    } else if (type == 'commandError') {
      final request = decoded['requestId'];
      if (request is int) {
        _pending
            .remove(request)
            ?.completeError(
              StateError(decoded['code'] as String? ?? 'actionFailed'),
            );
      }
    } else if (type == 'notice') {
      showNotice(AppNotice.fromRenderer(decoded['code']));
    } else if (type == 'fed') {
      feeding = false;
      showNotice(const AppNotice(NoticeCode.feedingNotice));
    }
  }

  void fail(AppNotice message) {
    if (_disposed) return;
    ready = false;
    error = message;
    notifyListeners();
  }

  void showNotice(AppNotice message) {
    if (_disposed) return;
    notice = message;
    noticeId++;
    notifyListeners();
  }

  Future<void> _enqueue(String action, Object? value) {
    _queue = _queue.then((_) async {
      if (_disposed || !ready || _send == null) return;
      final id = ++_requestId, completed = Completer<void>();
      _pending[id] = completed;
      try {
        await _send!({'action': action, 'value': value, 'requestId': id});
        await completed.future.timeout(const Duration(seconds: 8));
      } catch (error) {
        showNotice(
          error is StateError
              ? AppNotice.fromRenderer(error.message)
              : const AppNotice(NoticeCode.actionFailed),
        );
      } finally {
        _pending.remove(id);
      }
    });
    return _queue;
  }

  Future<void> togglePause() {
    _userPaused = !_userPaused;
    return _enqueue('pause', _userPaused);
  }

  Future<void> setNight(bool value) => _enqueue('light', value);
  Future<void> setSound(bool value) => _enqueue('sound', value);
  Future<void> setView(AquariumView value) => _enqueue('view', value.name);
  Future<void> setScenery(AquariumScenery value) {
    if (!canUseScenery(value)) {
      showNotice(const AppNotice(NoticeCode.sceneryLocked));
      return Future.value();
    }
    _preferredScenery = value;
    return _enqueue('scenery', value.name);
  }

  Future<void> setQuality(RenderQuality value) =>
      _enqueue('quality', value.name);
  Future<void> addFish(String preset) {
    if (!canUseFish(preset)) {
      showNotice(const AppNotice(NoticeCode.fishLocked));
      return Future.value();
    }
    return _enqueue('addFish', preset);
  }

  Future<void> prepareFish(String preset) => _enqueue('prepareFish', preset);
  Future<void> removeFish(int id) => _enqueue('removeFish', id);

  Future<void> setFeeding(bool value) {
    if (value) _userPaused = false;
    return _enqueue('feed', value);
  }

  Future<void> feedCenter() {
    _userPaused = false;
    return _enqueue('feedCenter', null);
  }

  Future<void> setActive(bool value) {
    if (_active == value) return Future.value();
    _active = value;
    return _enqueue('active', value);
  }

  Future<Map<String, dynamic>> inspect() async {
    final result = await _inspect?.call();
    if (result == null) return {};
    Object? decoded = jsonDecode(result);
    if (decoded is String) decoded = jsonDecode(decoded);
    return decoded is Map<String, dynamic> ? decoded : {};
  }

  void reset() {
    ready = false;
    error = null;
    count = 0;
    residents = const [];
    notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    for (final completer in _pending.values) {
      if (!completer.isCompleted) completer.complete();
    }
    _pending.clear();
    super.dispose();
  }
}
