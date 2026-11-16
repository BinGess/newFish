// CSS window dimensions, rather than the physical device model, support iPad
// Split View and Stage Manager as well as Android tablets.
export function aquariumViewport(width, height, deviceRatio, quality = 'balanced') {
  const aspect = width / height;
  const tablet = Math.min(width, height) >= 600;
  const cap = { smooth: 1, balanced: 1.5, detailed: 2 }[quality] || 1.5;
  const budget = { smooth: 1_800_000, balanced: 3_000_000, detailed: 4_500_000 }[quality] || 3_000_000;
  // Bound the offscreen optics buffer as well as the main canvas on large iPads.
  const pixelRatio = Math.min(deviceRatio || 1, cap, Math.sqrt(budget / (width * height)));
  const blend = Math.max(0, Math.min(1, (aspect - .75) / .65));
  const distance = tablet ? 13.6 - 1.1 * blend
    : aspect < .85 ? 14.8 : aspect < 1.2 ? 13.6 : 12.5;
  const activity = Math.max(0, Math.min(1, (aspect - 1) / .45));
  return { aspect, tablet, distance, pixelRatio, activity };
}
