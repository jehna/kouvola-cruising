import { isInside, type MapPoint } from '../kouvola/map'
import type { TreeSpot } from '../rantatie/land'
import { seededRandom } from '../seededRandom'
import { createPavingProbe } from './groundPlan'
import { gateWings, houses, openViews, type Bounds } from './map'

type LandFile = { west: number; south: number; heightCell: number; columns: number; rows: number; kindCell: number; kindColumns: number; kindRows: number; trees: number[] }

export type GroundKind = 'forest' | 'grass' | 'sand' | 'gravel'
export const groundKinds: GroundKind[] = ['forest', 'grass', 'sand', 'gravel']
const speciesOrder = ['pine', 'spruce', 'birch'] as const
const pavingClearance = 2.4

const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x))

function createHeightSampler({ west, south, heightCell, columns, rows }: LandFile, centimetres: Int16Array) {
  return ([east, north]: MapPoint) => {
    const [x, y] = [clamp((east - west) / heightCell, 0, columns - 1.001), clamp((north - south) / heightCell, 0, rows - 1.001)]
    const [column, row] = [Math.floor(x), Math.floor(y)]
    const [a, b] = [x - column, y - row]
    const at = (dx: number, dy: number) => centimetres[(row + dy) * columns + column + dx] / 100
    return (at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b
  }
}

function plantSurroundings({ west, south, east, north }: Bounds) {
  const random = seededRandom(73)
  const [belt, spacing] = [130, 8]
  const trees: TreeSpot[] = []
  for (let x = west - belt; x < east + belt; x += spacing) {
    for (let y = south - belt; y < north + belt; y += spacing) {
      if (x > west && x < east && y > south && y < north) continue
      trees.push({ at: [x + random() * spacing, y + random() * spacing], height: 13 + random() * 8, species: random() < 0.7 ? 'pine' : 'spruce' })
    }
  }
  return trees
}

export async function loadLand() {
  const base = `${import.meta.env.BASE_URL}tykkimaki/`
  const [file, buffer] = await Promise.all([
    fetch(`${base}land.json`).then((response): Promise<LandFile> => response.json()),
    fetch(`${base}land.bin`).then((response) => response.arrayBuffer()),
  ])
  const { west, south, columns, rows, heightCell, kindCell, kindColumns, kindRows } = file
  const bounds: Bounds = { west, south, east: west + (columns - 1) * heightCell, north: south + (rows - 1) * heightCell }
  const surfaceHeightAt = createHeightSampler(file, new Int16Array(buffer, 0, columns * rows))
  const kinds = new Uint8Array(buffer, columns * rows * 2)
  const kindIn = (column: number, row: number) => kinds[clamp(row, 0, kindRows - 1) * kindColumns + clamp(column, 0, kindColumns - 1)]
  const kindAt = ([east, north]: MapPoint) => groundKinds[kindIn(Math.floor((east - west) / kindCell), Math.floor((north - south) / kindCell))]

  const paving = createPavingProbe()
  const treeless = [...openViews, ...Object.values(gateWings), ...houses.map(({ corners }) => corners)]
  const isTreeless = (at: MapPoint) => treeless.some((outline) => isInside(at, outline))
  const mapped = Array.from({ length: file.trees.length / 4 }, (_, i): TreeSpot => {
    const [east, north, height, species] = file.trees.slice(i * 4, i * 4 + 4)
    return { at: [east, north], height, species: speciesOrder[species] }
  }).filter(({ at }) => !paving.isPavedWithin(at, pavingClearance) && !isTreeless(at))

  return { bounds, kindCell, kindColumns, kindRows, kindIn, kindAt, surfaceHeightAt, trees: [...mapped, ...plantSurroundings(bounds)], ...paving }
}

export type Land = Awaited<ReturnType<typeof loadLand>>
