/// Stable identifiers: changing the order of the collection never changes access.
abstract final class PurchaseCatalog {
  static const freeFish = {'ryukin', 'vermilion', 'ink', 'butterfly', 'anthias'};
  static const paidFish = {
    'angelfish',
    'neon',
    'koi',
    'glasscatfish',
    'discus',
  };
  static const freeScenery = {'garden', 'redSea', 'oasis'};
  static const paidScenery = {'zen', 'reef'};

  static String? fishProduct(String id) {
    if (!paidFish.contains(id)) return null;
    // The App Store product ID differs from the aquarium's koi preset ID.
    if (id == 'koi') return 'app.oneaquarium.fish.kois';
    return 'app.oneaquarium.fish.$id';
  }

  static String? sceneryProduct(String id) =>
      paidScenery.contains(id) ? 'app.oneaquarium.scenery.$id' : null;
  static Set<String> get productIds => {
    for (final id in paidFish) fishProduct(id)!,
    for (final id in paidScenery) sceneryProduct(id)!,
  };
}
