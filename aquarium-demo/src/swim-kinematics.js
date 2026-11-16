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

export function spineWeights(x) {
  const u = clamp((SPINE_STATIONS[0] - x) / .14, 0, SPINE_STATIONS.length - 1);
  const i = Math.floor(u), t = u - i;
  return {
    indices: [i - 1, i, i + 1, i + 2].map(j => clamp(j, 0, SPINE_STATIONS.length - 1)),
    weights: [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6,
      (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6],
  };
}

// A travelling curvature wave, restrained around the head and broad abdomen.
// Integrating tangent directions preserves each segment's arc length.
function muscleAngle(u, phase, stroke, config, yawError) {
  const du = Math.max(0, u - .18);
  const envelope = u < .18 ? -config.headRecoil * (1 - smooth(0, .18, u))
    : (config.linearWave * du + config.quadWave * du * du) * smooth(.18, .42, u);
  const wave = envelope * Math.sin(phase - config.waveLength * u);
  const bias = Math.tanh(yawError * 1.5) * .22 * Math.min(1, u * u);
  return wave * (1 + Math.sign(wave) * bias) * stroke;
}

export function bodyAngles(phase, stroke, turnAngles = [], bend = 0,
  config = swimSpecies(), yawError = 0, preparation = 0) {
  return SPINE_STATIONS.slice(0, BODY_COUNT).map((x, i) => {
    const u = i / (BODY_COUNT - 1);
    const cBend = preparation * .30 * u * u;
    return clamp(muscleAngle(u, phase, stroke, config, yawError)
      + (turnAngles[i] ?? bend * u * u) + cBend, -.78, .78);
  });
}

export function midline(angles) {
  const points = [{ x: SPINE_STATIONS[0], z: 0, angle: angles[0] }];
  for (let i = 1; i < SPINE_STATIONS.length; i++) {
    const angle = (angles[i - 1] + angles[i]) * .5;
    points.push({ x: points[i - 1].x - .14 * Math.cos(angle),
      z: points[i - 1].z + .14 * Math.sin(angle), angle: angles[i] });
  }
  // Anchor at the chest, so recoil moves the nose around the pectoral pivot.
  const offsetX = points[2].x - SPINE_STATIONS[2], offsetZ = points[2].z;
  for (const point of points) { point.x -= offsetX; point.z -= offsetZ; }
  return points;
}

// Same four transforms as GPU skinning; also used by attached face details and bites.
export function skinPoint(point, angles, points = midline(angles)) {
  const blend = spineWeights(point.x), result = { x: 0, y: point.y, z: 0, angle: 0 };
  for (let i = 0; i < 4; i++) {
    const index = blend.indices[i], weight = blend.weights[i], pose = points[index];
    const c = Math.cos(pose.angle), s = Math.sin(pose.angle);
    const x = point.x - SPINE_STATIONS[index];
    result.x += weight * (pose.x + c * x + s * point.z);
    result.z += weight * (pose.z - s * x + c * point.z);
    result.angle += weight * pose.angle;
  }
  return result;
}

// World-space damped joints: a released tail keeps moving and settles in flow.
// Only fixed simulation steps advance these springs; rendering never does.
export class SwimKinematics {
  constructor(yaw = 0, config = swimSpecies()) {
    this.config = config;
    this.headings = Array(8).fill(yaw);
    this.rates = Array(8).fill(0);
    this.previousRoot = yaw;
    this.angles = Array(SPINE_STATIONS.length).fill(0);
  }

  update(dt, yaw, speed, scale, phase, stroke, turnAngles, yawError = 0, preparation = 0) {
    if (!(dt > 0) || !Number.isFinite(dt)) return this.angles;
    const body = bodyAngles(phase, stroke, turnAngles, 0, this.config, yawError, preparation);
    const rootAngle = body[BODY_COUNT - 1];
    const rootWave = muscleAngle(1, phase, stroke, this.config, yawError);
    this.previousRoot = yaw - rootAngle;
    const stiffness = this.config.tailOmegaBase + clamp(speed / scale, 0, .6) * 10;
    for (let i = 0; i < this.headings.length; i++) {
      const reach = (i + 1) / this.headings.length;
      // Continue the muscular wave along the fin instead of filtering it
      // through eight successive joints. Each ray retains its own elastic lag.
      const wave = muscleAngle(1 + reach * .34, phase, stroke, this.config, yawError);
      const targetAngle = clamp(rootAngle + wave - rootWave
        + (turnAngles?.[BODY_COUNT - 1] || 0) * reach * .12, -.95, .95);
      const target = yaw - targetAngle;
      const omega = stiffness * (1.55 - reach * .65);
      const error = difference(target, this.headings[i]);
      this.rates[i] += (omega * omega * error
        - omega * 1.7 * this.rates[i]) * dt;
      this.rates[i] = clamp(this.rates[i], -4.5, 4.5);
      this.headings[i] += this.rates[i] * dt;
      body.push(clamp(difference(yaw, this.headings[i]), -1.05, 1.05));
    }
    this.angles = body;
    return body;
  }
}
