import type { CarState } from './driving'
import { wheelRadius } from './corollaBody'

export type EngineState = { rpm: number; load: number; gear: number; pops: number }

const gearRatios = [3.55, 1.9, 1.31, 0.97, 0.82]
const finalDrive = 4.06
const idleRpm = 870
const redline = 6900
const shiftUpRpm = 6350
const shiftDownRpm = 2700
const shiftSeconds = 0.16

const approach = (from: number, to: number, rate: number, dt: number) => from + (to - from) * (1 - Math.exp(-rate * dt))

export function createDrivetrain() {
  let [rpm, load, gear, shiftingFor, previousPedal, poppingFor] = [idleRpm, 0, 0, 0, 0, 0]

  const wheelDrivenRpm = (speed: number) => ((Math.abs(speed) / wheelRadius) * 60 * gearRatios[gear] * finalDrive) / (2 * Math.PI)

  const chooseGear = (speed: number, dt: number) => {
    shiftingFor = Math.max(0, shiftingFor - dt)
    if (shiftingFor > 0) return
    const shift = wheelDrivenRpm(speed) > shiftUpRpm && gear < gearRatios.length - 1 ? 1 : wheelDrivenRpm(speed) < shiftDownRpm && gear > 0 ? -1 : 0
    if (shift === 0) return
    gear += shift
    shiftingFor = shiftSeconds
  }

  const popsOnOverrun = (pedal: number, dt: number) => {
    if (previousPedal > 0.6 && pedal <= 0.05 && rpm > 3600) poppingFor = 0.75
    previousPedal = pedal
    poppingFor = pedal > 0.05 ? 0 : Math.max(0, poppingFor - dt)
    return poppingFor > 0 && Math.random() < 9 * dt ? 1 : 0
  }

  return ({ forwardSpeed }: CarState, pedal: number, isClutchDown: boolean, dt: number): EngineState => {
    chooseGear(forwardSpeed, dt)
    const isDisengaged = isClutchDown || shiftingFor > 0
    const slippingClutch = idleRpm + pedal * 2300 * Math.max(0, 1 - Math.abs(forwardSpeed) / 6)
    const freeRevving = idleRpm + pedal * (redline - idleRpm)
    const target = isClutchDown ? freeRevving : Math.max(slippingClutch, wheelDrivenRpm(forwardSpeed))
    rpm = approach(rpm, target, isClutchDown ? (pedal > 0 ? 5 : 2.6) : 16, dt)
    if (rpm > redline - 90) rpm -= 260 * Math.random()
    load = approach(load, isDisengaged && !isClutchDown ? 0 : pedal, 18, dt)
    return { rpm, load, gear: gear + 1, pops: popsOnOverrun(pedal, dt) }
  }
}
