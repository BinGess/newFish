import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../aquarium/aquarium_session.dart';
import 'aquarium_theme.dart';
import '../purchases/purchase_controller.dart';
import '../purchases/purchase_catalog.dart';
import 'purchase_widgets.dart';
import 'collection_sheets.dart';
import '../l10n/app_localizations.dart';
import '../l10n/locale_controller.dart';

class AppInformation {
  AppInformation.fromJson(Map<String, dynamic> json)
    : _json = json,
      name = json['name'] as String,
      tagline = json['tagline'] as String,
      feedbackEmail = const String.fromEnvironment('FEEDBACK_EMAIL').isNotEmpty
          ? const String.fromEnvironment('FEEDBACK_EMAIL')
          : json['feedbackEmail'] as String,
      privacyUpdated = json['privacyUpdated'] as String,
      privacyIntro = json['privacyIntro'] as String,
      privacySections = (json['privacySections'] as List)
          .map(
            (section) => (
              title: section['title'] as String,
              body: section['body'] as String,
            ),
          )
          .toList();

  final String name, tagline, feedbackEmail, privacyUpdated, privacyIntro;
  final Map<String, dynamic> _json;
  final List<({String title, String body})> privacySections;
  bool get hasFeedbackEmail =>
      RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$').hasMatch(feedbackEmail);

  AppInformation localized(AppLocalizations strings) {
    final translations = _json['localizations'] as Map?;
    final values = translations?[strings.localeName] as Map?;
    return values == null
        ? this
        : AppInformation.fromJson({..._json, ...Map<String, dynamic>.from(values)});
  }

  static Future<AppInformation> load() async => AppInformation.fromJson(
    jsonDecode(await rootBundle.loadString('assets/brand/app-information.json'))
        as Map<String, dynamic>,
  );
}

List<(RenderQuality, String, String, IconData)> qualityOptions(AppLocalizations l) => [
  (RenderQuality.smooth, l.qualitySmooth, l.qualitySmoothDescription, Icons.air_outlined),
  (RenderQuality.balanced, l.qualityBalanced, l.qualityBalancedDescription, Icons.balance_outlined),
  (
    RenderQuality.detailed,
    l.qualityDetailed,
    l.qualityDetailedDescription,
    Icons.auto_awesome_outlined,
  ),
];

class SettingsPage extends StatefulWidget {
  const SettingsPage({
    super.key,
    required this.session,
    required this.purchases,
  });
  final AquariumSession session;
  final PurchaseController purchases;

  @override
  State<SettingsPage> createState() => _SettingsPageState();
}

class _SettingsPageState extends State<SettingsPage> {
  late final information = AppInformation.load();

  @override
  Widget build(BuildContext context) => _Page(
    title: context.strings.settings,
    children: [
      _Introduction(title: context.strings.settingsTitle, description: context.strings.settingsDescription),
      if (LocaleScope.maybeOf(context) case final languages?) ...[
        _Card(
          child: _NavigationRow(
            key: const ValueKey('language-settings'),
            icon: Icons.language_outlined,
            title: context.strings.language,
            subtitle: languages.language.label(context.strings),
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => LanguagePage(languages: languages),
              ),
            ),
          ),
        ),
        const SizedBox(height: 16),
      ],
      AnimatedBuilder(
        animation: widget.session,
        builder: (context, _) => _Card(
          child: _NavigationRow(
            icon: Icons.tune_outlined,
            title: context.strings.pictureSettings,
            subtitle:
                context.strings.pictureSummary(qualityOptions(context.strings)[widget.session.quality.index].$2),
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => PictureSettingsPage(session: widget.session),
              ),
            ),
          ),
        ),
      ),
      const SizedBox(height: 16),
      AnimatedBuilder(
        animation: widget.purchases,
        builder: (context, _) => _Card(
          child: _NavigationRow(
            icon: Icons.shopping_bag_outlined,
            title: context.strings.purchases,
            subtitle: context.strings.ownedItems(widget.purchases.owned.length),
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => PurchasesPage(purchases: widget.purchases),
              ),
            ),
          ),
        ),
      ),
      const SizedBox(height: 16),
      FutureBuilder<AppInformation>(
        future: information,
        builder: (context, snapshot) => _Card(
          child: _NavigationRow(
            icon: Icons.info_outline,
            title: context.strings.about,
            subtitle: snapshot.hasError ? context.strings.informationUnavailable : context.strings.aboutSummary,
            onTap: snapshot.hasData
                ? () => Navigator.of(context).push(
                    MaterialPageRoute<void>(
                      builder: (_) => AboutPage(
                        information: snapshot.data!,
                        purchases: widget.purchases,
                      ),
                    ),
                  )
                : null,
          ),
        ),
      ),
      AnimatedBuilder(
        animation: widget.purchases.easterEgg,
        builder: (context, _) {
          final egg = widget.purchases.easterEgg;
          if (!egg.revealed) return const SizedBox.shrink();
          return Padding(
            padding: const EdgeInsets.only(top: 16),
            child: _Card(
              child: SwitchListTile.adaptive(
                key: const ValueKey('easter-egg-switch'),
                contentPadding: const EdgeInsets.symmetric(
                  horizontal: 20,
                  vertical: 12,
                ),
                title: Text(context.strings.easterEgg),
                subtitle: Text(
                  egg.saving ? context.strings.saving : context.strings.easterEggDescription,
                ),
                value: egg.enabled,
                onChanged: egg.saving
                    ? null
                    : (value) async {
                        HapticFeedback.selectionClick();
                        final saved = await egg.setEnabled(value);
                        if (!saved && context.mounted) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(content: Text(context.strings.easterEggSaveFailed)),
                          );
                        }
                      },
              ),
            ),
          );
        },
      ),
    ],
  );
}

class LanguagePage extends StatelessWidget {
  const LanguagePage({super.key, required this.languages});
  final LocaleController languages;

  Future<void> _select(BuildContext context, AppLanguage value) async {
    HapticFeedback.selectionClick();
    final saved = await languages.select(value);
    if (!saved && context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(context.strings.languageSaveFailed)),
      );
    }
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
    animation: languages,
    builder: (context, _) => _Page(
      title: context.strings.language,
      children: [
        _Introduction(
          title: context.strings.languageTitle,
          description: context.strings.languageDescription,
        ),
        for (final value in AppLanguage.values) ...[
          _Card(
            selected: languages.language == value,
            child: Semantics(
              selected: languages.language == value,
              child: ListTile(
                key: ValueKey('language-${value.name}'),
                contentPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
                title: Text(value.label(context.strings)),
                subtitle: value == AppLanguage.system
                    ? Text(context.strings.systemLanguage(
                        AppLanguage.values.firstWhere(
                          (value) => value.code == languages.systemLocale.languageCode,
                        ).nativeName,
                      ))
                    : null,
                trailing: ExcludeSemantics(
                  child: Icon(
                    languages.language == value
                        ? Icons.check_circle_outline
                        : Icons.circle_outlined,
                    color: languages.language == value
                        ? AquariumTheme.gold
                        : AquariumTheme.muted,
                  ),
                ),
                onTap: languages.saving ? null : () => _select(context, value),
              ),
            ),
          ),
          const SizedBox(height: 12),
        ],
        const SizedBox(height: 12),
        Text(languages.saving ? context.strings.saving : context.strings.languageFallback),
      ],
    ),
  );
}

class PurchasesPage extends StatelessWidget {
  const PurchasesPage({super.key, required this.purchases});
  final PurchaseController purchases;
  @override
  Widget build(BuildContext context) => AnimatedBuilder(
    animation: purchases,
    builder: (context, _) => _Page(
      title: context.strings.purchases,
      children: [
        _Introduction(
          title: context.strings.purchasesTitle,
          description: context.strings.purchasesDescription,
        ),
        _Card(
          child: Padding(
            padding: const EdgeInsets.all(20),
            child: PurchaseHelp(purchases: purchases),
          ),
        ),
        const SizedBox(height: 24),
        Text(context.strings.fishSpecies, style: const TextStyle(color: AquariumTheme.text)),
        for (final fish in fishCollection(context.strings)) ...[
          const SizedBox(height: 12),
          _Card(
            child: ListTile(
              title: Text(fish.$2),
              trailing: Text(
                accessLabel(context.strings, purchases, PurchaseCatalog.fishProduct(fish.$1)),
              ),
            ),
          ),
        ],
        const SizedBox(height: 24),
        Text(context.strings.sceneries, style: const TextStyle(color: AquariumTheme.text)),
        for (final scenery in AquariumScenery.values) ...[
          const SizedBox(height: 12),
          _Card(
            child: ListTile(
              title: Text(scenery.title(context.strings)),
              trailing: Text(
                accessLabel(
                  context.strings,
                  purchases,
                  PurchaseCatalog.sceneryProduct(scenery.name),
                ),
              ),
            ),
          ),
        ],
        const SizedBox(height: 24),
        Text(
          context.strings.purchaseInstructions,
        ),
      ],
    ),
  );
}

class PictureSettingsPage extends StatefulWidget {
  const PictureSettingsPage({super.key, required this.session});
  final AquariumSession session;

  @override
  State<PictureSettingsPage> createState() => _PictureSettingsPageState();
}

class _PictureSettingsPageState extends State<PictureSettingsPage> {
  bool updating = false;

  Future<void> _select(RenderQuality quality) async {
    if (quality == widget.session.quality || updating) return;
    HapticFeedback.selectionClick();
    setState(() => updating = true);
    try {
      await widget.session.setQuality(quality);
    } finally {
      if (mounted) setState(() => updating = false);
    }
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
    animation: widget.session,
    builder: (context, _) => _Page(
      title: context.strings.pictureSettings,
      children: [
        _Introduction(
          title: context.strings.pictureTitle,
          description: context.strings.pictureDescription,
        ),
        Text(context.strings.pictureDetail, style: const TextStyle(color: AquariumTheme.text)),
        const SizedBox(height: 16),
        for (final option in qualityOptions(context.strings)) ...[
          _Card(
            selected: widget.session.quality == option.$1,
            child: Semantics(
              selected: widget.session.quality == option.$1,
              child: ListTile(
                contentPadding: const EdgeInsets.symmetric(
                  horizontal: 20,
                  vertical: 12,
                ),
                leading: ExcludeSemantics(
                  child: Icon(option.$4, color: AquariumTheme.gold),
                ),
                title: Text(option.$2),
                subtitle: Text(option.$3),
                trailing: ExcludeSemantics(
                  child: Icon(
                    widget.session.quality == option.$1
                        ? Icons.check_circle_outline
                        : Icons.circle_outlined,
                    color: widget.session.quality == option.$1
                        ? AquariumTheme.gold
                        : AquariumTheme.muted,
                  ),
                ),
                onTap: widget.session.ready && !updating
                    ? () => _select(option.$1)
                    : null,
              ),
            ),
          ),
          const SizedBox(height: 12),
        ],
        Padding(
          padding: const EdgeInsets.only(top: 12),
          child: Text(
            updating ? context.strings.pictureApplying : context.strings.pictureApplied,
            style: Theme.of(context).textTheme.bodyMedium,
          ),
        ),
      ],
    ),
  );
}

class AboutPage extends StatefulWidget {
  const AboutPage({
    super.key,
    required this.information,
    required this.purchases,
  });
  final AppInformation information;
  final PurchaseController purchases;

  @override
  State<AboutPage> createState() => _AboutPageState();
}

class _AboutPageState extends State<AboutPage> {
  AppInformation get information => widget.information;
  Timer? _tapReset;
  int _logoTaps = 0;

  void _tapLogo() {
    _tapReset?.cancel();
    _logoTaps++;
    if (_logoTaps < 3) {
      _tapReset = Timer(const Duration(seconds: 1), () => _logoTaps = 0);
      return;
    }
    _logoTaps = 0;
    unawaited(_reveal());
  }

  Future<void> _reveal() async {
    final saved = await widget.purchases.easterEgg.reveal();
    if (!mounted) return;
    HapticFeedback.lightImpact();
    final messenger = ScaffoldMessenger.of(context);
    messenger.hideCurrentSnackBar();
    messenger.showSnackBar(
      SnackBar(content: Text(saved ? context.strings.easterEggFound : context.strings.easterEggRevealFailed)),
    );
  }

  @override
  void dispose() {
    _tapReset?.cancel();
    super.dispose();
  }

  Future<void> _copyEmail(BuildContext context) async {
    try {
      await Clipboard.setData(ClipboardData(text: information.feedbackEmail));
      if (context.mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(context.strings.emailCopied)));
      }
    } catch (_) {
      if (context.mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(context.strings.emailCopyFailed)));
      }
    }
  }

  @override
  Widget build(BuildContext context) => _Page(
    title: context.strings.about,
    children: [
      Padding(
        padding: const EdgeInsets.symmetric(vertical: 32),
        child: Column(
          children: [
            Semantics(
              label: context.strings.appLogo(information.name),
              image: true,
              button: true,
              onTap: _tapLogo,
              child: ExcludeSemantics(
                child: Material(
                  borderRadius: BorderRadius.circular(28),
                  clipBehavior: Clip.antiAlias,
                  child: InkWell(
                    key: const ValueKey('about-logo'),
                    onTap: _tapLogo,
                    child: Ink.image(
                      image: const AssetImage('assets/brand/app-logo.png'),
                      width: 112,
                      height: 112,
                      fit: BoxFit.cover,
                    ),
                  ),
                ),
              ),
            ),
            const SizedBox(height: 24),
            Text(
              information.name,
              style: Theme.of(context).textTheme.headlineMedium,
            ),
            const SizedBox(height: 8),
            Text(information.localized(context.strings).tagline),
          ],
        ),
      ),
      const SizedBox(height: 16),
      _Card(
        child: _NavigationRow(
          icon: Icons.shield_outlined,
          title: context.strings.privacy,
          subtitle: context.strings.privacySummary,
          onTap: () => Navigator.of(context).push(
            MaterialPageRoute<void>(
              builder: (_) => PrivacyPage(information: information),
            ),
          ),
        ),
      ),
      const SizedBox(height: 16),
      _Card(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const ExcludeSemantics(
                    child: Icon(Icons.mail_outline, color: AquariumTheme.gold),
                  ),
                  const SizedBox(width: 16),
                  Expanded(
                    child: Text(
                      context.strings.feedbackEmail,
                      style: const TextStyle(color: AquariumTheme.text, fontSize: 17),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              if (information.hasFeedbackEmail) ...[
                SelectableText(information.feedbackEmail),
                const SizedBox(height: 12),
                OutlinedButton.icon(
                  onPressed: () => _copyEmail(context),
                  icon: const Icon(Icons.copy_outlined, size: 18),
                  label: Text(context.strings.copyEmail),
                ),
              ] else
                Text(context.strings.emailNotSet),
            ],
          ),
        ),
      ),
    ],
  );
}

class PrivacyPage extends StatelessWidget {
  const PrivacyPage({super.key, required this.information});
  final AppInformation information;

  @override
  Widget build(BuildContext context) => _Page(
    title: context.strings.privacy,
    children: [
      Text(information.name, style: Theme.of(context).textTheme.headlineMedium),
      const SizedBox(height: 12),
      Text(context.strings.privacyUpdated(information.localized(context.strings).privacyUpdated)),
      const SizedBox(height: 24),
      Text(information.localized(context.strings).privacyIntro),
      for (final section in information.localized(context.strings).privacySections) ...[
        const SizedBox(height: 28),
        Text(section.title, style: Theme.of(context).textTheme.titleMedium),
        const SizedBox(height: 12),
        Text(section.body, style: const TextStyle(height: 1.9)),
      ],
    ],
  );
}

class _Page extends StatelessWidget {
  const _Page({required this.title, required this.children});
  final String title;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: AquariumTheme.water,
    appBar: AppBar(
      title: Text(title),
      backgroundColor: AquariumTheme.water,
      surfaceTintColor: Colors.transparent,
      leading: IconButton(
        tooltip: context.strings.back,
        onPressed: () => Navigator.of(context).pop(),
        icon: const Icon(Icons.arrow_back_ios_new, size: 20),
      ),
    ),
    body: SafeArea(
      top: false,
      child: SingleChildScrollView(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 600),
            child: Padding(
              padding: const EdgeInsets.fromLTRB(24, 16, 24, 40),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: children,
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

class _Introduction extends StatelessWidget {
  const _Introduction({required this.title, required this.description});
  final String title, description;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 24, bottom: 32),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(title, style: Theme.of(context).textTheme.headlineMedium),
        const SizedBox(height: 12),
        Text(description),
      ],
    ),
  );
}

class _Card extends StatelessWidget {
  const _Card({required this.child, this.selected = false});
  final Widget child;
  final bool selected;

  @override
  Widget build(BuildContext context) => Material(
    color: AquariumTheme.surface,
    shape: RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(20),
      side: BorderSide(
        color: selected
            ? AquariumTheme.gold
            : AquariumTheme.muted.withValues(alpha: .18),
      ),
    ),
    clipBehavior: Clip.antiAlias,
    child: child,
  );
}

class _NavigationRow extends StatelessWidget {
  const _NavigationRow({
    super.key,
    required this.icon,
    required this.title,
    required this.subtitle,
    this.onTap,
  });
  final IconData icon;
  final String title, subtitle;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => ListTile(
    contentPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
    leading: ExcludeSemantics(child: Icon(icon, color: AquariumTheme.gold)),
    title: Text(title),
    subtitle: Text(subtitle),
    trailing: const ExcludeSemantics(child: Icon(Icons.chevron_right)),
    onTap: onTap,
  );
}
