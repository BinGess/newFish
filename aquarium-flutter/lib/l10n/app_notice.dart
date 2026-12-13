import 'app_localizations.dart';

/// Stable event codes keep async feedback in the current interface language.
enum NoticeCode {
  openFailed, loadFailed, initializationFailed, actionFailed, feedingNotice,
  sceneryLocked, fishLocked, tankFull, soundUnsupported, purchaseConfirmed,
  accessUpdated, buyOnDevice, storeConnectionFailed, productsUnavailable,
  purchaseStateUpdated, storeUnavailable, purchaseUnlocked, purchaseVerifying,
  purchaseCancelled, purchasePending, purchaseFailed, purchaseRetry,
  restoreOnDevice, nothingToRestore, restoredItems, restoreFailed, rosterSaveFailed,
}

class AppNotice {
  const AppNotice(this.code, {this.count = 0});
  final NoticeCode code;
  final int count;

  static AppNotice fromRenderer(Object? code, {bool error = false}) => AppNotice(
    NoticeCode.values.firstWhere(
      (value) => value.name == code,
      orElse: () => error ? NoticeCode.loadFailed : NoticeCode.actionFailed,
    ),
  );

  String resolve(AppLocalizations l) => switch (code) {
    NoticeCode.openFailed => l.openFailed,
    NoticeCode.loadFailed => l.loadFailed,
    NoticeCode.initializationFailed => l.initializationFailed,
    NoticeCode.actionFailed => l.actionFailed,
    NoticeCode.feedingNotice => l.feedingNotice,
    NoticeCode.sceneryLocked => l.sceneryLocked,
    NoticeCode.fishLocked => l.fishLocked,
    NoticeCode.tankFull => l.tankFull,
    NoticeCode.soundUnsupported => l.soundUnsupported,
    NoticeCode.purchaseConfirmed => l.purchaseConfirmed,
    NoticeCode.accessUpdated => l.accessUpdated,
    NoticeCode.buyOnDevice => l.buyOnDevice,
    NoticeCode.storeConnectionFailed => l.storeConnectionFailed,
    NoticeCode.productsUnavailable => l.productsUnavailable,
    NoticeCode.purchaseStateUpdated => l.purchaseStateUpdated,
    NoticeCode.storeUnavailable => l.storeUnavailable,
    NoticeCode.purchaseUnlocked => l.purchaseUnlocked,
    NoticeCode.purchaseVerifying => l.purchaseVerifying,
    NoticeCode.purchaseCancelled => l.purchaseCancelled,
    NoticeCode.purchasePending => l.purchasePending,
    NoticeCode.purchaseFailed => l.purchaseFailed,
    NoticeCode.purchaseRetry => l.purchaseRetry,
    NoticeCode.restoreOnDevice => l.restoreOnDevice,
    NoticeCode.nothingToRestore => l.nothingToRestore,
    NoticeCode.restoredItems => l.restoredItems(count),
    NoticeCode.restoreFailed => l.restoreFailed,
    NoticeCode.rosterSaveFailed => l.rosterSaveFailed,
  };
}
