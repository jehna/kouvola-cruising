import type { Course } from './course'
import type { Splits } from './race'

const isSplits = (value: unknown, count: number): value is number[] =>
  Array.isArray(value) && value.length === count && value.every((split) => typeof split === 'number' && Number.isFinite(split))

export function loadPersonalBest({ recordKey, checkpoints, laps }: Course): Splits | null {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(recordKey) ?? 'null')
    return isSplits(stored, checkpoints.length * laps) ? stored : null
  } catch {
    return null
  }
}

export function savePersonalBest({ recordKey }: Course, splits: Splits) {
  try {
    localStorage.setItem(recordKey, JSON.stringify(splits))
  } catch (error) {
    console.warn('Ennätystä ei voitu tallentaa', error)
  }
}
