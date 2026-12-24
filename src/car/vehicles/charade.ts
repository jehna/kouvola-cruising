import { charadeStance, createCharade } from '../charade'
import type { Vehicle } from '../vehicle'

export const vehicle: Vehicle = {
  build: createCharade,
  handling: {
    frontAxle: 0.96, rearAxle: 1.38, centreOfMassHeight: 0.52, yawInertiaPerMass: 1.2,
    tyreGrip: 1.15, peakSlipAngle: 0.16, offRoadAbility: 0, spinsAtLaunch: true,
    enginePower: 77, tractionLimit: 5.2, reversingLimit: 3.8, brakingLimit: 9.8, frontDriveShare: 1, drag: 0.003,
    steeringLock: 0.65, steeringRate: 6, slideTurnRate: 2, slideResponse: 2.3,
    halfWidth: 0.81, bumpers: [1.06, -1.2],
  },
  stance: charadeStance,
  sway: { roll: { lean: 0.0105, stiffness: 150, damping: 10 }, pitch: { lean: 0.0062, stiffness: 140, damping: 10 } },
  gearbox: {
    gearRatios: [3.09, 1.842, 1.25, 0.916, 0.75], finalDrive: 4.642, idleRpm: 850, redline: 6900, limiterBounce: 220,
    shiftUpRpm: 6300, shiftDownRpm: 2500, shiftSeconds: 0.22, clutch: { slipRpm: 2100, gripsAt: 5 }, popsAbove: Infinity,
  },
  engineVoice: {
    cylinders: [{ offset: 0, strength: 1 }, { offset: 0.25, strength: 0.96 }, { offset: 0.502, strength: 1.02 }, { offset: 0.749, strength: 0.94 }],
    fullRevs: 8200, loudness: 0.86, knock: 0, turboWhistle: 0,
  },
  tailpipe: { at: [-2.16, -0.42, 0.2], smoke: { whiteness: 0.9, idling: 0.07, working: 0.08 } },
  viewpoint: { distance: 4.9, height: 1.62, focusHeight: 1.1, showcaseHeight: 0.85 },
  medalPace: { assa: 1.03, rantatie: 1.04, tykkimaki: 1.04 },
}
