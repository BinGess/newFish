const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

// Scene lengths convert to metres for forces. This is a reduced swimming model:
// longitudinal skin/fin friction + quadratic form drag, with entrained-water inertia.
export class WaterResistance {
  constructor({ scale = .82, bodyHeight = 1, bodyWidth = 1, dragMultiplier = 1 } = {}) {
    this.metresPerUnit = .08;
    this.density = 1000;
    const size = scale / .82;
    this.mass = .10 * size ** 3 * bodyHeight * bodyWidth;
    this.effectiveMass = this.mass * 1.16;
    this.frontalArea = Math.PI * (.59 * scale * this.metresPerUnit * bodyHeight)
      * (.35 * scale * this.metresPerUnit * bodyWidth);
    // Natural water damping (~1.2–2.0s glide e-folding) so tail beats visibly surge
    // the body forward and coasting gracefully decelerates instead of sliding on ice.
    this.dragCoefficient = .54 + .16 * bodyHeight * bodyWidth;
    this.linearCoefficient = .034 * size ** 2 * dragMultiplier;
    this.quadraticCoefficient = .5 * this.density * this.dragCoefficient * this.frontalArea * dragMultiplier;
  }

  dragForce(speed, finSpread = 1) {
    const v = Math.max(0, speed) * this.metresPerUnit;
    return finSpread * (this.linearCoefficient * v + this.quadraticCoefficient * v * v);
  }

  integrateSpeed(speed, thrust, dt, finSpread = 1) {
    if (!(dt > 0)) return speed;
    const previous = Math.max(0, speed) * this.metresPerUnit;
    const rhs = Math.max(0, previous + Math.max(0, thrust) / this.effectiveMass * dt);
    const linear = 1 + dt * this.linearCoefficient * finSpread / this.effectiveMass;
    const quadratic = dt * this.quadraticCoefficient * finSpread / this.effectiveMass;
    // Backward integration is dissipative for every dt. This form avoids cancellation.
    const next = 2 * rhs / (linear + Math.sqrt(linear * linear + 4 * quadratic * rhs));
    return next / this.metresPerUnit;
  }

  lateralDecay(speed, dt, finSpread = 1, multiplier = 3.5) {
    // Initial e-folding time ~.12–.30 s across species at modest slip.
    // Implicit damping remains dissipative at every fixed step.
    return 1 / (1 + dt * ((.48 + .48 * finSpread) * multiplier + 4.4 * Math.abs(speed)));
  }
}

// A slow, coherent circulation in the tank interior. Fade at the
// glass gives a quiet boundary layer instead of periodically pushing fish into walls.
export function waterCurrentAt(position, time, limits, strength = 1) {
  const wallDistance = Math.max(0, Math.min(
    limits.x - Math.abs(position.x), position.y - limits.bottom, limits.top - position.y,
    position.z - limits.back, limits.front - position.z,
  ));
  const a = clamp(wallDistance / .45, 0, 1);
  const fade = a * a * (3 - 2 * a) * strength;
  return {
    x: Math.sin(position.z * .55 + time * .11) * .0065 * fade,
    y: Math.sin(position.x * .45 + time * .09) * .0016 * fade,
    z: -Math.sin(position.x * .38 - time * .08) * .0045 * fade,
  };
}
