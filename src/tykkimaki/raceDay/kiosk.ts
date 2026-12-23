import type { Object3D } from 'three'
import { paintedPanel } from '../../kouvola/facade'
import { along, spanLength } from '../../kouvola/map'
import { seededRandom } from '../../seededRandom'
import type { Land } from '../land'
import { aluminium, ball, block, chrome, lathe, mesh, paint, placeOn, plastic, roadWheel, rod, rubber, sheet, tube, warmBulb, workLight, write } from './parts'
import { kioskDepth, type Kiosk } from './plan'

const floor = 0.42
const top = 2.72

function awningCloth(colour: string, width: number) {
  const stripes = Math.round(width / 0.3)
  const material = paintedPanel({ width: stripes, height: 4, pixelsPerMetre: 24 }, (wall, glow) => {
    glow.globalAlpha = 0.05
    for (const pen of [wall, glow]) for (let i = 0; i < stripes; i++) {
      pen.fillStyle = i % 2 ? '#d9d4c6' : colour
      pen.fillRect(i, 0, 1, 4)
    }
  })
  return { material: Object.assign(material, { side: 2 as const }), stripes }
}

function awning({ paint: colour }: Kiosk, width: number): Object3D[] {
  const { material, stripes } = awningCloth(colour, width)
  const [reach, drop, fringe] = [1.35, 0.42, 0.24]
  const cover = sheet(stripes * 2, 6, (u, v) => [(u - 0.5) * width, top + 0.02 - drop * (1 - v) - 0.05 * Math.sin(v * Math.PI), kioskDepth / 2 + reach * (1 - v)])
  const scallops = sheet(stripes * 8, 2, (u, v) => [(u - 0.5) * width, top + 0.02 - drop - (1 - v) * (0.08 + (fringe - 0.08) * Math.abs(Math.sin(u * stripes * Math.PI)) ** 0.6), kioskDepth / 2 + reach + 0.004])
  const edge = kioskDepth / 2 + reach
  const bulbs = Array.from({ length: stripes }, (_, i) => ball([(i / (stripes - 1) - 0.5) * (width - 0.1), top - drop - 0.3 - 0.05 * Math.sin((i / (stripes - 1)) * Math.PI * 3) ** 2, edge - 0.08], 0.042, warmBulb))
  const wire = tube(bulbs.map(({ position: { x, y, z } }) => [x, y + 0.05, z]), 0.007, rubber, 40, 4)
  return [mesh(cover, material), mesh(scallops, material), ...bulbs, wire, ...[-1, 1].map((side) => rod([(side * width) / 2 - side * 0.05, 1.5, kioskDepth / 2], [(side * width) / 2 - side * 0.05, top - drop, edge], 0.016, aluminium))]
}

const signboard = ({ menu, paint: colour }: Kiosk, width: number) => paintedPanel({ width, height: 0.86, pixelsPerMetre: 130 }, (wall, glow) => {
  for (const pen of [wall, glow]) {
    pen.globalAlpha = pen === glow ? 0.16 : 1
    pen.fillStyle = colour
    pen.fillRect(0, 0, width, 0.86)
    pen.strokeStyle = '#f0e6cc'
    pen.lineWidth = 0.03
    pen.strokeRect(0.07, 0.07, width - 0.14, 0.72)
    pen.globalAlpha = pen === glow ? 0.7 : 1
    pen.fillStyle = '#fbf3dc'
    write(pen, menu, { x: width / 2, y: 0.43, size: 0.6, width: width * 0.84, font: '"Kaushan Script"' })
  }
})

const priceBoard = ({ prices }: Kiosk) => paintedPanel({ width: 0.9, height: 0.9, pixelsPerMetre: 220 }, (wall, glow) => {
  glow.globalAlpha = 0.3
  for (const pen of [wall, glow]) {
    pen.fillStyle = '#1c211e'
    pen.fillRect(0, 0, 0.9, 0.9)
    pen.fillStyle = '#f0ead8'
    prices.forEach((line, i) => write(pen, line, { x: 0.45, y: 0.17 + i * 0.19, size: 0.12, width: 0.8, font: '"Fira Sans"', style: '700' }))
  }
})

function goods({ sells }: Kiosk, width: number): Object3D[] {
  const random = seededRandom(sells.length * 17)
  const [counter, z] = [floor + 0.86, kioskDepth / 2 - 0.12]
  const spots = Array.from({ length: Math.floor((width - 0.8) / 0.22) }, (_, i) => -width / 2 + 0.45 + i * 0.22)
  if (sells === 'liquorice') return spots.flatMap((x, i) => {
    const colour = plastic(['#c3213c', '#17161a', '#5fae2e', '#e27a1f', '#d65a94', '#7a4424'][i % 6])
    return [block([0.2, 0.1, 0.42], [x, counter + 0.05, z], plastic('#c9c4b6'), 0.02), ...Array.from({ length: 7 }, (_, strand) => rod([x - 0.075 + strand * 0.025, counter + 0.11 + random() * 0.03, z - 0.2], [x - 0.075 + strand * 0.025, counter + 0.11 + random() * 0.03, z + 0.24], 0.012, colour, 5))]
  })
  const bottles = [['#c3281f', 0], ['#e3b21c', 0.1], ['#c3281f', 0.6], ['#e3b21c', 0.7]].map(([colour, shift]) => lathe([[0, 0], [0.034, 0], [0.036, 0.13], [0.012, 0.18], [0.006, 0.22]], plastic(`${colour}`), [-width / 2 + 0.5 + Number(shift), counter, z + 0.05], 10))
  const pans = [0.35, 0.95].map((x) => lathe([[0, 0], [0.22, 0], [0.24, 0.045], [0.225, 0.045], [0.21, 0.015], [0, 0.015]], plastic('#1d1d20'), [x, counter, z - 0.12], 20))
  const servings = sells === 'pancakes'
    ? [0.35, 0.95].map((x) => lathe([[0, 0], [0.19, 0], [0.19, 0.012], [0, 0.02]], plastic('#c98d3c'), [x, counter + 0.018, z - 0.12], 18))
    : [0.35, 0.95].flatMap((x) => Array.from({ length: 5 }, (_, i) => rod([x - 0.14, counter + 0.045, z - 0.24 + i * 0.055], [x + 0.14, counter + 0.045, z - 0.24 + i * 0.055], 0.021, plastic('#8a3a1c'), 8)))
  return [...bottles, ...pans, ...servings, block([0.2, 0.2, 0.14], [0, counter + 0.1, z], chrome)]
}

function interior(kiosk: Kiosk, width: number): Object3D[] {
  const random = seededRandom(kiosk.menu.length * 31)
  const back = -kioskDepth / 2 + 0.2
  const jars = [1.45, 1.85].flatMap((y) => Array.from({ length: Math.floor((width - 1.6) / 0.19) }, (_, i) => {
    const height = 0.14 + random() * 0.12
    return lathe([[0, 0], [0.07, 0], [0.07, height], [0.045, height + 0.03], [0, height + 0.035]], plastic(['#c3412d', '#e2b13a', '#5b8f3e', '#d9d2c0', '#3d6fa8', '#a85a8c'][Math.floor(random() * 6)]), [-width / 2 + 1.3 + i * 0.19, floor + y - 0.42, back + 0.04], 10)
  }))
  return [...[1.42, 1.82].map((y) => block([width - 1.3, 0.03, 0.26], [0.5, floor + y - 0.42, back + 0.04], plastic('#8a6f4c'))), ...jars, mesh(sheet(1, 1, (u, v) => [u * 0.9, v * 0.9, 0]), priceBoard(kiosk), [-width / 2 + 0.2, floor + 1.02, back - 0.04]), ...[-0.25, 0.25].map((share) => block([width * 0.36, 0.04, 0.1], [share * width, top - 0.12, 0.1], workLight))]
}

function trailer({ paint: colour }: Kiosk, width: number): Object3D[] {
  const [shell, inside, half] = [paint('#a39d8e'), plastic('#8d8674'), kioskDepth / 2]
  const wallHeight = top - floor
  const ends = [-1, 1].map((side) => block([0.07, wallHeight, kioskDepth], [side * (width / 2 - 0.035), floor + wallHeight / 2, 0], shell, 0.03))
  return [
    ...ends, block([width, wallHeight, 0.07], [0, floor + wallHeight / 2, -half + 0.035], shell, 0.03), block([width - 0.1, wallHeight - 0.1, 0.02], [0, floor + wallHeight / 2, -half + 0.085], inside), block([width, 0.8, 0.07], [0, floor + 0.4, half - 0.035], shell, 0.03), block([width + 0.1, 0.1, kioskDepth + 0.14], [0, top + 0.03, 0], shell, 0.05),
    block([width - 0.1, 0.1, kioskDepth - 0.1], [0, floor, 0], plastic('#3a3732')), block([width - 0.3, 0.05, 0.5], [0, floor + 0.835, half + 0.02], aluminium), block([width + 0.01, 0.16, 0.02], [0, floor + 0.12, half + 0.006], paint(colour), 0.005), block([width + 0.01, 0.05, 0.02], [0, floor + 0.3, half + 0.006], paint(colour), 0.005),
    ...[-1, 1].flatMap((side) => [...roadWheel([0, 0.3, side * (half - 0.12)], 0.3, 0.18), block([0.86, 0.06, 0.26], [0, 0.66, side * (half - 0.08)], plastic('#202124'))]), rod([width / 2, 0.44, -0.4], [width / 2 + 1.1, 0.44, 0], 0.035, aluminium), rod([width / 2, 0.44, 0.4], [width / 2 + 1.1, 0.44, 0], 0.035, aluminium), rod([width / 2 + 1, 0, 0], [width / 2 + 1, 0.55, 0], 0.03, aluminium),
    ...[-1, 1].flatMap((side) => [-1, 1].map((end) => rod([side * (width / 2 - 0.2), 0, end * (half - 0.2)], [side * (width / 2 - 0.2), floor, end * (half - 0.2)], 0.025, aluminium))),
  ]
}

export function createKiosk(land: Land, kiosk: Kiosk) {
  const [left, right] = kiosk.counter
  const width = spanLength(left, right)
  const sign = mesh(sheet(1, 1, (u, v) => [(u - 0.5) * (width - 0.3), v * 0.86, 0]), signboard(kiosk, width - 0.3), [0, top + 0.1, kioskDepth / 2 - 0.05])
  const signBack = block([width - 0.24, 0.92, 0.06], [0, top + 0.53, kioskDepth / 2 - 0.09], plastic('#3a3732'))
  return placeOn(land, along(left, right, width / 2, -kioskDepth / 2), Math.atan2(right[1] - left[1], right[0] - left[0]), [...trailer(kiosk, width), ...awning(kiosk, width), ...interior(kiosk, width), ...goods(kiosk, width), sign, signBack])
}
