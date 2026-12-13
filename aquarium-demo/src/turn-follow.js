// Each station remembers the heading that reached it. Following runs in the
// fixed physics step, so rendering, pausing and frame rate cannot add lag.
import { BODY_COUNT, softAngle } from './swim-kinematics.js';
// Nearly uniform per-station delay detrás of the skull produces a constant-curvature
// crescent arc across the whole trunk instead of a rigid front half + mid-belly hinge.
const RESPONSE = [0, .038, .058, .070, .074, .076, .076, .076, .076, .076, .076, .076];
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

export class TurnFollow {
  constructor(yaw, limit = .52, start = limit * .73) {
    this.limit = limit;
    this.start = start;
    this.headings = RESPONSE.map(() => yaw);
    this.angles = RESPONSE.map(() => 0);
  }

  update(yaw, speed, scale, dt, bendScale = 1, relaxBoost = 0) {
    // Faster swimming propagates and uncoils turns crisply from head to peduncle;
    // when crowded or brushing neighbours, relaxBoost lets a bent spine soften fluidly.
    const responseScale = clamp(.23 / Math.max(speed / scale, .11), .62, 1.18)
      * (1 - clamp(relaxBoost, 0, 1) * .45);
    const start = this.start * bendScale, limit = this.limit * bendScale;
    const previous = this.headings.slice();
    this.headings[0] = yaw;
    this.angles[0] = 0;
    for (let i = 1; i < RESPONSE.length; i++) {
      if (RESPONSE[i] === 0) {
        this.headings[i] = yaw;
        this.angles[i] = 0;
        continue;
      }
      const target = previous[i - 1];
      const difference = Math.atan2(Math.sin(target - previous[i]), Math.cos(target - previous[i]));
      this.headings[i] = previous[i] + difference * (1 - Math.exp(-dt / (RESPONSE[i] * responseScale)));
      const lag = Math.atan2(Math.sin(yaw - this.headings[i]), Math.cos(yaw - this.headings[i]));
      this.angles[i] = softAngle(lag, start, limit);
    }
    return this.angles;
  }
}
