export const FREE_FISH = Object.freeze(['ryukin', 'vermilion', 'ink']);
export const PAID_FISH = Object.freeze(['angelfish', 'neon', 'koi', 'glasscatfish', 'discus']);
export const FREE_SCENERY = Object.freeze(['garden']);
export const PAID_SCENERY = Object.freeze(['zen', 'reef']);

// A renderer receives access from the native layer, never payment data.
export function createAccess() {
  let fish = new Set(FREE_FISH), scenery = new Set(FREE_SCENERY);
  return {
    canUseFish: id => fish.has(id),
    canUseScenery: id => scenery.has(id),
    replace(snapshot) {
      fish = new Set([...FREE_FISH, ...(snapshot?.fish || []).filter(id => PAID_FISH.includes(id))]);
      scenery = new Set([...FREE_SCENERY, ...(snapshot?.scenery || []).filter(id => PAID_SCENERY.includes(id))]);
    },
  };
}
