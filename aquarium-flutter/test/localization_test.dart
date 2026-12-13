import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:one_aquarium/main.dart';
import 'package:one_aquarium/aquarium/aquarium_session.dart';
import 'package:one_aquarium/l10n/app_localizations.dart';
import 'package:one_aquarium/l10n/app_notice.dart';
import 'package:one_aquarium/l10n/locale_controller.dart';
import 'package:one_aquarium/purchases/purchase_controller.dart';
import 'package:one_aquarium/ui/aquarium_theme.dart';
import 'package:one_aquarium/ui/settings_pages.dart';
import 'package:one_aquarium/ui/collection_sheets.dart';
import 'package:one_aquarium/ui/aquarium_screen.dart';

class _Scene extends StatefulWidget {
  const _Scene();
  @override
  State<_Scene> createState() => _SceneState();
}

class _SceneState extends State<_Scene> {
  @override
  Widget build(BuildContext context) => const ColoredBox(color: Colors.teal);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  const preferences = MethodChannel('app.oneaquarium/preferences');
  late LocaleController languages;
  String? saved;
  bool failSave = false;

  setUp(() {
    saved = null;
    failSave = false;
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(preferences, (call) async {
          if (call.method == 'getLanguage') return saved;
          if (call.method == 'setLanguage') {
            if (failSave) throw PlatformException(code: 'SAVE_FAILED');
            saved = (call.arguments as Map)['language'] as String?;
          }
          return null;
        });
    languages = LocaleController();
  });

  tearDown(() {
    languages.dispose();
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(preferences, null);
  });

  test('Region variants, preferred list and unsupported fallback', () {
    for (final locale in const [
      Locale('zh', 'CN'),
      Locale('zh', 'TW'),
      Locale.fromSubtags(languageCode: 'zh', scriptCode: 'Hant'),
      Locale('en', 'GB'),
      Locale('en', 'US'),
      Locale('ja', 'JP'),
      Locale('ar', 'SA'),
      Locale('ar', 'AE'),
    ]) {
      expect(LocaleController.resolve([locale]), Locale(locale.languageCode));
    }
    expect(
      LocaleController.resolve([const Locale('fr'), const Locale('ja')]),
      const Locale('ja'),
    );
    expect(LocaleController.resolve([const Locale('fr')]), const Locale('en'));
    expect(LocaleController.resolve([]), const Locale('en'));
    expect(LocaleController.resolve(null), const Locale('en'));
  });

  test('Choices survive new controllers; system clears the override', () async {
    await languages.load();
    expect(languages.language, AppLanguage.system);
    expect(languages.locale, isNull);
    for (final value in AppLanguage.values.skip(1)) {
      expect(await languages.select(value), true);
      final restored = LocaleController();
      await restored.load();
      expect(restored.language, value);
      expect(restored.locale?.languageCode, value.code);
      restored.dispose();
    }
    await languages.select(AppLanguage.system);
    expect(saved, isNull);
    final restored = LocaleController();
    await restored.load();
    expect(restored.language, AppLanguage.system);
    restored.dispose();
  });

  test('Invalid stored language and read errors use system', () async {
    saved = 'invalid';
    await languages.load();
    expect(languages.language, AppLanguage.system);
    final broken = LocaleController(
      channel: const MethodChannel('missing/preferences'),
    );
    await broken.load();
    expect(broken.locale, isNull);
    broken.dispose();
  });

  test('Write failure retains the last language', () async {
    await languages.select(AppLanguage.japanese);
    failSave = true;
    expect(await languages.select(AppLanguage.english), false);
    expect(languages.language, AppLanguage.japanese);
    expect(saved, 'ja');
    expect(languages.saving, false);
  });

  test('Concurrent changes cannot reorder saved preference', () async {
    await languages.load();
    final finished = Completer<void>();
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(preferences, (call) async {
          await finished.future;
          saved = (call.arguments as Map)['language'] as String?;
          return null;
        });
    final selecting = languages.select(AppLanguage.japanese);
    await Future<void>.delayed(Duration.zero);
    expect(await languages.select(AppLanguage.english), false);
    finished.complete();
    expect(await selecting, true);
    expect(languages.language, AppLanguage.japanese);
    expect(saved, 'ja');
  });

  test('All three catalogs and privacy policies are complete', () async {
    final template =
        jsonDecode(
              await rootBundle.loadString('assets/brand/app-information.json'),
            )
            as Map<String, dynamic>;
    final information = AppInformation.fromJson(template);
    for (final locale in AppLocalizations.supportedLocales) {
      final l = lookupAppLocalizations(locale);
      expect(fishCollection(l).length, 10);
      expect(fishCollection(l).map((fish) => fish.$1).toSet().length, 10);
      for (final notice in NoticeCode.values) {
        expect(AppNotice(notice, count: 2).resolve(l), isNotEmpty);
      }
      final info = information.localized(l);
      expect(info.privacySections.length, 6);
      expect(
        info.privacySections.every(
          (section) => section.title.isNotEmpty && section.body.isNotEmpty,
        ),
        true,
      );
      expect(info.tagline, l.tagline);
      if (locale.languageCode == 'en') {
        expect(info.privacyIntro, startsWith('This policy'));
        expect(info.privacySections[4].body, contains('Language preferences'));
      }
      if (locale.languageCode == 'ja') {
        expect(info.privacyIntro, startsWith('このポリシー'));
        expect(info.privacySections[4].body, contains('言語設定'));
      }
    }
  });

  testWidgets(
    'Settings selection updates open routes and retains scene state',
    (tester) async {
      tester.binding.platformDispatcher.localesTestValue = const [Locale('zh')];
      addTearDown(tester.binding.platformDispatcher.clearLocalesTestValue);
      final session = AquariumSession()
        ..ready = true
        ..count = 4
        ..night = true
        ..view = AquariumView.side
        ..quality = RenderQuality.detailed;
      final commands = <String>[];
      session.attach((command) async {
        commands.add(command['action'] as String);
        session.handleEvent(
          jsonEncode({
            'type': 'state',
            'ready': true,
            'count': 4,
            'night': true,
            'view': 'side',
            'quality': 'detailed',
            'requestId': command['requestId'],
          }),
        );
      }, () async => '{}');
      await languages.load();
      await tester.pumpWidget(
        OneAquariumApp(
          session: session,
          scene: const _Scene(),
          localeController: languages,
        ),
      );
      await tester.pumpAndSettle();
      final scene = tester.state<_SceneState>(find.byType(_Scene));
      final purchases = session.purchases;
      await tester.tap(find.byTooltip('设置'));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const ValueKey('language-settings')));
      await tester.pumpAndSettle();
      commands.clear();
      for (final value in [
        AppLanguage.arabic,
        AppLanguage.english,
        AppLanguage.japanese,
        AppLanguage.chinese,
      ]) {
        await tester.ensureVisible(find.byKey(ValueKey('language-${value.name}')));
        await tester.tap(find.byKey(ValueKey('language-${value.name}')));
        await tester.pumpAndSettle();
        final l = lookupAppLocalizations(Locale(value.code!));
        expect(find.text(l.language), findsOneWidget);
        expect(find.byTooltip(l.back), findsOneWidget);
        expect(saved, value.code);
        expect(Directionality.of(tester.element(find.byType(LanguagePage))), value == AppLanguage.arabic ? TextDirection.rtl : TextDirection.ltr);
        expect(
          tester.state<_SceneState>(find.byType(_Scene, skipOffstage: false)),
          same(scene),
        );
        expect(session.purchases, same(purchases));
        expect(session.count, 4);
        expect(session.night, true);
        expect(session.view, AquariumView.side);
        expect(session.quality, RenderQuality.detailed);
        expect(commands, isEmpty);
      }
      await tester.tap(find.byTooltip('返回'));
      await tester.pumpAndSettle();
      expect(find.text('设置'), findsOneWidget);
      expect(find.text('中文'), findsOneWidget);
      await tester.pumpWidget(const SizedBox.shrink());
      session.dispose();
    },
  );

  testWidgets('System language reacts while a manual language stays fixed', (
    tester,
  ) async {
    tester.binding.platformDispatcher.localesTestValue = const [
      Locale('zh', 'TW'),
    ];
    addTearDown(tester.binding.platformDispatcher.clearLocalesTestValue);
    final session = AquariumSession()..ready = true;
    await tester.pumpWidget(
      OneAquariumApp(
        session: session,
        scene: const _Scene(),
        localeController: languages,
      ),
    );
    await tester.pumpAndSettle();
    expect(find.byTooltip('设置'), findsOneWidget);
    tester.binding.platformDispatcher.localesTestValue = const [
      Locale('ja', 'JP'),
    ];
    await tester.pumpAndSettle();
    expect(find.byTooltip('設定'), findsOneWidget);
    await languages.select(AppLanguage.english);
    await tester.pumpAndSettle();
    tester.binding.platformDispatcher.localesTestValue = const [Locale('zh')];
    await tester.pumpAndSettle();
    expect(find.byTooltip('Settings'), findsOneWidget);
    await languages.select(AppLanguage.system);
    await tester.pumpAndSettle();
    expect(find.byTooltip('设置'), findsOneWidget);
    tester.binding.platformDispatcher.localesTestValue = const [Locale('fr')];
    await tester.pumpAndSettle();
    expect(find.byTooltip('Settings'), findsOneWidget);
    await tester.pumpWidget(const SizedBox.shrink());
    session.dispose();
  });

  testWidgets('Purchase feedback is translated again when language changes', (
    tester,
  ) async {
    final purchases = PurchaseController(supported: false);
    await purchases.restore();
    final session = AquariumSession(purchases: purchases);
    await languages.load();
    await languages.select(AppLanguage.english);
    Widget host() => LocaleScope(
      controller: languages,
      child: AnimatedBuilder(
        animation: languages,
        builder: (_, _) => MaterialApp(
          locale: languages.locale,
          theme: AquariumTheme.data,
          supportedLocales: AppLocalizations.supportedLocales,
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          home: PurchasesPage(purchases: purchases),
        ),
      ),
    );
    await tester.pumpWidget(host());
    await tester.pumpAndSettle();
    expect(
      find.text(lookupAppLocalizations(const Locale('en')).restoreOnDevice),
      findsOneWidget,
    );
    await languages.select(AppLanguage.japanese);
    await tester.pumpAndSettle();
    expect(
      find.text(lookupAppLocalizations(const Locale('ja')).restoreOnDevice),
      findsOneWidget,
    );
    await tester.pumpWidget(const SizedBox.shrink());
    session.dispose();
    purchases.dispose();
  });

  testWidgets('Three languages fit phone, landscape, tablet and large text', (
    tester,
  ) async {
    final purchases = PurchaseController(supported: false);
    final session = AquariumSession(purchases: purchases)..ready = true;
    final information = (await tester.runAsync(AppInformation.load))!;
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(tester.view.resetPhysicalSize);
    for (final locale in AppLocalizations.supportedLocales) {
      for (final size in [
        const Size(375, 812),
        const Size(812, 375),
        const Size(768, 1024),
        const Size(1194, 834),
      ]) {
        for (final scale in [1.0, 3.2]) {
          tester.view.physicalSize = size;
          for (final page in [
            LanguagePage(languages: languages),
            SettingsPage(session: session, purchases: purchases),
            PictureSettingsPage(session: session),
            AboutPage(information: information),
            PrivacyPage(information: information),
            PurchasesPage(purchases: purchases),
            AquariumScreen(session: session, scene: const _Scene()),
            Scaffold(body: FishCollectionSheet(residents: const [], purchases: purchases, onRemove: session.removeFish)),
            Scaffold(body: FishCollectionSheet(
              residents: List.generate(6, (i) => (id: i+1, species: 'glasscatfish')),
              purchases: purchases, onRemove: session.removeFish,
            )),
            Scaffold(body: SceneryCollectionSheet(current: AquariumScenery.garden, purchases: purchases)),
          ]) {
            await tester.pumpWidget(
              LocaleScope(
                controller: languages,
                child: MaterialApp(
                  key: UniqueKey(),
                  locale: locale,
                  theme: AquariumTheme.data,
                  supportedLocales: AppLocalizations.supportedLocales,
                  localizationsDelegates:
                      AppLocalizations.localizationsDelegates,
                  builder: (context, child) => MediaQuery(
                    data: MediaQuery.of(context).copyWith(
                      textScaler: TextScaler.linear(scale),
                      disableAnimations: true,
                    ),
                    child: child!,
                  ),
                  home: page,
                ),
              ),
            );
            await tester.pumpAndSettle();
            expect(
              tester.takeException(),
              isNull,
              reason: '$locale $size $scale ${page.runtimeType}',
            );
          }
        }
      }
    }
    await tester.pumpWidget(const SizedBox.shrink());
    session.dispose();
    purchases.dispose();
  });
}
