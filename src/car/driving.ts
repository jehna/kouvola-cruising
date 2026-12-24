import { nearestOffset, type MapPoint, type Wall } from '../kouvola/map'
import type { Handling } from './vehicle'

export type Obstacle = { wall: Wall; thickness: number }

export type Surroundings = {
  obstaclesNear: (position: MapPoint) => readonly Obstacle[]
  gripAt: (position: MapPoint) => number
  slopeAhead: (car: CarState) => number
}

export type Controls = { throttle: number; steer: number; handbrake: boolean }

export type CarState = {
  position: MapPoint
  heading: number
  forwardSpeed: number
  sidewaysSpeed: number
  yawRate: number
  steerAngle: number
  acceleration: { forward: number; sideways: number }
}

const gravity = 9.81
const slidingSteerRate = 12
const wheelbaseOf = ({ frontAxle, rearAxle }: Handling) => frontAxle + rearAxle

const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x))
const approach = (from: number, to: number, rate: number, dt: number) => from + (to - from) * (1 - Math.exp(-rate * dt))
const smoothstep = (low: number, high: number, x: number) => {
  const t = clamp((x - low) / (high - low), 0, 1)
  return t * t * (3 - 2 * t)
}

export const parkedAt = (position: MapPoint, heading: number): CarState => (
  { position, heading, forwardSpeed: 0, sidewaysSpeed: 0, yawRate: 0, steerAngle: 0, acceleration: { forward: 0, sideways: 0 } }
)

export const rearSlide = ({ sidewaysSpeed, yawRate }: CarState, { rearAxle }: Handling) => sidewaysSpeed - rearAxle * yawRate

const tyreCurve = (slipAngle: number, { peakSlipAngle }: Handling) => -Math.sin(1.45 * Math.atan((slipAngle / peakSlipAngle) * 1.87))

function axleLoads(forwardAcceleration: number, handling: Handling) {
  const wheelbase = wheelbaseOf(handling)
  const transfer = (forwardAcceleration * handling.centreOfMassHeight) / wheelbase
  const front = clamp((gravity * handling.rearAxle) / wheelbase - transfer, 1.5, gravity)
  return { front, rear: gravity - front }
}

const gripLeftForCornering = (longitudinal: number, available: number) => Math.sqrt(Math.max(0.12, 1 - (longitudinal / available) ** 2))

function slideAmount(state: CarState, handling: Handling) {
  const speed = Math.hypot(state.forwardSpeed, state.sidewaysSpeed)
  const rearSlipAngle = Math.atan2(Math.abs(rearSlide(state, handling)), Math.max(1, Math.abs(state.forwardSpeed)))
  return smoothstep(0.17, 0.36, rearSlipAngle) * smoothstep(3, 7, speed)
}

function steeringTowards(state: CarState, steer: number, dt: number, handling: Handling) {
  const { tyreGrip, peakSlipAngle, steeringLock, steeringRate } = handling
  const speed = Math.max(3, Math.abs(state.forwardSpeed))
  const usefulAngle = Math.min(steeringLock, (wheelbaseOf(handling) * tyreGrip * gravity) / speed ** 2 + peakSlipAngle * 1.05)
  const travelAngle = Math.atan2(state.sidewaysSpeed, speed)
  const countersteer = state.forwardSpeed > 5 ? clamp(travelAngle * 0.62, -0.45, 0.45) : 0
  const calmRate = steer === 0 ? 10 : steeringRate
  const rate = calmRate + (slidingSteerRate - calmRate) * slideAmount(state, handling)
  return approach(state.steerAngle, clamp(steer * usefulAngle + countersteer, -steeringLock - 0.04, steeringLock + 0.04), rate, dt)
}

function longitudinalForces(speed: number, { throttle, handbrake }: Controls, loads: ReturnType<typeof axleLoads>, surfaceGrip: number, handling: Handling) {
  const { tyreGrip, enginePower, tractionLimit, reversingLimit, brakingLimit, frontDriveShare, drag } = handling
  const direction = Math.sign(speed)
  const isBraking = throttle * speed < -0.5
  const engine = throttle > 0 ? Math.min(tractionLimit, enginePower / Math.max(speed, 1)) : clamp(reversingLimit * (1 + speed / 9), 0, reversingLimit)
  const pedals = throttle * Math.min(isBraking ? brakingLimit : engine, brakingLimit * surfaceGrip)
  const rearLock = handbrake ? -direction * Math.min(1, Math.abs(speed)) * loads.rear * tyreGrip * 0.72 : 0
  const softGround = (1 - surfaceGrip) * 4
  const coasting = (throttle === 0 ? 0.9 : 0.25) + softGround
  const resistance = -direction * Math.min(1, Math.abs(speed)) * coasting - drag * speed * Math.abs(speed)
  return { front: pedals * (isBraking ? 0.68 : frontDriveShare), rear: pedals * (isBraking ? 0.32 : 1 - frontDriveShare) + rearLock, resistance }
}

function lateralForces(state: CarState, steerAngle: number, controls: Controls, drive: { front: number; rear: number }, loads: ReturnType<typeof axleLoads>, handling: Handling) {
  const { frontAxle, rearAxle, tyreGrip } = handling
  const speed = Math.max(0.5, Math.abs(state.forwardSpeed))
  const direction = state.forwardSpeed < 0 ? -1 : 1
  const frontSlip = Math.atan2(state.sidewaysSpeed + frontAxle * state.yawRate, speed) - steerAngle * direction
  const rearSlip = Math.atan2(state.sidewaysSpeed - rearAxle * state.yawRate, speed)
  const [frontGrip, rearGrip] = [loads.front * tyreGrip, loads.rear * tyreGrip * 1.16]
  return {
    front: tyreCurve(frontSlip, handling) * frontGrip * gripLeftForCornering(drive.front * 0.8, frontGrip),
    rear: tyreCurve(rearSlip, handling) * rearGrip * (controls.handbrake ? 0.56 : gripLeftForCornering(drive.rear, rearGrip)),
  }
}

export function drive(state: CarState, controls: Controls, dt: number, surroundings: Surroundings, handling: Handling): CarState {
  const { frontAxle, rearAxle, yawInertiaPerMass, slideTurnRate, slideResponse } = handling
  const { forwardSpeed, sidewaysSpeed, yawRate } = state
  const steerAngle = steeringTowards(state, controls.steer, dt, handling)
  const loads = axleLoads(state.acceleration.forward, handling)
  const groundGrip = surroundings.gripAt(state.position)
  const surfaceGrip = groundGrip + (1 - groundGrip) * handling.offRoadAbility
  const push = longitudinalForces(forwardSpeed, controls, loads, surfaceGrip, handling)
  const firmCorner = lateralForces(state, steerAngle, controls, push, loads, handling)
  const corner = { front: firmCorner.front * surfaceGrip, rear: firmCorner.rear * surfaceGrip }
  const downhill = -gravity * surroundings.slopeAhead(state)
  const forward = downhill + push.front * Math.cos(steerAngle) + push.rear + push.resistance - corner.front * Math.sin(steerAngle)
  const sideways = corner.front * Math.cos(steerAngle) + corner.rear + push.front * Math.sin(steerAngle)
  const slideControl = slideAmount(state, handling) * (controls.steer * slideTurnRate - yawRate) * slideResponse * Math.abs(controls.steer)
  const yawAcceleration = slideControl + (frontAxle * (corner.front * Math.cos(steerAngle) + push.front * Math.sin(steerAngle)) - rearAxle * corner.rear) / yawInertiaPerMass

  const dynamic = {
    forwardSpeed: forwardSpeed + (forward + sidewaysSpeed * yawRate) * dt,
    sidewaysSpeed: sidewaysSpeed + (sideways - forwardSpeed * yawRate) * dt,
    yawRate: yawRate + yawAcceleration * dt,
  }
  const rollingYaw = (forwardSpeed * Math.tan(steerAngle)) / wheelbaseOf(handling)
  const slipping = smoothstep(1.5, 5, Math.hypot(forwardSpeed, sidewaysSpeed))
  const settle = (rolling: number, sliding: number) => approach(sliding, rolling, (1 - slipping) * 30, dt)
  const nextYaw = clamp(settle(rollingYaw, dynamic.yawRate), -3.4, 3.4)
  const nextSideways = settle(rollingYaw * rearAxle, dynamic.sidewaysSpeed)
  const heading = state.heading + nextYaw * dt
  const [cos, sin] = [Math.cos(heading), Math.sin(heading)]
  return keepOutOfWalls(surroundings.obstaclesNear(state.position), {
    heading, steerAngle, forwardSpeed: dynamic.forwardSpeed, sidewaysSpeed: nextSideways, yawRate: nextYaw,
    position: [
      state.position[0] + (cos * dynamic.forwardSpeed - sin * nextSideways) * dt,
      state.position[1] + (sin * dynamic.forwardSpeed + cos * nextSideways) * dt,
    ],
    acceleration: { forward: approach(state.acceleration.forward, forward, 14, dt), sideways: approach(state.acceleration.sideways, sideways, 14, dt) },
  }, handling)
}

const gentlestImpact = 0.7

export function impactBetween(before: CarState, after: CarState) {
  const jolt = Math.hypot(after.forwardSpeed - before.forwardSpeed, after.sidewaysSpeed - before.sidewaysSpeed)
  return jolt > gentlestImpact ? Math.min(1, jolt / 9) : 0
}

function pushAway(point: MapPoint, { wall, thickness }: Obstacle, { halfWidth }: Handling) {
  const [awayEast, awayNorth] = nearestOffset(point, wall)
  const distance = Math.hypot(awayEast, awayNorth) || 1e-6
  const depth = halfWidth + thickness - distance
  return depth > 0 ? { normal: [awayEast / distance, awayNorth / distance] as const, depth } : null
}

export function carSpine({ position: [east, north], heading }: CarState, { bumpers: [front, rear] }: Handling): Wall {
  const at = (offset: number): MapPoint => [east + Math.cos(heading) * offset, north + Math.sin(heading) * offset]
  return [at(front), at(rear)]
}

function keepOutOfWalls(obstacles: readonly Obstacle[], state: CarState, handling: Handling): CarState {
  return handling.bumpers.reduce((bumped, offset) => obstacles.reduce((car, obstacle) => {
    const [cos, sin] = [Math.cos(car.heading), Math.sin(car.heading)]
    const contact = pushAway([car.position[0] + cos * offset, car.position[1] + sin * offset], obstacle, handling)
    if (!contact) return car
    const { normal: [normalEast, normalNorth], depth } = contact
    const velocityEast = cos * car.forwardSpeed - sin * car.sidewaysSpeed
    const velocityNorth = sin * car.forwardSpeed + cos * car.sidewaysSpeed
    const into = Math.min(0, velocityEast * normalEast + velocityNorth * normalNorth) * 1.25
    const [east, north] = [(velocityEast - into * normalEast) * 0.985, (velocityNorth - into * normalNorth) * 0.985]
    const leverage = (cos * normalNorth - sin * normalEast) * Math.sign(offset)
    return {
      ...car,
      position: [car.position[0] + normalEast * depth, car.position[1] + normalNorth * depth],
      heading: car.heading + leverage * depth * 0.4,
      yawRate: car.yawRate * 0.9 - leverage * into * 0.1,
      forwardSpeed: cos * east + sin * north,
      sidewaysSpeed: cos * north - sin * east,
    }
  }, bumped), state)
}
