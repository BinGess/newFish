import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../aquarium/aquarium_session.dart';
import 'aquarium_theme.dart';
import '../purchases/purchase_catalog.dart';
import '../purchases/purchase_controller.dart';
import 'purchase_widgets.dart';
import '../l10n/app_localizations.dart';
import '../l10n/locale_controller.dart';

extension SceneryPresentation on AquariumScenery {
  String title(AppLocalizations l) => switch (this) {
    AquariumScenery.garden => l.garden,
    AquariumScenery.zen => l.zen,
    AquariumScenery.reef => l.reef,
  };
  String description(AppLocalizations l) => switch (this) {
    AquariumScenery.garden => l.gardenDescription,
    AquariumScenery.zen => l.zenDescription,
    AquariumScenery.reef => l.reefDescription,
  };
  IconData get icon => switch (this) {
    AquariumScenery.garden => Icons.grass,
    AquariumScenery.zen => Icons.landscape_outlined,
    AquariumScenery.reef => Icons.water_outlined,
  };
  Color get scrim => switch (this) {
    AquariumScenery.garden => const Color(0xff10231f),
    AquariumScenery.zen => const Color(0xff241f18),
    AquariumScenery.reef => const Color(0xff172a2e),
  };
}

List<(String, String, String)> fishCollection(AppLocalizations l) => [
  ('ryukin', l.ryukin, l.ryukinDescription),
  ('vermilion', l.vermilion, l.vermilionDescription),
  ('ink', l.ink, l.inkDescription),
  ('angelfish', l.angelfish, l.angelfishDescription),
  ('neon', l.neon, l.neonDescription),
  ('koi', l.koi, l.koiDescription),
  ('glasscatfish', l.glasscatfish, l.glasscatfishDescription),
  ('discus', l.discus, l.discusDescription),
];

class FishCollectionSheet extends StatefulWidget {
  const FishCollectionSheet({
    super.key,
    required this.count,
    required this.purchases,
    this.onSelected,
  });
  final int count;
  final PurchaseController purchases;
  final ValueChanged<String>? onSelected;
  @override
  State<FishCollectionSheet> createState() => _FishCollectionSheetState();
}

class _FishCollectionSheetState extends State<FishCollectionSheet> {
  int selected = 0;
  @override
  void initState() {
    super.initState();
    if (widget.count < 6) widget.onSelected?.call('ryukin');
  }

  @override
  Widget build(BuildContext context) {
    final collection = fishCollection(context.strings);
    final fish = collection[selected];
    return AnimatedBuilder(
      animation: widget.purchases,
      builder: (context, _) => _CollectionFrame(
        title: context.strings.fishCollectionTitle,
        note: widget.count >= 6
            ? context.strings.tankFull
            : context.strings.tankCount(widget.count),
        action: context.strings.addSpecies(fish.$2),
        purchases: widget.purchases,
        product: PurchaseCatalog.fishProduct(fish.$1),
        onConfirm: widget.count >= 6
            ? null
            : () => Navigator.pop(context, fish.$1),
        children: [
          Text(context.strings.fishCollectionDescription),
          const SizedBox(height: 18),
          _ChoiceGrid(
            children: [
              for (var i = 0; i < collection.length; i++)
                _ChoiceCard(
                  label: collection[i].$2,
                  badge: accessLabel(
                    context.strings,
                    widget.purchases,
                    PurchaseCatalog.fishProduct(collection[i].$1),
                  ),
                  selected: selected == i,
                  onTap: () {
                    HapticFeedback.selectionClick();
                    setState(() => selected = i);
                    if (widget.count < 6) {
                      widget.onSelected?.call(collection[i].$1);
                    }
                  },
                  child: SizedBox(
                    height: 72,
                    child: Image.asset(
                      'assets/fish/${collection[i].$1}.webp',
                      fit: BoxFit.contain,
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 18),
          PurchaseHelp(purchases: widget.purchases),
        ],
      ),
    );
  }
}

class SceneryCollectionSheet extends StatefulWidget {
  const SceneryCollectionSheet({
    super.key,
    required this.current,
    required this.purchases,
  });
  final AquariumScenery current;
  final PurchaseController purchases;
  @override
  State<SceneryCollectionSheet> createState() => _SceneryCollectionSheetState();
}

class _SceneryCollectionSheetState extends State<SceneryCollectionSheet> {
  late AquariumScenery selected = widget.current;
  @override
  Widget build(BuildContext context) => AnimatedBuilder(
    animation: widget.purchases,
    builder: (context, _) => _CollectionFrame(
      title: context.strings.sceneryCollectionTitle,
      note: selected == widget.current
          ? context.strings.currentScenery
          : context.strings.changeSceneryNote,
      action: selected == widget.current
          ? context.strings.inUse
          : context.strings.useScenery,
      purchases: widget.purchases,
      product: PurchaseCatalog.sceneryProduct(selected.name),
      onConfirm: selected == widget.current
          ? null
          : () => Navigator.pop(context, selected),
      children: [
        Text(context.strings.sceneryCollectionDescription),
        const SizedBox(height: 18),
        _ChoiceGrid(
          children: [
            for (final scenery in AquariumScenery.values)
              _ChoiceCard(
                label: scenery.title(context.strings),
                badge: accessLabel(
                  context.strings,
                  widget.purchases,
                  PurchaseCatalog.sceneryProduct(scenery.name),
                ),
                selected: selected == scenery,
                onTap: () {
                  HapticFeedback.selectionClick();
                  setState(() => selected = scenery);
                },
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(8),
                  child: AspectRatio(
                    aspectRatio: 1.5,
                    child: Image.asset(
                      'assets/previews/${scenery.name}-day.webp',
                      fit: BoxFit.cover,
                    ),
                  ),
                ),
              ),
          ],
        ),
        const SizedBox(height: 18),
        PurchaseHelp(purchases: widget.purchases),
      ],
    ),
  );
}

class _CollectionFrame extends StatelessWidget {
  const _CollectionFrame({
    required this.title,
    required this.note,
    required this.action,
    required this.onConfirm,
    required this.children,
    required this.purchases,
    required this.product,
  });
  final String title, note, action;
  final VoidCallback? onConfirm;
  final List<Widget> children;
  final PurchaseController purchases;
  final String? product;
  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, constraints) {
      if (MediaQuery.textScalerOf(context).scale(12) > 19) {
        return SafeArea(
          top: false,
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(22, 0, 22, 22),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Align(
                  alignment: Alignment.centerRight,
                  child: IconButton(
                    tooltip: context.strings.closeSelection,
                    onPressed: () => Navigator.pop(context),
                    icon: const Icon(Icons.close),
                  ),
                ),
                Text(title, style: Theme.of(context).textTheme.titleLarge),
                const SizedBox(height: 16),
                ...children,
                const SizedBox(height: 16),
                Text(note, textAlign: TextAlign.center),
                const SizedBox(height: 12),
                PurchaseAction(
                  purchases: purchases,
                  product: product,
                  onUse: onConfirm,
                  useLabel: action,
                ),
              ],
            ),
          ),
        );
      }
      final compact = constraints.maxHeight < 360;
      return SafeArea(
        top: false,
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(22, 0, 12, 10),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      title,
                      style: compact
                          ? Theme.of(
                              context,
                            ).textTheme.titleLarge?.copyWith(fontSize: 19)
                          : Theme.of(context).textTheme.titleLarge,
                    ),
                  ),
                  IconButton(
                    tooltip: context.strings.closeSelection,
                    onPressed: () => Navigator.pop(context),
                    icon: const Icon(Icons.close),
                  ),
                ],
              ),
            ),
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(22, 0, 22, 22),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    ...children,
                    if (compact) ...[
                      const SizedBox(height: 16),
                      Text(
                        note,
                        textAlign: TextAlign.center,
                        style: const TextStyle(fontSize: 12),
                      ),
                    ],
                  ],
                ),
              ),
            ),
            Container(
              padding: EdgeInsets.fromLTRB(
                22,
                compact ? 8 : 12,
                22,
                compact ? 8 : 16,
              ),
              decoration: BoxDecoration(
                border: Border(
                  top: BorderSide(
                    color: AquariumTheme.muted.withValues(alpha: .12),
                  ),
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (!compact)
                    Text(
                      note,
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        color: AquariumTheme.muted,
                        fontSize: 12,
                      ),
                    ),
                  if (!compact) const SizedBox(height: 10),
                  PurchaseAction(
                    purchases: purchases,
                    product: product,
                    onUse: onConfirm,
                    useLabel: action,
                  ),
                ],
              ),
            ),
          ],
        ),
      );
    },
  );
}

class _ChoiceGrid extends StatelessWidget {
  const _ChoiceGrid({required this.children});
  final List<Widget> children;
  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, constraints) {
      final columns =
          MediaQuery.textScalerOf(context).scale(12) > 19 &&
              constraints.maxWidth < 400
          ? 2
          : constraints.maxWidth >= 480 && children.length > 3
          ? 4
          : 3;
      final width = (constraints.maxWidth - (columns - 1) * 9) / columns;
      return Wrap(
        spacing: 9,
        runSpacing: 9,
        children: [
          for (final child in children) SizedBox(width: width, child: child),
        ],
      );
    },
  );
}

class _ChoiceCard extends StatelessWidget {
  const _ChoiceCard({
    required this.label,
    required this.selected,
    required this.onTap,
    required this.child,
    required this.badge,
  });
  final String label;
  final String badge;
  final bool selected;
  final VoidCallback onTap;
  final Widget child;
  @override
  Widget build(BuildContext context) => Semantics(
    selected: selected,
    button: true,
    label: '$label, $badge',
    child: Material(
      color: selected
          ? AquariumTheme.gold.withValues(alpha: .07)
          : AquariumTheme.text.withValues(alpha: .02),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(13),
        side: BorderSide(
          color: selected
              ? AquariumTheme.gold
              : AquariumTheme.muted.withValues(alpha: .15),
        ),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(5, 6, 5, 10),
          child: ExcludeSemantics(
            child: Column(
              children: [
                child,
                const SizedBox(height: 6),
                Text(
                  label,
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    fontSize: 12,
                    color: AquariumTheme.text,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  badge,
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    fontSize: 12,
                    color: AquariumTheme.gold,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    ),
  );
}
