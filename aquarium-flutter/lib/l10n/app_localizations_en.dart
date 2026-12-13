// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appName => '临水观鱼';

  @override
  String get tagline => 'A little nature in your pocket';

  @override
  String get settings => 'Settings';

  @override
  String get settingsTitle => 'Make this aquarium your own.';

  @override
  String get settingsDescription =>
      'Adjust the picture or learn about your little aquatic world.';

  @override
  String get language => 'Language';

  @override
  String get languageTitle => 'Enjoy the aquarium in your language.';

  @override
  String get languageDescription =>
      'Changes apply immediately. Your choice is saved on this device.';

  @override
  String get followSystem => 'Follow system';

  @override
  String systemLanguage(String language) {
    return 'Current system language · $language';
  }

  @override
  String get languageFallback =>
      'Supports 中文, English, 日本語 and العربية. Other system languages use English.';

  @override
  String get languageSaveFailed =>
      'Could not save your language. Please try again.';

  @override
  String get saving => 'Saving…';

  @override
  String get pictureSettings => 'Picture settings';

  @override
  String pictureSummary(String quality) {
    return 'Picture detail · $quality';
  }

  @override
  String get pictureTitle => 'See the details beneath the surface.';

  @override
  String get pictureDescription =>
      'Find a comfortable balance between clarity and smoothness.';

  @override
  String get pictureDetail => 'Picture detail';

  @override
  String get qualitySmooth => 'Smooth';

  @override
  String get qualitySmoothDescription => 'Uses less power for longer viewing';

  @override
  String get qualityBalanced => 'Balanced';

  @override
  String get qualityBalancedDescription =>
      'Recommended for everyday detail and smoothness';

  @override
  String get qualityDetailed => 'Detailed';

  @override
  String get qualityDetailedDescription =>
      'More visual detail, with higher power use';

  @override
  String get pictureApplying => 'Applying picture settings…';

  @override
  String get pictureApplied =>
      'Changes apply immediately. Return to the aquarium to see the result.';

  @override
  String get purchases => 'Purchases & restore';

  @override
  String ownedItems(int count) {
    return '$count permanently unlocked';
  }

  @override
  String get purchasesTitle => 'Keep the things you love.';

  @override
  String get purchasesDescription =>
      'The collection includes free fish and scenes. Other items are available as individual permanent purchases.';

  @override
  String get purchaseInstructions =>
      'Browse content and current prices in “My fish” or “Scene”. Purchases are confirmed by the App Store, with no subscription or automatic renewal. Use the same Apple Account to restore purchases after reinstalling or changing devices.';

  @override
  String get fishSpecies => 'Fish';

  @override
  String get sceneries => 'Scenes';

  @override
  String get about => 'About';

  @override
  String get aboutSummary => 'App information, privacy and feedback';

  @override
  String get informationUnavailable => 'App information could not be loaded';

  @override
  String get privacy => 'Privacy policy';

  @override
  String get privacySummary => 'How your information is used and protected';

  @override
  String privacyUpdated(String date) {
    return 'Updated: $date';
  }

  @override
  String get feedbackEmail => 'Feedback email';

  @override
  String get copyEmail => 'Copy email';

  @override
  String get emailNotSet => 'Feedback email has not been set';

  @override
  String get emailCopied => 'Email copied. Paste it into your mail app.';

  @override
  String get emailCopyFailed =>
      'Could not copy. Touch and hold the email to copy it.';

  @override
  String appLogo(String name) {
    return '$name app logo';
  }

  @override
  String get back => 'Back';

  @override
  String get closeSelection => 'Close selection';

  @override
  String get purchaseHelp =>
      'Buy once, unlock permanently. Add purchased fish again without paying per fish.';

  @override
  String get free => 'Free';

  @override
  String get unlocked => 'Unlocked';

  @override
  String get pendingApproval => 'Pending';

  @override
  String get purchaseRequired => 'Purchase';

  @override
  String get confirmingPurchase => 'Confirming purchase…';

  @override
  String get buyInIos => 'Purchase in the iOS app';

  @override
  String get awaitingApproval => 'Awaiting purchase approval';

  @override
  String get loadingPrices => 'Loading prices…';

  @override
  String get refreshPurchases => 'Refresh purchase information';

  @override
  String unlockPrice(String price) {
    return '$price · Unlock forever';
  }

  @override
  String get restorePurchases => 'Restore purchases';

  @override
  String get refreshing => 'Refreshing…';

  @override
  String get refreshPrices => 'Refresh prices';

  @override
  String get fishCollectionTitle => 'Meet your next little companion.';

  @override
  String get fishCollectionDescription =>
      'Choose a fish and confirm to add it to the aquarium.';

  @override
  String get tankFull => 'The aquarium has 6 fish. You can still browse.';

  @override
  String tankCount(int count) {
    return '$count fish in the aquarium · Up to 6';
  }

  @override
  String addSpecies(String name) {
    return 'Add $name';
  }

  @override
  String get sceneryCollectionTitle => 'A change of scenery.';

  @override
  String get sceneryCollectionDescription =>
      'Choose a scene and confirm to switch.';

  @override
  String get currentScenery => 'This is your current scene';

  @override
  String get changeSceneryNote =>
      'Switch scenes while keeping your fish and lighting';

  @override
  String get inUse => 'In use';

  @override
  String get useScenery => 'Use this scene';

  @override
  String get garden => 'Planted Garden';

  @override
  String get gardenDescription =>
      'Green plants, driftwood and an open path of pale sand';

  @override
  String get zen => 'Lotus Stone Garden';

  @override
  String get zenDescription =>
      'Mossy rocks, a red bridge and floating leaves in golden water';

  @override
  String get reef => 'Stone Lantern';

  @override
  String get reefDescription =>
      'White sand, dark rocks and a mossy lantern in clear blue water';

  @override
  String get ryukin => 'Ryukin';

  @override
  String get ryukinDescription =>
      'Red and white scales with a flowing, silken double tail';

  @override
  String get vermilion => 'Vermilion';

  @override
  String get vermilionDescription =>
      'A warm splash of orange to brighten the day';

  @override
  String get ink => 'Ink Gold';

  @override
  String get inkDescription => 'Quiet beauty in black and gold';

  @override
  String get angelfish => 'Angelfish';

  @override
  String get angelfishDescription =>
      'Silver scales, dark stripes and fins like underwater sails';

  @override
  String get neon => 'Neon Tetra';

  @override
  String get neonDescription => 'A streak of blue above a flash of red';

  @override
  String get koi => 'Koi';

  @override
  String get koiDescription =>
      'Red, white and black on a graceful, slender body';

  @override
  String get glasscatfish => 'Glass Catfish';

  @override
  String get glasscatfishDescription =>
      'Translucent silver bones and fine whiskers exploring the light';

  @override
  String get discus => 'Blue Discus';

  @override
  String get discusDescription => 'Blue patterns, a round body and ruby eyes';

  @override
  String get exitImmersive => 'Exit immersive view';

  @override
  String get switchDay => 'Switch to daylight';

  @override
  String get switchNight => 'Switch to moonlight';

  @override
  String get soundOff => 'Turn water sound off';

  @override
  String get soundOn => 'Turn water sound on';

  @override
  String get feedingHint => 'Tap the water to sprinkle some food';

  @override
  String get feedCenter => 'Feed now';

  @override
  String get cancelFeeding => 'Cancel feeding';

  @override
  String aquariumCaption(int count, String light) {
    return '$count fish · $light';
  }

  @override
  String get moonlight => 'Gentle moonlight';

  @override
  String get daylight => 'Soft daylight';

  @override
  String get frontView => 'Front';

  @override
  String get sideView => 'Side';

  @override
  String get closeView => 'Close';

  @override
  String get feeding => 'Feeding';

  @override
  String get feed => 'Feed';

  @override
  String get addFish => 'Add fish';

  @override
  String get fishManager => 'My fish';

  @override
  String get myTank => 'In the tank';

  @override
  String get emptyTank =>
      'Your tank is empty. Choose “Add fish” to welcome a new resident.';

  @override
  String removeNamed(String name) {
    return 'Remove $name';
  }

  @override
  String get removeHint =>
      'Only this fish will leave the tank. You can add this species again anytime.';

  @override
  String get removeAction => 'Remove fish';

  @override
  String get rosterSaveFailed =>
      'This change took effect but could not be saved on this device.';

  @override
  String get changeScenery => 'Scene';

  @override
  String get immersive => 'Immerse';

  @override
  String get waking => 'Your aquarium is waking up';

  @override
  String get loadingHint => 'Take a quiet moment for yourself';

  @override
  String get openFailed => 'The aquarium could not be opened';

  @override
  String get reopen => 'Try again';

  @override
  String get previewUnavailable =>
      'Live preview unavailable. Showing the fish’s appearance.';

  @override
  String get aquariumAccessibility =>
      'Fish swimming among aquatic plants, sand and stones';

  @override
  String get feedingNotice =>
      'The food is falling gently. Your fish are swimming over.';

  @override
  String get actionFailed => 'Could not complete the action. Please try again.';

  @override
  String get sceneryLocked => 'Purchase this scene to unlock it first';

  @override
  String get fishLocked => 'Purchase this fish to unlock it first';

  @override
  String get loadFailed =>
      'The aquarium could not be loaded. Please try again.';

  @override
  String get initializationFailed =>
      'The aquarium could not start. Please try again.';

  @override
  String get soundUnsupported => 'Water sound is unavailable on this device';

  @override
  String get purchaseConfirmed =>
      'Purchase confirmed. Your content is permanently unlocked.';

  @override
  String get accessUpdated =>
      'Purchase access updated. Unavailable content has been locked.';

  @override
  String get buyOnDevice => 'Purchase in 临水观鱼 on your iPhone or iPad';

  @override
  String get storeConnectionFailed =>
      'Could not connect to the store. Purchased content remains available. Refresh prices later.';

  @override
  String get productsUnavailable =>
      'Some items are unavailable for purchase. Try refreshing later. Purchased content remains available.';

  @override
  String get purchaseStateUpdated => 'Purchase status updated';

  @override
  String get storeUnavailable =>
      'The store is unavailable. Check your connection and try again.';

  @override
  String get purchaseUnlocked => 'Permanently unlocked. Confirm to use it.';

  @override
  String get purchaseVerifying =>
      'Verifying your purchase. Refresh to check its status.';

  @override
  String get purchaseCancelled => 'Purchase cancelled';

  @override
  String get purchasePending =>
      'Purchase awaiting approval. It will unlock automatically after approval.';

  @override
  String get purchaseFailed => 'Purchase incomplete. Please try again later.';

  @override
  String get purchaseRetry =>
      'Purchase incomplete. Try again later or restore purchases for locked content.';

  @override
  String get restoreOnDevice =>
      'Restore purchases in 临水观鱼 on your iPhone or iPad';

  @override
  String get nothingToRestore =>
      'No purchases to restore for this Apple Account';

  @override
  String restoredItems(int count) {
    return 'Restored $count permanently unlocked items';
  }

  @override
  String get restoreFailed =>
      'Restore incomplete. Check your connection and Apple Account, then try again.';

  @override
  String get redSea => 'Red Sea Coral';

  @override
  String get redSeaDescription =>
      'Rose coral fans and turquoise water over pale sand';

  @override
  String get oasis => 'Desert Oasis';

  @override
  String get oasisDescription =>
      'Warm sandstone terraces and a quiet emerald pool';

  @override
  String get butterfly => 'Red Sea Butterflyfish';

  @override
  String get butterflyDescription =>
      'A stylized golden butterflyfish with dark diagonal bands';

  @override
  String get anthias => 'Lyretail Anthias';

  @override
  String get anthiasDescription =>
      'A stylized orange reef fish with a violet shimmer';
}
