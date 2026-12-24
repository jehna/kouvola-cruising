import { createCorolla } from '../corolla'
import { wheelbaseHalf, wheelRadius } from '../corollaBody'
import type { Vehicle } from '../vehicle'

export const vehicle: Vehicle = {
  build: (surroundings) => createCorolla('#0fa3ae', surroundings, 'hero'),
  handling: {
    frontAxle: 1.05, rearAxle: 1.415, centreOfMassHeight: 0.5, yawInertiaPerMass: 1.25,
    tyreGrip: 1.28, peakSlipAngle: 0.15, offRoadAbility: 0, spinsAtLaunch: true,
    enginePower: 92, tractionLimit: 5.8, reversingLimit: 4.2, brakingLimit: 11.5, frontDriveShare: 1, drag: 0.0032,
    steeringLock: 0.62, steeringRate: 5.5, slideTurnRate: 1.9, slideResponse: 2.2,
    halfWidth: 0.86, bumpers: [1.15, -1.15],
  },
  stance: { wheelRadius, wheelbaseHalf, halfTrack: 0.748, tyreWidth: 0.19 },
  sway: { roll: { lean: 0.0062, stiffness: 190, damping: 13 }, pitch: { lean: 0.0042, stiffness: 170, damping: 13 } },
  gearbox: {
    gearRatios: [3.55, 1.9, 1.31, 0.97, 0.82], finalDrive: 4.06, idleRpm: 870, redline: 6900, limiterBounce: 260,
    shiftUpRpm: 6350, shiftDownRpm: 2700, shiftSeconds: 0.16, clutch: { slipRpm: 2300, gripsAt: 6 }, popsAbove: 3600,
  },
  engineVoice: {
    cylinders: [{ offset: 0, strength: 1 }, { offset: 0.253, strength: 0.88 }, { offset: 0.498, strength: 1.07 }, { offset: 0.754, strength: 0.93 }],
    fullRevs: 7000, loudness: 1, knock: 0, turboWhistle: 0,
  },
  tailpipe: { at: [-2.12, -0.48, 0.2], smoke: { whiteness: 0.9, idling: 0.09, working: 0.1 } },
  viewpoint: { distance: 5, height: 1.62, focusHeight: 1.12, showcaseHeight: 0.9 },
  medalPace: { assa: 1, rantatie: 1, tykkimaki: 1 },
}
