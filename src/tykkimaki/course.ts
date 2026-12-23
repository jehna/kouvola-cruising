import { createRoute } from '../car/autopilot'
import type { Tripod } from '../car/trackside'
import { spanLength, type Checkpoint, type MapPoint } from '../kouvola/map'
import type { Course } from '../race/course'
import { createMinimap } from '../race/minimap'
import { augustEvening } from './augustEvening'
import type { Land } from './land'
import { circuit, karjalankatu, karjalankatuHalfWidth, shifted, smoothLine } from './map'

const laps = 2

const outOfThePark: MapPoint[] = [
  [72, -62.6], [52, -70.8], [38, -77], [29.5, -82.4], [25, -89], [23.6, -97], [25.4, -106], [29, -115.4], [35.4, -121.6], [44, -122.6], [60, -117.6], [76, -111.6], [86, -108.6], [91.4, -111], [94, -118], [96, -127], [98.6, -137], [104.6, -145.6], [113, -148.8],
]
const downKarjalankatu = shifted(karjalankatu, (metre) => 0.4 - karjalankatuHalfWidth(metre) / 2 - 0.4).filter(([east]) => east > 124 && east < 906).filter((_, i) => i % 4 === 0)
const throughThePaddock: MapPoint[] = [
  [918, 55], [927, 54.6], [933, 49], [932, 41.6], [922, 32.8], [905, 24.6], [891, 14.4], [879.6, 3.6], [868.4, -7.6], [863.2, -22.6], [860.2, -40.4], [856.7, -60.2], [853.2, -85.2], [851.2, -105], [852, -119], [854.4, -131], [858.6, -139.4], [866, -142.8], [877, -144],
  [900, -147], [935, -150], [968, -156], [990, -160.6], [1003, -162], [1011.4, -159], [1013, -151.6], [1007.6, -138], [996, -117], [984.6, -97], [976.6, -83], [970.6, -73.2], [966.8, -64.6], [966.6, -57], [970.4, -51.2], [979, -48.6], [1000, -47], [1030, -43],
]
const toTheCircuit = smoothLine([...outOfThePark, ...downKarjalankatu, ...throughThePaddock, circuit[0]])

const lap = circuit.slice(0, -1)
const coolingDown = 70
export const racingLine: MapPoint[] = [...toTheCircuit.slice(0, -1), ...Array.from({ length: laps }, () => lap).flat(), ...lap.slice(0, coolingDown)]
export const roadAndLap: MapPoint[] = [...toTheCircuit, ...lap.slice(1)]

const gatesThroughThePaddock: MapPoint[] = [[858.6, -139.4], [900, -147], [935, -150], [968, -156], [995, -161.4], [1013, -151.6], [1000, -124], [984.6, -97], [970.6, -73.2], [970.4, -51.2], [1008, -46.4]]
const gatesOnTheRoad: MapPoint[] = [[25.4, -106], [86, -108.6], [152, -132], [290, -53], [427, 21], [574, 41.5], [740, 40], [932, 41.6], [860.2, -40.4], ...gatesThroughThePaddock]
const gatesOnTheLap: MapPoint[] = [[1171.5, -55], [1093, -63.5], [1180, -130], [1090, -125.5], [1052, -83], [1061, -40]]

function gateOn(line: MapPoint[], wanted: MapPoint): Checkpoint {
  const nearest = line.reduce((best, point, i) => (spanLength(point, wanted) < spanLength(line[best], wanted) ? i : best), 0)
  const [before, after] = [line[Math.max(0, nearest - 1)], line[Math.min(line.length - 1, nearest + 1)]]
  return { at: line[nearest], heading: Math.atan2(after[1] - before[1], after[0] - before[0]) }
}

const checkpoints: Checkpoint[] = [
  ...gatesOnTheRoad.map((at) => gateOn(toTheCircuit, at)), gateOn(circuit, circuit[0]),
  ...Array.from({ length: laps }, () => gatesOnTheLap.map((at) => gateOn(circuit, at))).flat(),
]

const tripodSpots: [at: MapPoint, height: number][] = [
  [[37, -131.6], 1.7], [[70, -122], 1.6], [[103, -118], 1.4], [[128, -132], 1.2], [[176, -124], 1.7], [[232, -80], 1.3], [[300, -51], 1.6], [[372, -9], 1.2], [[440, 36], 1.8], [[520, 36], 1.2], [[600, 50], 1.6], [[680, 34], 1.2], [[760, 50], 1.7],
  [[840, 35], 1.2], [[930, 70], 2.4], [[912, 22], 1.3], [[858, 4], 1.5], [[868, -52], 1.3], [[864, -112], 1.8], [[886, -138], 1.2], [[940, -140], 1.8], [[1000, -150], 1.2], [[962, -84], 1.4], [[986, -62], 1.6],
  [[1040, -56], 1.3], [[1100, -20], 2.6], [[1182, -34], 1.4], [[1126, -52], 1.2], [[1112, -84], 1.4], [[1140, -92], 1.2], [[1158, -134], 1.6], [[1112, -130], 1.4], [[1062, -142], 1.6], [[1030, -128], 1.5], [[1056, -96], 1.2], [[1016, -80], 1.3],
]

export function createTykkimakiCourse(land: Land): Course {
  const tripods = tripodSpots.map(([at, height]): Tripod => ({ at, height: land.surfaceHeightAt(at) + height }))
  return {
    atmosphere: augustEvening,
    route: createRoute(racingLine, { isLoop: false }),
    checkpoints, laps: 1,
    medals: [['kulta', 184], ['hopea', 198], ['pronssi', 222]],
    topMedalPraise: 'Tykkimäen tykki',
    recordKey: 'tykkimaki/best-splits',
    minimap: createMinimap(roadAndLap.filter((_, i) => i % 3 === 0)),
    tripods, viewDistance: 1700, showcaseFrom: 62,
  }
}
