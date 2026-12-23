import { CylinderGeometry, Group, Mesh, type Material } from 'three'
import { createScandic, createSurroundings, createTreenikeidas } from './surroundings'
import { createYardGate } from './yardGate'
import { createStation } from './station'
import { creamPlaster, darkRecess, paintedConcrete, paleMetal, pinkPlaster, rawConcrete, roofDetails, roofTile, slateMetal, steelBlue, tanColumn } from './buildingParts'
import { addAll, beam, Facade, gabledRoof, neon, paintedPanel, prism, wallPanel } from './facade'
import { along, spanLength, columbiaFootprint, toWorld, type MapPoint } from './map'
import { createSolidMaterial, type Rooms } from './wallMaterial'

const homes: Rooms = {
  size: [3.3, 3.3, 3.6], floorOffset: 0, litShare: 0.42, brightness: 1.35, light: '#ffb673', glassTint: '#f2fff8', curtains: true, shelves: false,
}

type CreamWindow = { at: number; kind: 'wide' | 'slim' | 'pair' }

function creamWall(width: number, height: number, windows: CreamWindow[], seed: number) {
  const wall = new Facade(width, height, { colour: '#dccda4', roughness: 0.88 })
  const frame = '#353a42'
  for (const floorTop of [0.95, 4.25, 7.55, 10.85]) {
    for (const { at, kind } of windows) {
      const isTopFloor = floorTop < 1
      const glassHeight = isTopFloor ? 1.35 : 1.75
      const windowWidth = { wide: 1.75, slim: 0.62, pair: 1.35 }[kind]
      wall.panel({ x: at - 0.05, y: floorTop - 0.05, width: windowWidth + 0.1, height: 0.05 }, { colour: '#2b2f36', relief: 0.5, roughness: 0.5 })
      wall.window({ x: at, y: floorTop, width: windowWidth, height: glassHeight, frame, columns: kind === 'slim' ? [1] : [0.68, 0.32] })
      if (isTopFloor) continue
      wall.panel({ x: at, y: floorTop + glassHeight, width: windowWidth, height: 0.72 }, { colour: '#434953', relief: -0.25, roughness: 0.42 })
      wall.panel({ x: at - 0.04, y: floorTop + glassHeight, width: windowWidth + 0.08, height: 0.06 }, { colour: '#5a616c', relief: 0.6, roughness: 0.4 })
    }
  }
  wall.panel({ x: 0, y: 0, width, height: 0.22 }, { colour: '#33302e', relief: 0.4, roughness: 0.5 })
  return wall.build('creamPlaster', { ...homes, floorOffset: 0.5 }, { seed, dirt: 0.75 })
}

function glazedBalcony(from: MapPoint, to: MapPoint, start: number, width: number, floorLevel: number, seed: number) {
  const depth = 1.7
  const parts: Group = new Group()
  const [left, right] = [along(from, to, start, depth), along(from, to, start + width, depth)]
  const panes = (paneWidth: number) => {
    const glazing = new Facade(paneWidth, 2.75, { colour: '#3c434d', roughness: 0.4 })
    glazing.panel({ x: 0, y: 1.62, width: paneWidth, height: 1.13 }, { colour: '#424a55', roughness: 0.38 })
    for (let x = 0; x < paneWidth; x += 0.18) glazing.groove({ x, y: 1.74, width: 0.02, height: 0.9 }, 0.4)
    glazing.panel({ x: 0, y: 1.58, width: paneWidth, height: 0.07 }, { colour: '#79818c', relief: 0.7, roughness: 0.3 })
    const count = Math.max(2, Math.round(paneWidth / 0.72))
    glazing.window({ x: 0, y: 0.08, width: paneWidth, height: 1.5, frame: '#59616b', columns: new Array(count).fill(1 / count), frameWidth: 0.016 })
    return glazing.build('paintedMetal', { ...homes, size: [paneWidth + 0.01, 2.75, 1.7], litShare: 0.24, brightness: 1.1 }, { seed, photoStrength: 0.4, dirt: 0.4 })
  }
  const sideStart = along(from, to, start, 0)
  const sideEnd = along(from, to, start + width, 0)
  addAll(parts,
    wallPanel(left, right, floorLevel, 2.75, panes(width)),
    wallPanel(sideStart, left, floorLevel, 2.75, panes(depth)),
    wallPanel(right, sideEnd, floorLevel, 2.75, panes(depth)),
    beam(along(from, to, start - 0.08, depth / 2), along(from, to, start + width + 0.08, depth / 2), floorLevel - 0.16, 0.2, depth + 0.16, slateMetal),
    beam(along(from, to, start - 0.08, depth / 2), along(from, to, start + width + 0.08, depth / 2), floorLevel + 2.72, 0.12, depth + 0.16, slateMetal))
  return parts
}

function creamApartments([southWest, southEast, northEast, northWest]: [MapPoint, MapPoint, MapPoint, MapPoint], seed: number) {
  const block = new Group()
  const [podium, height] = [4.6, 14]
  const facing = (from: MapPoint, to: MapPoint, windows: CreamWindow[], wallSeed: number) => {
    const width = spanLength(from, to)
    return wallPanel(along(from, to, 0, 0.04), along(from, to, width, 0.04), podium, height, creamWall(width, height, windows, wallSeed))
  }
  const sideWindows: CreamWindow[] = [
    { at: 1.4, kind: 'pair' }, { at: 4.4, kind: 'wide' }, { at: 7.6, kind: 'slim' }, { at: 10.2, kind: 'wide' }, { at: 13.6, kind: 'pair' }, { at: 17.2, kind: 'wide' },
  ]
  const frontWidth = spanLength(southWest, southEast)
  addAll(block,
    prism([southWest, southEast, northEast, northWest], podium, height, creamPlaster),
    facing(southWest, southEast, [{ at: 4.3, kind: 'wide' }, { at: 6.9, kind: 'pair' }, { at: 12.9, kind: 'wide' }, { at: 15.9, kind: 'slim' }, { at: 17.7, kind: 'slim' }], seed),
    facing(southEast, northEast, sideWindows, seed + 1),
    facing(northWest, southWest, sideWindows, seed + 2),
    prism([along(southWest, southEast, -0.6, 0.7), along(southWest, southEast, frontWidth + 0.6, 0.7), northEast, northWest], podium + height, 0.32, slateMetal),
    ...roofDetails([(southWest[0] + northEast[0]) / 2, (southWest[1] + northEast[1]) / 2], podium + height + 0.3, seed))
  for (const floor of [0, 1, 2]) {
    const level = podium + 0.75 + floor * 3.3
    addAll(block, glazedBalcony(southWest, southEast, 0, 3.6, level, seed * 10 + floor), glazedBalcony(southWest, southEast, 9.2, 3.1, level, seed * 10 + floor + 5))
  }
  return block
}

type ShopSign = readonly [text: string, at: number]

function podiumShops(west: MapPoint, east: MapPoint, signs: readonly ShopSign[]) {
  const width = spanLength(west, east)
  const height = 4.6
  const shops = new Facade(width, height, { colour: '#5f6771', roughness: 0.42 }, 72)
  for (let y = 0.9; y < height; y += 0.1) shops.panel({ x: 0, y, width, height: 0.035 }, { colour: '#474e57', relief: -0.35, roughness: 0.45 })
  shops.panel({ x: 0, y: 0.35, width, height: 0.62 }, { colour: '#343a42', roughness: 0.4 })
  for (let x = 0; x < width; x += 1.9) shops.groove({ x, y: 0.35, width: 0.025, height: 0.62 }, 0.4)
  for (let x = 0.7; x < width - 5; x += 6.7) {
    if (x > 17 && x < 24) continue
    shops.window({ x, y: 1, width: 5.8, height: 2.75, frame: '#2d333b', columns: [1 / 3, 1 / 3, 1 / 3], frameWidth: 0.045 })
  }
  shops.panel({ x: 20.8, y: 0.8, width: 5.2, height: 3.8 }, { colour: '#0b0c0f', roughness: 0.9 })
  shops.panel({ x: 23.6, y: 0.8, width: 0.22, height: 3.8 }, { colour: '#4c5968', relief: 0.8, roughness: 0.4 })
  for (let x = 23.9; x < 26; x += 0.13) shops.panel({ x, y: 2.3, width: 0.035, height: 2.3 }, { colour: '#66727f', relief: 0.6, roughness: 0.4 })
  signs.forEach(([text, x]) => shops.lettering(text, x, 3.52, '700 34px "Fira Sans"', '#ffffff', 0.9))
  const material = shops.build('paintedMetal', {
    size: [6.7, 4.6, 5], floorOffset: 0, litShare: 0.75, brightness: 1.7, light: '#e6fff2', glassTint: '#bfe6d6', curtains: false, shelves: true,
  }, { photoStrength: 0.45, dirt: 0.8, seed: 3 })
  return [
    wallPanel(west, east, 0, height, material),
    beam(along(west, east, -0.3, 0.7), along(west, east, width + 0.3, 0.7), 4.3, 0.42, 1.7, slateMetal),
    beam(along(west, east, 0, 0.12), along(west, east, width, 0.12), 0, 0.28, 0.24, rawConcrete),
  ]
}

type HouseStyle = { plaster: string; solid: Material; seed: number; hasBalconies?: boolean }

function gableBalconies(from: MapPoint, to: MapPoint) {
  const [start, end] = [spanLength(from, to) - 3.6, spanLength(from, to) - 1]
  const reach = 1.15
  return [3, 5.95, 8.9, 11.85].flatMap((level) => {
    const front = [along(from, to, start, reach), along(from, to, end, reach)] as const
    const bars = Array.from({ length: 15 }, (_, i) => {
      const at = start + ((end - start) * i) / 14
      return beam(along(from, to, at - 0.014, reach), along(from, to, at + 0.014, reach), level + 0.12, 0.95, 0.03, slateMetal)
    })
    const sides = [start, end].map((at) => beam(along(from, to, at, 0), along(from, to, at, reach), level + 0.12, 0.95, 0.04, slateMetal))
    return [beam(along(from, to, start, reach / 2), along(from, to, end, reach / 2), level, 0.14, reach, rawConcrete), beam(...front, level + 1.05, 0.06, 0.06, slateMetal), ...bars, ...sides]
  })
}

function plasterHouse(corners: [MapPoint, MapPoint, MapPoint, MapPoint], { plaster, solid, seed, hasBalconies = false }: HouseStyle) {
  const [southWest, southEast, northEast, northWest] = corners
  const height = 14
  const house = new Group()
  const plasterWall = (left: MapPoint, right: MapPoint, wallSeed: number) => {
    const width = spanLength(left, right)
    const wall = new Facade(width, height, { colour: plaster, roughness: 0.92 })
    wall.panel({ x: 0, y: height - 1.75, width, height: 1.75 }, { colour: '#98a0a9', relief: 0.25, roughness: 0.9 })
    wall.panel({ x: 0, y: 0, width, height: 0.3 }, { colour: '#5a4038', relief: 0.4, roughness: 0.7 })
    for (let x = 1.2; x < width - 1.4; x += 2.95) {
      for (let floor = 0; floor < 4; floor++) {
        const y = 0.95 + floor * 2.95
        wall.window({ x, y, width: 1.18, height: 1.42, frame: '#6d757b', columns: [0.36, 0.28, 0.36], frameWidth: 0.05 })
        wall.panel({ x: x - 0.06, y: y + 1.42, width: 1.3, height: 0.06 }, { colour: '#5c6166', relief: 0.8, roughness: 0.5 })
      }
      wall.window({ x: x + 0.15, y: height - 1.3, width: 0.85, height: 0.75, frame: '#5c6166', columns: [0.5, 0.5] })
    }
    const material = wall.build('wornPlaster', { ...homes, size: [2.95, 2.95, 3.4], floorOffset: 1.9 }, { seed: wallSeed, dirt: 1.25, photoStrength: 1 })
    const downpipes = [0.12, 0.79].map((share) => {
      const pipe = new Mesh(new CylinderGeometry(0.065, 0.065, height, 10), paleMetal)
      pipe.position.copy(toWorld(along(left, right, width * share, 0.1), height / 2))
      return pipe
    })
    return [wallPanel(left, right, 0, height, material), ...downpipes]
  }
  if (hasBalconies) addAll(house, ...gableBalconies(northWest, southWest))
  const eaves: MapPoint[] = [along(southWest, southEast, -0.5, 0.6), along(southWest, southEast, spanLength(southWest, southEast) + 0.5, 0.6),
    along(northEast, northWest, -0.5, 0.6), along(northEast, northWest, spanLength(northEast, northWest) + 0.5, 0.6)]
  addAll(house, prism(corners.map(([e, n]): MapPoint => [e, n]), 0, 0.2, solid), ...plasterWall(southWest, southEast, seed), ...plasterWall(southEast, northEast, seed + 1),
    ...plasterWall(northWest, southWest, seed + 2), gabledRoof(eaves, height, 3.8, roofTile, { hasGables: false }), gabledRoof([...corners], height, 3.3, solid))
  return house
}

function officeWall(width: number, height: number, seed: number) {
  const wall = new Facade(width, height, { colour: '#d3d4d1', roughness: 0.75 })
  for (let x = 0; x < width; x += 3.62) wall.groove({ x, y: 0, width: 0.025, height })
  for (const y of [1.25, 4.65, 8.05]) {
    wall.groove({ x: 0, y: y - 0.55, width, height: 0.02 })
    wall.panel({ x: 0, y: y + 1.62, width, height: 0.07 }, { colour: '#a9aba9', relief: 0.7, roughness: 0.5 })
    for (let x = 0.3; x < width - 3.3; x += 3.62) wall.window({ x, y, width: 3.1, height: 1.6, frame: '#c3c6c6', columns: [0.13, 0.37, 0.37, 0.13], frameWidth: 0.045 })
  }
  return wall.build('paintedConcrete', {
    size: [3.62, 3.4, 5], floorOffset: 0.9, litShare: 0.2, brightness: 1.0, light: '#dfe8ff', glassTint: '#e6f0ff', curtains: false, shelves: false,
  }, { seed, dirt: 1.1 })
}

function officeGroundFloor(width: number) {
  const front = new Facade(width, 3.2, { colour: '#585d60', roughness: 0.55 }, 64)
  for (let x = 0; x < width; x += 0.16) front.panel({ x, y: 0, width: 0.05, height: 3.2 }, { colour: '#43484b', relief: -0.4, roughness: 0.6 })
  front.window({ x: 1.2, y: 0.55, width: 2.6, height: 1.1, frame: '#c9ccce', columns: [0.5, 0.5] })
  front.window({ x: 5.4, y: 0.55, width: 2.9, height: 1.1, frame: '#c9ccce', columns: [0.34, 0.33, 0.33] })
  front.window({ x: 9.6, y: 0.45, width: 2.4, height: 2.7, frame: '#dfe2e3', columns: [0.5, 0.5], rows: [0.22, 0.78], frameWidth: 0.08 })
  for (let x = 12.6; x < width - 2.6; x += 3) front.window({ x, y: 0.45, width: 2.7, height: 2.45, frame: '#c9ccce', columns: [0.34, 0.33, 0.33] })
  return front.build('paintedMetal', {
    size: [4, 3.2, 5], floorOffset: 0, litShare: 0.6, brightness: 1.5, light: '#ffdcae', glassTint: '#ffffff', curtains: false, shelves: false,
  }, { seed: 71, photoStrength: 0.4 })
}

function whiteOffice() {
  const footprint: MapPoint[] = [[36, -29], [57, -27], [60, -53], [39, -53]]
  const [northWest, northEast, , southWest] = footprint
  const height = 11.4
  const office = new Group()
  const [westWidth, northWidth] = [spanLength(northWest, southWest), spanLength(northWest, northEast)]
  addAll(office,
    prism(footprint, 3.2, height, paintedConcrete),
    prism([[39, -31], [57, -29], [59, -52], [41, -52]], 0, 3.2, darkRecess),
    wallPanel(along(northWest, southWest, 0, 0.04), along(northWest, southWest, westWidth, 0.04), 3.2, height, officeWall(westWidth, height, 31)),
    wallPanel(along(northEast, northWest, 0, 0.04), along(northEast, northWest, northWidth, 0.04), 3.2, height, officeWall(northWidth, height, 32)),
    wallPanel([38.9, -31], [40.9, -52], 0, 3.2, officeGroundFloor(spanLength([38.9, -31], [40.9, -52]))),
    prism([[44, -36], [50, -36], [50, -42], [44, -42]], 14.6, 2.6, paintedConcrete),
    beam(northWest, southWest, 14.55, 0.14, 0.5, paleMetal), beam(northWest, northEast, 14.55, 0.14, 0.5, paleMetal),
    ...roofDetails([50, -47], 14.7, 93))
  for (let metres = 0; metres < westWidth; metres += 4) {
    addAll(office, beam(along(northWest, southWest, metres, -0.3), along(northWest, southWest, metres + 0.5, -0.3), 0, 3.2, 0.5, tanColumn))
  }
  return office
}

function scandicSign(from: MapPoint, to: MapPoint) {
  const sign = paintedPanel({ width: 9, height: 2, pixelsPerMetre: 64 }, (surface, glow) => {
    for (const [pen, colour] of [[surface, '#e23324'], [glow, '#ff6a50']] as const) {
      pen.scale(0.01, 0.01)
      pen.font = '400 190px "Lilita One"'
      pen.textBaseline = 'middle'
      pen.fillStyle = colour
      pen.fillText('Scandic', 30, 105)
    }
  })
  sign.alphaMap = sign.emissiveMap
  sign.alphaTest = 0.03
  const mounted = new Group()
  mounted.add(wallPanel(from, to, 17, 2, sign))
  return mounted
}

const canopySpine = { west: [-91, -48], east: [-17.5, -39.6] } as const satisfies Record<string, MapPoint>

function busCanopy() {
  const { west, east } = canopySpine
  const length = spanLength(west, east)
  const canopy = new Group()
  addAll(canopy, beam(west, east, 5.55, 0.12, 11.4, paintedConcrete), beam(west, east, 5.67, 0.1, 11.6, paleMetal))
  for (const side of [-5.7, 5.7]) addAll(canopy, beam(along(west, east, 0, side), along(west, east, length, side), 5.4, 0.42, 0.18, steelBlue))
  for (let metres = 0; metres < length; metres += 2.2) {
    const [north, south] = [along(west, east, metres, -5.7), along(west, east, metres, 5.7)]
    addAll(canopy, beam(north, south, 5.42, 0.13, 0.08, slateMetal))
  }
  for (let metres = 4; metres < length; metres += 13.2) {
    addAll(canopy, beam(along(west, east, metres - 0.16), along(west, east, metres + 0.16), 0, 7.3, 0.34, steelBlue))
    for (const side of [-1, 1]) {
      const mastTop = along(west, east, metres)
      addAll(canopy, strut(mastTop, 7.2, along(west, east, metres, side * 5.4), 5.8), strut(mastTop, 7.2, along(west, east, metres + side * 5), 5.8))
    }
  }
  const tubeLight = neon('#ffe2b0', 2.6)
  for (let metres = 7; metres < length; metres += 6.6) addAll(canopy, beam(along(west, east, metres), along(west, east, metres + 1.6), 5.34, 0.07, 0.16, tubeLight))
  return canopy
}

function strut(from: MapPoint, fromHeight: number, to: MapPoint, toHeight: number) {
  const [start, end] = [toWorld(from, fromHeight), toWorld(to, toHeight)]
  const mesh = beam([0, 0], [start.distanceTo(end), 0], 0, 0.14, 0.14, steelBlue)
  mesh.position.copy(start).add(end).multiplyScalar(0.5)
  mesh.quaternion.setFromUnitVectors(toWorld([1, 0]), end.clone().sub(start).normalize())
  return mesh
}

function columbiaWall(width: number, seed: number) {
  const front = new Facade(width, 3.6, { colour: '#0c4c38', roughness: 0.4 }, 88)
  const words = ['Cappuccino', 'Drinks • Beer', 'Coffee • Wine', 'Drinks • Beer', 'Cappuccino']
  const bays = Math.round(width / 2.1)
  const bay = width / bays
  front.panel({ x: 0, y: 0.06, width, height: 0.76 }, { colour: '#0f8f60', roughness: 0.25, glow: 0.22 })
  for (let i = 0; i < bays; i++) {
    const x = i * bay
    front.panel({ x, y: 0.06, width: 0.05, height: 0.76 }, { colour: '#0a3628', relief: 0.5, roughness: 0.4 })
    front.window({ x: x + 0.04, y: 0.95, width: bay - 0.08, height: 1.78, frame: '#16392d', rows: [0.78, 0.22], frameWidth: 0.045 })
    front.panel({ x: x + 0.09, y: 2.84, width: bay - 0.18, height: 0.42 }, { colour: '#bfc3c1', relief: -0.3, roughness: 0.28 })
    front.lettering(words[i % words.length], x + 0.24, 0.45, '400 33px "Kaushan Script"', '#ffe25c', 1)
  }
  front.panel({ x: 0, y: 3.32, width, height: 0.28 }, { colour: '#8b8579', relief: 0.3, roughness: 0.95 })
  return front.build('paintedMetal', {
    size: [width / 2, 3.6, 5.5], floorOffset: 0, litShare: 1, brightness: 2.6, light: '#ff9d4a', glassTint: '#ffe9cf', curtains: false, shelves: true,
  }, { photoStrength: 0.35, dirt: 0.6, seed })
}

function columbia() {
  const bar = new Group()
  addAll(bar, prism(columbiaFootprint, 0, 3.55, createSolidMaterial('#123f31', 'paintedMetal')), prism(columbiaFootprint, 3.55, 0.12, darkRecess))
  columbiaFootprint.forEach((corner, i) => {
    const next = columbiaFootprint[(i + 1) % columbiaFootprint.length]
    const width = spanLength(next, corner)
    addAll(bar, wallPanel(along(next, corner, 0, 0.05), along(next, corner, width, 0.05), 0, 3.6, columbiaWall(width, 40 + i)))
  })
  const roofSign = paintedPanel({ width: 5, height: 1.7, pixelsPerMetre: 100 }, (wall, glow) => {
    for (const [pen, green] of [[wall, '#0b6b49'], [glow, '#0c8f5c']] as const) {
      pen.fillStyle = green
      pen.fillRect(0, 0, 5, 1.7)
      pen.fillStyle = '#ffe04a'
      pen.fillRect(0, 0, 5, 0.52)
      pen.scale(0.01, 0.01)
      pen.textBaseline = 'middle'
      pen.fillStyle = '#0a3b29'
      pen.font = '700 44px "Fira Sans"'
      pen.fillText('Bar Café', 160, 28)
      pen.fillStyle = '#fff6c8'
      pen.font = '400 112px "Kaushan Script"'
      pen.fillText('Columbia', 55, 112)
    }
  }, { roughness: 0.25 })
  const awning = beam([-38, -34.6], [-20, -32.6], 2.95, 0.07, 2.4, createSolidMaterial('#0d6a45', 'paintedMetal'))
  addAll(bar, awning,
    beam([-16.75, -42.4], [-17.15, -37.4], 3.7, 1.75, 0.28, darkRecess), beam([-21, -34.45], [-26, -35.05], 3.7, 1.75, 0.28, darkRecess),
    wallPanel([-16.55, -42.4], [-16.95, -37.4], 3.75, 1.65, roofSign), wallPanel([-21, -34.25], [-26, -34.85], 3.75, 1.65, roofSign))
  return bar
}

export function createBuildings() {
  const buildings = new Group()
  addAll(buildings,
    creamApartments([[-74, 12], [-55, 14], [-57, 35], [-76, 33]], 11),
    creamApartments([[-42, 16], [-21, 18], [-23, 38], [-44, 36]], 21),
    creamApartments([[-45, 50], [-24, 52], [-26, 70], [-47, 68]], 31),
    prism([[-45, 50], [-24, 52], [-26, 70], [-47, 68]], 0, 4.6, slateMetal),
    prism([[-74, 12], [-21, 18], [-23, 38], [-76, 33]], 0, 4.55, slateMetal),
    ...podiumShops([-74, 11.9], [-21, 17.9], [['PARTURI', 0.95], ['KAMPAAMO', 2.85], ['KONTTI', 27.9], ['VIDEOVUOKRAAMO', 34.6]]),
    ...podiumShops([-20.9, 18], [-24, 52], [['KUKKAKAUPPA', 1], ['OPTIKKO', 7.7], ['LEVYKAUPPA', 27.8]]),
    plasterHouse([[-115, 7], [-91, 9], [-93, 19], [-116, 17]], { plaster: '#d8a792', solid: pinkPlaster, seed: 41, hasBalconies: true }),
    plasterHouse([[-167, 21], [-131, 25], [-133, 39], [-168, 36]], { plaster: '#d3b888', solid: creamPlaster, seed: 51 }),
    plasterHouse([[-81, 38], [-65, 39], [-68, 70], [-84, 68]], { plaster: '#c08674', solid: pinkPlaster, seed: 61 }),
    createStation(), createYardGate(), whiteOffice(), ...createTreenikeidas(), createScandic(scandicSign), createSurroundings(), busCanopy(), columbia())
  return buildings
}
