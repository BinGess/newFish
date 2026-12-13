import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'app_localizations.dart';

enum AppLanguage {
  system(null, ''),
  chinese('zh', '中文'),
  english('en', 'English'),
  japanese('ja', '日本語'),
  arabic('ar', 'العربية');

  const AppLanguage(this.code, this.nativeName);
  final String? code;
  final String nativeName;

  String label(AppLocalizations strings) =>
      this == system ? strings.followSystem : nativeName;
}

/// App-level language preference. Changing it never replaces the aquarium.
class LocaleController extends ChangeNotifier with WidgetsBindingObserver {
  LocaleController({MethodChannel? channel})
    : _channel = channel ?? const MethodChannel('app.oneaquarium/preferences') {
    WidgetsBinding.instance.addObserver(this);
  }

  final MethodChannel _channel;
  Future<void>? _loading;
  bool _disposed = false;
  bool saving = false;
  AppLanguage language = AppLanguage.system;
  Locale? get locale => language.code == null ? null : Locale(language.code!);
  Locale get systemLocale =>
      resolve(WidgetsBinding.instance.platformDispatcher.locales);

  /// Match by language so regional Chinese/English/Japanese variants work too.
  /// Unknown device languages use English; inspect the full preferred list.
  static Locale resolve(List<Locale>? locales) {
    for (final locale in locales ?? const <Locale>[]) {
      if (const ['zh', 'en', 'ja', 'ar'].contains(locale.languageCode)) {
        return Locale(locale.languageCode);
      }
    }
    return const Locale('en');
  }

  Future<void> load() => _loading ??= _load();

  Future<void> _load() async {
    try {
      final code = await _channel.invokeMethod<String>('getLanguage');
      if (_disposed) return;
      language = AppLanguage.values.firstWhere(
        (value) => value.code == code,
        orElse: () => AppLanguage.system,
      );
    } on PlatformException {
      // An unavailable preference store uses the device language.
    } on MissingPluginException {
      // Widget test hosts may have no native preferences bridge.
    }
    if (!_disposed) notifyListeners();
  }

  Future<bool> select(AppLanguage value) async {
    await load();
    if (_disposed || saving) return false;
    if (language == value) return true;
    saving = true;
    notifyListeners();
    try {
      await _channel.invokeMethod<void>('setLanguage', {
        'language': value.code,
      });
      if (_disposed) return false;
      language = value;
      return true;
    } on PlatformException {
      return false;
    } on MissingPluginException {
      return false;
    } finally {
      saving = false;
      if (!_disposed) notifyListeners();
    }
  }

  @override
  void didChangeLocales(List<Locale>? locales) {
    if (!_disposed) notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }
}

class LocaleScope extends InheritedNotifier<LocaleController> {
  const LocaleScope({
    super.key,
    required LocaleController controller,
    required super.child,
  }) : super(notifier: controller);

  static LocaleController? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<LocaleScope>()?.notifier;
}

extension AppStrings on BuildContext {
  // The fallback also supports isolated screen hosts in widget tests.
  AppLocalizations get strings =>
      Localizations.of<AppLocalizations>(this, AppLocalizations) ??
      lookupAppLocalizations(const Locale('zh'));
}
