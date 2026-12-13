import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../aquarium/aquarium_renderer.dart';
import '../aquarium/aquarium_session.dart';
import 'aquarium_theme.dart';
import 'collection_sheets.dart';
import 'settings_pages.dart';
import '../purchases/purchase_controller.dart';
import '../l10n/locale_controller.dart';

class AquariumScreen extends StatefulWidget {
  const AquariumScreen({super.key, this.session, this.scene});
  final AquariumSession? session;
  final Widget? scene;

  @override
  State<AquariumScreen> createState() => _AquariumScreenState();
}

class _AquariumScreenState extends State<AquariumScreen>
    with WidgetsBindingObserver {
  late final AquariumSession session;
  late final PurchaseController purchases;
  late final bool ownsPurchases;
  final rendererKey = GlobalKey<AquariumRendererState>();
  bool immersive = false;
  bool collectionOpen = false, appActive = true;
  int lastNotice = 0;
  int lastPurchaseNotice = 0;

  @override
  void initState() {
    super.initState();
    final features =
        WidgetsBinding.instance.platformDispatcher.accessibilityFeatures;
    session =
        widget.session ??
        AquariumSession(
          reducedMotion: features.reduceMotion || features.disableAnimations,
        );
    ownsPurchases = session.purchases == null;
    purchases = session.purchases ?? PurchaseController();
    session.purchases = purchases;
    purchases.addListener(_purchasesChanged);
    unawaited(purchases.refresh());
    WidgetsBinding.instance.addObserver(this);
    session.addListener(_noticeChanged);
  }

  void _purchasesChanged() {
    unawaited(session.syncAccess());
    if (lastPurchaseNotice != purchases.noticeId && purchases.message != null) {
      lastPurchaseNotice = purchases.noticeId;
      session.showNotice(purchases.message!);
    }
  }

  void _noticeChanged() {
    if (lastNotice == session.noticeId || session.notice == null) return;
    lastNotice = session.noticeId;
    final message = session.notice!;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(message.resolve(context.strings)),
          duration: const Duration(seconds: 3),
        ),
      );
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    appActive = state == AppLifecycleState.resumed;
    unawaited(session.setActive(appActive && !collectionOpen));
    if (appActive) unawaited(purchases.refresh());
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    session.removeListener(_noticeChanged);
    purchases.removeListener(_purchasesChanged);
    if (ownsPurchases) {
      session.purchases = null;
      purchases.dispose();
    }
    unawaited(session.setActive(false));
    if (widget.session == null) session.dispose();
    super.dispose();
  }

  void _setImmersive(bool value) {
    HapticFeedback.selectionClick();
    setState(() => immersive = value);
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: !immersive,
    onPopInvokedWithResult: (didPop, result) {
      if (!didPop && immersive) _setImmersive(false);
    },
    child: Scaffold(
      body: AnimatedBuilder(
        animation: session,
        builder: (context, _) => Stack(
          children: [
            Positioned.fill(
              child:
                  widget.scene ??
                  AquariumRenderer(key: rendererKey, session: session),
            ),
            if (!immersive)
              Positioned.fill(
                child: IgnorePointer(
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        colors: [
                          session.scenery.scrim.withValues(alpha: .68),
                          session.scenery.scrim.withValues(alpha: 0),
                          session.scenery.scrim.withValues(alpha: 0),
                          session.scenery.scrim.withValues(alpha: .96),
                        ],
                        stops: [0, .26, .52, 1],
                      ),
                    ),
                  ),
                ),
              ),
            if (!immersive)
              SafeArea(
                child: LayoutBuilder(
                  builder: (context, available) {
                    // Use the current window, including Split View / Stage Manager.
                    // A landscape phone is wide but too short for the tablet layout.
                    final tablet =
                        available.maxWidth >= 600 && available.maxHeight >= 540;
                    final inset = tablet ? 32.0 : 16.0;
                    return Padding(
                      padding: EdgeInsets.symmetric(
                        horizontal: inset,
                        vertical: tablet ? 24 : 8,
                      ),
                      child: LayoutBuilder(
                        builder: (context, constraints) {
                          if (_largeText) return _accessibleLayout();
                          final landscape =
                              constraints.maxWidth > constraints.maxHeight;
                          if (tablet) return _tabletLayout(constraints);
                          return Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              _header(landscape),
                              const Spacer(),
                              if (landscape)
                                Row(
                                  crossAxisAlignment: CrossAxisAlignment.end,
                                  children: [
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          _caption(),
                                          const SizedBox(height: 8),
                                          _views(),
                                        ],
                                      ),
                                    ),
                                    const SizedBox(width: 16),
                                    Flexible(child: _dock()),
                                  ],
                                )
                              else ...[
                                Center(child: _views()),
                                const SizedBox(height: 16),
                                _caption(),
                                const SizedBox(height: 16),
                                Center(
                                  child: ConstrainedBox(
                                    constraints: const BoxConstraints(
                                      maxWidth: 400,
                                    ),
                                    child: _dock(),
                                  ),
                                ),
                              ],
                            ],
                          );
                        },
                      ),
                    );
                  },
                ),
              ),
            if (immersive)
              Positioned.fill(
                child: SafeArea(
                  child: Align(
                    alignment: AlignmentDirectional.topEnd,
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: _RoundButton(
                        label: context.strings.exitImmersive,
                        icon: Icons.fullscreen_exit_outlined,
                        onPressed: () => _setImmersive(false),
                      ),
                    ),
                  ),
                ),
              ),
            if (!session.ready) Positioned.fill(child: _loading()),
          ],
        ),
      ),
    ),
  );

  Widget _tabletLayout(BoxConstraints constraints) {
    final wide =
        constraints.maxWidth >= 1000 &&
        MediaQuery.textScalerOf(context).scale(14) <= 19;
    return Column(
      key: const ValueKey('tablet-layout'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _header(false),
        const Spacer(),
        Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 1200),
            child: wide
                ? Row(
                    crossAxisAlignment: CrossAxisAlignment.center,
                    children: [
                      Expanded(child: _caption()),
                      const SizedBox(width: 28),
                      _views(),
                      const SizedBox(width: 28),
                      SizedBox(width: 340, child: _dock()),
                    ],
                  )
                : Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (constraints.maxWidth >= 650 &&
                          MediaQuery.textScalerOf(context).scale(14) <= 19)
                        Row(
                          children: [
                            Expanded(child: _caption()),
                            const SizedBox(width: 24),
                            _views(),
                          ],
                        )
                      else ...[
                        _caption(),
                        const SizedBox(height: 16),
                        _views(),
                      ],
                      const SizedBox(height: 24),
                      ConstrainedBox(
                        constraints: const BoxConstraints(maxWidth: 400),
                        child: _dock(),
                      ),
                    ],
                  ),
          ),
        ),
      ],
    );
  }

  bool get _largeText => MediaQuery.textScalerOf(context).scale(14) > 20;

  Widget _accessibleLayout() => SingleChildScrollView(
    child: Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 600),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            _header(false),
            const SizedBox(height: 32),
            _caption(),
            const SizedBox(height: 24),
            _views(),
            const SizedBox(height: 16),
            _accessibleDock(),
            const SizedBox(height: 24),
          ],
        ),
      ),
    ),
  );

  Widget _accessibleDock() => _Surface(
    child: Column(
      children: [
        for (final row in [
          [
            _DockAction(
              label: session.feeding ? context.strings.feeding : context.strings.feed,
              icon: Icons.grain_outlined,
              selected: session.feeding,
              onPressed: session.ready && session.count > 0 ? () => unawaited(session.setFeeding(!session.feeding)) : null,
            ),
            _DockAction(
              label: context.strings.fishManager,
              icon: Icons.set_meal_outlined,
              onPressed: session.ready ? _showFish : null,
            ),
          ],
          [
            _DockAction(
              label: context.strings.changeScenery,
              icon: session.scenery.icon,
              onPressed: session.ready ? _showScenery : null,
            ),
            _DockAction(
              label: context.strings.immersive,
              icon: Icons.fullscreen_outlined,
              onPressed: session.ready ? () => _setImmersive(true) : null,
            ),
          ],
        ])
          IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [for (final action in row) Expanded(child: action)],
            ),
          ),
      ],
    ),
  );

  BoxConstraints get _collectionConstraints => BoxConstraints(
    maxWidth: 560,
    maxHeight: MediaQuery.sizeOf(context).height * .92,
  );

  Widget _header(bool landscape) => Row(
    children: [
      Expanded(
        child: IgnorePointer(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                context.strings.appName,
                style: const TextStyle(
                  fontSize: 22,
                  color: AquariumTheme.text,
                  letterSpacing: 3,
                ),
              ),
              if (!landscape)
                Text(
                  context.strings.tagline,
                  style: const TextStyle(
                    color: AquariumTheme.muted,
                    fontSize: 12,
                    height: 1.7,
                  ),
                ),
            ],
          ),
        ),
      ),
      _RoundButton(
        label: session.night
            ? context.strings.switchDay
            : context.strings.switchNight,
        icon: session.night
            ? Icons.dark_mode_outlined
            : Icons.light_mode_outlined,
        selected: session.night,
        onPressed: session.ready
            ? () => unawaited(session.setNight(!session.night))
            : null,
      ),
      const SizedBox(width: 8),
      _RoundButton(
        label: session.sound
            ? context.strings.soundOff
            : context.strings.soundOn,
        icon: session.sound
            ? Icons.volume_up_outlined
            : Icons.volume_off_outlined,
        selected: session.sound,
        onPressed: session.ready
            ? () => unawaited(session.setSound(!session.sound))
            : null,
      ),
      const SizedBox(width: 8),
      _RoundButton(
        label: context.strings.settings,
        icon: Icons.settings_outlined,
        onPressed: _showSettings,
      ),
    ],
  );

  Widget _caption() {
    if (session.feeding) {
      return Wrap(
        crossAxisAlignment: WrapCrossAlignment.center,
        spacing: 8,
        children: [
          Text(
            context.strings.feedingHint,
            style: const TextStyle(color: AquariumTheme.text, fontSize: 14),
          ),
          TextButton(
            onPressed: () => unawaited(session.feedCenter()),
            child: Text(context.strings.feedCenter),
          ),
          IconButton(
            tooltip: context.strings.cancelFeeding,
            onPressed: () => unawaited(session.setFeeding(false)),
            icon: const Icon(Icons.close, size: 20),
          ),
        ],
      );
    }
    return Row(
      children: [
        const SizedBox(width: 3),
        Container(width: 24, height: 1, color: AquariumTheme.gold),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                session.scenery.title(context.strings),
                style: const TextStyle(color: AquariumTheme.text, fontSize: 16),
              ),
              Text(
                context.strings.aquariumCaption(
                  session.count,
                  session.night
                      ? context.strings.moonlight
                      : context.strings.daylight,
                ),
                style: const TextStyle(
                  color: AquariumTheme.muted,
                  fontSize: 12,
                  height: 1.8,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _views() => _largeText
      ? _Surface(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (final item in [
                (AquariumView.front, context.strings.frontView),
                (AquariumView.side, context.strings.sideView),
                (AquariumView.close, context.strings.closeView),
              ])
                Semantics(
                  selected: session.view == item.$1,
                  child: TextButton(
                    style: TextButton.styleFrom(
                      minimumSize: const Size.fromHeight(48),
                      foregroundColor: session.view == item.$1
                          ? AquariumTheme.gold
                          : AquariumTheme.muted,
                    ),
                    onPressed: session.ready ? () => unawaited(session.setView(item.$1)) : null,
                    child: Text(item.$2),
                  ),
                ),
            ],
          ),
        )
      : _Surface(
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        for (final item in [
          (AquariumView.front, context.strings.frontView),
          (AquariumView.side, context.strings.sideView),
          (AquariumView.close, context.strings.closeView),
        ])
          Flexible(
            child: Semantics(
              selected: session.view == item.$1,
              child: TextButton(
                style: TextButton.styleFrom(
                  minimumSize: const Size(72, 48),
                  padding: const EdgeInsets.symmetric(horizontal: 14),
                  foregroundColor: session.view == item.$1
                      ? AquariumTheme.gold
                      : AquariumTheme.muted,
                ),
                onPressed: session.ready
                    ? () => unawaited(session.setView(item.$1))
                    : null,
                child: Text(item.$2),
              ),
            ),
          ),
      ],
    ),
  );

  Widget _dock() => _Surface(
    child: Padding(
      padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 8),
      child: IntrinsicHeight(
        child: Row(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Expanded(
              child: _DockAction(
                label: session.feeding
                    ? context.strings.feeding
                    : context.strings.feed,
                icon: Icons.grain_outlined,
                selected: session.feeding,
                onPressed: session.ready && session.count > 0
                    ? () => unawaited(session.setFeeding(!session.feeding))
                    : null,
              ),
            ),
            const _DockDivider(),
            Expanded(
              child: _DockAction(
                label: context.strings.fishManager,
                icon: Icons.set_meal_outlined,
                onPressed: session.ready ? _showFish : null,
              ),
            ),
            const _DockDivider(),
            Expanded(
              child: _DockAction(
                label: context.strings.changeScenery,
                icon: session.scenery.icon,
                onPressed: session.ready ? _showScenery : null,
              ),
            ),
            const _DockDivider(),
            Expanded(
              child: _DockAction(
                label: context.strings.immersive,
                icon: Icons.fullscreen_outlined,
                onPressed: session.ready ? () => _setImmersive(true) : null,
              ),
            ),
          ],
        ),
      ),
    ),
  );

  Widget _loading() => ColoredBox(
    color: AquariumTheme.water,
    child: SafeArea(
      child: Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                session.error == null
                    ? Icons.set_meal_outlined
                    : Icons.water_outlined,
                color: AquariumTheme.gold,
                size: 48,
              ),
              const SizedBox(height: 24),
              Text(
                session.error == null
                    ? context.strings.waking
                    : context.strings.openFailed,
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.titleLarge,
              ),
              const SizedBox(height: 12),
              Text(
                session.error?.resolve(context.strings) ??
                    context.strings.loadingHint,
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 24),
              if (session.error == null)
                const SizedBox(
                  width: 24,
                  height: 24,
                  child: CircularProgressIndicator(strokeWidth: 2),
                )
              else
                FilledButton(
                  onPressed: () =>
                      unawaited(rendererKey.currentState?.reload()),
                  child: Text(context.strings.reopen),
                ),
            ],
          ),
        ),
      ),
    ),
  );

  Future<void> _showFish() async {
    HapticFeedback.selectionClick();
    collectionOpen = true;
    unawaited(session.setActive(false));
    try {
      final id = await showModalBottomSheet<String>(
        context: context,
        useSafeArea: true,
        isScrollControlled: true,
        constraints: _collectionConstraints,
        builder: (_) => AnimatedBuilder(
          animation: session,
          builder: (_, _) => FishCollectionSheet(
            residents: session.residents,
            onRemove: session.removeFish,
            purchases: purchases,
            onSelected: (id) => unawaited(session.prepareFish(id)),
          ),
        ),
      );
      if (id != null) await session.addFish(id);
    } finally {
      collectionOpen = false;
      if (mounted) unawaited(session.setActive(appActive));
    }
  }

  Future<void> _showScenery() async {
    HapticFeedback.selectionClick();
    collectionOpen = true;
    unawaited(session.setActive(false));
    try {
      final scenery = await showModalBottomSheet<AquariumScenery>(
        context: context,
        useSafeArea: true,
        isScrollControlled: true,
        constraints: _collectionConstraints,
        builder: (_) => SceneryCollectionSheet(
          current: session.scenery,
          purchases: purchases,
        ),
      );
      if (scenery != null) await session.setScenery(scenery);
    } finally {
      collectionOpen = false;
      if (mounted) unawaited(session.setActive(appActive));
    }
  }

  Future<void> _showSettings() async {
    HapticFeedback.selectionClick();
    collectionOpen = true;
    unawaited(session.setActive(false));
    try {
      await Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => SettingsPage(session: session, purchases: purchases),
        ),
      );
    } finally {
      collectionOpen = false;
      if (mounted) unawaited(session.setActive(appActive));
    }
  }
}

class _Surface extends StatelessWidget {
  const _Surface({required this.child});
  final Widget child;
  @override
  Widget build(BuildContext context) => Material(
    color: AquariumTheme.surface.withValues(alpha: .94),
    shape: RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(24),
      side: BorderSide(color: AquariumTheme.muted.withValues(alpha: .18)),
    ),
    clipBehavior: Clip.antiAlias,
    child: child,
  );
}

class _RoundButton extends StatelessWidget {
  const _RoundButton({
    required this.label,
    required this.icon,
    this.onPressed,
    this.selected = false,
  });
  final String label;
  final IconData icon;
  final VoidCallback? onPressed;
  final bool selected;
  @override
  Widget build(BuildContext context) => Semantics(
    toggled: selected,
    child: _Surface(
      child: IconButton(
        tooltip: label,
        constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
        color: selected ? AquariumTheme.gold : AquariumTheme.text,
        onPressed: onPressed,
        icon: Icon(icon),
      ),
    ),
  );
}

class _DockAction extends StatelessWidget {
  const _DockAction({
    required this.label,
    required this.icon,
    this.onPressed,
    this.selected = false,
  });
  final String label;
  final IconData icon;
  final VoidCallback? onPressed;
  final bool selected;
  @override
  Widget build(BuildContext context) => TextButton(
    style: TextButton.styleFrom(
      minimumSize: const Size(64, 64),
      padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 8),
      foregroundColor: selected ? AquariumTheme.gold : AquariumTheme.text,
    ),
    onPressed: onPressed,
    child: Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        ExcludeSemantics(child: Icon(icon, size: 24)),
        const SizedBox(height: 4),
        Text(label, textAlign: TextAlign.center),
      ],
    ),
  );
}

class _DockDivider extends StatelessWidget {
  const _DockDivider();
  @override
  Widget build(BuildContext context) => Center(
    child: Container(
      width: 1,
      height: 24,
      color: AquariumTheme.muted.withValues(alpha: .18),
    ),
  );
}
