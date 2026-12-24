import { checkpointRadius, nearestOffset, type Checkpoint, type Wall } from '../kouvola/map'
import type { Course, MedalLimits } from './course'

const countdownSeconds = 3.6

export type Splits = readonly number[]
type RaceLength = Pick<Course, 'checkpoints' | 'laps'>
type Progress = { elapsed: number; splits: Splits }

export type Race =
  | { phase: 'menu' }
  | { phase: 'countdown'; remaining: number }
  | ({ phase: 'racing' } & Progress)
  | ({ phase: 'finished' } & Progress)

export type Movement = { from: Wall; to: Wall; halfWidth: number }

export const inMenu: Race = { phase: 'menu' }
export const onStartingGrid: Race = { phase: 'countdown', remaining: countdownSeconds }

const hitboxScale = 2.5

function clearance(car: Wall, halfWidth: number, { at, alsoAt = at }: Checkpoint) {
  const distance = Math.min(...[at, alsoAt].map((place) => Math.hypot(...nearestOffset(place, car))))
  return distance - halfWidth - checkpointRadius * hitboxScale
}

function reachingMoment({ from, to, halfWidth }: Movement, checkpoint: Checkpoint) {
  const [before, after] = [clearance(from, halfWidth, checkpoint), clearance(to, halfWidth, checkpoint)]
  if (after > 0) return null
  return before <= 0 ? 0 : before / (before - after)
}

export const passedCheckpoints = (race: Race) => (race.phase === 'racing' || race.phase === 'finished' ? race.splits.length : 0)

function advanceProgress({ elapsed, splits }: Progress, movement: Movement, dt: number, { checkpoints, laps }: RaceLength): Race {
  const moment = reachingMoment(movement, checkpoints[splits.length % checkpoints.length])
  if (moment === null) return { phase: 'racing', elapsed: elapsed + dt, splits }
  const split = elapsed + moment * dt
  const passed = [...splits, split]
  return passed.length === checkpoints.length * laps
    ? { phase: 'finished', elapsed: split, splits: passed }
    : { phase: 'racing', elapsed: elapsed + dt, splits: passed }
}

export function advanceRace(race: Race, movement: Movement, dt: number, length: RaceLength): Race {
  switch (race.phase) {
    case 'countdown':
      return race.remaining > dt ? { ...race, remaining: race.remaining - dt } : { phase: 'racing', elapsed: dt - race.remaining, splits: [] }
    case 'racing':
      return advanceProgress(race, movement, dt, length)
    default:
      return race
  }
}

export const finishTimes = (splits: Splits, checkpointsPerLap: number) => splits.filter((_, i) => (i + 1) % checkpointsPerLap === 0)

export const lapTimes = (splits: Splits, checkpointsPerLap: number) =>
  finishTimes(splits, checkpointsPerLap).map((finish, lap, finishes) => finish - (finishes[lap - 1] ?? 0))

export const medalFor = (seconds: number, limits: MedalLimits) => limits.find(([, limit]) => seconds <= limit)?.[0] ?? null
export const nextMedal = (seconds: number, limits: MedalLimits) => limits.findLast(([, limit]) => seconds > limit) ?? null

export function formatTime(seconds: number) {
  const hundredths = Math.floor(seconds * 100 + 1e-6)
  const [minutes, rest] = [Math.floor(hundredths / 6000), hundredths % 6000]
  return `${minutes}:${(rest / 100).toFixed(2).padStart(5, '0')}`
}
