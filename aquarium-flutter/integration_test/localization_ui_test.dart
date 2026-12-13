import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:one_aquarium/main.dart';
import 'package:one_aquarium/aquarium/aquarium_session.dart';
import 'package:one_aquarium/l10n/app_localizations.dart';
import 'package:one_aquarium/l10n/locale_controller.dart';
import 'package:one_aquarium/ui/collection_sheets.dart';

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  const preferences = MethodChannel('app.oneaquarium/preferences');

  testWidgets('Native language selection persists without resetting the tank', (
    tester,
  ) async {
    await preferences.invokeMethod<void>('setLanguage', {'language': 'zh'});
    addTearDown(
      () => preferences.invokeMethod<void>('setLanguage', {'language': null}),
    );
    var languages = LocaleController();
    await languages.load();
    var session = AquariumSession();
    runApp(OneAquariumApp(session: session, localeController: languages));

    Future<void> ready() async {
      for (var i = 0; i < 45 && !session.ready && session.error == null; i++) {
        await tester.pump(const Duration(seconds: 1));
      }
      expect(session.error, isNull);
      expect(session.ready, true);
      await tester.pumpAndSettle();
    }

    Future<void> capture(String name) async {
      debugPrint('I18N_CAPTURE:$name');
      // Give the external simulator capture time to read the rendered frame.
      await tester.runAsync(
        () => Future<void>.delayed(const Duration(seconds: 2)),
      );
    }

    await ready();
    await session.addFish('ink');
    await session.setNight(true);
    await session.setView(AquariumView.side);
    await session.setQuality(RenderQuality.detailed);
    await session.feedCenter();
    await tester.tap(find.byTooltip('设置'));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const ValueKey('language-settings')));
    await tester.pumpAndSettle();
    await session.setActive(false);
    final before = await session.inspect();
    expect(before['count'], 4);
    expect(before['foodCount'] as int, greaterThan(0));
    final purchases = session.purchases;

    for (final choice in [
      AppLanguage.chinese,
      AppLanguage.english,
      AppLanguage.japanese,
    ]) {
      await tester.tap(find.byKey(ValueKey('language-${choice.name}')));
      await tester.pumpAndSettle();
      final l = lookupAppLocalizations(Locale(choice.code!));
      expect(find.text(l.language), findsOneWidget);
      expect(find.byTooltip(l.back), findsOneWidget);
      expect(
        await preferences.invokeMethod<String>('getLanguage'),
        choice.code,
      );
      final restored = LocaleController();
      await restored.load();
      expect(restored.language, choice);
      restored.dispose();
      final after = await session.inspect();
      for (final field in [
        'count',
        'scenery',
        'view',
        'quality',
        'night',
        'sound',
        'paused',
        'foodCount',
        'elapsed',
        'fish',
      ]) {
        expect(after[field], before[field], reason: '$choice preserves $field');
      }
      expect(session.purchases, same(purchases));
      await capture('language-${choice.code}');
    }

    final ja = lookupAppLocalizations(const Locale('ja'));
    await tester.tap(find.byTooltip(ja.back));
    await tester.pumpAndSettle();
    expect(find.text(ja.settings), findsOneWidget);
    expect(find.text('日本語'), findsOneWidget);
    await capture('settings-ja');
    await tester.tap(find.byTooltip(ja.back));
    await tester.pumpAndSettle();
    expect(find.text(ja.fishManager), findsOneWidget);
    expect(session.count, 4);
    expect(
      (await session.inspect())['elapsed'] as num,
      greaterThanOrEqualTo(before['elapsed'] as num),
    );
    await capture('aquarium-ja');
    await tester.tap(find.text(ja.fishManager));
    await tester.pumpAndSettle();
    expect(find.text(ja.glasscatfish), findsOneWidget);
    expect(find.text(ja.free), findsNWidgets(3));
    await capture('fish-ja');
    await tester.tap(find.byTooltip(ja.closeSelection));
    await tester.pumpAndSettle();
    await tester.tap(find.text(ja.changeScenery));
    await tester.pumpAndSettle();
    expect(find.descendant(of: find.byType(SceneryCollectionSheet), matching: find.text(ja.garden)), findsOneWidget);
    expect(find.text(ja.zen), findsOneWidget);
    expect(find.text(ja.reef), findsOneWidget);
    await tester.tap(find.byTooltip(ja.closeSelection));
    await tester.pumpAndSettle();

    // Recreate the entire app: the new controller reads the actual native store.
    await tester.pumpWidget(const SizedBox.shrink());
    session.dispose();
    languages.dispose();
    languages = LocaleController();
    await languages.load();
    expect(languages.language, AppLanguage.japanese);
    session = AquariumSession();
    runApp(OneAquariumApp(session: session, localeController: languages));
    await ready();
    expect(find.byTooltip(ja.settings), findsOneWidget);
    await tester.tap(find.byTooltip(ja.settings));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const ValueKey('language-settings')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const ValueKey('language-system')));
    await tester.pumpAndSettle();
    expect(languages.language, AppLanguage.system);
    expect(await preferences.invokeMethod<String>('getLanguage'), isNull);
    final system = lookupAppLocalizations(languages.systemLocale);
    expect(find.text(system.language), findsOneWidget);

    await languages.select(AppLanguage.english);
    await tester.pumpAndSettle();
    final en = lookupAppLocalizations(const Locale('en'));
    await tester.tap(find.byTooltip(en.back));
    await tester.pumpAndSettle();
    final about = find.text(en.about);
    await tester.ensureVisible(about);
    await tester.tap(about);
    await tester.pumpAndSettle();
    expect(find.text(en.tagline), findsOneWidget);
    final privacy = find.text(en.privacy);
    await tester.ensureVisible(privacy);
    await tester.tap(privacy);
    await tester.pumpAndSettle();
    expect(find.text('1. Local viewing and interaction'), findsOneWidget);
    await capture('privacy-en');
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox.shrink());
    session.dispose();
    languages.dispose();
  });
}
