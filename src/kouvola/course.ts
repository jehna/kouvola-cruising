import { summerNight } from '../atmosphere/summerNight'
import { createRoute } from '../car/autopilot'
import type { Tripod } from '../car/trackside'
import type { Course } from '../race/course'
import { checkpoints, figureEight } from './map'

const tripods: Tripod[] = [
  { at: [-104, -12.6], height: 0.7 }, { at: [-72, 6.4], height: 1.5 }, { at: [-38, -4], height: 0.6 }, { at: [-13.4, -19], height: 1.3 },
  { at: [10, -30], height: 0.8 }, { at: [35.4, -44], height: 1.7 }, { at: [13, -14], height: 0.6 }, { at: [-48, -22.6], height: 1.2 },
  { at: [-90, -27.6], height: 0.6 }, { at: [-126, -31], height: 1.8 },
]

const minimapScale = 1.62

export const kouvolaCourse: Course = {
  atmosphere: summerNight,
  route: createRoute(figureEight, { isLoop: true }),
  checkpoints, laps: 3,
  medals: [['kulta', 86], ['hopea', 96], ['pronssi', 112]],
  topMedalPraise: 'Assan kuningas',
  recordKey: 'assan-rinksa/best-splits',
  minimap: { track: figureEight, isLoop: true, turn: 0, place: ([east, north]) => [(east + 141) * minimapScale, (13 - north) * minimapScale] },
  tripods, viewDistance: 900, showcaseFrom: 0,
}
