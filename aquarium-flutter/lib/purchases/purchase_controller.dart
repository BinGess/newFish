import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'purchase_catalog.dart';
import 'easter_egg_controller.dart';
import '../l10n/app_notice.dart';

/// The native StoreKit 2 bridge returns only cryptographically verified,
/// non-revoked ownership. The local easter egg only overrides permission to use.
class PurchaseController extends ChangeNotifier {
  PurchaseController({
    MethodChannel? channel,
    bool? supported,
    EasterEggController? easterEgg,
  }) : _channel = channel ?? const MethodChannel('app.oneaquarium/purchases'),
       easterEgg = easterEgg ?? EasterEggController(),
       _ownsEasterEgg = easterEgg == null,
       supported =
           supported ??
           (!kIsWeb && defaultTargetPlatform == TargetPlatform.iOS) {
    this.easterEgg.addListener(_notify);
    _channel.setMethodCallHandler((call) async {
      if (call.method == 'changed' && !_disposed) {
        final previous = Set<String>.from(_owned);
        final wasInitialized = initialized;
        _apply(call.arguments);
        if (wasInitialized && _owned.difference(previous).isNotEmpty) {
          _notice(NoticeCode.purchaseConfirmed);
        } else if (previous.difference(_owned).isNotEmpty) {
          _notice(NoticeCode.accessUpdated);
        } else {
          _notify();
        }
      }
    });
  }

  final MethodChannel _channel;
  final EasterEggController easterEgg;
  final bool _ownsEasterEgg;
  final bool supported;
  Set<String> _owned = {};
  Set<String> _pending = {};
  Map<String, String> _prices = {};
  int _revision = -1;
  bool _disposed = false;
  bool initialized = false, loading = false, processing = false;
  AppNotice? message;
  int noticeId = 0;
  Set<String> get owned => Set.unmodifiable(_owned);
  bool get busy => loading || processing;
  bool owns(String product) => _owned.contains(product);
  bool canUseProduct(String? product) =>
      product == null ||
      owns(product) ||
      (easterEgg.enabled && PurchaseCatalog.productIds.contains(product));
  bool pending(String product) => _pending.contains(product);
  String? price(String product) => _prices[product];
  bool canBuy(String product) =>
      supported &&
      initialized &&
      !busy &&
      !pending(product) &&
      price(product) != null &&
      !easterEgg.enabled &&
      !owns(product);
  bool canUseFish(String id) =>
      PurchaseCatalog.freeFish.contains(id) ||
      (PurchaseCatalog.paidFish.contains(id) &&
          canUseProduct(PurchaseCatalog.fishProduct(id)));
  bool canUseScenery(String id) =>
      PurchaseCatalog.freeScenery.contains(id) ||
      (PurchaseCatalog.paidScenery.contains(id) &&
          canUseProduct(PurchaseCatalog.sceneryProduct(id)));
  // Native ownership and local settings determine the effective renderer access.
  Map<String, Object> get rendererAccess => {
    'fish': [
      ...PurchaseCatalog.freeFish,
      for (final id in PurchaseCatalog.paidFish)
        if (canUseFish(id)) id,
    ],
    'scenery': [
      ...PurchaseCatalog.freeScenery,
      for (final id in PurchaseCatalog.paidScenery)
        if (canUseScenery(id)) id,
    ],
  };

  void _apply(Object? raw) {
    if (raw is! Map) return;
    final revision = raw['revision'];
    if (revision is! int || revision < _revision) return;
    _revision = revision;
    final ids = PurchaseCatalog.productIds;
    // Each snapshot replaces access, so refunds and revocations remove it.
    _owned = (raw['owned'] as List? ?? [])
        .whereType<String>()
        .where(ids.contains)
        .toSet();
    _pending = (raw['pending'] as List? ?? [])
        .whereType<String>()
        .where((id) => ids.contains(id) && !_owned.contains(id))
        .toSet();
    _prices = {
      for (final entry in (raw['prices'] as Map? ?? {}).entries)
        if (ids.contains(entry.key) && entry.value is String)
          entry.key as String: entry.value as String,
    };
    initialized = true;
  }

  void _notify() {
    if (!_disposed) notifyListeners();
  }

  void _notice(NoticeCode code, {int count = 0}) {
    message = AppNotice(code, count: count);
    noticeId++;
    _notify();
  }

  void _refreshMessage(NoticeCode code, bool announce) {
    message = AppNotice(code);
    if (announce) noticeId++;
    _notify();
  }

  Future<void> refresh({bool announce = false}) async {
    if (busy || _disposed) return;
    if (!supported) {
      initialized = true;
      _notify();
      if (announce) _notice(NoticeCode.buyOnDevice);
      return;
    }
    loading = true;
    _notify();
    try {
      final raw = await _channel
          .invokeMethod<Object?>('refresh')
          .timeout(const Duration(seconds: 30));
      if (_disposed) return;
      _apply(raw);
      if (raw is Map && raw['storeError'] != null) {
        _refreshMessage(NoticeCode.storeConnectionFailed, announce);
      } else if (raw is Map &&
          (raw['missingProducts'] as List? ?? []).isNotEmpty) {
        _refreshMessage(NoticeCode.productsUnavailable, announce);
      } else if (announce) {
        _notice(NoticeCode.purchaseStateUpdated);
      } else {
        message = null;
      }
    } catch (_) {
      if (!_disposed) _refreshMessage(NoticeCode.storeUnavailable, announce);
    } finally {
      loading = false;
      _notify();
    }
  }

  Future<void> buy(String product) async {
    if (!canBuy(product) || !PurchaseCatalog.productIds.contains(product)) {
      return;
    }
    processing = true;
    _notify();
    try {
      // Purchase has no client timeout: Apple's confirmation / Ask to Buy can
      // remain open. The UI keeps listening for delayed verified transactions.
      final raw = await _channel.invokeMethod<Object?>('purchase', {
        'id': product,
      });
      if (_disposed) return;
      _apply(raw);
      final status = raw is Map ? raw['status'] : null;
      switch (status) {
        case 'purchased':
          _notice(owns(product) ? NoticeCode.purchaseUnlocked : NoticeCode.purchaseVerifying);
        case 'cancelled':
          _notice(NoticeCode.purchaseCancelled);
        case 'pending':
          _notice(NoticeCode.purchasePending);
        default:
          _notice(NoticeCode.purchaseFailed);
      }
    } catch (_) {
      if (!_disposed) _notice(NoticeCode.purchaseRetry);
    } finally {
      processing = false;
      _notify();
    }
  }

  Future<void> restore() async {
    if (busy || _disposed) return;
    if (!supported) {
      _notice(NoticeCode.restoreOnDevice);
      return;
    }
    processing = true;
    _notify();
    try {
      final raw = await _channel.invokeMethod<Object?>('restore');
      if (_disposed) return;
      _apply(raw);
      _notice(
        _owned.isEmpty ? NoticeCode.nothingToRestore : NoticeCode.restoredItems,
        count: _owned.length,
      );
    } catch (_) {
      if (!_disposed) _notice(NoticeCode.restoreFailed);
    } finally {
      processing = false;
      _notify();
    }
  }

  @override
  void dispose() {
    _disposed = true;
    easterEgg.removeListener(_notify);
    if (_ownsEasterEgg) easterEgg.dispose();
    _channel.setMethodCallHandler(null);
    super.dispose();
  }
}
