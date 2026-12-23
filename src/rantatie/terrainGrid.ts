import type { MapPoint } from '../kouvola/map'

export type TerrainPlan = {
  west: number; south: number; cell: number; tileCells: number; tiles: [column: number, row: number][]
  far: { cell: number; columns: number; rows: number }
}

export const channels = { height: 0, roadDistance: 1, shoreDistance: 2, kind: 3 } as const
export type Channel = keyof typeof channels
const scales: Record<Channel, number> = { height: 0.01, roadDistance: 0.02, shoreDistance: 0.01, kind: 1 }
const valuesPerCell = 4

export type Sheet = { west: number; south: number; cell: number; columns: number; rows: number; offset: number }

const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x))

export function createTerrainGrid(plan: TerrainPlan, values: Int16Array) {
  const { west, south, cell, tileCells } = plan
  const tileSize = cell * tileCells
  const corners = tileCells + 1
  const tileColumns = Math.max(...plan.tiles.map(([column]) => column)) + 1
  const tileKey = (column: number, row: number) => row * tileColumns + column
  const tiles = plan.tiles.map(([column, row], i): Sheet => (
    { west: west + column * tileSize, south: south + row * tileSize, cell, columns: corners, rows: corners, offset: i * corners * corners }
  ))
  const tileAt = new Map(plan.tiles.map(([column, row], i) => [tileKey(column, row), tiles[i]]))
  const far: Sheet = { west, south, ...plan.far, offset: tiles.length * corners * corners }

  const detailAt = ([east, north]: MapPoint) => {
    const [column, row] = [Math.floor((east - west) / tileSize), Math.floor((north - south) / tileSize)]
    return column >= 0 && column < tileColumns ? tileAt.get(tileKey(column, row)) : undefined
  }
  const valueIn = (sheet: Sheet, column: number, row: number, channel: Channel) => values[(sheet.offset + row * sheet.columns + column) * valuesPerCell + channels[channel]] * scales[channel]

  const smoothAt = (channel: Channel) => (point: MapPoint) => {
    const sheet = detailAt(point) ?? far
    const x = clamp((point[0] - sheet.west) / sheet.cell, 0, sheet.columns - 1.001)
    const y = clamp((point[1] - sheet.south) / sheet.cell, 0, sheet.rows - 1.001)
    const [column, row] = [Math.floor(x), Math.floor(y)]
    const [fx, fy] = [x - column, y - row]
    const lower = valueIn(sheet, column, row, channel) * (1 - fx) + valueIn(sheet, column + 1, row, channel) * fx
    const upper = valueIn(sheet, column, row + 1, channel) * (1 - fx) + valueIn(sheet, column + 1, row + 1, channel) * fx
    return lower * (1 - fy) + upper * fy
  }
  const nearestAt = (channel: Channel) => (point: MapPoint) => {
    const sheet = detailAt(point) ?? far
    const column = clamp(Math.round((point[0] - sheet.west) / sheet.cell), 0, sheet.columns - 1)
    const row = clamp(Math.round((point[1] - sheet.south) / sheet.cell), 0, sheet.rows - 1)
    return valueIn(sheet, column, row, channel)
  }
  return { tiles, far, valueIn, smoothAt, nearestAt, hasDetailAt: (point: MapPoint) => detailAt(point) !== undefined }
}
