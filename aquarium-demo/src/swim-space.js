const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const motionOf = fish => fish.motion || fish;

// The current canvas aspect supplies activity in the app. World width alone
// cannot distinguish a portrait iPad, landscape phone or close-up view.
export function landscapeActivity(bounds) {
  return clamp(Number.isFinite(bounds.activity) ? bounds.activity : 0, 0, 1);
}

// Depth alone does not separate silhouettes in the front view. Give horizontal
// and vertical room more weight while retaining a little depth for parallax.
export function visualDistance(a, b) {
  return Math.hypot(a.x - b.x, (a.y - b.y) * 1.45, (a.z - b.z) * .28);
}

// Prefer a different next route after prolonged matching travel. A brief shared
// heading remains natural; food claims and collision avoidance take precedence.
export function parallelRoutePenalty(motion, destination, neighbours) {
  const vx = destination.x - motion.position.x, vz = destination.z - motion.position.z;
  const length = Math.hypot(vx, vz);
  if (length < .1 || !motion.coTravel || motion.dinner) return 0;
  let penalty = 0;
  for (const entry of neighbours) {
    const other = motionOf(entry);
    if (other === motion || other.dinner || !other.forward) continue;
    const duration = motion.coTravel.get(other) || 0;
    const pressure = clamp((duration - motion.profile.parallelTolerance) / 3, 0, 1);
    const alignment = (vx * other.forward.x + vz * other.forward.z) / length;
    penalty = Math.max(penalty, pressure * clamp((alignment - .45) / .55, 0, 1));
  }
  return penalty;
}

export function chooseOpenWater(motion, limits, neighbours, spawning = false) {
  const peers = neighbours.map(motionOf).filter(other => other !== motion);
  const narrow = spawning ? 0 : clamp((2.4 - limits.x) / 1.35, 0, 1);
  const radius = clamp(limits.x * 2 / Math.max(2, peers.length + 1), 1.3, 4);
  const reach = Math.max(.25, limits.x - (.55 - .30 * narrow));
  const zMargin = .45 - .13 * narrow;
  let best, bestScore = -Infinity;
  // Stratified samples cover the entire tank, including the new space exposed
  // by rotation / split view. In narrow portrait tanks, also stratify front-to-back
  // depth and 3D clearance so fish layer calmly across 3D pockets instead of bunching.
  for (let column = 0; column < 11; column++) for (let row = 0; row < 3; row++) {
    const xRand = motion.random(), yRand = motion.random(), zRand = motion.random();
    const zFrac = narrow > 0
      ? (((column + row * 3) % 4 + .15 + zRand * .70) / 4) * narrow + zRand * (1 - narrow)
      : zRand;
    const p = {
      x: ((column + .25 + xRand * .5) / 11 * 2 - 1) * reach,
      y: limits.bottom + .32 + (row + .25 + yRand * .5) / 3 * Math.max(.1, limits.top - limits.bottom - .64),
      z: limits.back + zMargin + zFrac * Math.max(.1, limits.front - limits.back - zMargin * 2),
    };
    let occupancy = 0;
    for (const other of peers) {
      const d = visualDistance(p, other.position);
      occupancy += Math.exp(-((d / radius) ** 2)) * 1.4;
      if (narrow > 0) {
        const d3 = Math.hypot(p.x - other.position.x, (p.y - other.position.y) * 1.25, (p.z - other.position.z) * 1.05);
        occupancy += narrow * Math.exp(-((d3 / 1.45) ** 2)) * 2.1;
      }
      // Reserve intentions too: two fish should not independently select the
      // same empty patch. Feeding has priority and makes no roaming reservation.
      if (!spawning && other.cruiseGoal && !other.dinner) {
        const goalDistance = visualDistance(p, other.cruiseGoal);
        occupancy += Math.exp(-((goalDistance / radius) ** 2));
        if (narrow > 0) {
          const g3 = Math.hypot(p.x - other.cruiseGoal.x, (p.y - other.cruiseGoal.y) * 1.25, (p.z - other.cruiseGoal.z) * 1.05);
          occupancy += narrow * Math.exp(-((g3 / 1.35) ** 2)) * 1.4;
        }
      }
    }
    const travel = visualDistance(p, motion.position);
    const edge = Math.abs(p.x) / reach;
    const activity = spawning ? 0 : (motion.activity || 0);
    const excursion = Math.min(1, Math.abs(p.x - motion.position.x) / Math.max(1, reach));
    const score = -occupancy + motion.random() * .16 - edge ** 6 * .20
      - (spawning ? 0 : travel * .025 + parallelRoutePenalty(motion, p, peers) * 1.3)
      + activity * (excursion * 2.7 + Math.min(1, travel / reach) * .55);
    if (score > bestScore) { bestScore = score; best = p; }
  }
  return best;
}
