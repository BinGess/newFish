import 'dart:async';
import 'package:flutter/material.dart';
import '../purchases/purchase_controller.dart';
import 'aquarium_theme.dart';
import '../l10n/app_localizations.dart';
import '../l10n/locale_controller.dart';

String accessLabel(AppLocalizations l, PurchaseController purchases, String? product) {
  if (product == null) return l.free;
  if (purchases.owns(product)) return l.unlocked;
  if (purchases.canUseProduct(product)) return l.easterEggAccess;
  if (purchases.pending(product)) return l.pendingApproval;
  return l.purchaseRequired;
}

/// Purchase succeeds without dismissing the preview. The user confirms use
/// separately, so a delayed approval never unexpectedly changes the aquarium.
class PurchaseAction extends StatelessWidget {
  const PurchaseAction({
    super.key,
    required this.purchases,
    required this.product,
    required this.onUse,
    required this.useLabel,
  });
  final PurchaseController purchases;
  final String? product;
  final VoidCallback? onUse;
  final String useLabel;

  @override
  Widget build(BuildContext context) {
    final id = product;
    final unlocked = purchases.canUseProduct(id);
    String label;
    VoidCallback? action;
    if (unlocked && purchases.easterEgg.enabled) {
      label = useLabel;
      action = onUse;
    } else if (purchases.processing) {
      label = context.strings.confirmingPurchase;
    } else if (unlocked || id == null) {
      label = useLabel;
      action = onUse;
    } else if (!purchases.supported) {
      label = context.strings.buyInIos;
    } else if (purchases.pending(id)) {
      label = context.strings.awaitingApproval;
    } else if (purchases.loading) {
      label = context.strings.loadingPrices;
    } else if (purchases.price(id) == null) {
      label = context.strings.refreshPurchases;
      action = () => unawaited(purchases.refresh(announce: true));
    } else {
      label = context.strings.unlockPrice(purchases.price(id)!);
      action = purchases.canBuy(id) && onUse != null
          ? () => unawaited(purchases.buy(id))
          : null;
    }
    return FilledButton(
      style: FilledButton.styleFrom(
        minimumSize: const Size.fromHeight(50),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
      ),
      onPressed: action,
      child: Text(label, textAlign: TextAlign.center),
    );
  }
}

class PurchaseHelp extends StatelessWidget {
  const PurchaseHelp({super.key, required this.purchases});
  final PurchaseController purchases;
  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Text(
        purchases.easterEgg.enabled
            ? context.strings.easterEggHelp
            : context.strings.purchaseHelp,
        style: const TextStyle(
          color: AquariumTheme.muted,
          fontSize: 12,
          height: 1.6,
        ),
      ),
      if (purchases.message != null)
        Padding(
          padding: const EdgeInsets.only(top: 8),
          child: Semantics(
            liveRegion: true,
            child: Text(
              purchases.message!.resolve(context.strings),
              style: const TextStyle(color: AquariumTheme.text, fontSize: 13),
            ),
          ),
        ),
      Wrap(
        spacing: 12,
        children: [
          TextButton(
            onPressed: purchases.busy
                ? null
                : () => unawaited(purchases.restore()),
            child: Text(context.strings.restorePurchases),
          ),
          TextButton(
            onPressed: purchases.busy
                ? null
                : () => unawaited(purchases.refresh(announce: true)),
            child: Text(purchases.loading ? context.strings.refreshing : context.strings.refreshPrices),
          ),
        ],
      ),
    ],
  );
}
