import { swimSpecies } from './swim-species.js';
// Model-space stations are uniformly spaced, allowing C2 cubic skin weights.
export const BODY_COUNT = 12;
export const SPINE_STATIONS = Array.from({ length: 20 }, (_, i) => .64 - i * .14);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const difference = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const WAVE_DELAY = 4.7;

// Full response through ordinary bends, then progressively increasing tissue
// resistance. Unlike clipping, this does not stop a joint at its angle limit.
export function softAngle(angle, start, limit) {
  const magnitude = Math.abs(angle);
  return magnitude <= start ? angle
    : Math.sign(angle) * (start + (limit - start) * Math.tanh((magnitude - start) / (limit - start)));
}

export function spineWeights(x) {
  const u = clamp((SPINE_STATIONS[0] - x) / .14, 0, SPINE_STATIONS.length - 1);
  const i = Math.floor(u), t = u - i;
  return {
    indices: [i - 1, i, i + 1, i + 2].map(j => clamp(j, 0, SPINE_STATIONS.length - 1)),
    weights: [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6,
      (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6],
  };
}

// A travelling curvature wave, restrained at the skull and growing progressively
// along the muscular trunk into the peduncle. During deep turns, counter-turn
// oscillations are rectified so the tail never kinks backwards against the C-arc.
function muscleAngle(u, phase, stroke, config, yawError, turnCurve = 0) {
  const start = config.waveStart ?? .15;
  const bodyU = u <= 1 ? u : 1 + .20 * (u - 1);
  const du = Math.max(0, bodyU - start);
  const envelope = u < start ? -config.headRecoil * (1 - smooth(0, start, u))
    : (config.linearWave * du + config.quadWave * du * du) * smooth(start, start + .22, bodyU);
  const wave = envelope * Math.sin(phase - config.waveLength * u);
  const bias = Math.tanh((yawError + turnCurve * .65) * 1.35) * .28 * Math.min(1, bodyU * bodyU);
  // Smoothly yield symmetric cruise wagging to the deep crescent C-arc during sharp turns,
  // avoiding C0 slope kinks at zero crossings and counter-turn tail kinking.
  const turnCalm = 1 - smooth(.14, .62, Math.abs(turnCurve)) * .46;
  return wave * (1 + Math.sign(wave) * bias) * turnCalm * stroke;
}

export function bodyAngles(phase, stroke, turnAngles = [], bend = 0,
  config = swimSpecies(), yawError = 0, preparation = 0, previous = null, dt = 0) {
  const turnCurve = turnAngles[BODY_COUNT - 1] ?? bend;
  const maxStep = dt > 0 ? (config.baseBeat > 12 ? 8.8 : 5.2) * dt : Infinity;
  return SPINE_STATIONS.slice(0, BODY_COUNT).map((x, i) => {
    const u = i / (BODY_COUNT - 1);
    const cBend = preparation * .38 * smooth(.06, .92, u) * (.32 + .68 * u);
    const turnArc = turnAngles[i] ?? bend * smooth(.04, 1, u) * (.28 + .72 * u);
    let angle = softAngle(muscleAngle(u, phase, stroke, config, yawError, turnCurve)
      + turnArc + cBend, .88, 1.14);
    if (previous && Math.abs(angle - previous[i]) > maxStep) {
      angle = previous[i] + Math.sign(angle - previous[i]) * maxStep;
    }
    return angle;
  });
}

export function pitchProfile(stationCount, pitchBend = 0) {
  if (!pitchBend) return Array(stationCount).fill(0);
  return Array.from({ length: stationCount }, (_, i) => {
    const u = i / (BODY_COUNT - 1);
    const shape = u < .18 ? -pitchBend * .18 * (1 - u / .18)
      : pitchBend * smooth(.15, 1.35, u) * (.45 + .55 * Math.min(1.3, u));
    return softAngle(shape, .22, .32);
  });
}

export function midline(angles, pitchBend = 0) {
  const pAngles = pitchProfile(SPINE_STATIONS.length, pitchBend);
  const points = [{ x: SPINE_STATIONS[0], y: 0, z: 0, angle: angles[0], pitchAngle: pAngles[0] }];
  for (let i = 1; i < SPINE_STATIONS.length; i++) {
    const angle = (angles[i - 1] + angles[i]) * .5;
    const pAngle = (pAngles[i - 1] + pAngles[i]) * .5;
    const cp = Math.cos(pAngle);
    points.push({
      x: points[i - 1].x - .14 * cp * Math.cos(angle),
      y: points[i - 1].y - .14 * Math.sin(pAngle),
      z: points[i - 1].z + .14 * cp * Math.sin(angle),
      angle: angles[i],
      pitchAngle: pAngles[i],
    });
  }
  // Anchor at the chest, so recoil moves the nose around the pectoral pivot.
  const offsetX = points[2].x - SPINE_STATIONS[2], offsetY = points[2].y, offsetZ = points[2].z;
  for (const point of points) {
    point.x -= offsetX;
    point.y -= offsetY;
    point.z -= offsetZ;
  }
  return points;
}

// Same four transforms as GPU skinning (qY(angle) * qZ(pitchAngle)); also used by attached face details and bites.
export function skinPoint(point, angles, points = midline(angles), pitchBend = 0) {
  const line = pitchBend && points[0]?.pitchAngle === undefined ? midline(angles, pitchBend) : points;
  const blend = spineWeights(point.x), result = { x: 0, y: 0, z: 0, angle: 0, pitchAngle: 0 };
  for (let i = 0; i < 4; i++) {
    const index = blend.indices[i], weight = blend.weights[i], pose = line[index];
    const pAngle = pose.pitchAngle || 0;
    const cp = Math.cos(pAngle), sp = Math.sin(pAngle);
    const cy = Math.cos(pose.angle), sy = Math.sin(pose.angle);
    const dx = point.x - SPINE_STATIONS[index];
    const x1 = dx * cp - point.y * sp;
    const y1 = dx * sp + point.y * cp;
    result.x += weight * (pose.x + cy * x1 + sy * point.z);
    result.y += weight * ((pose.y || 0) + y1);
    result.z += weight * (pose.z - sy * x1 + cy * point.z);
    result.angle += weight * pose.angle;
    result.pitchAngle += weight * pAngle;
  }
  return result;
}

// World-space damped joints: a released tail keeps moving and billows softly in flow.
// Only fixed simulation steps advance these springs; rendering never does.
export class SwimKinematics {
  constructor(yaw = 0, config = swimSpecies()) {
    this.config = config;
    this.headings = Array(8).fill(yaw);
    this.rates = Array(8).fill(0);
    this.previousRoot = yaw;
    this.contact = 0;
    this.angles = Array(SPINE_STATIONS.length).fill(0);
  }

  update(dt, yaw, speed, scale, phase, stroke, turnAngles, yawError = 0, preparation = 0, contact = 0) {
    if (!(dt > 0) || !Number.isFinite(dt)) return this.angles;
    const clampedContact = clamp(contact, -.38, .38);
    this.contact += clamp(clampedContact - this.contact, -dt * 4.5, dt * 4.5);
    const turnCurve = turnAngles?.[BODY_COUNT - 1] || 0;
    const prevAngles = this.angles;
    const body = bodyAngles(phase, stroke, turnAngles, 0, this.config, yawError, preparation, prevAngles, dt);
    const rootAngle = body[BODY_COUNT - 1];
    const rootWave = muscleAngle(1, phase, stroke, this.config, yawError, turnCurve);
    this.previousRoot = yaw - rootAngle;
    const span = this.config.tailSpan || .85;
    const waveSpan = this.config.tailWaveSpan || .64;
    const flare = this.config.tailFlare || 1.14;
    const zeta = this.config.tailZeta || .78;
    const stiffness = this.config.tailOmegaBase + clamp(speed / scale, 0, .75) * 9;
    const maxStep = (this.config.baseBeat > 12 ? 8.8 : 5.2) * dt;
    for (let i = 0; i < this.headings.length; i++) {
      const stationFrac = (i + 1) / this.headings.length;
      const reach = clamp(stationFrac / span, 0, 1.14);
      const normReach = Math.min(1, reach);
      const wave = muscleAngle(1 + reach * waveSpan, phase, stroke, this.config, yawError, turnCurve);
      const seamTaper = smooth(.13, .62, stationFrac);
      const finWave = (wave - rootWave) * seamTaper * (1 + (flare - 1) * smooth(0, 1, normReach));
      // Continue the crescent turn arc smoothly along the caudal rays so the tail curls
      // with the water path instead of sticking out straight behind the peduncle.
      const turnTrail = turnCurve * normReach * .36 * seamTaper;
      const targetAngle = softAngle(rootAngle + finWave + turnTrail
        + this.contact * smooth(0, 1, stationFrac), .96, 1.22);
      const target = yaw - targetAngle;
      const release = smooth(0, .85, stationFrac);
      const omega = stiffness * (1.45 - normReach * .58) + (1 - release) * (this.config.baseBeat > 12 ? 52 : 50);
      const displacement = difference(this.headings[i], target);
      const damping = omega * zeta, frequency = omega * Math.sqrt(1 - zeta * zeta);
      const decay = Math.exp(-damping * dt);
      const c = Math.cos(frequency * dt), s = Math.sin(frequency * dt);
      const rate = this.rates[i];
      const next = decay * (displacement * c + (rate + damping * displacement) / frequency * s);
      this.rates[i] = decay * (rate * c - (damping * rate + omega ** 2 * displacement) / frequency * s);
      this.headings[i] += next - displacement;
      let angle = softAngle(difference(yaw, this.headings[i]), 1.00, 1.26);
      // Quadratic water drag on broad caudal membranes bounds peak relative angular speed.
      const before = prevAngles[BODY_COUNT + i];
      if (Math.abs(angle - before) > maxStep) {
        angle = before + Math.sign(angle - before) * maxStep;
        this.headings[i] = yaw - angle;
      }
      body.push(angle);
    }
    this.angles = body;
    return body;
  }
}
