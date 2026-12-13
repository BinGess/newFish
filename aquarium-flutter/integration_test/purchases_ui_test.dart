import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:one_aquarium/main.dart';
import 'package:one_aquarium/aquarium/aquarium_session.dart';

void main() {
  final binding = IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  const device = String.fromEnvironment(
    'CAPTURE_DEVICE',
    defaultValue: 'iPhone',
  );
  testWidgets('Native free range, paid preview, cancel and settings', (
    tester,
  ) async {
    final session = AquariumSession();
    const preferences = MethodChannel('app.oneaquarium/preferences');
    await preferences.invokeMethod<void>('setLanguage', {'language': 'zh'});
    addTearDown(() => preferences.invokeMethod<void>('setLanguage', {'language': null}));
    runApp(OneAquariumApp(session: session));
    for (var i = 0; i < 40 && !session.ready && session.error == null; i++) {
      await tester.pump(const Duration(seconds: 1));
    }
    expect(session.error, isNull);
    expect(session.ready, true);
    final initial = await session.inspect();
    expect((initial['fish'] as List).map((f) => f['species']), [
      'ryukin',
      'vermilion',
      'ink',
    ]);
    expect(session.count, 3);
    await tester.pumpAndSettle();

    await tester.tap(find.text('管鱼儿'));
    await tester.pumpAndSettle();
    expect(find.text('免费'), findsNWidgets(3));
    expect(find.text('需购买'), findsNWidgets(5));
    await tester.tap(find.text('蓝纹七彩'));
    await tester.pumpAndSettle();
    await binding.takeScreenshot('观鱼-内购鱼种-$device-2.3.0');
    await tester.tap(find.byTooltip('关闭选择'));
    await tester.pumpAndSettle();
    expect(session.count, 3);

    await tester.tap(find.text('管鱼儿'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('墨金'));
    await tester.pump();
    await tester.tap(find.text('添入墨金'));
    for (var i = 0; i < 20 && session.count != 4; i++) {
      await tester.pump(const Duration(milliseconds: 500));
    }
    expect(session.count, 4);

    await tester.tap(find.text('换场景'));
    await tester.pumpAndSettle();
    expect(find.text('免费'), findsOneWidget);
    expect(find.text('需购买'), findsNWidgets(2));
    await tester.tap(find.text('荷影石庭'));
    await tester.pumpAndSettle();
    await binding.takeScreenshot('观鱼-内购场景-$device-2.3.0');
    await tester.tap(find.byTooltip('关闭选择'));
    await tester.pumpAndSettle();
    expect(session.scenery, AquariumScenery.garden);
    expect(session.count, 4);

    await tester.tap(find.byTooltip('设置'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('购买与恢复'));
    await tester.pumpAndSettle();
    expect(find.text('恢复购买'), findsOneWidget);
    await binding.takeScreenshot('观鱼-购买与恢复-$device-2.3.0');
  });
}
