import { Color, Group, Vector3 } from 'three'
import type { CarState, Controls } from '../car/driving'
import { wheelPlaces } from '../car/wheelPlaces'
import type { EngineState } from '../car/drivetrain'
import type { Tailpipe, Vehicle } from '../car/vehicle'
import { toWorld, type MapPoint } from '../kouvola/map'
import { createParticlePool, type Puff } from './particlePool'

export type ParticlePlace = { lampPosts: MapPoint[]; steamVents: MapPoint[]; puddleDepthAt: (point: MapPoint) => number }

const duskLight = new Color(0.4, 0.33, 0.42)
const lampLight = new Color(1.5, 0.82, 0.36)
const around = (spread: number) => (Math.random() - 0.5) * 2 * spread

let glowingPosts: MapPoint[] = []

function litColour(whiteness: number, [east, north]: MapPoint) {
  const nearestLamp = Math.min(...glowingPosts.map(([lampEast, lampNorth]) => Math.hypot(lampEast - east, lampNorth - north)))
  return duskLight.clone().lerp(lampLight, 0.55 * Math.max(0, 1 - nearestLamp / 14)).multiplyScalar(whiteness)
}

function createEmitter() {
  let owed = 0
  return (perSecond: number, dt: number, emit: () => void) => {
    for (owed += perSecond * dt; owed >= 1; owed--) emit()
  }
}

function carFrame(car: CarState, height: number) {
  const [cos, sin] = [Math.cos(car.heading), Math.sin(car.heading)]
  const place = (forward: number, left: number): MapPoint => [car.position[0] + cos * forward - sin * left, car.position[1] + sin * forward + cos * left]
  return {
    place, height,
    worldAt: (forward: number, left: number, up: number) => toWorld(place(forward, left), height + up),
    velocity: new Vector3(cos * car.forwardSpeed - sin * car.sidewaysSpeed, 0, -(sin * car.forwardSpeed + cos * car.sidewaysSpeed)),
  }
}

type Frame = ReturnType<typeof carFrame>

const splashDroplet = (frame: Frame, wheel: MapPoint, side: number, speed: number): Puff => {
  const outward = frame.worldAt(0, side, 0).sub(frame.worldAt(0, 0, 0))
  return {
    position: toWorld(wheel, frame.height + 0.06),
    velocity: frame.velocity.clone().multiplyScalar(0.25 + Math.random() * 0.45)
      .addScaledVector(outward, 0.6 + Math.random() * speed * 0.2)
      .add(new Vector3(around(0.6), 0.9 + Math.random() * speed * 0.2, around(0.6))),
    colour: litColour(1.5, wheel), opacity: 0.5, size: 0.009 + Math.random() * 0.02, growth: 0, life: 0.35 + Math.random() * 0.4, lift: -9.8, drag: 0.35,
  }
}

const splashSheet = (frame: Frame, wheel: MapPoint, side: number, speed: number): Puff => ({
  ...splashDroplet(frame, wheel, side, speed * 0.8), colour: litColour(1.2, wheel), opacity: Math.min(0.13, 0.03 + speed * 0.005),
  size: 0.12, growth: 1.1, life: 0.2 + Math.random() * 0.14, lift: -6.5, drag: 1.4,
})

const exhaustDensityAt = (speed: number) => Math.min(1, Math.max(0, (15 - speed) / 8))

const exhaustPuff = (frame: Frame, { at: [forward, left, up], smoke }: Tailpipe, throttle: number, density: number): Puff => ({
  position: frame.worldAt(forward, left, up),
  velocity: frame.velocity.clone().multiplyScalar(0.55).add(new Vector3(around(0.15), 0.12, around(0.15))),
  colour: litColour(smoke.whiteness, frame.place(forward, 0)), opacity: (smoke.idling + smoke.working * throttle) * density, size: 0.1, growth: 0.75, life: 0.6 + Math.random() * 0.6, lift: 0.35, drag: 1.2,
})

const backfireFlame = (frame: Frame, { at: [forward, left, up] }: Tailpipe): Puff => ({
  position: frame.worldAt(forward - 0.04 - Math.random() * 0.22, left + around(0.03), up + around(0.03)),
  velocity: frame.velocity.clone(), colour: new Color(9, 3.2, 0.7), opacity: 0.9, size: 0.1 + Math.random() * 0.11, growth: 0.9, life: 0.07 + Math.random() * 0.08, lift: 0, drag: 0,
})

const manholeSteam = (at: MapPoint): Puff => ({
  position: toWorld([at[0] + around(0.25), at[1] + around(0.25)], 0.05),
  velocity: new Vector3(0.25 + around(0.15), 0.5 + Math.random() * 0.3, around(0.2)),
  colour: litColour(1.5, at), opacity: 0.085, size: 0.35, growth: 0.62, life: 3 + Math.random() * 2, lift: 0.03, drag: 0.25,
})

export function createCarParticles({ lampPosts, steamVents, puddleDepthAt }: ParticlePlace, { stance, tailpipe }: Vehicle) {
  glowingPosts = lampPosts
  const pool = createParticlePool(1800)
  const [exhaust, steam] = [createEmitter(), createEmitter()]
  const splashes = Array.from({ length: 4 }, () => ({ droplets: createEmitter(), sheet: createEmitter() }))
  const cloud = new Group()
  cloud.add(pool.points)

  const emitFrom = (car: CarState, controls: Controls, { pops }: EngineState, height: number, dt: number) => {
    const frame = carFrame(car, height)
    const speed = Math.hypot(car.forwardSpeed, car.sidewaysSpeed)
    const { front, rear } = wheelPlaces(car, stance)
    ;[...front, ...rear].forEach((wheel, i) => {
      const depth = puddleDepthAt(wheel)
      if (depth < 0.25 || speed < 1.5) return
      const side = i % 2 === 0 ? 1 : -1
      splashes[i].droplets(Math.min(230, speed * 15) * depth, dt, () => pool.spawn(splashDroplet(frame, wheel, side, speed)))
      splashes[i].sheet(Math.min(60, speed * 4) * depth, dt, () => pool.spawn(splashSheet(frame, wheel, side, speed)))
    })
    const density = exhaustDensityAt(speed)
    if (density > 0) exhaust(14 + 26 * Math.max(0, controls.throttle), dt, () => pool.spawn(exhaustPuff(frame, tailpipe, Math.max(0, controls.throttle), density)))
    for (let i = 0; i < pops * 14; i++) pool.spawn(backfireFlame(frame, tailpipe))
    steam(steamVents.length * 5, dt, () => pool.spawn(manholeSteam(steamVents[Math.floor(Math.random() * steamVents.length)])))
    pool.advance(dt)
  }
  return { cloud, emitFrom }
}
