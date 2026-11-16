import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'aquarium/aquarium_session.dart';
import 'ui/aquarium_screen.dart';
import 'ui/aquarium_theme.dart';
import 'l10n/app_localizations.dart';
import 'l10n/locale_controller.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // Follow the native device policy: three orientations on iPhone, all four
  // on iPad. Empty also allows iPad multitasking to manage window geometry.
  await SystemChrome.setPreferredOrientations([]);
  await SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
  SystemChrome.setSystemUIOverlayStyle(const SystemUiOverlayStyle(
    statusBarColor: Colors.transparent,
    statusBarIconBrightness: Brightness.light,
    statusBarBrightness: Brightness.dark,
    systemNavigationBarColor: Colors.transparent,
    systemNavigationBarIconBrightness: Brightness.light,
  ));
  final languages = LocaleController();
  await languages.load();
  runApp(OneAquariumApp(localeController: languages));
}

class OneAquariumApp extends StatefulWidget {
  const OneAquariumApp({
    super.key,
    this.session,
    this.scene,
    this.localeController,
  });
  final AquariumSession? session;
  final Widget? scene;
  final LocaleController? localeController;

  @override
  State<OneAquariumApp> createState() => _OneAquariumAppState();
}

class _OneAquariumAppState extends State<OneAquariumApp> {
  late final languages = widget.localeController ?? LocaleController();

  @override
  void initState() {
    super.initState();
    unawaited(languages.load());
  }

  @override
  void dispose() {
    if (widget.localeController == null) languages.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => LocaleScope(
    controller: languages,
    child: AnimatedBuilder(
      animation: languages,
      builder: (context, _) => MaterialApp(
        onGenerateTitle: (context) => context.strings.appName,
        debugShowCheckedModeBanner: false,
        theme: AquariumTheme.data,
        locale: languages.locale,
        supportedLocales: AppLocalizations.supportedLocales,
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        localeListResolutionCallback: (locales, _) =>
            LocaleController.resolve(locales),
        home: AquariumScreen(session: widget.session, scene: widget.scene),
      ),
    ),
  );
}
