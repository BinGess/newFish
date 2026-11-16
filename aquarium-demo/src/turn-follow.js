// Each station remembers the heading that reached it. Following runs in the
// fixed physics step, so rendering, pausing and frame rate cannot add lag.
import { BODY_COUNT } from './swim-kinematics.js';
const RESPONSE = Array.from({ length: BODY_COUNT }, (_, i) => i < 3 ? 0 : .065 + (i - 3) * .009);
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

export class TurnFollow {
  constructor(yaw) {
    this.headings = RESPONSE.map(() => yaw);
    this.angles = RESPONSE.map(() => 0);
  }

  update(yaw, speed, scale, dt) {
    // A slow turn takes longer to travel through the trunk. Bound the delay
    // so a fish near a wall never coils up or swings its body excessively.
    const responseScale = clamp(.25 / Math.max(speed / scale, .10), .78, 1.3);
    const previous = this.headings.slice();
    this.headings[0] = yaw;
    this.angles[0] = 0;
    for (let i = 1; i < RESPONSE.length; i++) {
      if (RESPONSE[i] === 0) {
        this.headings[i] = yaw;
        this.angles[i] = 0;
        continue;
      }
      const target = i === 1 ? yaw : previous[i - 1];
      const difference = Math.atan2(Math.sin(target - previous[i]), Math.cos(target - previous[i]));
      this.headings[i] = previous[i] + difference * (1 - Math.exp(-dt / (RESPONSE[i] * responseScale)));
      const lag = Math.atan2(Math.sin(yaw - this.headings[i]), Math.cos(yaw - this.headings[i]));
      this.angles[i] = clamp(lag, -.52, .52);
    }
    return this.angles;
  }
}
