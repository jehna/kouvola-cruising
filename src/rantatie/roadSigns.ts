import { CircleGeometry, CylinderGeometry, Mesh, MeshStandardMaterial, PlaneGeometry, type Material } from 'three'
import { paleMetal } from '../kouvola/buildingParts'
import { paintedPanel } from '../kouvola/facade'
import { toWorld, type MapPoint } from '../kouvola/map'
import type { Placed } from './junctionPlan'

type Pen = CanvasRenderingContext2D

export function mounted(geometry: PlaneGeometry | CircleGeometry, { at, facing }: Placed, height: number, material: Material, outward: number) {
  const panel = new Mesh(geometry, material)
  panel.position.copy(toWorld([at[0] + facing[0] * outward, at[1] + facing[1] * outward], height))
  panel.rotation.y = Math.atan2(facing[0], -facing[1])
  return panel
}

export const signBack = new MeshStandardMaterial({ color: '#8b9092', roughness: 0.55, metalness: 0.4 })
export const opposite = ({ at, facing }: Placed): Placed => ({ at, facing: [-facing[0], -facing[1]] })
export const signGlow = 0.16

export function createPost(at: MapPoint, ground: number, height: number, radius = 0.035, material: Material = paleMetal) {
  const post = new Mesh(new CylinderGeometry(radius, radius, height, 12), material)
  post.position.copy(toWorld(at, ground + height / 2))
  return post
}

export function paintSign(width: number, height: number, paint: (pen: Pen) => void) {
  const material = paintedPanel({ width, height, pixelsPerMetre: 220 }, (wall, glow) => {
    glow.globalAlpha = signGlow
    paint(wall)
    paint(glow)
  })
  material.alphaTest = 0.5
  return material
}

export function fillShape(pen: Pen, colour: string, corners: number[][]) {
  pen.fillStyle = colour
  pen.beginPath()
  corners.forEach(([x, y]) => pen.lineTo(x, y))
  pen.fill()
}

export type Direction = { text: string; pointsTo: 'left' | 'right' }

export function directionBoard({ text, pointsTo }: Direction, width: number) {
  const height = 0.42
  return paintSign(width, height, (pen) => {
    pen.fillStyle = '#eef1f3'
    pen.fillRect(0, 0, width, height)
    pen.fillStyle = '#1748a6'
    pen.fillRect(0.025, 0.025, width - 0.05, height - 0.05)
    const [tip, base] = pointsTo === 'right' ? [width - 0.05, width - 0.3] : [0.05, 0.3]
    fillShape(pen, '#eef1f3', [[base, 0.05], [tip, height / 2], [base, height - 0.05]])
    pen.save()
    pen.scale(0.01, 0.01)
    pen.font = '700 27px "Fira Sans"'
    pen.textAlign = 'center'
    pen.textBaseline = 'middle'
    pen.fillText(text, (width / 2 + (pointsTo === 'right' ? -0.13 : 0.13)) * 100, height * 52)
    pen.restore()
  })
}

export function boardOnPosts(place: Placed, ground: number, directions: Direction[], width: number, bottom: number, behind?: Direction) {
  const { at, facing } = place
  const postAt = (side: number): MapPoint => [at[0] - facing[1] * side * width * 0.36, at[1] + facing[0] * side * width * 0.36]
  const boards = directions.flatMap((direction, i) => {
    const height = ground + bottom + (directions.length - 1 - i) * 0.46 + 0.21
    return [mounted(new PlaneGeometry(width, 0.42), place, height, directionBoard(direction, width), 0.05), mounted(new PlaneGeometry(width, 0.42), opposite(place), height, behind ? directionBoard(behind, width) : signBack, behind ? 0.05 : -0.04)]
  })
  return [...boards, ...[-1, 1].map((side) => createPost(postAt(side), ground, bottom + directions.length * 0.46))]
}

export function dividerFace() {
  return paintSign(0.7, 0.7, (pen) => {
    for (const [colour, radius] of [['#eef1f3', 0.34], ['#1550b0', 0.315]] as const) {
      pen.fillStyle = colour
      pen.beginPath()
      pen.arc(0.35, 0.35, radius, 0, Math.PI * 2)
      pen.fill()
    }
    pen.save()
    pen.translate(0.35, 0.35)
    pen.rotate(Math.PI / 4)
    fillShape(pen, '#f4f5f3', [[-0.23, -0.035], [0.07, -0.035], [0.07, -0.12], [0.24, 0], [0.07, 0.12], [0.07, 0.035], [-0.23, 0.035]])
    pen.restore()
  })
}

export function stripedSleeve() {
  return paintedPanel({ width: 0.5, height: 1.1, pixelsPerMetre: 64 }, (wall, glow) => {
    glow.globalAlpha = signGlow
    for (const pen of [wall, glow]) {
      for (let band = 0; band < 6; band++) {
        pen.fillStyle = band % 2 ? '#eef1f3' : '#1550b0'
        pen.fillRect(0, (band * 1.1) / 6, 0.5, 1.1 / 6)
      }
    }
  })
}

export function crossingFace() {
  return paintSign(0.64, 0.64, (pen) => {
    pen.scale(0.64, 0.64)
    fillShape(pen, '#e9ecef', [[0, 0], [1, 0], [1, 1], [0, 1]])
    fillShape(pen, '#1550b0', [[0.03, 0.03], [0.97, 0.03], [0.97, 0.97], [0.03, 0.97]])
    fillShape(pen, '#f4f5f3', [[0.5, 0.1], [0.92, 0.88], [0.08, 0.88]])
    fillShape(pen, '#111', [[0.46, 0.4], [0.55, 0.4], [0.57, 0.6], [0.47, 0.6]])
    fillShape(pen, '#111', [[0.47, 0.58], [0.54, 0.58], [0.42, 0.82], [0.36, 0.8]])
    fillShape(pen, '#111', [[0.51, 0.58], [0.57, 0.58], [0.66, 0.8], [0.6, 0.82]])
    pen.beginPath()
    pen.arc(0.515, 0.335, 0.05, 0, Math.PI * 2)
    pen.fill()
    pen.scale(1 / 0.64, 1 / 0.64)
  })
}

export function yieldFace() {
  return paintSign(0.8, 0.72, (pen) => {
    fillShape(pen, '#c8201c', [[0.02, 0.02], [0.78, 0.02], [0.4, 0.7]])
    fillShape(pen, '#f4c51c', [[0.14, 0.09], [0.66, 0.09], [0.4, 0.56]])
  })
}
