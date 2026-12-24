import {
  asemakatu, columbiaFootprint, figureEight, hallituskatu, kerbIslands, kouvolankatu, lampPosts, lowerParkingRow, manholes, mapBounds, parkingLane,
  stationParking, startLine, stationStreet, upperParkingRow, valtakuja, westStreet, type MapPoint,
} from './map'
import { sceneDetail } from '../atmosphere/sceneDetail'
import { seededRandom } from '../seededRandom'

type Pen = CanvasRenderingContext2D

const metresWide = mapBounds.east - mapBounds.west
const metresTall = mapBounds.north - mapBounds.south

function mapCanvas(pixelsPerMetre: number) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(metresWide * pixelsPerMetre)
  canvas.height = Math.round(metresTall * pixelsPerMetre)
  const pen = canvas.getContext('2d')!
  pen.setTransform(pixelsPerMetre, 0, 0, -pixelsPerMetre, -mapBounds.west * pixelsPerMetre, mapBounds.north * pixelsPerMetre)
  return { canvas, pen }
}

function trace(pen: Pen, points: readonly MapPoint[]) {
  pen.beginPath()
  points.forEach(([east, north]) => pen.lineTo(east, north))
}

function fillArea(pen: Pen, points: MapPoint[], colour: string) {
  trace(pen, points)
  pen.fillStyle = colour
  pen.fill()
}

function strokePath(pen: Pen, points: readonly MapPoint[], width: number, colour: string, dash: number[] = []) {
  trace(pen, points)
  pen.setLineDash(dash)
  pen.lineWidth = width
  pen.strokeStyle = colour
  pen.stroke()
  pen.setLineDash([])
}

const shiftedNorth = (points: readonly MapPoint[], metres: number): MapPoint[] => points.map(([e, n]) => [e + metres * 0.11, n - metres])

const roadPaint = 'rgba(226,224,212,0.86)'

const grassGreen = '#4b6330'
const pathGrey = '#77736f'

function paintSurfaces(pen: Pen) {
  pen.lineJoin = 'round'
  pen.fillStyle = grassGreen
  pen.fillRect(mapBounds.west, mapBounds.south, metresWide, metresTall)
  fillArea(pen, [[-141, -18], [-136, -10], [-85, -4], [140, 24], [140, -112], [-60, -112], [-60, -84], [-138, -80], [-140, -50]], '#67635f')
  fillArea(pen, [[-140, -44], [-222, -50], [-219, -84], [-138, -78]], '#5f5c5a')
  strokePath(pen, shiftedNorth(hallituskatu.slice(0, 4), -11.4), 3.7, pathGrey)
  fillArea(pen, [[-127.2, -3.4], [-119.8, -2.4], [-120.2, 9], [-126.8, 9]], '#6a6663')
  fillArea(pen, [[-127.4, 8.6], [-116.4, 9.6], [-118, 40], [-130.4, 40], [-130.4, 15]], '#6a6663')
  fillArea(pen, [[-90, 7], [-20, 14], [-20, 20], [-92, 14]], '#807b76')
  fillArea(pen, [[-28, 14], [2, 17], [-4, 78], [-12, 132], [-46, 132], [-38, 72], [-24, 52]], '#7f7a75')
  fillArea(pen, [[10, 18], [64, 25], [64, 46], [2, 47]], '#6b6764')
  fillArea(pen, [[64, 25], [112, 31], [112, 46], [64, 46]], '#726d68')
  strokePath(pen, shiftedNorth(hallituskatu.slice(5), -10.2), 6.4, grassGreen)
  fillArea(pen, [[2, 16], [17, 17.6], [17, 22], [31, 27], [31, 44], [2, 46], [-4, 60], [-2, 40]], '#75706b')
  fillArea(pen, [[28, 19.6], [52, 22], [52, 26.4], [28, 24.4]], '#75706b')
  for (const lawn of [
    [[0.2, 16.6], [5.9, 21.6], [4.6, 24.4], [-0.6, 42], [-2, 42]], [[7.4, 33.4], [12.6, 33.6], [13.2, 39.4], [8, 41]],
    [[9.8, 27], [16.4, 26.6], [17, 29.4], [11, 30.4]], [[-34, 80], [-22.2, 81], [-26, 113], [-35, 112]],
  ] as MapPoint[][]) fillArea(pen, lawn, grassGreen)
  strokePath(pen, shiftedNorth(hallituskatu.slice(5), 9.4), 5.4, '#7d7873')
  strokePath(pen, kouvolankatu, 13, '#5e5b59')
  strokePath(pen, valtakuja, 9, '#5e5b59')
  strokePath(pen, asemakatu, 12, '#5c5957')
  strokePath(pen, stationStreet, 13, '#5b5857')
  strokePath(pen, westStreet, 9, '#605c5a')
  strokePath(pen, parkingLane, 7, '#5f5b59')
  strokePath(pen, hallituskatu, 13.4, '#5d5856')
}

function paintPaving(pen: Pen, outline: MapPoint[]) {
  const random = seededRandom(61)
  const [slabLength, slabWidth] = [0.62, 0.42]
  pen.save()
  trace(pen, outline)
  pen.clip()
  pen.translate(6, -21)
  pen.rotate(0.11)
  pen.fillStyle = '#6d645c'
  pen.fillRect(-4, -4, 44, 34)
  for (let row = 0; row < 70; row++) {
    for (let column = -1; column < 62; column++) {
      const tone = 122 + random() * 26
      pen.fillStyle = `rgb(${tone},${tone * 0.93},${tone * 0.86})`
      pen.fillRect((column + (row % 2) / 2) * slabLength, row * slabWidth, slabLength - 0.035, slabWidth - 0.035)
    }
  }
  pen.restore()
}

function paintKerbIslands(pen: Pen) {
  kerbIslands.forEach((island) => fillArea(pen, island, '#77726c'))
  paintPaving(pen, kerbIslands[2])
  fillArea(pen, [[9.4, -5.3], [16, -8.3], [31, -9.2], [34.2, -14], [36.4, -19.6], [39.6, -19.6], [39.6, -4.6], [28, -3.9], [10, -5.2]], grassGreen)
}

function paintAsphaltWear(pen: Pen) {
  const random = seededRandom(4)
  for (let i = 0; i < 90; i++) {
    pen.save()
    pen.translate(-140 + random() * 180, -58 + random() * 66)
    pen.rotate(0.11 + (random() < 0.3 ? Math.PI / 2 : 0))
    pen.fillStyle = random() < 0.6 ? `rgba(38,36,38,${0.1 + random() * 0.22})` : `rgba(160,150,140,${random() * 0.13})`
    pen.fillRect(0, 0, 2 + random() * 14, 0.6 + random() * 2.6)
    pen.restore()
  }
  for (let i = 0; i < 110; i++) {
    let [east, north] = [-140 + random() * 180, -58 + random() * 64]
    let direction = random() * Math.PI * 2
    const crack: MapPoint[] = []
    for (let step = 0; step < 14; step++) {
      direction += (random() - 0.5) * 1.1
      east += Math.cos(direction) * 0.5
      north += Math.sin(direction) * 0.5
      crack.push([east, north])
    }
    strokePath(pen, crack, 0.045, 'rgba(22,21,24,0.6)')
  }
}

function paintCrossing(pen: Pen, from: MapPoint, to: MapPoint, stripeLength: number) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1])
  pen.save()
  pen.translate(from[0], from[1])
  pen.rotate(Math.atan2(to[1] - from[1], to[0] - from[0]))
  pen.fillStyle = roadPaint
  for (let along = 0.3; along < length; along += 1.05) pen.fillRect(along, -stripeLength / 2, 0.52, stripeLength)
  pen.restore()
}

function paintArrow(pen: Pen, at: MapPoint, heading: number) {
  pen.save()
  pen.translate(at[0], at[1])
  pen.rotate(heading)
  fillArea(pen, [[-2.4, -0.09], [0.6, -0.09], [0.6, -0.42], [2.2, 0], [0.6, 0.42], [0.6, 0.09], [-2.4, 0.09]], roadPaint)
  pen.restore()
}

type ParkingRow = typeof upperParkingRow | typeof lowerParkingRow

function paintParkingRow(pen: Pen, { from, to, depth }: ParkingRow) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1])
  pen.save()
  pen.translate(from[0], from[1])
  pen.rotate(Math.atan2(to[1] - from[1], to[0] - from[0]))
  for (let along = 0; along <= length; along += 2.75) strokePath(pen, [[along, -depth / 2 + 0.6], [along + 2.4, depth / 2]], 0.12, roadPaint)
  pen.restore()
}

function paintStationParking(pen: Pen) {
  strokePath(pen, [...stationParking, stationParking[0]], 0.14, roadPaint)
  const mix = (a: MapPoint, b: MapPoint, t: number): MapPoint => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
  const [northEast, northWest, southWest, southEast] = stationParking
  for (const [start, end] of [[0.02, 0.22], [0.38, 0.58], [0.6, 0.8]]) {
    for (let across = 0; across <= 1; across += 1 / 6) {
      const north = mix(northWest, northEast, across)
      const south = mix(southWest, southEast, across)
      strokePath(pen, [mix(north, south, start), mix(north, south, end)], 0.11, roadPaint)
    }
  }
}

function paintMarkings(pen: Pen) {
  strokePath(pen, shiftedNorth(hallituskatu.slice(0, 5), 2.2), 0.13, roadPaint, [3, 4.5])
  strokePath(pen, shiftedNorth(hallituskatu.slice(0, 5), -2), 0.13, roadPaint, [3, 1.6])
  strokePath(pen, shiftedNorth(hallituskatu.slice(5), 0), 0.13, roadPaint, [3, 4.5])
  strokePath(pen, asemakatu, 0.13, roadPaint, [3, 6])
  paintCrossing(pen, [-145, -17.6], [-146, -4.4], 3)
  paintCrossing(pen, [-19.5, -2.6], [-20.8, 9.6], 3.4)
  paintCrossing(pen, [9.5, 0.4], [8.2, 13], 3.4)
  paintCrossing(pen, [-12.6, -5.6], [0.6, -4.2], 3)
  paintCrossing(pen, [-19.4, -10], [-19.8, -19.2], 3)
  paintCrossing(pen, [-127.6, -20.4], [-128.4, -28.6], 3)
  paintCrossing(pen, [-138.6, -30.4], [-129, -29.4], 3)
  for (const at of [[-70, -4.6], [-34, -0.6]] as MapPoint[]) paintArrow(pen, at, 0.11)
  for (const at of [[-40, -16.1], [-80, -20.2]] as MapPoint[]) paintArrow(pen, at, Math.PI + 0.1)
  paintParkingRow(pen, upperParkingRow)
  paintParkingRow(pen, lowerParkingRow)
  paintStationParking(pen)
}

function paintStartLine(pen: Pen) {
  const [north, south] = startLine
  const square = 0.55
  const length = Math.hypot(south[0] - north[0], south[1] - north[1])
  pen.save()
  pen.translate(north[0], north[1])
  pen.rotate(Math.atan2(south[1] - north[1], south[0] - north[0]))
  for (let row = 0; row < 3; row++) {
    for (let column = 0; column * square < length; column++) {
      pen.fillStyle = (row + column) % 2 ? 'rgba(18,17,20,0.85)' : 'rgba(236,234,224,0.92)'
      pen.fillRect(column * square, row * square, square, square)
    }
  }
  pen.restore()
}

function paintBurnouts(pen: Pen) {
  const random = seededRandom(98)
  const smoothLap = (offset: number) => {
    pen.beginPath()
    figureEight.forEach(([east, north], i) => {
      const [nextEast, nextNorth] = figureEight[(i + 1) % figureEight.length]
      pen.quadraticCurveTo(east + offset, north + offset * 0.6, (east + nextEast) / 2 + offset, (north + nextNorth) / 2 + offset * 0.6)
    })
  }
  for (let i = 0; i < 16; i++) {
    smoothLap((random() - 0.5) * 2.6)
    pen.setLineDash([4 + random() * 12, 20 + random() * 60])
    pen.lineDashOffset = random() * 90
    pen.lineWidth = 0.19
    pen.strokeStyle = `rgba(14,13,16,${0.2 + random() * 0.35})`
    pen.stroke()
  }
  pen.setLineDash([])
  for (const [east, north, radius] of [[3, -30, 4.2], [30, -36, 3.4], [-6, -8, 5]]) {
    for (let ring = 0; ring < 6; ring++) {
      pen.beginPath()
      pen.arc(east + random(), north + random(), radius + random() * 1.3, random() * 6, random() * 6 + 2)
      pen.lineWidth = 0.2
      pen.strokeStyle = 'rgba(12,11,14,0.38)'
      pen.stroke()
    }
  }
}

function paintManholes(pen: Pen) {
  for (const [east, north] of manholes) {
    pen.beginPath()
    pen.arc(east, north, 0.36, 0, Math.PI * 2)
    pen.fillStyle = '#3a3735'
    pen.fill()
    pen.lineWidth = 0.05
    pen.strokeStyle = '#24211f'
    pen.stroke()
  }
}

export function paintGround() {
  const { canvas, pen } = mapCanvas(21 * sceneDetail.groundPaint)
  paintSurfaces(pen)
  paintAsphaltWear(pen)
  paintMarkings(pen)
  paintBurnouts(pen)
  paintKerbIslands(pen)
  paintStartLine(pen)
  paintManholes(pen)
  return canvas
}

function addGlow(pen: Pen, [east, north]: MapPoint, radius: number, rgb: string, strength: number) {
  const glow = pen.createRadialGradient(east, north, 0, east, north, radius)
  glow.addColorStop(0, `rgba(${rgb},${strength})`)
  glow.addColorStop(0.35, `rgba(${rgb},${strength * 0.42})`)
  glow.addColorStop(1, `rgba(${rgb},0)`)
  pen.fillStyle = glow
  pen.fillRect(east - radius, north - radius, radius * 2, radius * 2)
}

export function paintGroundLight() {
  const { canvas, pen } = mapCanvas(4)
  pen.fillStyle = '#000'
  pen.fillRect(mapBounds.west, mapBounds.south, metresWide, metresTall)
  pen.globalCompositeOperation = 'lighter'
  lampPosts.forEach((post) => addGlow(pen, post, 15, '255,158,72', 0.85))
  for (let east = -36; east < -18; east += 4) addGlow(pen, [east, -32.5 + (east + 36) * 0.12], 9, '70,255,150', 0.3)
  for (let north = -44; north < -34; north += 4) addGlow(pen, [-15, north], 8, '90,255,160', 0.3)
  columbiaFootprint.forEach((corner) => addGlow(pen, corner, 8, '255,190,110', 0.25))
  for (let east = -8; east < 38; east += 6) addGlow(pen, [east, -59], 11, '255,214,150', 0.34)
  for (let east = -76; east < -22; east += 6) addGlow(pen, [east, 12.5 + (east + 76) * 0.08], 8, '150,255,215', 0.22)
  return canvas
}
