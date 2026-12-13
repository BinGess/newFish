import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:one_aquarium/main.dart';
import 'package:one_aquarium/aquarium/aquarium_session.dart';

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('Offline native renderer protects tails in a six-fish tank', (
    tester,
  ) async {
    final session = AquariumSession();
    runApp(OneAquariumApp(session: session));
    for (var i = 0; i < 45 && !session.ready && session.error == null; i++) {
      await tester.pump(const Duration(seconds: 1));
    }
    expect(session.error, isNull);
    expect(session.ready, true);
    await session.setActive(false);
    for (final id in ['ryukin', 'vermilion', 'ink']) {
      await session.prepareFish(id);
      await session.addFish(id);
    }
    expect(session.count, 6);
    final initial = await session.inspect();
    var animatedSamples = 0;
    List<dynamic>? previousFish;
    expect(
      (initial['fish'] as List).map((f) => f['tailSections']),
      everyElement(4),
      reason: 'The packaged WebView must contain the new tail volumes.',
    );
    await session.setActive(true);
    await session.feedCenter();
    for (var i = 0; i < 20; i++) {
      await tester.pump(const Duration(milliseconds: 500));
      if (i == 6) await session.setNight(true);
      if (i == 12) await session.setView(AquariumView.side);
      final state = await session.inspect();
      expect(state['count'], 6);
      expect(state['minGap'] as num, greaterThan(-.002));
      final fish = state['fish'] as List;
      for (var j = 0; j < fish.length; j++) {
        final pose = fish[j]['poseAngles'] as List;
        expect((fish[j]['tailContact'] as num).abs(), lessThanOrEqualTo(.38));
        expect((fish[j]['contactPressure'] as num).isFinite, true);
        expect(fish[j]['yielding'], isA<bool>());
        expect(pose.length, 20);
        expect(pose.cast<num>().every((angle) => angle.isFinite), true);
        expect((pose[0] as num).abs(), lessThan(.015));
        if (previousFish != null &&
            pose.last != (previousFish[j]['poseAngles'] as List).last) {
          animatedSamples++;
        }
      }
      previousFish = fish;
      expect(session.error, isNull);
      if (const bool.fromEnvironment('REALISM_CAPTURE') &&
          (i == 4 || i == 10)) {
        debugPrint('REALISM_CAPTURE:${i == 4 ? 'day' : 'night'}');
        await tester.runAsync(
          () => Future<void>.delayed(const Duration(seconds: 2)),
        );
      }
    }
    expect(
      animatedSamples,
      greaterThan(60),
      reason:
          'The bundled tails must keep animating through feeding and turns.',
    );
    await session.setActive(false);
    final frozen = await session.inspect();
    await tester.pump(const Duration(seconds: 1));
    final after = await session.inspect();
    expect(after['fish'], frozen['fish']);
    expect(after['elapsed'], frozen['elapsed']);
    expect(tester.takeException(), isNull);
    debugPrint(
      'SWIM_NATIVE_OK gap=${after['minGap']} count=6 animated=$animatedSamples',
    );
    await tester.pumpWidget(const SizedBox.shrink());
    session.dispose();
  });
}
