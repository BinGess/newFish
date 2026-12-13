// Pure data: physics and rendering share these profiles without importing models.
const profile = (values) => Object.freeze({
  waveStart: .15, linearWave: .17, quadWave: .40,
  tailSpan: .85, tailWaveSpan: .64, tailFlare: 1.15, tailZeta: .80,
  turnRate: 2.45, turnOmega: 2.55, turnAccel: 7.4, maxTurnBend: .88, pivotAuthority: .75, pivotArm: .36,
  bankFactor: .034, bankLimit: .086,
  hoverChance: .42, hoverDuration: [1.0, 2.0], glidePectoral: .32,
  baseBeat: 5.2, pectoralDrive: 0, ...values,
  strokeDuration: Object.freeze(values.strokeDuration),
  glideDuration: Object.freeze(values.glideDuration || [.9, 1.6]),
  hoverDuration: Object.freeze(values.hoverDuration || [1.0, 2.0]),
});

const goldfish = profile({
  waveLength: 2.85, undulation: .84, headRecoil: .0118,
  linearWave: .17, quadWave: .40,
  strokeDuration: [1.8, 3.2], glideDuration: [.95, 1.75],
  tailSpan: 1.0, tailWaveSpan: .64, tailFlare: 1.14, tailZeta: .82, tailOmegaBase: 9.6,
  turnRate: 2.35, turnOmega: 2.45, turnAccel: 7.0, maxTurnBend: .90, pivotAuthority: .76, pivotArm: .38,
  bankFactor: .034, bankLimit: .086,
  hoverChance: .44, hoverDuration: [1.0, 1.9],
  lateralDragMult: 4.4,
});

export const SWIM_SPECIES = Object.freeze({
  goldfish,
  ryukin: goldfish,
  vermilion: profile({
    ...goldfish,
    waveLength: 3.0, undulation: .86, headRecoil: .0110,
    linearWave: .175, quadWave: .41, baseBeat: 5.5,
    tailSpan: .86, tailWaveSpan: .62, tailFlare: 1.15, tailOmegaBase: 10.6,
    turnRate: 2.55, turnOmega: 2.65, turnAccel: 7.8, maxTurnBend: .90, pivotArm: .36,
    bankFactor: .038, bankLimit: .094,
  }),
  ink: profile({
    ...goldfish,
    waveLength: 2.95, undulation: .85, headRecoil: .0110,
    linearWave: .175, quadWave: .40, baseBeat: 5.35,
    tailSpan: .90, tailWaveSpan: .64, tailFlare: 1.15, tailOmegaBase: 10.0,
    turnRate: 2.45, turnOmega: 2.55, turnAccel: 7.4, maxTurnBend: .90, pivotArm: .37,
    bankFactor: .036, bankLimit: .088,
  }),
  angelfish: profile({
    waveStart: .18, waveLength: 3.15, undulation: .42, headRecoil: .0035,
    linearWave: .14, quadWave: .38,
    strokeDuration: [1.15, 2.1], glideDuration: [1.5, 2.7],
    tailSpan: .90, tailWaveSpan: .62, tailFlare: 1.16, tailZeta: .78, tailOmegaBase: 10.8,
    turnRate: 2.35, turnOmega: 2.45, turnAccel: 7.0, maxTurnBend: .80, pivotAuthority: .86, pivotArm: .34,
    bankFactor: .020, bankLimit: .048,
    hoverChance: .58, hoverDuration: [1.2, 2.2], glidePectoral: .34,
    lateralDragMult: 9.0, baseBeat: 4.1, pectoralDrive: .74,
  }),
  neon: profile({
    waveStart: .18, waveLength: 4.85, undulation: .52, headRecoil: .0036,
    linearWave: .10, quadWave: .29,
    strokeDuration: [.16, .29], glideDuration: [.56, 1.05],
    tailSpan: .66, tailWaveSpan: .36, tailFlare: 1.06, tailZeta: .86, tailOmegaBase: 28,
    turnRate: 3.10, turnOmega: 3.45, turnAccel: 11.2, maxTurnBend: .82, pivotAuthority: .80, pivotArm: .34,
    bankFactor: .034, bankLimit: .098,
    hoverChance: .24, hoverDuration: [.45, .90],
    lateralDragMult: 5.2, baseBeat: 21.0,
  }),
  koi: profile({
    waveStart: .13, waveLength: 3.45, undulation: .84, headRecoil: .0095,
    linearWave: .20, quadWave: .43,
    strokeDuration: [1.7, 3.0], glideDuration: [1.15, 2.1],
    tailSpan: .60, tailWaveSpan: .54, tailFlare: 1.16, tailZeta: .78, tailOmegaBase: 13.6,
    turnRate: 2.30, turnOmega: 2.40, turnAccel: 6.8, maxTurnBend: .92, pivotAuthority: .68, pivotArm: .40,
    bankFactor: .038, bankLimit: .098,
    hoverChance: .20, hoverDuration: [.8, 1.4],
    lateralDragMult: 5.4, baseBeat: 4.9,
  }),
  glasscatfish: profile({
    waveStart: .14, waveLength: 4.35, undulation: .60, headRecoil: .0034,
    linearWave: .22, quadWave: .40,
    strokeDuration: [1.35, 2.35], glideDuration: [1.05, 1.95],
    tailSpan: .58, tailWaveSpan: .52, tailFlare: 1.15, tailZeta: .79, tailOmegaBase: 14.4,
    turnRate: 2.50, turnOmega: 2.60, turnAccel: 7.6, maxTurnBend: .86, pivotAuthority: .78, pivotArm: .36,
    bankFactor: .026, bankLimit: .068,
    hoverChance: .50, hoverDuration: [1.1, 2.0], glidePectoral: .38,
    lateralDragMult: 7.2, baseBeat: 6.8, pectoralDrive: .46,
  }),
  discus: profile({
    waveStart: .20, waveLength: 3.25, undulation: .35, headRecoil: .0030,
    linearWave: .13, quadWave: .36,
    strokeDuration: [1.25, 2.15], glideDuration: [1.75, 3.0],
    tailSpan: .56, tailWaveSpan: .48, tailFlare: 1.14, tailZeta: .79, tailOmegaBase: 12.0,
    turnRate: 2.25, turnOmega: 2.35, turnAccel: 6.6, maxTurnBend: .76, pivotAuthority: .88, pivotArm: .32,
    bankFactor: .018, bankLimit: .044,
    hoverChance: .62, hoverDuration: [1.3, 2.4], glidePectoral: .36,
    lateralDragMult: 9.4, baseBeat: 3.9, pectoralDrive: .82,
  }),
  butterfly: profile({
    waveStart: .17, waveLength: 3.35, undulation: .50, headRecoil: .0042,
    linearWave: .15, quadWave: .40,
    strokeDuration: [1.0, 1.85], glideDuration: [1.1, 2.0],
    tailSpan: .55, tailWaveSpan: .52, tailFlare: 1.15, tailZeta: .78, tailOmegaBase: 12.8,
    turnRate: 2.80, turnOmega: 2.95, turnAccel: 9.2, maxTurnBend: .82, pivotAuthority: .86, pivotArm: .34,
    bankFactor: .024, bankLimit: .058,
    hoverChance: .55, hoverDuration: [1.0, 1.9], glidePectoral: .36,
    lateralDragMult: 8.4, baseBeat: 5.8, pectoralDrive: .64,
  }),
  anthias: profile({
    waveStart: .15, waveLength: 3.85, undulation: .72, headRecoil: .0065,
    linearWave: .18, quadWave: .42,
    strokeDuration: [1.05, 1.95], glideDuration: [.65, 1.25],
    tailSpan: .60, tailWaveSpan: .54, tailFlare: 1.16, tailZeta: .78, tailOmegaBase: 15.6,
    turnRate: 2.95, turnOmega: 3.15, turnAccel: 9.8, maxTurnBend: .88, pivotAuthority: .78, pivotArm: .36,
    bankFactor: .036, bankLimit: .102,
    hoverChance: .28, hoverDuration: [.7, 1.3],
    lateralDragMult: 5.6, baseBeat: 8.2, pectoralDrive: .22,
  }),
});
export const swimSpecies = (id) => SWIM_SPECIES[id] || goldfish;

// Displacement is sin(theta), so transverse speed (and thrust) peaks at cos(theta).
export function tailThrustPulse(phase, config = goldfish) {
  return .12 + .88 * Math.abs(Math.cos(phase - config.waveLength)) ** 3;
}

export function strokeEfficiency(stroke, beat, config = goldfish) {
  return Math.min(1.65, Math.max(0, stroke) ** 2 * (Math.max(0, beat) / config.baseBeat) ** 2);
}
