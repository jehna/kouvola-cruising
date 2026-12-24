import { Vector3 } from 'three'

export type MapPoint = readonly [east: number, north: number]

export const toWorld = ([east, north]: MapPoint, height = 0) => new Vector3(east, height, -north)

export const mapBounds = { west: -240, east: 140, south: -112, north: 132 }

export const hallituskatu: MapPoint[] = [[-219, -19], [-177, -15], [-136, -10], [-85, -4], [-23, 3], [1, 6], [59, 13], [112, 19], [240, 34]]
export const asemakatu: MapPoint[] = [[-7, 5], [-9, 17], [-10, 31], [-15, 73], [-16, 83], [-19, 112], [-20, 122]]
export const kouvolankatu: MapPoint[] = [[-240, 94], [-77, 116], [-20, 123], [66, 131], [140, 139]]
export const valtakuja: MapPoint[] = [[112, 19], [109, 45], [104, 90], [98, 134]]
export const stationStreet: MapPoint[] = [[-7, 5], [-6, -12], [-4, -31], [-2, -56]]
export const parkingLane: MapPoint[] = [[-6, -12], [-21, -14], [-118, -24], [-136, -26]]
export const westStreet: MapPoint[] = [[-136, -10], [-134, -26], [-131, -56]]

export const upperParkingRow = { from: [-121, -20.7], to: [-27, -9.6], depth: 4.6 } as const
export const lowerParkingRow = { from: [-119, -29.9], to: [-43, -21.4], depth: 4.6 } as const
export const stationParking: MapPoint[] = [[25, -18], [11, -19], [14, -45], [28, -43]]

export const figureEight: MapPoint[] = [
  [-112, -10.5], [-85, -7.4], [-55, -4], [-32, -1.4], [-18, -0.6], [-9.5, -2.8], [-5, -10], [-3.6, -24], [-2, -40],
  [1, -49], [9, -53.5], [20, -52], [29, -47], [32.5, -37], [31, -24], [26, -15.5], [17, -12.6], [5, -12], [-8, -12.2],
  [-24, -14.4], [-60, -18.2], [-95, -21.8], [-116, -23.8], [-127, -24.6], [-133.4, -21.5], [-133.5, -15.5], [-127, -12.4],
]

export const kerbIslands: MapPoint[][] = [
  [[-126, -15.6], [-85, -10.8], [-36, -5], [-17, -3], [-15.4, -4.4], [-15.2, -7.6], [-17, -9.4], [-26, -7.2], [-85, -14], [-122, -18.2], [-125, -18.6], [-127, -17]],
  [[-121, -33], [-42, -23.8], [-18, -19.6], [-13.6, -20.4], [-11.6, -24], [-9.6, -48], [-12, -50], [-17, -49.2], [-40, -50], [-41, -35], [-120, -40]],
  [[34, -14], [31, -9.5], [16, -8.6], [8, -5.6], [7, -3], [9, 0], [40, 3.4], [40, -20], [36, -20]],
]

export const lampPosts: MapPoint[] = [
  [-112, -15.2], [-84, -11.9], [-56, -8.8], [-30, -5.8], [-98, -33], [-70, -29.6], [-44, -26.4], [-14.6, -21.6],
  [20, -31], [10, -46], [36, -11], [9.8, -1.1], [-131.6, 5.9], [-62, 7.8], [-24, 11.8], [-160, -4.4], [-196, -8.6], [-2.4, 40], [-7.6, 81], [-23.4, 60], [52.6, 19.4], [86, 23.4], [5, 22.4], [-4.6, 61], [-180, -60],
]

export const manholes: MapPoint[] = [[-88, -2], [-52, -1], [-14, -11], [2, -20], [8, -50], [-66, -18], [-100, -7]]

export type Wall = readonly [MapPoint, MapPoint]

export const spanLength = (from: MapPoint, to: MapPoint) => Math.hypot(to[0] - from[0], to[1] - from[1])

export function along(from: MapPoint, to: MapPoint, metres: number, outward = 0): MapPoint {
  const length = spanLength(from, to)
  const [east, north] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length]
  return [from[0] + east * metres + north * outward, from[1] + north * metres - east * outward]
}

export function nearestOffset([east, north]: MapPoint, [from, to]: Wall): MapPoint {
  const [wallEast, wallNorth] = [to[0] - from[0], to[1] - from[1]]
  const t = Math.min(1, Math.max(0, ((east - from[0]) * wallEast + (north - from[1]) * wallNorth) / (wallEast ** 2 + wallNorth ** 2 || 1)))
  return [east - from[0] - wallEast * t, north - from[1] - wallNorth * t]
}

export const closedLoop = (corners: MapPoint[]): Wall[] => corners.map((corner, i) => [corner, corners[(i + 1) % corners.length]])

export const columbiaFootprint: MapPoint[] = [[-39, -37], [-18, -34.5], [-17, -45], [-38, -47]]

export const barricades: Wall[] = [
  [[-142, -18], [-143.4, -4.4]], [[-143.4, -2.6], [-143.2, 3.6]], [[-139, -39], [-127, -38]], [[-16, 14], [-1, 15.5]], [[14, 0], [13, 14.5]],
  [[-12, -56], [-1.6, -57.4]],
]

export const busShelterLine: Wall = [[-88.5, -13.4], [-83.5, -12.8]]
export const bicycleShelterLine: Wall = [[9.4, -3.9], [27, -2]]
export const scandicBicycleShelterLine: Wall = [[32, 21.2], [49, 23.1]]
export const signPosts: MapPoint[] = [[11.4, -0.4], [-16.4, -4.6], [-22, 10.4], [-17.2, -20], [-126, -17.4]]
export const trafficLightPosts: MapPoint[] = [[-17.6, -4], [8, -4], [-20.6, 11], [7, 14]]

export type ParkedCar = { at: MapPoint; heading: number; colour: string }

const carColours = ['#8d1a1c', '#c9ccd0', '#1f2f57', '#d8d4c8', '#1d3a2a', '#a3a6aa', '#7a1d24', '#20242b', '#4b5a68', '#e6e4dc', '#6a5b3c', '#2f5c86']
const colourOf = (index: number) => carColours[(index * 7) % carColours.length]

function carsAlong([from, to]: Wall, spacing: number, heading: number, emptySpots: (spot: number) => boolean): ParkedCar[] {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1])
  return Array.from({ length: Math.floor(length / spacing) }, (_, spot): ParkedCar => {
    const t = (spot * spacing) / length
    return { at: [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t], heading, colour: colourOf(spot + Math.round(from[1])) }
  }).filter((_, spot) => !emptySpots(spot))
}

const halkotoriRows: ParkedCar[] = [
  ...carsAlong([[-148, -50.5], [-214, -58]], 2.7, 1.68, (spot) => spot % 7 === 3),
  ...carsAlong([[-154, -62], [-214, -69]], 2.7, 1.68, (spot) => spot % 5 === 2),
  ...carsAlong([[-154, -67.2], [-214, -74.2]], 2.7, -1.46, (spot) => spot % 6 === 4),
]

const kerbsideCars: ParkedCar[] = [
  ...carsAlong([[-4.8, 34], [-10.6, 78]], 6.4, 1.69, (spot) => spot === 3),
  ...carsAlong([[-17.6, 44], [-22.4, 84]], 6.6, -1.46, (spot) => spot % 3 === 1),
  ...carsAlong([[66, 6.2], [100, 9.6]], 3.1, 0.85, (spot) => spot % 4 === 1),
  { at: [-118.4, 13.4], heading: 1.62, colour: '#c9ccd0' }, { at: [-122.6, 29], heading: 0.2, colour: '#a3a6aa' }, { at: [-152, -14.6], heading: 0.12, colour: '#20242b' }, { at: [-171, -10.8], heading: 3.27, colour: '#e6e4dc' },
]

export const taxiPost: MapPoint = [36.4, -45.5]
export const taxis: ParkedCar[] = [[34.4, -57.3], [28.8, -57.9], [23.2, -58.4]].map(([east, north]) => ({ at: [east, north], heading: 0.106, colour: '#101216' }))

export const parkedCars: ParkedCar[] = [
  ...taxis,
  { at: [-100.4, -18.3], heading: 1, colour: '#8d1a1c' }, { at: [-56.4, -13.1], heading: 1, colour: '#c9ccd0' }, { at: [-45.4, -11.8], heading: 1, colour: '#1f2f57' },
  { at: [-73, -24.7], heading: 1, colour: '#d8d4c8' }, { at: [-59.2, -23.1], heading: 1, colour: '#1d3a2a' }, { at: [18.5, -40.6], heading: 1.6, colour: '#a3a6aa' },
  { at: [24.2, -39.6], heading: 1.6, colour: '#7a1d24' },
  ...halkotoriRows, ...kerbsideCars,
]

export const stationFront: Wall = [[38.8, -59], [-34.5, -66.8]]
export const stationTerrace = { start: 18, end: 54.4, floor: 5.05, underside: 3.35, depth: 3.4 }
export const terraceColumns: Wall[] = Array.from({ length: 8 }, (_, i) => {
  const at = stationTerrace.start + 0.15 + i * 5.13
  return [along(...stationFront, at, 2.95), along(...stationFront, at + 0.5, 2.95)]
})

export const startLine: Wall = [[-107, 0.6], [-108.4, -13.8]]

export const checkpointRadius = 1.5
export type Checkpoint = { at: MapPoint; heading: number; alsoAt?: MapPoint }

const checkpointPlaces: MapPoint[] = [
  [-62, -4.8], [-27, -1.1], [-3.8, -22], [9, -53.2], [32.2, -36], [17, -12.6], [-40, -16.1], [-95, -21.8], [-133.2, -19], [-107.7, -9.9],
]

const bearing = (from: MapPoint, to: MapPoint) => Math.atan2(to[1] - from[1], to[0] - from[0])

export const checkpoints: Checkpoint[] = checkpointPlaces.map((at, i) => (
  { at, heading: bearing(at, checkpointPlaces[(i + 1) % checkpointPlaces.length]) }
))

export const isInside = ([east, north]: MapPoint, polygon: MapPoint[]) =>
  closedLoop(polygon).reduce((inside, [[e1, n1], [e2, n2]]) => {
    const crosses = n1 > north !== n2 > north && east < ((e2 - e1) * (north - n1)) / (n2 - n1) + e1
    return crosses ? !inside : inside
  }, false)

export const kerbHeight = 0.09

export const groundHeightAt = (point: MapPoint) => (kerbIslands.some((island) => isInside(point, island)) ? kerbHeight : 0)
