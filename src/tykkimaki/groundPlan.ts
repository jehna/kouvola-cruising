import { sceneDetail } from '../atmosphere/sceneDetail'
import type { MapPoint } from '../kouvola/map'
import type { TreeSpot } from '../rantatie/land'
import {
  carPark, circuit, circuitWidth, cyclePaths, eastParkingLane, frontLane, huvipuistonraitti, kanuunakuja, karjalankatu, karjalankatuHalfWidth, mainStraight, paddock, paddockDrive, paintedBounds, pitLane, plaza, rallyLoop, shifted, tehontie,
} from './map'

type Pen = CanvasRenderingContext2D

const [asphaltInk, gravelInk, shadeInk] = ['#ff0000', '#00ff00', '#0000ff']
const drawnPixelsPerMetre = 7 * sceneDetail.groundPaint
const probedPixelsPerMetre = 2
const { west, south, east, north } = paintedBounds

function createPen(pixelsPerMetre: number) {
  const canvas = document.createElement('canvas')
  canvas.width = (east - west) * pixelsPerMetre
  canvas.height = (north - south) * pixelsPerMetre
  const pen = canvas.getContext('2d', { willReadFrequently: pixelsPerMetre === probedPixelsPerMetre })!
  pen.fillRect(0, 0, canvas.width, canvas.height)
  pen.setTransform(pixelsPerMetre, 0, 0, -pixelsPerMetre, -west * pixelsPerMetre, north * pixelsPerMetre)
  pen.lineCap = pen.lineJoin = 'round'
  return pen
}

function trace(pen: Pen, line: MapPoint[]) {
  pen.beginPath()
  line.forEach((point) => pen.lineTo(...point))
}

function fill(pen: Pen, outline: MapPoint[]) {
  trace(pen, outline)
  pen.fill()
}

function stroke(pen: Pen, line: MapPoint[], width: number) {
  pen.lineWidth = width
  trace(pen, line)
  pen.stroke()
}

const kanuunaMouth: MapPoint[] = [[91.5, -128], [91, -141], [83, -151], [104, -146], [126, -136], [111, -134], [105, -130.5], [103, -126]]
const tehontieMouth: MapPoint[] = [[923, 57], [932, 53], [934.5, 47], [932, 40], [941, 36], [944.6, 44], [946, 56], [957, 67]]
const linkBySandpit: MapPoint[] = [[84, -58], [98, -50], [98, -62], [88, -70]]

function paintSurfaces(pen: Pen) {
  pen.fillStyle = pen.strokeStyle = gravelInk
  for (const outline of [plaza, paddock]) fill(pen, outline)
  stroke(pen, paddockDrive, 8)
  stroke(pen, rallyLoop, 11)
  pen.fillStyle = pen.strokeStyle = asphaltInk
  fill(pen, [...shifted(karjalankatu, karjalankatuHalfWidth), ...shifted(karjalankatu, (metre) => -karjalankatuHalfWidth(metre)).reverse()])
  for (const outline of [carPark, mainStraight, pitLane, kanuunaMouth, tehontieMouth, linkBySandpit]) fill(pen, outline)
  stroke(pen, tehontie, 8.2)
  stroke(pen, huvipuistonraitti, 7.6)
  stroke(pen, kanuunakuja, 9)
  stroke(pen, eastParkingLane, 15)
  stroke(pen, frontLane, 9.5)
  stroke(pen, circuit, circuitWidth)
  cyclePaths.forEach((path) => stroke(pen, path, 3))
}

export type ShadowCast = { away: MapPoint; lengthPerMetre: number }

function paintShade(pen: Pen, trees: TreeSpot[], { away, lengthPerMetre }: ShadowCast) {
  pen.globalCompositeOperation = 'lighter'
  pen.fillStyle = pen.strokeStyle = shadeInk
  for (const { at, height, species } of trees) {
    const reach = height * lengthPerMetre
    if (at[0] < west - reach || at[0] > east + reach || at[1] < south - reach || at[1] > north + reach) continue
    const [crownFrom, crownWidth] = species === 'pine' ? [0.5, 2] : [0.12, 1.9]
    const middle = reach * (crownFrom + 1) * 0.5
    pen.globalAlpha = 0.7
    pen.beginPath()
    pen.ellipse(at[0] + away[0] * middle, at[1] + away[1] * middle, reach * (1 - crownFrom) * 0.5, crownWidth, Math.atan2(away[1], away[0]), 0, Math.PI * 2)
    pen.fill()
    pen.globalAlpha = 0.6
    stroke(pen, [at, [at[0] + away[0] * middle, at[1] + away[1] * middle]], 0.4)
  }
  pen.globalAlpha = 1
}

export function paintGroundPlan(trees: TreeSpot[], shadows: ShadowCast) {
  const pen = createPen(drawnPixelsPerMetre)
  paintSurfaces(pen)
  paintShade(pen, trees, shadows)
  return pen.canvas
}

export type Paving = 'asphalt' | 'gravel' | 'none'

export function createPavingProbe() {
  const pen = createPen(probedPixelsPerMetre)
  paintSurfaces(pen)
  const { width, height } = pen.canvas
  const { data } = pen.getImageData(0, 0, width, height)
  const inkAt = ([x, y]: MapPoint) => {
    const [column, row] = [Math.floor((x - west) * probedPixelsPerMetre), Math.floor((north - y) * probedPixelsPerMetre)]
    return column < 0 || row < 0 || column >= width || row >= height ? -1 : (row * width + column) * 4
  }
  const pavingAt = (point: MapPoint): Paving => {
    const ink = inkAt(point)
    if (ink < 0) return 'none'
    return data[ink] > 127 ? 'asphalt' : data[ink + 1] > 127 ? 'gravel' : 'none'
  }
  const isPavedWithin = (point: MapPoint, reach: number) =>
    pavingAt(point) !== 'none' || Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4).some((turn) => pavingAt([point[0] + Math.cos(turn) * reach, point[1] + Math.sin(turn) * reach]) !== 'none')
  return { pavingAt, isPavedWithin }
}
