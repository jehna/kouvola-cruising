import { Shape, ShapeGeometry, Vector2, type Material, type Object3D } from 'three'
import { neon, paintedPanel } from '../../kouvola/facade'
import { spanLength, type Wall } from '../../kouvola/map'
import type { Land } from '../land'
import { sponsorPanel, type Slogan } from '../raceway'
import { aluminium, block, chrome, glass, headlamp, memoized, mesh, paint, parkOn, plastic, roadWheel, rod, sheet, slab, tailLamp, write, type Point } from './parts'
import type { Team, Van } from './plan'

const trim = plastic('#1a1b1e')
const seam = plastic('#3b3c3f')
const blueLight = neon('#3f7dff', 7)
const polygon = (points: [number, number][]) => new ShapeGeometry(new Shape(points.map(([x, y]) => new Vector2(x, y))))
const bothSides = (parts: (side: 1 | -1) => Object3D[]) => ([1, -1] as const).flatMap(parts)

const vanWidth = 1.96
const vanAxles = [1.05, 4.32]

function vanOutline() {
  const outline = new Shape()
  outline.moveTo(0.02, 0.36)
  for (const axle of vanAxles) outline.lineTo(axle - 0.43, 0.36).absarc(axle, 0.36, 0.43, Math.PI, 0, true)
  return outline.lineTo(5.3, 0.36).quadraticCurveTo(5.42, 0.4, 5.41, 0.62).quadraticCurveTo(5.4, 0.98, 5.22, 1.08).quadraticCurveTo(4.9, 1.2, 4.62, 1.3).lineTo(3.92, 2.08).quadraticCurveTo(3.74, 2.28, 3.4, 2.32)
    .quadraticCurveTo(1.8, 2.38, 0.2, 2.33).quadraticCurveTo(0.03, 2.31, 0.02, 2.1).lineTo(0.02, 0.36)
}

const vanLivery = memoized((team: Team) => sidePrint(3.1, 0.62, (pen) => {
  pen.fillStyle = team.accent
  pen.beginPath()
  for (const [x, y] of [[0, 0.62], [0, 0.44], [3.1, 0.3], [3.1, 0.42], [1.2, 0.62]]) pen.lineTo(x, y)
  pen.fill()
  pen.fillStyle = team.canopy === '#c9c5ba' ? '#23252b' : team.canopy
  write(pen, team.name, { x: 1.55, y: 0.2, size: 0.32, width: 2.9, font: '"Kaushan Script"' })
}))

function sidePrint(width: number, height: number, print: (pen: CanvasRenderingContext2D) => void) {
  const material = paintedPanel({ width, height, pixelsPerMetre: 150 }, print, { roughness: 0.4 })
  return Object.assign(material, { transparent: true, emissiveIntensity: 0, depthWrite: false })
}

const onSide = (material: Material, side: 1 | -1, [x, y]: [number, number], [width, height]: [number, number], z: number) => mesh(sheet(1, 1, (u, v) => [x + (side === 1 ? u : 1 - u) * width, y + v * height, 0]), material, [0, 0, side * z])

function ambulanceMarkings(side: 1 | -1) {
  const checks = sidePrint(5, 0.34, (pen) => {
    for (let i = 0; i < 20; i++) for (const row of [0, 1]) {
      pen.fillStyle = (i + row) % 2 ? '#d5df24' : '#c4302a'
      pen.fillRect(i * 0.25, row * 0.17, 0.25, 0.17)
    }
  })
  const name = sidePrint(2.2, 0.4, (pen) => {
    pen.fillStyle = '#b5211f'
    write(pen, 'AMBULANSSI', { x: 1.1, y: 0.2, size: 0.32, width: 2.1 })
  })
  return [onSide(checks, side, [0.1, 0.86], [4.7, 0.3], vanWidth / 2 + 0.008), onSide(name, side, [0.5, 1.5], [2.2, 0.4], vanWidth / 2 + 0.008)]
}

export function createVan(land: Land, { tail, nose, paint: colour, isAmbulance = false }: Van, team?: Team) {
  const half = vanWidth / 2
  const cabGlass = polygon([[3.12, 1.34], [4.36, 1.34], [3.86, 1.98], [3.72, 2.06], [3.12, 2.08]])
  const windscreen = sheet(8, 4, (u, v) => [4.63 - v * 0.7 + 0.05 * Math.sin(u * Math.PI), 1.31 + v * 0.76, (0.5 - u) * (1.72 - v * 0.14)])
  const sides = bothSides((side) => [
    mesh(cabGlass, glass, [0, 0, side * (half + 0.004)]), ...[1.72, 3.0, 4.42].map((x) => block([0.012, 1.45 - (x > 4 ? 0.7 : 0), 0.006], [x, x > 4 ? 0.98 : 1.3, side * half], seam, 0.001)), block([1.28, 0.012, 0.006], [2.36, 2.04, side * half], seam, 0.001),
    ...[2.86, 3.2].map((x) => block([0.16, 0.035, 0.03], [x, 1.12, side * (half + 0.012)], trim)), block([2.72, 0.09, 0.03], [2.68, 0.55, side * (half + 0.004)], trim), block([0.1, 0.26, 0.2], [4.2, 1.46, side * (half + 0.13)], trim, 0.04), rod([4.24, 1.36, side * half], [4.2, 1.38, side * (half + 0.1)], 0.02, trim),
    block([0.14, 0.2, 0.34], [5.36, 0.86, side * 0.72], headlamp, 0.05), block([0.06, 0.08, 0.14], [5.4, 0.7, side * 0.78], plastic('#d9801c')), block([0.05, 0.46, 0.14], [0.02, 1.2, side * 0.86], tailLamp), block([0.03, 0.62, 0.68], [0.02, 1.68, side * 0.42], glass, 0.02),
    ...vanAxles.flatMap((axle) => roadWheel([axle, 0.34, side * (half - 0.15)], 0.34, 0.22)), ...(isAmbulance ? ambulanceMarkings(side) : []), ...(team ? [onSide(vanLivery(team), side, [0.25, 1.36], [2.72, 0.58], half + 0.008)] : []),
  ])
  const nosePiece = [block([0.1, 0.15, 1.0], [5.37, 0.86, 0], trim), ...[0.82, 0.88].map((y) => block([0.02, 0.018, 0.94], [5.425, y, 0], chrome, 0.004)), block([0.2, 0.24, 1.9], [5.32, 0.48, 0], trim, 0.07), block([0.16, 0.2, 1.88], [0, 0.46, 0], trim, 0.06), block([0.02, 0.1, 0.44], [5.43, 0.5, 0], plastic('#cfccc2'))]
  const beacons = isAmbulance ? [block([0.24, 0.1, 1.5], [3.35, 2.39, 0], blueLight, 0.04), block([0.12, 0.09, 0.9], [0.2, 2.38, 0], blueLight, 0.03)] : [...[-0.7, 0.7].map((z) => rod([0.5, 2.44, z], [3.0, 2.46, z], 0.022, aluminium)), ...[0.6, 1.4, 2.2, 2.9].map((x) => rod([x, 2.45, -0.72], [x, 2.45, 0.72], 0.018, aluminium))]
  const body = [slab(vanOutline(), vanWidth, 0.07, paint(colour)), block([4.9, 0.3, 1.4], [2.7, 0.5, 0], trim), mesh(windscreen, glass)]
  return parkOn(land, [tail, nose], [...body, ...sides, ...nosePiece, ...beacons])
}

const truckWidth = 2.42
const cabHeight = 2.85

function truckCab(at: number, colour: string, highlight: string): Object3D[] {
  const outline = new Shape()
  outline.moveTo(0, 0.55).lineTo(0.42, 0.55).absarc(0.98, 0.52, 0.56, Math.PI, 0, true).lineTo(1.98, 0.42).quadraticCurveTo(2.14, 0.46, 2.14, 0.75).lineTo(2.1, 1.5).lineTo(1.86, cabHeight - 0.18).quadraticCurveTo(1.8, cabHeight, 1.55, cabHeight).lineTo(0.12, cabHeight).quadraticCurveTo(0, cabHeight, 0, cabHeight - 0.15)
  const half = truckWidth / 2
  const shell = slab(outline, truckWidth, 0.09, paint(colour))
  const windscreen = sheet(8, 4, (u, v) => [2.125 - v * 0.215 + 0.03 * Math.sin(u * Math.PI), 1.55 + v * 0.95, (0.5 - u) * 2.16])
  const window = polygon([[0.55, 1.6], [1.86, 1.6], [1.7, 2.42], [0.55, 2.42]])
  const parts = [
    shell, mesh(windscreen, glass), block([0.2, 0.34, truckWidth], [2.04, 0.56, 0], plastic(highlight), 0.07), block([0.05, 0.42, 1.5], [2.13, 1.12, 0], trim), ...[1.0, 1.12, 1.24].map((y) => block([0.02, 0.025, 1.4], [2.165, y, 0], chrome, 0.006)), block([0.28, 0.06, 2.2], [2.0, 2.68, 0], trim, 0.02),
    ...bothSides((side) => [
      mesh(window, glass, [0, 0, side * (half + 0.004)]), block([0.012, 1.8, 0.006], [0.48, 1.55, side * half], seam, 0.001), block([0.2, 0.04, 0.03], [0.66, 1.42, side * (half + 0.012)], trim), block([0.1, 0.46, 0.2], [2.02, 2.1, side * (half + 0.22)], trim, 0.04), rod([1.9, 2.4, side * half], [2.02, 2.32, side * (half + 0.2)], 0.018, trim),
      block([0.08, 0.2, 0.4], [2.12, 0.64, side * 0.86], headlamp, 0.05), block([0.3, 0.05, 0.24], [1.7, 0.36, side * (half - 0.1)], aluminium), ...roadWheel([0.98, 0.5, side * (half - 0.19)], 0.5, 0.32),
    ]),
  ]
  parts.forEach((part) => part.position.setX(part.position.x + at))
  return parts
}

function chassis(length: number): Object3D[] {
  const half = truckWidth / 2
  return [block([length + 0.6, 0.24, 1], [length / 2 + 0.2, 0.72, 0], trim), ...bothSides((side) => [...roadWheel([1.35, 0.5, side * (half - 0.2)], 0.5, 0.34), block([1.2, 0.05, 0.42], [1.35, 1.03, side * (half - 0.22)], trim), block([length - 3, 0.42, 0.05], [length / 2 + 1, 0.66, side * (half - 0.05)], aluminium), block([0.06, 0.14, 0.42], [0, 0.72, side * 0.9], tailLamp)])]
}

export function createTransporter(land: Land, [tail, nose]: Wall, { text, ink, ground }: Slogan) {
  const length = spanLength(tail, nose)
  const half = truckWidth / 2
  const shell = paint('#a5a49e')
  const print = sponsorPanel({ text, ink, ground }, length - 0.5, 1.5)
  const box = [
    block([length, 2.5, truckWidth], [length / 2, 2.24, 0], shell, 0.06), ...[1.02, 3.46].flatMap((y) => bothSides((side) => [block([length, 0.08, 0.04], [length / 2, y, side * half], aluminium)])), ...bothSides((side) => [onSide(print, side, [0.25, 1.5], [length - 0.5, 1.5], half + 0.012)]),
    ...bothSides((side) => [block([0.03, 2.3, 1.12], [-0.01, 2.22, side * 0.58], shell, 0.01), rod([-0.04, 1.2, side * 0.12], [-0.04, 3.3, side * 0.12], 0.016, chrome)]),
  ]
  return parkOn(land, [tail, nose], [...chassis(length), ...box, ...truckCab(length + 0.12, '#a5a49e', ground)])
}

const reflective = plastic('#d5df24')

export function createFireEngine(land: Land, [tail, nose]: Wall) {
  const length = spanLength(tail, nose)
  const half = truckWidth / 2
  const red = paint('#a8191d')
  const name = sidePrint(2.6, 0.4, (pen) => {
    pen.fillStyle = '#f1efe8'
    write(pen, 'PELASTUSLAITOS', { x: 1.3, y: 0.2, size: 0.3, width: 2.5 })
  })
  const lockers = 4
  const pitch = (length - 0.3) / lockers
  const sides = bothSides((side) => [
    ...Array.from({ length: lockers }, (_, i) => i).filter((i) => i !== 0).flatMap((i) => [block([pitch - 0.14, 1.2, 0.03], [0.15 + pitch * (i + 0.5), 1.72, side * half], aluminium, 0.01), ...Array.from({ length: 9 }, (_, slat) => block([pitch - 0.16, 0.012, 0.012], [0.15 + pitch * (i + 0.5), 1.2 + slat * 0.13, side * (half + 0.018)], seam, 0.002))]),
    block([length, 0.13, 0.03], [length / 2, 1.0, side * half], reflective), onSide(name, side, [length / 2 - 1.3, 2.38], [2.6, 0.4], half + 0.012),
  ])
  const ladder = [...[-0.24, 0.24].map((z) => rod([0.1, 2.95, z], [length + 1.2, 3.12, z], 0.035, aluminium)), ...Array.from({ length: 16 }, (_, i): Object3D => {
    const x = 0.3 + (i * (length + 0.7)) / 16
    const y = 2.95 + (0.17 * x) / (length + 1.1)
    return rod([x, y, -0.24], [x, y, 0.24], 0.018, aluminium)
  })]
  const beacons = [block([0.3, 0.13, 1.7], [length + 1.3, cabHeight + 0.08, 0], blueLight, 0.05), ...bothSides((side) => [block([0.14, 0.14, 0.14], [0.15, 2.92, side * 1], blueLight, 0.05)])]
  const reel: Point = [0.72, 1.6, 0]
  return parkOn(land, [tail, nose], [...chassis(length), block([length, 1.95, truckWidth], [length / 2, 1.88, 0], red, 0.07), ...sides, ...ladder, ...beacons, block([0.9, 0.7, truckWidth + 0.02], reel, trim, 0.05), ...truckCab(length + 0.12, '#a8191d', '#d8d5cb')])
}
