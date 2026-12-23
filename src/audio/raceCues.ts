import type { Race } from '../race/race'
import type { Cue } from './oneShots'

const secondsShown = (race: Race) => (race.phase === 'countdown' ? Math.min(3, Math.ceil(race.remaining)) : null)

export function cueBetween(previous: Race, current: Race, checkpointsPerLap: number): Cue | null {
  if (previous === current) return null
  if (current.phase === 'countdown') return secondsShown(previous) === secondsShown(current) ? null : 'tick'
  if (previous.phase === 'countdown' && current.phase === 'racing') return 'go'
  if (previous.phase !== 'racing') return null
  if (current.phase === 'finished') return 'finish'
  if (current.phase !== 'racing' || current.splits.length === previous.splits.length) return null
  return current.splits.length % checkpointsPerLap === 0 ? 'lap' : 'checkpoint'
}
