import { CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, IcosahedronGeometry, InstancedMesh, Mesh, MeshStandardMaterial, Object3D, RepeatWrapping, Shape, SphereGeometry, SRGBColorSpace, Vector2, type Material } from 'three'
import { createPainting } from '../atmosphere/painting'
import { sceneDetail } from '../atmosphere/sceneDetail'
import { darkRecess, slateMetal } from '../kouvola/buildingParts'
import { addAll, beam, gabledRoof, neon, paintedPanel, prism, tiledWall, wallPanel, type WallTile } from '../kouvola/facade'
import { along, spanLength, toWorld, type MapPoint, type Wall } from '../kouvola/map'
import { mergeByMaterial } from '../kouvola/mergeByMaterial'
import { createSolidMaterial } from '../kouvola/wallMaterial'
import { boardWall } from '../rantatie/roadside'
import { seededRandom } from '../seededRandom'
import type { Land } from './land'
import { flagpoles, gateWings, houses, towerCorner } from './map'

type Pen = CanvasRenderingContext2D
type Outline = [across: number, up: number][]

const purple = '#6d57cf'
const purpleTrim = '#3a2a97'
const purpleSteel = createSolidMaterial(purpleTrim, 'paintedMetal', { roughness: 0.5 })
const bulb = neon('#ffc878', 6)

export function counterClockwise(corners: MapPoint[]) {
  const area = corners.reduce((sum, [east, north], i) => {
    const [nextEast, nextNorth] = corners[(i + 1) % corners.length]
    return sum + east * nextNorth - nextEast * north
  }, 0)
  return area > 0 ? corners : [...corners].reverse()
}

const lowestUnder = (land: Land, corners: MapPoint[]) => Math.min(...corners.map(land.surfaceHeightAt)) - 0.25

function raiseWalls(corners: MapPoint[], bottom: number, height: number, tile: WallTile) {
  const outline = counterClockwise(corners)
  return outline.map((from, i) => tiledWall(from, outline[(i + 1) % outline.length], bottom, height, tile))
}

const towerScale = 48
const towerSize = { width: 7, height: 24 }

function harlequin(pen: Pen, across: number, from: number, to: number, width: number) {
  pen.fillStyle = '#33258a'
  pen.fillRect(across, from, width, to - from)
  const step = 1.5
  for (let up = from, i = 0; up < to; up += step / 2, i++) {
    const [wide, tip] = i % 2 ? [across + 0.08, across + width - 0.08] : [across + width - 0.08, across + 0.08]
    pen.fillStyle = i % 2 ? '#dd4a45' : '#35b08c'
    pen.beginPath()
    pen.lineTo(wide, up - step / 2 + 0.06)
    pen.lineTo(wide, up + step / 2 - 0.06)
    pen.lineTo(tip, up)
    pen.fill()
  }
}

function towerPaint(boards: string, bands: (pen: Pen) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = towerSize.width * towerScale
  canvas.height = towerSize.height * towerScale
  const pen = canvas.getContext('2d')!
  pen.setTransform(towerScale, 0, 0, -towerScale, 0, canvas.height)
  pen.fillStyle = boards
  pen.fillRect(0, 0, towerSize.width, towerSize.height)
  pen.fillStyle = 'rgba(30,15,90,0.28)'
  for (let across = 0; across < towerSize.width; across += 0.22) pen.fillRect(across, 0, 0.03, towerSize.height)
  bands(pen)
  const map = createPainting(canvas, { colorSpace: SRGBColorSpace, anisotropy: Math.min(8, sceneDetail.anisotropy), wrapS: RepeatWrapping, wrapT: RepeatWrapping })
  map.repeat.set(1 / towerSize.width, 1 / towerSize.height)
  return new MeshStandardMaterial({ map, roughness: 0.7, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.16 })
}

const towerBase: Outline = [[0, 0], [6.2, 0], [6.2, 10.5], [0, 6.8]]
const towerSash: Outline = [[0, 6.6], [6.4, 10.4], [5.4, 12.3], [0, 9]]
const leftCrown: Outline = [[0, 8], [5, 11.6], [5, 16], [4, 17.1], [4, 20.4], [1.7, 18.7], [1.7, 21.5], [0, 23]]
const rightCrown: Outline = [[0, 8], [4.6, 11.3], [4.6, 16.4], [3.1, 17.9], [3.1, 19.6], [1.6, 18.5], [1.6, 20.6], [0, 23]]

function towerSlab(outline: Outline, corner: MapPoint, heading: number, bottom: number, thickness: number, face: Material, isMirrored: boolean) {
  const shape = new Shape(outline.map(([across, up]) => new Vector2(across, up)))
  const slab = new Mesh(new ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false }), [face, purpleSteel])
  slab.geometry.translate(0, 0, isMirrored ? -thickness : 0)
  slab.position.copy(toWorld(corner, bottom))
  slab.rotation.y = heading
  slab.castShadow = slab.receiveShadow = true
  return slab
}

function createTower(land: Land) {
  const tower = new Group()
  const bottom = land.surfaceHeightAt(towerCorner) - 0.2
  const [leftward, rightward] = [Math.PI * 0.8, Math.PI * 0.2]
  const behind = (metres: number): MapPoint => [towerCorner[0], towerCorner[1] + metres]
  const basePaint = towerPaint(purple, (pen) => { harlequin(pen, 5.2, 0, 11, 1); harlequin(pen, 0, 0, 7, 1) })
  const crownPaint = towerPaint('#7c68dc', (pen) => {
    harlequin(pen, 0.1, 9, 23, 1.05)
    harlequin(pen, 3, 17, 21, 1)
    harlequin(pen, 4, 11, 17.2, 1)
  })
  const sashPaint = createSolidMaterial('#cbb6e6', 'paintedMetal', { roughness: 0.6 })
  for (const [heading, crown, isMirrored] of [[leftward, leftCrown, true], [rightward, rightCrown, false]] as const) {
    addAll(tower,
      towerSlab(towerBase, behind(0), heading, bottom, 0.5, basePaint, isMirrored),
      towerSlab(towerSash, behind(0.35), heading, bottom, 0.4, sashPaint, isMirrored),
      towerSlab(crown, behind(0.8), heading, bottom, 0.5, crownPaint, isMirrored))
  }
  return tower
}

function signPaint(width: number, height: number) {
  const colours = ['#ff7ac8', '#ffd24a', '#7de0ff', '#ff9a5a', '#c79bff']
  const material = paintedPanel({ width, height, pixelsPerMetre: 90 }, (wall, glow) => {
    for (const pen of [wall, glow]) {
      pen.save()
      pen.scale(0.01, 0.01)
      pen.font = '400 160px "Lilita One"'
      pen.textAlign = 'center'
      pen.textBaseline = 'middle'
      ;[...'TYKKIMÄKI'].forEach((letter, i) => {
        pen.save()
        pen.translate(((i + 0.5) * width * 100) / 9, height * 50 + (i % 2 ? 6 : -5))
        pen.rotate((i % 2 ? 1 : -1) * 0.07)
        pen.lineWidth = 9
        pen.strokeStyle = '#2a1a70'
        if (pen === wall) pen.strokeText(letter, 0, 0)
        pen.fillStyle = colours[i % colours.length]
        pen.fillText(letter, 0, 0)
        pen.restore()
      })
      pen.restore()
    }
  })
  material.alphaTest = 0.4
  return material
}

function balloonWall() {
  return paintedPanel({ width: 5.6, height: 2.6, pixelsPerMetre: 80 }, (wall, glow) => {
    glow.globalAlpha = 0.35
    for (const pen of [wall, glow]) {
      pen.fillStyle = '#e2c21e'
      pen.fillRect(0, 0, 5.6, 2.6)
      const random = seededRandom(5)
      for (let i = 0; i < 16; i++) {
        pen.fillStyle = ['#d43a2c', '#3f9a4a', '#e06a1c', '#4b57c4'][i % 4]
        pen.beginPath()
        pen.arc(random() * 5.6, random() * 2.6, 0.25 + random() * 0.4, 0, Math.PI * 2)
        pen.fill()
      }
    }
  })
}

function awning(wall: Wall, bottom: number, reach: number) {
  const [from, to] = wall
  const length = spanLength(from, to)
  const parts: Object3D[] = [prism([along(from, to, -0.4, 0), along(from, to, length + 0.4, 0), along(from, to, length + 0.4, reach), along(from, to, -0.4, reach)], bottom + 3.3, 0.32, slateMetal)]
  for (let metre = 0.3; metre < length; metre += 3.1) {
    const foot = along(from, to, metre, reach - 0.3)
    const post = new Mesh(new CylinderGeometry(0.08, 0.08, 3.4, 8), purpleSteel)
    post.position.copy(toWorld(foot, bottom + 1.7))
    parts.push(post)
  }
  for (let metre = 0; metre < length; metre += 0.62) {
    const lamp = new Mesh(new SphereGeometry(0.07, 6, 5), bulb)
    lamp.position.copy(toWorld(along(from, to, metre, reach + 0.04), bottom + 3.26))
    parts.push(lamp)
  }
  return parts
}

const entranceGlow = neon('#ffcf94', 0.9)

function entrances([from, to]: Wall, bottom: number) {
  const length = spanLength(from, to)
  return Array.from({ length: Math.floor((length - 1) / 2.3) }, (_, i) => {
    const start = 0.8 + i * 2.3
    const [left, right] = [along(from, to, start, 0.07), along(from, to, start + 1.9, 0.07)]
    return [wallPanel(left, right, bottom + 0.25, 2.5, i % 3 === 1 ? darkRecess : entranceGlow), beam(along(from, to, start + 0.95, 0.09), along(from, to, start + 1.02, 0.09), bottom + 0.25, 2.5, 0.06, purpleSteel)]
  }).flat()
}

const signPlaces: { wall: Wall; first: number; width: number }[] = [
  { wall: [[-43.4, -75.4], [-28.4, -83.6]], first: 3, width: 11 }, { wall: [[-19, -86], [-7, -80.5]], first: 1.6, width: 11 },
]

export function createGate(land: Land) {
  const gate = new Group()
  const bottom = lowestUnder(land, Object.values(gateWings).flat())
  const [tall, plain] = [boardWall(purple, purpleTrim, false, 301), boardWall('#7a66d6', purpleTrim, true, 302)]
  addAll(gate,
    ...raiseWalls(gateWings.westWing, bottom, 8, tall), ...raiseWalls(gateWings.middle, bottom, 8, tall), ...raiseWalls(gateWings.eastWing, bottom, 5.2, plain), ...raiseWalls(gateWings.back, bottom, 5.6, plain),
    ...[[gateWings.westWing, 8], [gateWings.middle, 8], [gateWings.eastWing, 5.2], [gateWings.back, 5.6]].map(([outline, height]) => prism(outline as MapPoint[], bottom + (height as number), 0.35, slateMetal)),
    ...awning([[-43.4, -75.4], [-28.4, -83.6]], bottom, 3.6), ...entrances([[-43.4, -75.4], [-28.4, -83.6]], bottom),
    ...awning([[-15, -84.2], [3.2, -75.9]], bottom, 4), ...entrances([[-15, -84.2], [-7, -80.5]], bottom),
    wallPanel(along([-7, -80.5], [3.2, -75.9], 2, 0.1), along([-7, -80.5], [3.2, -75.9], 7.6, 0.1), bottom + 0.3, 2.6, balloonWall()))
  const sign = signPaint(11, 2.1)
  for (const { wall, first, width } of signPlaces) addAll(gate, wallPanel(along(...wall, first, 0.12), along(...wall, first + width, 0.12), bottom + 5.6, 2.1, sign))
  return gate
}

export function createHouses(land: Land) {
  const group = new Group()
  houses.forEach(({ corners, height, colour, roof, rise }, i) => {
    const bottom = lowestUnder(land, corners)
    const tile = boardWall(colour, '#d9d4c6', height > 3.9 && rise > 1.5, 320 + i)
    const [a, b, c, d] = counterClockwise(corners)
    const isLongFirst = spanLength(a, b) > spanLength(b, c)
    const ridged = isLongFirst ? [a, b, c, d] : [b, c, d, a]
    const cover = createSolidMaterial(roof, 'paintedMetal', { roughness: 0.8 })
    cover.side = DoubleSide
    addAll(group, ...raiseWalls(corners, bottom, height, tile), gabledRoof(ridged, bottom + height, rise, cover))
  })
  return group
}

export function createFlagpoles(land: Land) {
  const white = new MeshStandardMaterial({ color: '#a9aaa6', roughness: 0.6 })
  const pennants = ['#ffd24a', '#e0473f', '#3aa9d8', '#7d63dc'].map((color) => new MeshStandardMaterial({ color, roughness: 0.8, side: DoubleSide }))
  const poles = new Group()
  flagpoles.forEach((at, i) => {
    const ground = land.surfaceHeightAt(at)
    const pole = new Mesh(new CylinderGeometry(0.035, 0.085, 11, 8), white)
    pole.position.copy(toWorld(at, ground + 5.5))
    const flag = beam(at, along(at, [at[0] + 1, at[1] + 0.45], 1.7), ground + 9.7, 1.05, 0.02, pennants[i % pennants.length])
    addAll(poles, pole, flag)
  })
  return poles
}

const rockLines: Wall[] = [[[-30, -94], [-30.5, -136]], [[12, -88], [21, -116]], [[-25, -141], [14, -127]], [[76, -72], [36, -92]]]

export function createRocks(land: Land) {
  const random = seededRandom(12)
  const spots = rockLines.flatMap(([from, to]) => Array.from({ length: Math.floor(spanLength(from, to) / 1.5) }, () => along(from, to, random() * spanLength(from, to), (random() - 0.5) * 2.6))).filter((at) => land.pavingAt(at) !== 'asphalt')
  const rocks = new InstancedMesh(new IcosahedronGeometry(0.6, 1), createSolidMaterial('#9a938a', 'rawConcrete'), spots.length)
  const placement = new Object3D()
  spots.forEach((at, i) => {
    placement.position.copy(toWorld(at, land.surfaceHeightAt(at) + 0.1))
    placement.rotation.set(random() * 6, random() * 6, 0)
    placement.scale.set(0.5 + random() * 0.8, 0.4 + random() * 0.5, 0.5 + random() * 0.8)
    placement.updateMatrix()
    rocks.setMatrixAt(i, placement.matrix)
  })
  rocks.castShadow = rocks.receiveShadow = true
  return rocks
}

export const createParkBuildings = (land: Land) => {
  const flatMaterials = new Group()
  flatMaterials.add(createGate(land), createHouses(land), createFlagpoles(land))
  const buildings = new Group()
  buildings.add(mergeByMaterial(flatMaterials), createTower(land))
  return buildings
}
