import type { CubeTexture, Group, Mesh } from 'three'
import type { EngineVoice } from '../audio/engineVoice'
import type { TrackName } from '../tracks'
import type { CarLights } from './corollaPaint'

export type Lamps = { headlights: [forward: number, up: number]; tailLights: [forward: number, up: number]; underglow: string | null }

export type CarModel = { model: Group; painted: Mesh[]; body: Group; steeredWheels: Group[]; rollingWheels: Group[]; lights: CarLights; lamps: Lamps }

export type Handling = {
  frontAxle: number
  rearAxle: number
  centreOfMassHeight: number
  yawInertiaPerMass: number
  tyreGrip: number
  peakSlipAngle: number
  enginePower: number
  tractionLimit: number
  reversingLimit: number
  brakingLimit: number
  frontDriveShare: number
  drag: number
  offRoadAbility: number
  spinsAtLaunch: boolean
  steeringLock: number
  steeringRate: number
  slideTurnRate: number
  slideResponse: number
  halfWidth: number
  bumpers: readonly [front: number, rear: number, ...between: number[]]
}

export type Stance = { wheelRadius: number; wheelbaseHalf: number; halfTrack: number; tyreWidth: number }

type Lean = { lean: number; stiffness: number; damping: number }

export type Gearbox = {
  gearRatios: readonly number[]
  finalDrive: number
  idleRpm: number
  redline: number
  limiterBounce: number
  shiftUpRpm: number
  shiftDownRpm: number
  shiftSeconds: number
  clutch: { slipRpm: number; gripsAt: number }
  popsAbove: number
}

export type Viewpoint = { distance: number; height: number; focusHeight: number; showcaseHeight: number }

export type Tailpipe = { at: readonly [forward: number, left: number, up: number]; smoke: { whiteness: number; idling: number; working: number } }

export type Vehicle = {
  build: (surroundings: CubeTexture) => CarModel
  handling: Handling
  stance: Stance
  sway: { roll: Lean; pitch: Lean }
  gearbox: Gearbox
  engineVoice: EngineVoice
  tailpipe: Tailpipe
  viewpoint: Viewpoint
  medalPace: Record<TrackName, number>
}
