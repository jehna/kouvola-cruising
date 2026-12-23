import { Group } from 'three'
import type { CarState } from '../car/driving'
import { spanLength, toWorld, type MapPoint } from '../kouvola/map'
import { mergeByMaterial } from '../kouvola/mergeByMaterial'
import type { Race } from '../race/race'
import { createCommuterTrain } from './commuterTrain'
import type { Land } from './land'
import { railwayTrack, type Track } from './railwayBridge'

const coupling = 0.55
const bogieFromMiddle = 9.2
const rumbleReach = 130
const outOfSight = 1100

type Service = { track: Track; speed: number; isDue: (along: number, toBridge: number) => boolean; startsFrom: (nearCar: number, bridgeAt: number) => number }

const services: Service[] = [
  { track: 'southbound', speed: 37, isDue: (along) => along > 4230 && along < 5000, startsFrom: (nearCar) => nearCar - 105 },
  { track: 'northbound', speed: 23, isDue: (_, toBridge) => toBridge < 340, startsFrom: (_, bridgeAt) => bridgeAt + 215 },
]

function surveyTrack(land: Land, track: Track) {
  const { points, bridgeAt } = railwayTrack(land, track)
  const milestones = [0]
  for (let i = 1; i < points.length; i++) milestones.push(milestones[i - 1] + spanLength(points[i - 1].at, points[i].at))
  const placeAt = (metre: number) => {
    const next = Math.max(1, milestones.findIndex((milestone) => milestone >= metre))
    const [from, to] = [points[next - 1], points[next]]
    const t = (metre - milestones[next - 1]) / (milestones[next] - milestones[next - 1])
    const at: MapPoint = [from.at[0] + (to.at[0] - from.at[0]) * t, from.at[1] + (to.at[1] - from.at[1]) * t]
    return toWorld(at, from.top + (to.top - from.top) * t)
  }
  const nearestMetre = (place: MapPoint) => milestones[points.reduce((best, { at }, i) => (spanLength(at, place) < spanLength(points[best].at, place) ? i : best), 0)]
  return { length: milestones[milestones.length - 1], bridgeAt, placeAt, nearestMetre }
}

export function createPassingTrains(land: Land) {
  const tracks = { southbound: surveyTrack(land, 'southbound'), northbound: surveyTrack(land, 'northbound') }
  let behindHead = 0
  const vehicles = createCommuterTrain().map(({ model, glows, length }) => {
    const middle = behindHead + length / 2
    behindHead += length + coupling
    const vehicle = mergeByMaterial(model)
    if (glows.length) vehicle.add(...glows)
    vehicle.visible = false
    return { vehicle, middle }
  })
  const train = new Group()
  train.name = 'commuter train'
  train.add(...vehicles.map(({ vehicle }) => vehicle))
  const bridge = land.pointBeside(land.finish, 0)
  const served = new Set<Service>()
  let running: { service: Service; head: number } | null = null
  let lastAlong = 0

  const reset = () => {
    served.clear()
    running = null
  }

  const run = (car: CarState, race: Race, dt: number) => {
    const along = land.roadPlaceAt(car.position)?.along ?? lastAlong
    if (race.phase === 'countdown' || along < lastAlong - 300) reset()
    lastAlong = along
    const due = services.find((service) => !served.has(service) && service.isDue(along, spanLength(car.position, bridge)))
    if (due && race.phase !== 'countdown') {
      const track = tracks[due.track]
      served.add(due)
      running = { service: due, head: due.startsFrom(track.nearestMetre(car.position), track.bridgeAt) }
    }
    const direction = running?.service.track === 'northbound' ? -1 : 1
    if (running) running.head += running.service.speed * direction * dt

    let nearest = Infinity
    for (const { vehicle, middle } of vehicles) {
      const track = running && tracks[running.service.track]
      const metre = running ? running.head - middle * direction : -1
      vehicle.visible = track !== null && metre > bogieFromMiddle && metre < track.length - bogieFromMiddle
      if (!track || !vehicle.visible) continue
      const [leading, trailing] = [track.placeAt(metre + bogieFromMiddle * direction), track.placeAt(metre - bogieFromMiddle * direction)]
      const position = leading.clone().add(trailing).multiplyScalar(0.5)
      const backwards = trailing.clone().sub(leading)
      vehicle.position.copy(position)
      vehicle.rotation.set(0, Math.atan2(-backwards.z, backwards.x), Math.atan2(backwards.y, Math.hypot(backwards.x, backwards.z)), 'YZX')
      nearest = Math.min(nearest, spanLength(car.position, [position.x, -position.z]))
    }
    if (running && nearest > outOfSight) running = null
    return Math.max(0, 1 - nearest / rumbleReach) ** 1.6
  }
  return { train, run }
}
