import { seededRandom } from '../seededRandom'
import type { MapPoint } from './map'

export type Species = 'maple' | 'linden' | 'birch' | 'columnarAspen' | 'pine' | 'spruce' | 'bush'
export type Planting = { at: MapPoint; height: number; species: Species }

const plant = (species: Species, height: number, ...places: MapPoint[]): Planting[] => places.map((at, i) => ({ at, height: height * (0.9 + ((i * 37) % 10) / 45), species }))

const row = (from: MapPoint, to: MapPoint, count: number): MapPoint[] =>
  Array.from({ length: count }, (_, i) => [from[0] + ((to[0] - from[0]) * i) / (count - 1), from[1] + ((to[1] - from[1]) * i) / (count - 1)])

const hallituskatuVerge: Planting[] = [
  ...plant('linden', 10.5, [-106, 1], [-98, 2], [-90, 3], [-118, -0.4], [-187, -8.2], [-209, -10]),
  ...plant('maple', 11, [-112, 1], [-141, -2.6], [-156, -4.2], [-176, -6.8], [-198, -9]),
  ...plant('pine', 17, [-148, -3], [-166, -5.6]),
]

const westHill: Planting[] = [
  ...plant('birch', 15, [-146.6, -22.4], [-149, -23.6], [-147.6, -25], [-151, -22.6], [-176, -27], [-190, -29]),
  ...plant('pine', 17, [-156, -23.6], [-146, -31.4], [-168, -25], [-182, -26], [-204, -30]),
  ...plant('spruce', 13, [-172, -36], [-186, -38]),
  ...plant('maple', 11, [-160, -41], [-197, -40]),
]

const northWestLawn: Planting[] = [
  ...plant('maple', 12, [-137, 15.5], [-152, 13.5], [-168, 12]),
  ...plant('linden', 11, [-144.5, 9], [-160, 7], [-184, 4.5]),
  ...plant('pine', 18, [-130.6, 15.8], [-175, 8], [-192, 6.5], [-179, 16]),
  ...plant('birch', 14, [-188, 14], [-200, 9], [-208, 3], [-196, 20]),
  ...plant('spruce', 14, [-174, 22], [-184, 27], [-202, 24]),
  ...plant('bush', 1.6, ...row([-163, 18.4], [-138, 21.6], 11)),
]

const eastSide: Planting[] = [
  ...plant('columnarAspen', 15, [13, -6.9], [14.6, -7.1], [27, -6.2], [32, -7.8], [35.4, -15.6], [37.4, -9]),
  ...plant('columnarAspen', 9.5, [19.4, -6.6], [21, -6.9]),
  ...plant('bush', 1.7, ...row([10.4, -6], [30.6, -8.4], 19), ...row([11.6, -5.9], [25.6, -5.4], 10), ...row([32.8, -10.6], [37.5, -24.5], 12)),
  ...plant('linden', 9.5, [13.4, 28.4], [10, 37.6]),
  ...plant('bush', 1.5, [8.4, 35.4], [10.4, 34.6], [12, 36.2], [8.2, 38.4], [11.8, 38.8], [9.8, 40], [11.6, 28], [15.2, 28.6], [13, 29.8], [14.6, 27.2]),
  ...plant('linden', 11, [38, 32], [45, 32], [54, 33], [61, 34], [68, 34], [76, 35], [84, 36], [92, 37], [99, 38], [133, 31], [144, 32], [162, 34], [181, 36]),
  ...plant('maple', 11, [54, 22], [62, 23], [69, 24], [77, 24], [85, 25], [93, 26], [153, 15], [171, 15], [184, 14]),
  ...plant('pine', 14, [-80, 24], [-87, 26]),
]

const asemakatuTrees = plant('linden', 8.5, [-4.2, 47], [-5.2, 56.5], [-6.3, 66], [-7.4, 75.5], [-8.5, 85])

const kouvolankatuTrees = plant('maple', 10, [-56, 123], [-41, 123], [-29, 125], [-21, 137], [-2, 130], [20, 132], [31, 134], [42, 135], [56, 137], [65, 138], [76, 139])

const asemakatuPines = plant('pine', 14, [-23, 85], [-31, 96], [-26, 96], [-29, 89], [-24, 90], [-27, 85], [-32, 110], [-28, 110])

function railwayBelt(): Planting[] {
  const random = seededRandom(12)
  const mixture: Species[] = ['birch', 'linden', 'maple', 'birch', 'spruce', 'linden']
  return Array.from({ length: 46 }, (_, i): Planting => ({
    at: [-226 + i * 3.6 + random() * 3, -84 - i * 0.02 - random() * 17], height: 9 + random() * 7, species: mixture[Math.floor(random() * mixture.length)],
  }))
}

export const nearPlantings: Planting[] = [...hallituskatuVerge, ...westHill, ...northWestLawn, ...eastSide, ...asemakatuTrees]
export const distantPlantings: Planting[] = [...railwayBelt(), ...asemakatuPines, ...kouvolankatuTrees]
