import type { Atmosphere } from '../atmosphere/summerNight'
import type { MapPoint, Checkpoint } from '../kouvola/map'
import type { Route } from '../car/autopilot'
import type { Tripod } from '../car/trackside'

type Medal = 'kulta' | 'hopea' | 'pronssi'
export type MedalLimits = readonly (readonly [medal: Medal, seconds: number])[]

export type Minimap = { track: readonly MapPoint[]; isLoop: boolean; turn: number; place: (point: MapPoint) => readonly [x: number, y: number] }

export type Course = {
  atmosphere: Atmosphere
  route: Route
  checkpoints: readonly Checkpoint[]
  laps: number
  medals: MedalLimits
  topMedalPraise: string
  recordKey: string
  minimap: Minimap
  tripods: readonly Tripod[]
  viewDistance: number
  showcaseFrom: number
}
