import type { MapPoint } from '../kouvola/map'
import { parkedAt, type CarState, type Controls } from './driving'

const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x))
const shortestTurn = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))
const bearing = (from: MapPoint, to: MapPoint) => Math.atan2(to[1] - from[1], to[0] - from[0])

export type Route = { markAt: (metre: number) => MapPoint; nearestMetre: (point: MapPoint) => number; hasEndedAt: (metre: number) => boolean }

export function createRoute(points: MapPoint[], { isLoop }: { isLoop: boolean }): Route {
  const legs = isLoop ? points : points.slice(0, -1)
  const marks = legs.flatMap((from, i) => {
    const to = points[(i + 1) % points.length]
    const length = Math.hypot(to[0] - from[0], to[1] - from[1])
    return Array.from({ length: Math.ceil(length) }, (_, metre): MapPoint => [from[0] + ((to[0] - from[0]) * metre) / length, from[1] + ((to[1] - from[1]) * metre) / length])
  })
  const distanceTo = ([east, north]: MapPoint, mark: MapPoint) => Math.hypot(mark[0] - east, mark[1] - north)
  return {
    markAt: (metre) => marks[isLoop ? metre % marks.length : Math.min(metre, marks.length - 1)],
    nearestMetre: (point) => marks.reduce((best, mark, metre) => (distanceTo(point, mark) < distanceTo(point, marks[best]) ? metre : best), 0),
    hasEndedAt: (metre) => !isLoop && metre > marks.length - 30,
  }
}

export const parkedOn = ({ markAt }: Route, metre: number) => parkedAt(markAt(metre), bearing(markAt(metre), markAt(metre + 4)))
export const startOf = (route: Route) => parkedOn(route, 0)

function safeSpeed({ markAt }: Route, progress: number, corneringGrip: number) {
  const curvature = (ahead: number) => {
    const headingAt = (metre: number) => bearing(markAt(progress + metre), markAt(progress + metre + 3))
    return Math.abs(shortestTurn(headingAt(ahead + 4) - headingAt(ahead))) / 4
  }
  const limits = Array.from({ length: 24 }, (_, i) => Math.sqrt(corneringGrip / Math.max(curvature(i * 2), 0.004) + 2 * corneringGrip * 0.8 * i * 2))
  return Math.min(...limits)
}

export type Style = { corneringGrip: number; topSpeed: number }
export const cruising: Style = { corneringGrip: 3.2, topSpeed: 11.5 }

export function createAutopilot(route: Route, { corneringGrip, topSpeed }: Style = cruising) {
  const { markAt } = route
  let progress: number | null = null
  return (car: CarState): Controls => {
    progress ??= route.nearestMetre(car.position)
    const distanceTo = (mark: MapPoint) => Math.hypot(mark[0] - car.position[0], mark[1] - car.position[1])
    while (distanceTo(markAt(progress + 1)) < distanceTo(markAt(progress))) progress++
    if (route.hasEndedAt(progress)) return { throttle: car.forwardSpeed > 0.4 ? -1 : 0, steer: 0, handbrake: car.forwardSpeed <= 0.4 }
    const aim = markAt(progress + Math.round(3.5 + Math.abs(car.forwardSpeed) * 0.34))
    const error = shortestTurn(bearing(car.position, aim) - car.heading)
    const speedError = Math.min(topSpeed, safeSpeed(route, progress, corneringGrip)) - car.forwardSpeed
    return { throttle: clamp(speedError * 0.7, -1, 1), steer: clamp(error * 2.6, -1, 1), handbrake: false }
  }
}
