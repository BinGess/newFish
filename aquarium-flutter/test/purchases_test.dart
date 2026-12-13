import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:one_aquarium/aquarium/aquarium_session.dart';
import 'package:one_aquarium/purchases/purchase_catalog.dart';
import 'package:one_aquarium/purchases/purchase_controller.dart';
import 'package:one_aquarium/ui/collection_sheets.dart';
import 'package:one_aquarium/ui/settings_pages.dart';
import 'package:one_aquarium/ui/aquarium_theme.dart';
import 'package:one_aquarium/l10n/app_notice.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  const channel = MethodChannel('app.oneaquarium/purchases');
  const product = 'app.oneaquarium.fish.discus';
  late PurchaseController purchases;
  late Map<String, Object?> snapshot;
  late List<String> calls;
  Future<Object?> Function(MethodCall)? behavior;
  var revision = 0;

  Map<String, Object?> state({
    List<String> owned = const [],
    List<String> pending = const [],
    String? status,
  }) => {
    'revision': ++revision,
    'owned': owned,
    'pending': pending,
    'prices': {for (final id in PurchaseCatalog.productIds) id: '¥6.00'},
    'status': ?status,
  };

  setUp(() {
    revision = 0;
    calls = [];
    behavior = null;
    snapshot = state();
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(channel, (call) async {
          calls.add(call.method);
          if (behavior != null) return behavior!(call);
          return snapshot;
        });
    purchases = PurchaseController(channel: channel, supported: true);
  });
  tearDown(() {
    purchases.dispose();
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(channel, null);
  });

  Future<void> event(Map<String, Object?> data) async {
    await TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .handlePlatformMessage(
          channel.name,
          const StandardMethodCodec().encodeMethodCall(
            MethodCall('changed', data),
          ),
          (_) {},
        );
  }

  test('Free identities are stable; unknown ids never grant access', () {
    expect(PurchaseCatalog.freeFish, {'ryukin', 'vermilion', 'ink', 'butterfly', 'anthias'});
    expect(purchases.canUseScenery('garden'), true);
    for (final id in PurchaseCatalog.freeFish) {
      expect(purchases.canUseFish(id), true);
    }
    expect(purchases.canUseFish('unknown'), false);
    expect(purchases.canUseScenery('unknown'), false);
    expect(purchases.canUseFish('discus'), false);
    expect(PurchaseCatalog.productIds.length, 7);
  });

  testWidgets('Tapping the About logo cannot unlock paid content', (
    tester,
  ) async {
    final session = AquariumSession(purchases: purchases);
    addTearDown(session.dispose);
    await tester.runAsync(() async {
      await tester.pumpWidget(
        MaterialApp(home: SettingsPage(session: session, purchases: purchases)),
      );
      await AppInformation.load();
    });
    await tester.pumpAndSettle();
    await tester.tap(find.text('关于'));
    await tester.pumpAndSettle();

    final logo = find.byKey(const ValueKey('about-logo'));
    for (var tap = 0; tap < 3; tap++) {
      await tester.tap(logo);
      await tester.pump(const Duration(milliseconds: 100));
    }
    expect(find.byType(SnackBar), findsNothing);
    await tester.tap(find.byTooltip('返回'));
    await tester.pumpAndSettle();
    expect(find.byType(SwitchListTile), findsNothing);
    expect(purchases.canUseFish('discus'), isFalse);
    expect(purchases.canUseScenery('reef'), isFalse);
  });

  test(
    'A query provides prices without unlocking; cancel never unlocks',
    () async {
      await purchases.refresh();
      expect(purchases.price(product), '¥6.00');
      expect(purchases.owned, isEmpty);
      snapshot = state(status: 'cancelled');
      await purchases.buy(product);
      expect(purchases.canUseFish('discus'), false);
      expect(purchases.message?.code, NoticeCode.purchaseCancelled);
    },
  );

  test('Pending is locked; delayed native approval unlocks', () async {
    await purchases.refresh();
    snapshot = state(pending: [product], status: 'pending');
    await purchases.buy(product);
    expect(purchases.pending(product), true);
    expect(purchases.canUseFish('discus'), false);
    expect(purchases.canBuy(product), false);
    await event(state(owned: [product]));
    expect(purchases.canUseFish('discus'), true);
    expect(purchases.pending(product), false);
  });

  test(
    'Purchase unlocks only its item and duplicate calls do not checkout',
    () async {
      await purchases.refresh();
      snapshot = state(owned: [product], status: 'purchased');
      await purchases.buy(product);
      expect(purchases.canUseFish('discus'), true);
      expect(purchases.canUseFish('angelfish'), false);
      expect(purchases.canUseScenery('zen'), false);
      await purchases.buy(product);
      expect(calls.where((c) => c == 'purchase').length, 1);
    },
  );

  test('Concurrent clicks submit only one transaction', () async {
    await purchases.refresh();
    final completed = Completer<Object?>();
    behavior = (_) => completed.future;
    final buying = purchases.buy(product);
    await purchases.buy(product);
    await purchases.restore();
    expect(purchases.processing, true);
    completed.complete(state(owned: [product], status: 'purchased'));
    await buying;
    expect(calls.where((c) => c == 'purchase').length, 1);
    expect(calls, isNot(contains('restore')));
  });

  test('Failed purchase or failed restore never invents ownership', () async {
    await purchases.refresh();
    behavior = (_) async => throw PlatformException(code: 'UNVERIFIED');
    await purchases.buy(product);
    expect(purchases.owned, isEmpty);
    await purchases.restore();
    expect(purchases.owned, isEmpty);
    expect(purchases.message?.code, NoticeCode.restoreFailed);
  });

  test(
    'Refund removes access and an older callback cannot restore it',
    () async {
      snapshot = state(owned: [product]);
      await purchases.refresh();
      final stale = Map<String, Object?>.from(snapshot);
      await event(state());
      expect(purchases.canUseFish('discus'), false);
      await event(stale);
      expect(purchases.canUseFish('discus'), false);
    },
  );

  test(
    'Restore replaces verified ownership and filters unknown products',
    () async {
      snapshot = state(owned: [product, 'invalid.paid.item']);
      await purchases.restore();
      expect(purchases.owned, {product});
      expect(purchases.message?.code, NoticeCode.restoredItems);
      expect(purchases.message?.count, 1);
      snapshot = state();
      await purchases.restore();
      expect(purchases.owned, isEmpty);
      expect(purchases.message?.code, NoticeCode.nothingToRestore);
    },
  );

  test(
    'Offline snapshot retains signed ownership and prevents new checkout',
    () async {
      snapshot = {
        ...state(owned: [product]),
        'prices': <String, String>{},
        'storeError': 'storeUnavailable',
      };
      await purchases.refresh();
      expect(purchases.canUseFish('discus'), true);
      expect(purchases.canBuy('app.oneaquarium.fish.neon'), false);
      expect(purchases.canUseFish('ryukin'), true);
    },
  );

  test(
    'Passive availability checks do not obscure free controls with notices',
    () async {
      snapshot = {
        ...state(),
        'prices': <String, String>{},
        'storeError': 'storeUnavailable',
      };
      await purchases.refresh();
      expect(purchases.noticeId, 0);
      expect(purchases.message?.code, NoticeCode.storeConnectionFailed);
      snapshot = state();
      await purchases.refresh();
      expect(purchases.noticeId, 0);
      expect(purchases.message, isNull);
    },
  );

  test('No product or unsupported platform cannot buy', () async {
    snapshot = {...state(), 'prices': <String, String>{}};
    await purchases.refresh();
    await purchases.buy(product);
    await purchases.buy('unknown');
    expect(calls, ['refresh']);
    final unsupported = PurchaseController(
      channel: const MethodChannel('test/unsupported'),
      supported: false,
    );
    await unsupported.refresh();
    await unsupported.buy(product);
    expect(unsupported.canUseFish('ryukin'), true);
    expect(unsupported.canUseFish('discus'), false);
    unsupported.dispose();
  });

  test(
    'Session rejects paid actions until verified and sends renderer access first',
    () async {
      final session = AquariumSession(purchases: purchases);
      final commands = <Map<String, Object?>>[];
      session.attach((command) async {
        commands.add(command);
        session.handleEvent(
          jsonEncode({
            'type': 'state',
            'ready': true,
            'requestId': command['requestId'],
          }),
        );
      }, () async => '{}');
      session.ready = true;
      await session.addFish('discus');
      await session.setScenery(AquariumScenery.zen);
      expect(commands, isEmpty);
      snapshot = state(owned: [product]);
      await purchases.refresh();
      await session.syncAccess();
      await session.addFish('discus');
      expect(commands.map((c) => c['action']), ['access', 'addFish']);
      expect((commands.first['value'] as Map)['fish'], contains('discus'));
      session.dispose();
    },
  );

  Widget host(Widget child) => MaterialApp(
    theme: AquariumTheme.data,
    home: Scaffold(body: SizedBox(width: 390, height: 750, child: child)),
  );

  testWidgets('Locked preview purchases, stays open, then confirms use', (
    tester,
  ) async {
    await purchases.refresh();
    await tester.pumpWidget(
      host(FishCollectionSheet(residents: const [], purchases: purchases, onRemove: (_) async {})),
    );
    await tester.ensureVisible(find.text('蓝纹七彩'));
    await tester.tap(find.text('蓝纹七彩'));
    await tester.pump();
    expect(find.text('¥6.00 · 永久解锁'), findsOneWidget);
    expect(find.text('免费'), findsNWidgets(5));
    expect(find.text('需购买'), findsNWidgets(5));
    snapshot = state(owned: [product], status: 'purchased');
    await tester.tap(find.text('¥6.00 · 永久解锁'));
    await tester.pumpAndSettle();
    expect(find.text('添入蓝纹七彩'), findsOneWidget);
    expect(find.text('已解锁'), findsOneWidget);
    expect(find.text('遇见，下一尾欢喜。'), findsOneWidget);
  });

  testWidgets('Full tank can browse locked fish without starting checkout', (
    tester,
  ) async {
    await purchases.refresh();
    await tester.pumpWidget(
      host(FishCollectionSheet(residents: List.generate(6, (i) => (id: i+1, species: 'ink')), purchases: purchases, onRemove: (_) async {})),
    );
    await tester.tap(find.text('添一尾'));
    await tester.pump();
    await tester.ensureVisible(find.text('蓝纹七彩'));
    await tester.tap(find.text('蓝纹七彩'));
    await tester.pump();
    final button = tester.widget<FilledButton>(
      find.widgetWithText(FilledButton, '¥6.00 · 永久解锁'),
    );
    expect(button.onPressed, isNull);
    expect(find.text('鱼缸已住满 6 尾，仍可浏览鱼种'), findsOneWidget);
  });

  testWidgets('Settings provides restore and free/paid inventory', (
    tester,
  ) async {
    await purchases.refresh();
    await tester.pumpWidget(host(PurchasesPage(purchases: purchases)));
    expect(find.text('购买与恢复'), findsOneWidget);
    expect(find.text('恢复购买'), findsOneWidget);
    await tester.tap(find.text('恢复购买'));
    await tester.pumpAndSettle();
    expect(purchases.message?.code, NoticeCode.nothingToRestore);
  });
}
