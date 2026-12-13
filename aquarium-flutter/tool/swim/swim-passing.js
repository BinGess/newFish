const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const smooth = x => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};

// A shared, world-space passing plane survives changes in the closest body
// segment. Recomputing the side from a waving fin can send both fish one way.
export class PassingPlans {
  constructor() {
    this.pairs = new WeakMap();
  }

  sample(a, b, encounter) {
    // Keep the same reference frame even when the renderer reorders the fish.
    if (a.id > b.id) {
      const plan = this.sample(b, a, encounter);
      return plan && { x: -plan.x, y: -plan.y, z: -plan.z };
    }

    const dx = b.position.x - a.position.x, dz = b.position.z - a.position.z;
    const dy = b.position.y - a.position.y;
    const size = a.scale + b.scale;
    const peers = this.pairs.get(a);
    let lane = peers?.get(b);
    if (a.dinner || b.dinner || Math.abs(dy) > size || dx * dx + dz * dz > (size * 2.6) ** 2) {
      if (lane) peers.delete(b);
      return null;
    }

    if (!lane) {
      if (encounter.gap > .36 || encounter.time === 0 && encounter.gap > .15) return null;
      const fx = a.forward.x - b.forward.x, fz = a.forward.z - b.forward.z;
      const length = Math.hypot(fx, fz);
      if (length < 1.1 || dx * fx + dz * fz < 0) return null;
      const x = fx / length, z = fz / length;
      const offset = dx * z - dz * x;
      const side = Math.abs(offset) > .055 * size ? Math.sign(offset) : 1;
      lane = { x, z, side, lift: Math.abs(dy) > .05 ? -Math.sign(dy) : side,
        crossing: 1 - length * .5, until: a.age + 12 };
      if (!peers) this.pairs.set(a, new WeakMap());
      this.pairs.get(a).set(b, lane);
    }

    const along = dx * lane.x + dz * lane.z;
    const across = (dx * lane.z - dz * lane.x) * lane.side;
    const width = .36 * (a.bodyWidth * a.scale + b.bodyWidth * b.scale);
    const span = width + size * (.30 + lane.crossing * 1.52);
    if (along < -size || across > span + .35 || a.age > lane.until) {
      this.pairs.get(a).delete(b);
      return null;
    }

    // Aim ahead of the point of closest approach. Keep moving past the
    // other fish's shoulder, then let the original route take over.
    const remaining = Math.max(0, span - across);
    const gain = smooth((along / size + 1) * 1.6) * smooth(1 - Math.abs(dy) / size);
    const steer = gain * clamp(remaining / Math.max(size * .58, along - size * .52), 0, 1.18);
    return { x: -lane.z * lane.side * steer, z: lane.x * lane.side * steer,
      y: lane.lift * .20 * gain * smooth((remaining + lane.crossing) / (.35 * size)) };
  }
}
