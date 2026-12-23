import {
  BoxGeometry, CanvasTexture, Color, CylinderGeometry, DodecahedronGeometry, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SphereGeometry, SRGBColorSpace,
  type Object3D,
} from 'three'
import { seededRandom } from '../seededRandom'
import { darkRecess, paintedConcrete, paleMetal, rawConcrete, roofDetails, slateMetal } from './buildingParts'
import { addAll, beam, Facade, mountOnWall, neon, paintedPanel, prism, wallPanel } from './facade'
import { along, spanLength, stationFront, stationTerrace, taxiPost, taxis, terraceColumns, toWorld, type MapPoint } from './map'
import { solidLetters, solidShape } from './signage'
import { createSolidMaterial, type Rooms } from './wallMaterial'

type Pen = CanvasRenderingContext2D

const front = stationFront
const frontWidth = spanLength(...front)
const roofHeight = 8.2
const terrace = stationTerrace
const whiteFrame = '#c9ced4'
const signalBlue = '#1a2fb0'

const hall: Rooms = {
  size: [6.4, 4.15, 9], floorOffset: -0.25, litShare: 0.85, brightness: 1.7, light: '#ffe0b4', glassTint: '#dcecff', curtains: false, shelves: false,
}
const restaurant: Rooms = { ...hall, size: [5.2, 3.1, 6], floorOffset: 0, litShare: 1, brightness: 1.5, light: '#ffbd72' }
const kiosk: Rooms = { ...hall, size: [5.2, 3.35, 5], floorOffset: 0, litShare: 1, brightness: 2.2, light: '#fff0d2', shelves: true }

const wallSection = (start: number, end: number, bottom: number, height: number, outward: number, material: MeshStandardMaterial) =>
  wallPanel(along(...front, start, outward), along(...front, end, outward), bottom, height, material)

const rail = (start: number, end: number, bottom: number, outward: number, size: number, material: MeshStandardMaterial) =>
  beam(along(...front, start, outward), along(...front, end, outward), bottom, size, size, material)

function waitingHall(): Object3D[] {
  const width = terrace.start
  const wall = new Facade(width, roofHeight, { colour: '#b7bbbf', roughness: 0.45 }, 72)
  const bays = 3
  const bay = width / bays
  const pier = 0.62
  const pane = (bay - pier) / 4
  const mullions: Object3D[] = []
  for (let i = 0; i < bays; i++) {
    const left = i * bay + pier
    for (let column = 0; column < 4; column++) {
      const x = left + column * pane
      wall.panel({ x: x + 0.05, y: 0.55, width: pane - 0.1, height: 1.0 }, { colour: signalBlue, relief: -0.25, roughness: 0.04 })
      wall.window({ x, y: 1.6, width: pane, height: 2.7, frame: whiteFrame, frameWidth: 0.045 })
      wall.window({ x, y: 4.45, width: pane, height: 3.2, frame: whiteFrame, rows: [0.48, 0.52], frameWidth: 0.045 })
      mullions.push(beam(along(...front, x - 0.035, 0.09), along(...front, x + 0.035, 0.09), 0.5, roofHeight - 1, 0.18, paleMetal))
    }
    mullions.push(beam(along(...front, i * bay + 0.08, 0.1), along(...front, i * bay + pier - 0.08, 0.1), 0, roofHeight - 0.35, 0.22, paleMetal))
  }
  wall.panel({ x: 0, y: roofHeight - 0.5, width, height: 0.5 }, { colour: '#7f7c78', relief: 0.3, roughness: 0.9 })
  return [wallSection(0, width, 0, roofHeight, 0.05, wall.build('paintedMetal', hall, { photoStrength: 0.35, dirt: 0.7, seed: 14 })), ...mullions]
}

function terraceWindows() {
  const width = terrace.end - terrace.start
  const height = roofHeight - terrace.floor
  const wall = new Facade(width, height, { colour: '#bfd0dd', roughness: 0.5 }, 72)
  const bay = 5.2
  const pane = 1.21
  for (let i = 0; i * bay < width - 1; i++) {
    const left = i * bay + 0.36
    for (let column = 0; column < 4 && left + (column + 1) * pane < width; column++) {
      const x = left + column * pane
      wall.panel({ x: x + 0.04, y: 0.42, width: pane - 0.08, height: 0.88 }, { colour: signalBlue, relief: -0.2, roughness: 0.04 })
      const isDoor = i % 2 === 1 && column === 3
      wall.window({ x, y: 1.36, width: pane, height: isDoor ? 1.74 : 1.5, frame: isDoor ? '#e3e6e8' : whiteFrame, rows: isDoor ? [0.25, 0.25, 0.5] : [1], frameWidth: isDoor ? 0.1 : 0.04 })
    }
    wall.panel({ x: i * bay + 0.1, y: 0.8, width: 0.16, height: 0.2 }, { colour: '#1c1d22', relief: 0.9, roughness: 0.6 })
  }
  return wallSection(terrace.start, terrace.end, terrace.floor, height, 0.05, wall.build('paintedMetal', restaurant, { photoStrength: 0.3, dirt: 0.4, seed: 8 }))
}

function chequers(pen: Pen, x: number, y: number, width: number, rows: number, dark: string) {
  const size = 0.075
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column * size < width - 0.01; column++) {
      pen.fillStyle = (row + column) % 2 ? dark : '#f2f0e6'
      pen.fillRect(x + column * size, y + row * size, size, size)
    }
  }
}

function snackPoster(pen: Pen, x: number, y: number, variety: number) {
  const [width, height] = [0.72, 1.02]
  const sky = pen.createLinearGradient(0, y, 0, y + height)
  sky.addColorStop(0, ['#5d7fae', '#a3483a', '#6c8f63'][variety % 3])
  sky.addColorStop(1, '#d9dfe6')
  pen.fillStyle = '#8c8f90'
  pen.fillRect(x - 0.04, y - 0.04, width + 0.08, height + 0.08)
  pen.fillStyle = sky
  pen.fillRect(x, y, width, height)
  for (const [centreY, radius, colour] of [[0.62, 0.25, '#b8743a'], [0.56, 0.23, '#e0a558'], [0.64, 0.24, '#7a3a22'], [0.67, 0.21, '#d8b26a']] as const) {
    pen.fillStyle = colour
    pen.beginPath()
    pen.ellipse(x + width / 2, y + centreY, radius, radius * 0.4, 0, 0, Math.PI * 2)
    pen.fill()
  }
  pen.save()
  pen.translate(x + width / 2, y + 0.2)
  pen.scale(0.01, 0.01)
  pen.textAlign = 'center'
  pen.fillStyle = '#fff8df'
  pen.font = '400 15px "Lilita One"'
  pen.fillText(['Hampurilainen', 'Lihapiirakka', 'Kahvi & pulla'][variety % 3], 0, 0, 66)
  pen.restore()
  chequers(pen, x, y + height - 0.15, width, 2, '#1d3f94')
}

function kioskWindows(wall: Facade, start: number) {
  wall.window({ x: start, y: 0.3, width: 4.6, height: 2.85, frame: '#d4d6d3', columns: [0.25, 0.25, 0.25, 0.25], frameWidth: 0.06 })
  for (let pane = 0; pane < 4; pane++) {
    const x = start + pane * 1.15 + 0.06
    wall.panel({ x, y: 0.36, width: 1.03, height: 2.73 }, { colour: '#dccb1d', roughness: 0.18 })
    for (const [pen, strength] of [[wall.colour, 1], [wall.glow, 0.32]] as const) {
      pen.globalAlpha = strength
      pen.fillStyle = '#dccb1d'
      pen.fillRect(x, 0.36, 1.03, 2.73)
      for (let stripe = 0; stripe < 1.02; stripe += 0.115) {
        pen.fillStyle = '#eceade'
        pen.fillRect(x + stripe, 0.36, 0.06, 0.62)
        pen.fillStyle = '#1d3f94'
        pen.fillRect(x + stripe + 0.06, 0.36, Math.min(0.055, 1.03 - stripe - 0.06), 0.62)
        pen.fillRect(x + stripe + 0.03, 2.86, 0.05, 0.23)
      }
      if (pane === 3) {
        pen.fillStyle = '#e6e8e6'
        for (const y of [1.05, 1.7, 2.35]) pen.fillRect(x, y, 1.03, 0.09)
        pen.fillRect(x, 1.05, 0.09, 1.8)
        pen.fillRect(x + 0.94, 1.05, 0.09, 1.8)
      } else snackPoster(pen, x + 0.155, 1.3, pane + Math.round(start))
      pen.globalAlpha = 1
    }
  }
}

function wayfinding(wall: Facade, x: number, text: string) {
  wall.panel({ x, y: 0.32, width: 4.3, height: 0.42 }, { colour: '#1a2048', relief: 0.5, roughness: 0.3, glow: 0.35 })
  wall.lettering(text, x + 0.2, 0.54, '700 24px "Fira Sans"', '#ffffff', 1)
}

function underTerrace(): Object3D[] {
  const width = terrace.end - terrace.start
  const height = terrace.underside
  const wall = new Facade(width, height, { colour: '#6d6a66', roughness: 0.6 }, 88)
  const glazed = (x: number, sections: number) => wall.window({
    x, y: 0.3, width: 4.6, height: 3.0, frame: '#b9bcba', columns: new Array(sections).fill(1 / sections), rows: [0.26, 0.37, 0.37], frameWidth: 0.05,
  })
  glazed(0.7, 4)
  wayfinding(wall, 0.85, '←  Junat      Bussit  ↓      i')
  kioskWindows(wall, 5.9)
  kioskWindows(wall, 11.1)
  glazed(16.3, 3)
  wall.panel({ x: 21.3, y: 0, width: 9.9, height }, { colour: '#141416', roughness: 0.95 })
  wayfinding(wall, 24, '↑  Laiturit  1 – 6     WC')
  glazed(31.4, 4)
  const passageLight = neon('#ffe6bd', 1.6)
  const columns = terraceColumns.map(([from, to]) => beam(from, to, 0, height, 0.5, brushedSteel))
  const downlights = Array.from({ length: 7 }, (_, i) =>
    beam(along(...front, terrace.start + 2.3 + i * 5.13, 1.8), along(...front, terrace.start + 3.5 + i * 5.13, 1.8), height - 0.05, 0.05, 0.14, passageLight))
  return [
    wallSection(terrace.start, terrace.end, 0, height, 0.06, wall.build('paintedMetal', kiosk, { photoStrength: 0.3, dirt: 0.5, seed: 24 })), ...columns, ...downlights,
  ]
}

const brushedSteel = createSolidMaterial('#a59a88', 'paintedMetal', { roughness: 0.28, metalness: 0.75 })
const clapboard = createSolidMaterial('#dadbd8', 'paintedMetal', { roughness: 0.45 })
const boardShadow = createSolidMaterial('#59658c', 'paintedMetal', { roughness: 0.6 })

function terraceEdge(): Object3D[] {
  const { start, end, floor, underside, depth } = terrace
  const boards = 7
  const boardHeight = (floor - underside) / boards
  const parts: Object3D[] = [beam(along(...front, start, depth / 2), along(...front, end, depth / 2), underside, floor - underside, depth - 0.1, boardShadow)]
  for (let board = 0; board < boards; board++) {
    const bottom = underside + board * boardHeight
    const lean = board % 2 ? 0.02 : 0
    parts.push(beam(along(...front, start - 0.04, depth - 0.02 + lean / 2), along(...front, end + 0.04, depth - 0.02 + lean / 2), bottom + 0.028, boardHeight - 0.028, 0.1 + lean, clapboard))
    for (const side of [start, end]) parts.push(beam(along(...front, side, 0), along(...front, side, depth), bottom + 0.028, boardHeight - 0.028, 0.12, clapboard))
  }
  for (let joint = start + 4.1; joint < end; joint += 4.1) {
    parts.push(beam(along(...front, joint, depth + 0.035), along(...front, joint + 0.025, depth + 0.035), underside + 0.03, floor - underside - 0.03, 0.03, boardShadow))
  }
  for (const height of [0.28, 0.62, 0.95]) parts.push(rail(start, end, floor + height, depth - 0.25, 0.045, darkRecess))
  for (let post = start; post <= end; post += 2.6) parts.push(beam(along(...front, post, depth - 0.25), along(...front, post + 0.05, depth - 0.25), floor, 1, 0.05, darkRecess))
  return parts
}

function lightBox(width: number, height: number, paint: (pen: Pen, isGlow: boolean) => void, brightness = 0.7) {
  const face = paintedPanel({ width, height, pixelsPerMetre: 200 }, (surface, glow) => {
    paint(surface, false)
    glow.globalAlpha = brightness
    paint(glow, true)
  }, { roughness: 0.22 })
  const box = new Group()
  const casing = new Mesh(new BoxGeometry(width + 0.06, height + 0.06, 0.24), slateMetal)
  const panel = new Mesh(new PlaneGeometry(width, height), face)
  panel.position.z = 0.125
  box.add(casing, panel)
  return box
}

function centredText(pen: Pen, text: string, x: number, y: number, font: string, colour: string, maxWidth: number) {
  pen.save()
  pen.translate(x, y)
  pen.scale(0.01, 0.01)
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  pen.font = font
  pen.fillStyle = colour
  pen.fillText(text, 0, 0, maxWidth * 100)
  pen.restore()
}

function ellipse(pen: Pen, x: number, y: number, radiusX: number, radiusY: number, colour: string) {
  pen.fillStyle = colour
  pen.beginPath()
  pen.ellipse(x, y, radiusX, radiusY, 0, 0, Math.PI * 2)
  pen.fill()
}

const grillSign = () => lightBox(1.35, 1.55, (pen) => {
  pen.fillStyle = '#e07a16'
  pen.fillRect(0, 0, 1.35, 1.55)
  ellipse(pen, 0.675, 0.775, 0.56, 0.6, '#1c3574')
  ellipse(pen, 0.675, 0.775, 0.48, 0.52, '#e07a16')
  ellipse(pen, 0.675, 0.775, 0.6, 0.24, '#f4d63a')
  centredText(pen, 'Aseman Grilli', 0.675, 0.785, '400 21px "Lilita One"', '#1c3574', 1.1)
})

const kioskSign = () => lightBox(2.7, 1.0, (pen) => {
  pen.fillStyle = '#f0ecd8'
  pen.fillRect(0, 0, 2.7, 1)
  pen.fillStyle = '#1d3f94'
  for (let x = 0.05; x < 2.7; x += 0.2) pen.fillRect(x, 0, 0.1, 1)
  pen.fillStyle = '#f2cf1c'
  pen.fillRect(0.42, 0.16, 1.86, 0.68)
  pen.fillStyle = '#1d3f94'
  pen.fillRect(0.48, 0.22, 0.5, 0.56)
  centredText(pen, 'R', 0.73, 0.52, '400 48px "Archivo Black"', '#f2cf1c', 0.5)
  centredText(pen, 'KIOSKI', 1.62, 0.52, '400 38px "Archivo Black"', '#1d3f94', 1.2)
})

function kaisaSign() {
  const sign = paintedPanel({ width: 2.3, height: 1.3, pixelsPerMetre: 200 }, (surface, glow) => {
    glow.globalAlpha = 0.7
    for (const pen of [surface, glow]) {
      ellipse(pen, 1.15, 0.65, 1.15, 0.65, '#e6d437')
      ellipse(pen, 1.15, 0.65, 1.08, 0.59, '#1d4a2a')
      centredText(pen, 'RAVINTOLA', 1.15, 0.32, '700 17px "Fira Sans"', '#f1e58a', 1.2)
      centredText(pen, 'Kaisa', 1.15, 0.74, '400 66px "Lilita One"', '#f3dd2f', 1.7)
    }
  }, { roughness: 0.22 })
  const oval = new Group()
  const casing = new Mesh(new CylinderGeometry(1, 1, 0.24, 48).rotateX(Math.PI / 2).scale(1.18, 0.68, 1), slateMetal)
  const face = new Mesh(new CylinderGeometry(1, 1, 0.01, 48).rotateX(Math.PI / 2).scale(1.15, 0.65, 1), sign)
  const [positions, uv] = [face.geometry.getAttribute('position'), face.geometry.getAttribute('uv')]
  for (let i = 0; i < positions.count; i++) uv.setXY(i, positions.getX(i) / 2.3 + 0.5, positions.getY(i) / 1.3 + 0.5)
  face.position.z = 0.125
  oval.add(casing, face)
  return oval
}

const ringSign = () => lightBox(1.5, 1.5, (pen) => {
  pen.fillStyle = '#e9ecee'
  pen.fillRect(0, 0, 1.5, 1.5)
  ellipse(pen, 0.75, 0.75, 0.62, 0.62, '#22409c')
  ellipse(pen, 0.75, 0.75, 0.42, 0.42, '#e9ecee')
  pen.fillStyle = '#22409c'
  pen.fillRect(0.06, 0.6, 1.38, 0.3)
  centredText(pen, 'KAHVIO', 0.75, 0.76, '700 25px "Fira Sans"', '#ffffff', 1.2)
}, 0.4)

function terraceSigns(): Object3D[] {
  const { depth, underside } = terrace
  const middle = underside + 0.88
  const letterBlue = neon('#2f62b4', 1.1)
  const colaBall = new Mesh(new SphereGeometry(0.52, 32, 24), neon('#c81a1c', 0.7))
  const wall = (sign: Object3D, metres: number, bottom: number) => mountOnWall(sign, front, metres, bottom, depth + 0.18)
  return [
    wall(grillSign(), 37.3, middle), wall(colaBall, 39.3, middle), wall(kioskSign(), 41.7, middle), wall(kaisaSign(), 45.8, middle),
    mountOnWall(solidLetters('ravintola', 'firaSans', 4.3, 0.12, letterBlue), front, 50.6, middle - 0.42, depth + 0.06),
    mountOnWall(ringSign(), front, 57.2, middle + 0.2, 0.2),
  ]
}

function terraceLife(): Object3D[] {
  const random = seededRandom(19)
  const parasolCloth = new MeshStandardMaterial({ color: '#13803f', roughness: 0.85 })
  const petals = ['#d63a78', '#e8508c', '#c23a3a'].map((color) => new MeshStandardMaterial({ color, roughness: 0.8 }))
  const greenery = new MeshStandardMaterial({ color: '#38602c', roughness: 0.9 })
  const { start, floor, depth } = terrace
  const parasols = [8, 12.4, 19, 23.4, 29, 31.5, 34.6].flatMap((metres) => {
    const cloth = new Mesh(new CylinderGeometry(0.05, 0.27, 1.25, 8, 1), parasolCloth)
    const pole = new Mesh(new CylinderGeometry(0.025, 0.025, 2.4, 8), paleMetal)
    return [mountOnWall(cloth, front, start + metres, floor + 1.75, 1.9), mountOnWall(pole, front, start + metres, floor + 1.2, 1.9)]
  })
  const flowerBoxes = [4.6, 14.6, 21.4, 27.2].flatMap((metres) => {
    const box = mountOnWall(new Mesh(new BoxGeometry(1.7, 0.28, 0.3), slateMetal), front, start + metres, floor + 0.85, depth - 0.1)
    const blooms = Array.from({ length: 46 }, (_, i) => {
      const bloom = new Mesh(new DodecahedronGeometry(0.05 + random() * 0.06), i % 3 ? greenery : petals[i % petals.length])
      return mountOnWall(bloom, front, start + metres + (random() - 0.5) * 1.9, floor + 0.93 + random() * 0.33, depth - 0.1 + (random() - 0.5) * 0.5)
    })
    return [box, ...blooms]
  })
  const banner = lightBox(5.2, 0.62, (pen) => {
    pen.fillStyle = '#efe267'
    pen.fillRect(0, 0, 5.2, 0.62)
    centredText(pen, 'SYÖ TERASSILLA', 1.65, 0.33, '400 36px "Archivo Black"', '#24472a', 2.9)
    centredText(pen, 'ALK. 39 MK', 4.22, 0.33, '400 36px "Archivo Black"', '#d3301f', 1.65)
  }, 0.18)
  return [...parasols, ...flowerBoxes, mountOnWall(banner, front, 39.2, 7.45, 2.9)]
}

function westWing(): Object3D[] {
  const width = frontWidth - terrace.end
  const wall = new Facade(width, roofHeight, { colour: '#cfd2d6', roughness: 0.7 }, 72)
  for (let x = 0; x < width; x += 4.7) wall.groove({ x, y: 0, width: 0.025, height: roofHeight })
  for (let x = 0.5; x < width - 4; x += 4.7) {
    wall.window({ x, y: 1.35, width: 4.0, height: 1.5, frame: whiteFrame, columns: [0.25, 0.25, 0.25, 0.25], rows: [0.24, 0.76], frameWidth: 0.045 })
    wall.window({ x, y: 4.9, width: 4.0, height: 2.7, frame: whiteFrame, columns: [0.25, 0.25, 0.25, 0.25], frameWidth: 0.05 })
    for (const [offset, colour] of [[0.05, '#2f8f97'], [2.32, '#2b57b8'], [2.62, '#2b57b8']] as const) {
      wall.panel({ x: x + offset, y: 4.98, width: colour === '#2f8f97' ? 0.9 : 0.16, height: colour === '#2f8f97' ? 0.8 : 2.5 }, { colour, roughness: 0.15, glow: 0.15 })
    }
  }
  wall.panel({ x: 0, y: roofHeight - 0.45, width, height: 0.45 }, { colour: '#84817d', relief: 0.3, roughness: 0.9 })
  return [wallSection(terrace.end, frontWidth, 0, roofHeight, 0.05, wall.build('paintedMetal', { ...hall, size: [4.7, 4.1, 5], litShare: 0.6 }, { photoStrength: 0.4, dirt: 0.8, seed: 33 }))]
}

function matkakeskusSign(): Object3D[] {
  const letterBlue = neon('#4a74d6', 1.5)
  const arrowBlue = neon('#2147c4', 1.1)
  const arrowLime = neon('#c9c52c', 0.9)
  const letters = mountOnWall(solidLetters('Matkakeskus', 'michroma', 7.4, 0.14, letterBlue), front, 34.2, 9.95, -2.4)
  const upperArrow = solidShape([[-0.95, 0.34], [-0.55, 0.78], [0.35, 0.78], [0.35, 1.05], [1.15, 0.5], [0.35, -0.02], [0.35, 0.3], [-0.2, 0.3], [0.05, 0.52]], 0.12, arrowBlue)
  const lowerArrow = solidShape([[0.95, 0.12], [0.5, -0.34], [-0.4, -0.34], [-0.4, -0.6], [-1.15, -0.08], [-0.4, 0.42], [-0.4, 0.12], [0.2, 0.12]], 0.12, arrowLime)
  const struts = Array.from({ length: 12 }, (_, i) => beam(along(...front, 28.4 + i * 0.86, -2.5), along(...front, 28.45 + i * 0.86, -2.5), 9.3, 0.72, 0.04, slateMetal))
  return [letters, mountOnWall(upperArrow, front, 29, 10.4, -2.4), mountOnWall(lowerArrow, front, 29, 10.4, -2.36), ...struts]
}

function roofscape(): Object3D[] {
  const clerestory = new Facade(16, 1.1, { colour: '#c4c8cb', roughness: 0.5 })
  for (let x = 0.3; x < 15; x += 2.6) clerestory.window({ x, y: 0.28, width: 2.3, height: 0.6, frame: whiteFrame })
  const aerialDish = new Mesh(new SphereGeometry(0.75, 24, 12, 0, Math.PI * 2, 0, 0.9).rotateX(Math.PI / 2), paleMetal)
  aerialDish.material.side = 2
  return [
    prism([along(...front, 24, -2.6), along(...front, 40, -2.6), along(...front, 40, -9), along(...front, 24, -9)], roofHeight, 1.1, paintedConcrete),
    wallSection(24, 40, roofHeight, 1.1, -2.55, clerestory.build('paintedMetal', hall, { seed: 6, photoStrength: 0.4 })),
    beam(along(...front, 23.8, -2.5), along(...front, 40.2, -2.5), roofHeight + 1.1, 0.12, 0.7, paleMetal),
    prism([along(...front, 47.5, -4), along(...front, 54.5, -4), along(...front, 54.5, -10), along(...front, 47.5, -10)], roofHeight, 2.7, paleMetal),
    beam(along(...front, -0.4, 0.3), along(...front, frontWidth + 0.2, 0.3), roofHeight - 0.05, 0.34, 1.1, paleMetal),
    beam(along(...front, -0.4, 0.87), along(...front, frontWidth + 0.2, 0.87), roofHeight + 0.02, 0.1, 0.06, slateMetal),
    mountOnWall(aerialDish, front, 41, 10.1, -1.6),
    ...roofDetails([-24, -73], roofHeight, 92), ...roofDetails([28, -68], roofHeight, 91),
  ]
}

const flagCloth = createSolidMaterial('#1f449e', 'paintedMetal', { roughness: 0.85 })
flagCloth.side = 2

function flagpoles(): Object3D[] {
  return [36.6, 42.2, 48].flatMap((metres, i) => {
    const pole = new Mesh(new CylinderGeometry(0.035, 0.06, 10, 10), paleMetal)
    const cloth = new PlaneGeometry(1.5, 1.0, 16, 8)
    const positions = cloth.getAttribute('position')
    for (let v = 0; v < positions.count; v++) {
      const outward = positions.getX(v) + 0.75
      positions.setXYZ(v, outward * 0.62, positions.getY(v) - outward * 0.62, Math.sin(outward * 5 + i * 2) * 0.13 * outward)
    }
    cloth.computeVertexNormals()
    return [mountOnWall(pole, front, metres, 8.6, terrace.depth - 0.1), mountOnWall(new Mesh(cloth, flagCloth), front, metres, 12.9, terrace.depth - 0.1)]
  })
}

const segmentsOfDigit = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg']
const segmentLines: Record<string, [number, number, number, number]> = {
  a: [0.12, 0, 0.88, 0], b: [1, 0.06, 1, 0.44], c: [1, 0.56, 1, 0.94], d: [0.12, 1, 0.88, 1], e: [0, 0.56, 0, 0.94], f: [0, 0.06, 0, 0.44], g: [0.12, 0.5, 0.88, 0.5],
}

export function createStationClock() {
  const canvas = document.createElement('canvas')
  ;[canvas.width, canvas.height] = [580, 380]
  const pen = canvas.getContext('2d')!
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  const face = new MeshStandardMaterial({ color: '#000', emissive: new Color('#fff'), emissiveMap: texture, emissiveIntensity: 2.4, roughness: 0.3 })
  const clock = new Group()
  const casing = new Mesh(new BoxGeometry(3, 2, 0.4), slateMetal)
  const panel = new Mesh(new PlaneGeometry(2.9, 1.9), face)
  panel.position.z = 0.21
  const leg = new Mesh(new BoxGeometry(0.16, 1.2, 0.16), paleMetal)
  leg.position.y = -1.5
  clock.add(casing, panel, leg)
  mountOnWall(clock, front, 43.6, 10.4, -0.4)
  let shown = ''

  const show = (time: string) => {
    if (time === shown) return
    shown = time
    pen.fillStyle = '#04050f'
    pen.fillRect(0, 0, 580, 380)
    pen.fillStyle = '#77797c'
    pen.fillRect(0, 0, 580, 74)
    pen.fillStyle = '#0b0c12'
    pen.textAlign = 'center'
    pen.font = '400 41px "Archivo Black"'
    pen.fillText('KOUVOLAN SANOMAT', 290, 52, 540)
    pen.lineCap = 'round'
    pen.lineWidth = 17
    let x = 38
    for (const character of time.padStart(5)) {
      if (character === ':') {
        pen.fillStyle = '#ff2436'
        for (const y of [185, 270]) pen.fillRect(x + 2, y, 18, 18)
        x += 48
        continue
      }
      for (const [segment, [x1, y1, x2, y2]] of Object.entries(segmentLines)) {
        pen.strokeStyle = segmentsOfDigit[Number(character)]?.includes(segment) && character !== ' ' ? '#ff2436' : '#1a0710'
        pen.beginPath()
        pen.moveTo(x + 14 + x1 * 66, 122 + y1 * 205)
        pen.lineTo(x + 14 + x2 * 66, 122 + y2 * 205)
        pen.stroke()
      }
      x += 118
    }
    texture.needsUpdate = true
  }
  show('22:48')
  return { clock, show }
}

const officeCorner: MapPoint = [39, -53]
const linkHeight = 7.7

function cornerLink(): Object3D[] {
  const stationCorner = front[0]
  const width = spanLength(officeCorner, stationCorner)
  const wall = new Facade(width, linkHeight, { colour: '#b7bbbf', roughness: 0.45 }, 72)
  const panes = 5
  const pane = (width - 0.3) / panes
  for (let column = 0; column < panes; column++) {
    const x = 0.15 + column * pane
    wall.panel({ x: x + 0.05, y: 0.45, width: pane - 0.1, height: 0.85 }, { colour: signalBlue, relief: -0.25, roughness: 0.04 })
    wall.window({ x, y: 1.35, width: pane, height: 1.5, frame: whiteFrame, frameWidth: 0.045 })
    wall.panel({ x: x + 0.05, y: 2.95, width: pane - 0.1, height: 1.35 }, { colour: signalBlue, relief: -0.25, roughness: 0.04 })
    const isDoor = column === 1 || column === 2
    wall.window({ x, y: 4.6, width: pane, height: 3.05, frame: isDoor ? '#e3e6e8' : whiteFrame, rows: isDoor ? [0.24, 0.76] : [0.35, 0.65], frameWidth: isDoor ? 0.09 : 0.045 })
  }
  wall.panel({ x: 0, y: 4.32, width, height: 0.26 }, { colour: '#8d9195', relief: 0.5, roughness: 0.4 })
  const material = wall.build('paintedMetal', { ...hall, size: [width, 3.85, 7] }, { photoStrength: 0.35, dirt: 0.6, seed: 52 })
  const mullions = Array.from({ length: panes + 1 }, (_, i) => {
    const at = 0.15 + i * pane
    return beam(along(officeCorner, stationCorner, at - 0.035, 0.09), along(officeCorner, stationCorner, at + 0.035, 0.09), 0, linkHeight, 0.16, paleMetal)
  })
  return [
    prism([[39.05, -52.9], [60, -52.9], [79, -50], [82, -73], [71, -74], [39, -75.5]], 0, linkHeight, paintedConcrete),
    wallPanel(along(officeCorner, stationCorner, 0, 0.05), along(officeCorner, stationCorner, width, 0.05), 0, linkHeight, material),
    beam(along(officeCorner, stationCorner, 0, 0.25), along(officeCorner, stationCorner, width, 0.25), linkHeight - 0.05, 0.3, 0.9, paleMetal),
    ...mullions, ...roofDetails([58, -63], linkHeight, 95),
  ]
}

function taxiRank(): Object3D[] {
  const lit = neon('#ffcf2a', 2.2)
  const roofSigns = taxis.map(({ at, heading }) => {
    const sign = new Mesh(new BoxGeometry(0.16, 0.13, 0.42), lit)
    sign.position.copy(toWorld([at[0] - Math.cos(heading) * 0.35, at[1] - Math.sin(heading) * 0.35], 1.42))
    sign.rotation.y = heading
    return sign
  })
  const post = new Mesh(new CylinderGeometry(0.035, 0.035, 3, 10), paleMetal)
  post.position.copy(toWorld(taxiPost, 1.5))
  const bands = [0.5, 0.95, 1.4].map((height) => {
    const band = new Mesh(new CylinderGeometry(0.039, 0.039, 0.22, 10), bandBlue)
    band.position.copy(toWorld(taxiPost, height))
    return band
  })
  const board = paintedPanel({ width: 0.6, height: 0.95, pixelsPerMetre: 220 }, (surface, glow) => {
    glow.globalAlpha = 0.2
    for (const pen of [surface, glow]) {
      pen.fillStyle = '#f5c21a'
      pen.fillRect(0, 0, 0.6, 0.95)
      centredText(pen, 'TAKSI', 0.3, 0.14, '400 15px "Archivo Black"', '#16130a', 0.54)
      ellipse(pen, 0.3, 0.53, 0.24, 0.24, '#c4241c')
      ellipse(pen, 0.3, 0.53, 0.185, 0.185, '#1f4bb0')
      pen.save()
      pen.translate(0.3, 0.53)
      pen.rotate(Math.PI / 4)
      pen.fillStyle = '#c4241c'
      pen.fillRect(-0.2, -0.025, 0.4, 0.05)
      pen.restore()
    }
  })
  const [near, far]: MapPoint[] = [[taxiPost[0] - 0.06, taxiPost[1] + 0.3], [taxiPost[0] - 0.06, taxiPost[1] - 0.3]]
  return [...roofSigns, post, ...bands, beam(along(near, far, 0, -0.012), along(near, far, 0.6, -0.012), 2.02, 0.95, 0.015, slateMetal), wallPanel(near, far, 2.02, 0.95, board)]
}

const bandBlue = new MeshStandardMaterial({ color: '#2450a8', roughness: 0.5 })

export function createStation() {
  const station = new Group()
  addAll(station,
    prism([front[1], [38.8, -59.05], [39, -75], [-34, -79]], 0, roofHeight, paintedConcrete),
    ...waitingHall(), terraceWindows(), ...underTerrace(), ...terraceEdge(), ...terraceSigns(), ...terraceLife(), ...westWing(),
    ...cornerLink(), ...taxiRank(), ...matkakeskusSign(), ...roofscape(), ...flagpoles(),
    rail(0, terrace.start, 0, 0.14, 0.3, rawConcrete))
  return station
}
