import { Group, type MeshStandardMaterial } from 'three'
import { paintedConcrete, paleMetal, rawConcrete, roofDetails, slateMetal } from './buildingParts'
import { addAll, beam, Facade, prism, tiledWall, wallPanel, type WallTile } from './facade'
import { along, spanLength, type MapPoint } from './map'
import buildings from './surroundingBuildings.json'
import type { Rooms } from './wallMaterial'

type Outline = { id: number; kind: string; height: number; corners: number[][] }
type Style = { upper: WallTile; ground: WallTile; roof: MeshStandardMaterial }

const flats: Rooms = {
  size: [3.2, 3.1, 3.6], floorOffset: 0, litShare: 0.36, brightness: 1.3, light: '#ffb673', glassTint: '#f2fff8', curtains: true, shelves: false,
}
const shopRooms: Rooms = { ...flats, size: [6, 3.6, 5], litShare: 0.7, brightness: 1.8, light: '#ffeccc', curtains: false, shelves: true }

function flatsTile(colour: string, photo: 'creamPlaster' | 'paintedConcrete' | 'wornPlaster', seed: number): WallTile {
  const [width, height] = [12.8, 6.2]
  const wall = new Facade(width, height, { colour, roughness: 0.88 }, 40)
  for (const y of [0.55, 3.65]) {
    for (let x = 0.75; x < width; x += 3.2) {
      wall.window({ x, y, width: 1.7, height: 1.5, frame: '#5b5f63', columns: [0.65, 0.35] })
      wall.panel({ x: x - 0.05, y: y + 1.5, width: 1.8, height: 0.06 }, { colour: '#6c6e70', relief: 0.7, roughness: 0.5 })
    }
    wall.groove({ x: 0, y: y + 2.4, width, height: 0.02 })
  }
  return { width, height, material: wall.build(photo, flats, { seed, dirt: 0.9, isTiled: true }) }
}

function shopTile(colour: string, accent: string, seed: number): WallTile {
  const [width, height] = [12, 3.6]
  const front = new Facade(width, height, { colour, roughness: 0.6 }, 48)
  front.panel({ x: 0, y: 0.1, width, height: 0.5 }, { colour: accent, roughness: 0.35, glow: 0.25 })
  for (const x of [0.4, 6.4]) front.window({ x, y: 0.75, width: 5.2, height: 2.5, frame: '#3b3f44', columns: [0.34, 0.33, 0.33], frameWidth: 0.05 })
  return { width, height, material: front.build('paintedConcrete', shopRooms, { seed, dirt: 0.8, isTiled: true }) }
}

function mallTile(): WallTile {
  const [width, height] = [12, 4]
  const wall = new Facade(width, height, { colour: '#b4532f', roughness: 0.75 }, 40)
  for (let y = 0; y < height; y += 0.5) wall.groove({ x: 0, y, width, height: 0.02 })
  wall.window({ x: 1, y: 1.4, width: 4.5, height: 1.8, frame: '#3b3f44', columns: [0.34, 0.33, 0.33] })
  return { width, height, material: wall.build('paintedConcrete', shopRooms, { seed: 7, isTiled: true }) }
}

function createStyles() {
  const [plainShops, greenShops] = [shopTile('#8d8880', '#274b8c', 5), shopTile('#77726a', '#8c2f24', 6)]
  const cream = flatsTile('#d9cda9', 'creamPlaster', 101)
  const grey = flatsTile('#bdb7ab', 'paintedConcrete', 102)
  const brown = flatsTile('#6d5147', 'wornPlaster', 103)
  const mall = mallTile()
  const byId: Record<number, Style> = {
    42198855: { upper: mall, ground: mall, roof: slateMetal },
    239175280: { upper: brown, ground: greenShops, roof: slateMetal },
    239175291: { upper: brown, ground: plainShops, roof: slateMetal },
    135531620: { upper: cream, ground: greenShops, roof: slateMetal },
  }
  const usual: Style[] = [{ upper: cream, ground: plainShops, roof: slateMetal }, { upper: grey, ground: plainShops, roof: rawConcrete }, { upper: grey, ground: greenShops, roof: slateMetal }]
  return ({ id }: Outline) => byId[id] ?? usual[id % usual.length]
}

const groundFloorHeight = 3.6

export function createSurroundings() {
  const styleOf = createStyles()
  const town = new Group()
  for (const building of buildings as Outline[]) {
    const { upper, ground, roof } = styleOf(building)
    const corners = building.corners.map(([east, north]): MapPoint => [east, north])
    const height = building.id === 135531620 ? 13 : building.height
    corners.forEach((from, i) => {
      const to = corners[(i + 1) % corners.length]
      if (spanLength(from, to) < 1.2) return
      addAll(town, tiledWall(from, to, 0, Math.min(height, groundFloorHeight), ground))
      if (height > groundFloorHeight + 1) addAll(town, tiledWall(from, to, groundFloorHeight, height - groundFloorHeight, upper))
    })
    addAll(town, prism(corners, height, 0.4, roof))
    if (height > 12) addAll(town, ...roofDetails([(corners[0][0] + corners[2][0]) / 2, (corners[0][1] + corners[2][1]) / 2], height, building.id))
  }
  return town
}

export function createScandic(sign: (from: MapPoint, to: MapPoint) => Group) {
  const corners: MapPoint[] = [[1, 47], [17, 49], [11, 100], [44, 104], [42, 118], [-6, 113], [-5, 107], [-2, 78]]
  const height = 15.5
  const hotel = new Group()
  const [north, south]: MapPoint[] = [[-6, 113], [1, 47]]
  const width = spanLength(north, south)

  const street = new Facade(width, height, { colour: '#454b54', roughness: 0.42 }, 44)
  for (const y of [1.2, 4.3, 7.4]) {
    for (let x = 0.5; x < width - 2; x += 3) {
      street.window({ x, y, width: 1.9, height: 2.2, frame: '#2b3036', columns: [0.5, 0.5] })
      street.panel({ x: x + 2, y: y - 0.1, width: 0.8, height: 2.5 }, { colour: (x * 7) % 5 > 2.4 ? '#6f7f93' : '#30353c', relief: 0.3, roughness: 0.35 })
    }
  }
  street.panel({ x: 0, y: 10.4, width, height: 0.9 }, { colour: '#c9ccce', roughness: 0.4 })
  for (let x = 0.4; x < width - 5; x += 5.6) {
    street.window({ x, y: 11.6, width: 5, height: 3.3, frame: '#59636f', columns: [0.34, 0.33, 0.33] })
    if (Math.round(x) % 3 === 0) street.panel({ x, y: 14.1, width: 5, height: 0.8 }, { colour: '#2c62b8', roughness: 0.2, glow: 0.3 })
  }
  const streetWall = street.build('paintedMetal', { ...flats, size: [3, 3.1, 4], litShare: 0.45, curtains: false }, { photoStrength: 0.4, seed: 66 })

  const frontWidth = spanLength(corners[0], corners[1])
  const front = new Facade(frontWidth, height, { colour: '#dcd6c0', roughness: 0.75 }, 56)
  front.panel({ x: frontWidth - 5.4, y: 0, width: 5.4, height: 9.5 }, { colour: '#4b5058', roughness: 0.4 })
  front.window({ x: frontWidth - 4.9, y: 0.6, width: 4.2, height: 8, frame: '#2f343a', columns: [0.5, 0.5], rows: [0.25, 0.25, 0.25, 0.25] })
  for (let y = 1.6; y < 8; y += 1.5) front.groove({ x: 0.5, y, width: 9.4, height: 0.03 })
  front.panel({ x: 0, y: 10.6, width: frontWidth, height: 0.5 }, { colour: '#a8261c', roughness: 0.3, glow: 0.2 })
  front.lettering('MATKATOIMISTO', 1.2, 10.87, '400 36px "Archivo Black"', '#ffffff', 0.8)
  for (const x of [1, 5.2, 9.6]) front.window({ x, y: 11.8, width: 3.2, height: 2.2, frame: '#2f343a', columns: [0.5, 0.5] })
  const frontWall = front.build('paintedConcrete', { ...flats, litShare: 0.6 }, { seed: 67 })

  addAll(hotel,
    prism(corners, 0, height, slateMetal),
    wallPanel(along(north, south, 0, 0.05), along(north, south, width, 0.05), 0, height, streetWall),
    wallPanel(along(corners[0], corners[1], 0, 0.05), along(corners[0], corners[1], frontWidth, 0.05), 0, height, frontWall),
    prism([[-10.6, 112], [-3.4, 45.4], [18.6, 47.6], [12.6, 103], [-6, 116]], height + 0.9, 0.35, paleMetal))
  for (let metres = 1; metres < width; metres += 7.2) {
    addAll(hotel, beam(along(north, south, metres, 3.7), along(north, south, metres + 0.28, 3.7), 0, height + 0.9, 0.28, slateMetal),
      beam(along(north, south, metres, 1.9), along(north, south, metres + 0.16, 1.9), 11, 0.2, 3.8, slateMetal))
  }
  addAll(hotel, sign(along(corners[0], corners[1], 1, 0.4), along(corners[0], corners[1], 10, 0.4)))
  return hotel
}

export function createTreenikeidas() {
  const [east, west]: MapPoint[] = [[104, 3.1], [39, -3.95]]
  const width = spanLength(east, west)
  const height = 8.4
  const wall = new Facade(width, height, { colour: '#c2c3c1', roughness: 0.75 }, 52)
  for (let x = 0; x < width; x += 5.4) wall.groove({ x, y: 0, width: 0.03, height })
  const louvresFrom = 27
  for (let x = louvresFrom; x < width - 4; x += 0.42) {
    wall.panel({ x, y: 2, width: 0.24, height: 2.7 }, { colour: '#3b4048', relief: 0.8, roughness: 0.45 })
    wall.panel({ x: x + 0.24, y: 2, width: 0.18, height: 2.7 }, { colour: '#14171c', relief: -0.6, roughness: 0.6 })
  }
  for (let x = louvresFrom; x < width - 8; x += 5.4) wall.window({ x, y: 5, width: 5.1, height: 2.3, frame: '#787c80', columns: [0.34, 0.33, 0.33] })
  for (let x = 0.8; x < louvresFrom - 5; x += 5.4) {
    wall.window({ x, y: 2.1, width: 4.4, height: 1.5, frame: '#8a8e92', columns: [0.25, 0.25, 0.25, 0.25] })
    wall.window({ x, y: 4.9, width: 4.8, height: 2.5, frame: '#50565c', columns: [0.34, 0.33, 0.33] })
  }
  for (let x = width - 3.6; x < width; x += 0.6) wall.panel({ x, y: 0.4, width: 0.3, height: 4.4 }, { colour: '#2d5cb0', relief: 0.6, roughness: 0.35 })
  for (const x of [28, 38.8, 49.6]) wall.lettering('Treenikeidas', x + 0.6, 6, '700 52px "Fira Sans"', '#d9ffe4', 0.8)
  wall.lettering('SINUHE', 12.6, 4.35, '700 62px "Fira Sans"', '#2f6fd0', 0.9)
  const [north, south]: MapPoint[] = [[38.95, -4], [40.95, -20]]
  const stripes = new Facade(spanLength(north, south), height, { colour: '#c2c3c1', roughness: 0.7 }, 52)
  for (let x = 0; x < 16; x += 0.62) stripes.panel({ x, y: 0.5, width: 0.34, height: 4.6 }, { colour: '#2d5cb0', relief: 0.7, roughness: 0.35 })
  for (let x = 0.6; x < 14; x += 3.8) stripes.window({ x, y: 5.6, width: 3.2, height: 1.9, frame: '#50565c', columns: [0.5, 0.5] })
  const lit: Rooms = { ...shopRooms, size: [5.4, 4.1, 6], litShare: 0.65, brightness: 1.6, light: '#eaf3ff' }
  return [
    prism([[39, -4], [104, 3], [104, -8], [97, -8], [97, -15], [51, -19], [41, -20]], 0, height, paintedConcrete),
    wallPanel(east, west, 0, height, wall.build('paintedConcrete', lit, { seed: 82, dirt: 0.9 })),
    wallPanel(north, south, 0, height, stripes.build('paintedConcrete', lit, { seed: 83, dirt: 0.9 })),
    beam([39, -4], [104, 3], height, 0.3, 0.7, paleMetal), ...roofDetails([70, -7], height, 84),
  ]
}
