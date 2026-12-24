import { createSisu, sisuStance } from '../sisu'
import type { Vehicle } from '../vehicle'

export const vehicle: Vehicle = {
  build: createSisu,
  handling: {
    frontAxle: 2.05, rearAxle: 2.35, centreOfMassHeight: 1.15, yawInertiaPerMass: 4.4,
    tyreGrip: 0.84, peakSlipAngle: 0.19, offRoadAbility: 0.6, spinsAtLaunch: false,
    enginePower: 31, tractionLimit: 3.2, reversingLimit: 2, brakingLimit: 7.2, frontDriveShare: 0.45, drag: 0.002,
    steeringLock: 0.66, steeringRate: 3.6, slideTurnRate: 1.1, slideResponse: 1.8,
    halfWidth: 1.27, bumpers: [2.3, -2.6, -0.15],
  },
  stance: sisuStance,
  sway: { roll: { lean: 0.013, stiffness: 62, damping: 6.5 }, pitch: { lean: 0.009, stiffness: 58, damping: 6.5 } },
  gearbox: {
    gearRatios: [9.01, 5.27, 3.22, 2.04, 1.36, 1], finalDrive: 6.1, idleRpm: 600, redline: 2500, limiterBounce: 60,
    shiftUpRpm: 2250, shiftDownRpm: 1150, shiftSeconds: 0.36, clutch: { slipRpm: 650, gripsAt: 2 }, popsAbove: Infinity,
  },
  engineVoice: {
    cylinders: [0, 0.167, 0.333, 0.5, 0.667, 0.833].map((offset, i) => ({ offset, strength: [1.1, 0.96, 1.05, 1, 0.94, 1.03][i] })),
    fullRevs: 2700, loudness: 2.1, knock: 0.55, turboWhistle: 0.035,
  },
  tailpipe: { at: [0.7, 1.2, 0.8], smoke: { whiteness: 0.35, idling: 0.08, working: 0.3 } },
  viewpoint: { distance: 11.5, height: 5.4, focusHeight: 2.2, showcaseHeight: 1.6 },
  medalPace: { assa: 1.27, rantatie: 1.28, tykkimaki: 1.38 },
}
