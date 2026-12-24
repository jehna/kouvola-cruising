import {
  BufferGeometry, CapsuleGeometry, CatmullRomCurve3, CylinderGeometry, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, Group, LatheGeometry, Mesh, MeshStandardMaterial, Quaternion, RepeatWrapping, type Shape, SphereGeometry, TubeGeometry, Vector2, Vector3,
  type Material, type Object3D,
} from 'three'
import { createPainting } from '../../atmosphere/painting'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { neon } from '../../kouvola/facade'
import { along, spanLength, toWorld, type MapPoint, type Wall } from '../../kouvola/map'
import { wind } from '../../kouvola/wind'
import { seededRandom } from '../../seededRandom'
import type { Land } from '../land'

export type Point = [x: number, y: number, z: number]
type Pen = CanvasRenderingContext2D

export function memoized<Key, Value>(create: (key: Key) => Value) {
  const made = new Map<Key, Value>()
  return (key: Key) => {
    if (!made.has(key)) made.set(key, create(key))
    return made.get(key)!
  }
}

function creaseTexture() {
  const random = seededRandom(5)
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const pen = canvas.getContext('2d')!
  pen.fillStyle = '#808080'
  pen.fillRect(0, 0, size, size)
  pen.filter = 'blur(5px)'
  for (let i = 0; i < 90; i++) {
    const [x, y, turn, reach] = [random() * size, random() * size, random() * Math.PI, 40 + random() * 130]
    pen.strokeStyle = random() < 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.35)'
    pen.lineWidth = 4 + random() * 9
    pen.beginPath()
    pen.moveTo(x, y)
    pen.quadraticCurveTo(x + Math.cos(turn) * reach * 0.5 + random() * 30, y + Math.sin(turn) * reach * 0.5, x + Math.cos(turn) * reach, y + Math.sin(turn) * reach)
    pen.stroke()
  }
  return createPainting(canvas, { wrapS: RepeatWrapping, wrapT: RepeatWrapping })
}
const creases = creaseTexture()

export const cloth = memoized((color: string) => new MeshStandardMaterial({ color, roughness: 0.82, side: DoubleSide, bumpMap: creases, bumpScale: 1.6, emissive: color, emissiveIntensity: 0.035 }))
export const paint = memoized((color: string) => new MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.15 }))
export const plastic = memoized((color: string) => new MeshStandardMaterial({ color, roughness: 0.62 }))
export const glass = new MeshStandardMaterial({ color: '#10161c', roughness: 0.08, metalness: 0.55, side: DoubleSide })
export const chrome = new MeshStandardMaterial({ color: '#b9bcc0', roughness: 0.28, metalness: 0.85 })
export const aluminium = new MeshStandardMaterial({ color: '#8f9396', roughness: 0.42, metalness: 0.7 })
export const rubber = new MeshStandardMaterial({ color: '#151517', roughness: 0.92 })
export const headlamp = new MeshStandardMaterial({ color: '#c9ced2', roughness: 0.12, metalness: 0.4 })
export const tailLamp = new MeshStandardMaterial({ color: '#8f1012', roughness: 0.25, emissive: '#8f1012', emissiveIntensity: 0.25 })
export const warmBulb = neon('#ffcf86', 5)
export const workLight = neon('#fff0d2', 5)

export function mesh(geometry: BufferGeometry, material: Material, at: Point = [0, 0, 0]) {
  const part = new Mesh(geometry, material)
  part.position.set(...at)
  return part
}

export const block = (size: Point, at: Point, material: Material, rounding = 0.02) => mesh(new RoundedBoxGeometry(...size, 2, Math.min(rounding, ...size.map((side) => side * 0.49))), material, at)

export function rod(from: Point, to: Point, radius: number, material: Material, sides = 8) {
  const [start, end] = [new Vector3(...from), new Vector3(...to)]
  const reach = end.clone().sub(start)
  const part = new Mesh(new CylinderGeometry(radius, radius, reach.length(), sides), material)
  part.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), reach.normalize()))
  part.position.copy(start.add(end).multiplyScalar(0.5))
  return part
}

export const tube = (points: Point[], radius: number, material: Material, steps = 24, sides = 6) => mesh(new TubeGeometry(new CatmullRomCurve3(points.map((point) => new Vector3(...point))), steps, radius, sides), material)
export const ball = (at: Point, radius: number, material: Material) => mesh(new SphereGeometry(radius, 10, 8), material, at)
export const capsule = (at: Point, radius: number, length: number, material: Material) => mesh(new CapsuleGeometry(radius, length, 3, 10), material, at)
export const lathe = (profile: [radius: number, height: number][], material: Material, at: Point, sides = 16) => mesh(new LatheGeometry(profile.map(([radius, height]) => new Vector2(radius, height)), sides), material, at)

export function slab(outline: Shape, width: number, bevel: number, material: Material) {
  return mesh(new ExtrudeGeometry(outline, { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 14 }).translate(0, 0, bevel - width / 2), material)
}

export function sheet(columns: number, rows: number, pointAt: (u: number, v: number) => Point) {
  const [positions, uvs, indices]: [number[], number[], number[]] = [[], [], []]
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      const [u, v] = [column / columns, row / rows]
      positions.push(...pointAt(u, v))
      uvs.push(u, v)
      if (row === rows || column === columns) continue
      const corner = row * (columns + 1) + column
      indices.push(corner, corner + 1, corner + columns + 2, corner, corner + columns + 2, corner + columns + 1)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

const tyreProfile: [number, number][] = [[0.2, -0.09], [0.26, -0.105], [0.31, -0.09], [0.325, -0.06], [0.325, 0.06], [0.31, 0.09], [0.26, 0.105], [0.2, 0.09]]
export function looseTyre(at: Point, rim: Material | null = null) {
  const parts: Object3D[] = [lathe(tyreProfile, rubber, at, 20)]
  if (rim) parts.push(lathe([[0.01, 0.02], [0.05, 0.03], [0.17, 0.015], [0.205, 0.085], [0.215, 0.085]], rim, at, 20))
  return parts
}

const wheelDish = memoized((hub: Material) => Object.assign(hub.clone(), { side: DoubleSide }))

export function roadWheel([x, y, z]: Point, radius: number, width: number, hub: Material = aluminium) {
  const outward = Math.sign(z)
  const tyre = new LatheGeometry([[0.62, -0.5], [0.88, -0.5], [0.98, -0.36], [1, 0], [0.98, 0.36], [0.88, 0.5], [0.62, 0.5]].map(([r, w]) => new Vector2(r * radius, w * width)), 24).rotateX(Math.PI / 2)
  const rim = new LatheGeometry([[0.001, 0.2], [0.16, 0.24], [0.2, 0.12], [0.5, 0.16], [0.6, 0.44], [0.66, 0.46]].map(([r, w]) => new Vector2(r * radius, w * width)), 24).rotateX((outward * Math.PI) / 2)
  return [mesh(tyre, rubber, [x, y, z]), mesh(rim, wheelDish(hub), [x, y, z])]
}

export function write(pen: Pen, text: string, { x, y, size, width, font = '"Archivo Black"', style = '400' }: { x: number; y: number; size: number; width: number; font?: string; style?: string }) {
  pen.save()
  pen.translate(x, y)
  pen.scale(0.01, 0.01)
  pen.font = `${style} ${size * 100}px ${font}`
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  pen.fillText(text, 0, size * 4, width * 100)
  pen.restore()
}

export function flutterInWind(material: MeshStandardMaterial, reach: number) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uWind: wind, uFlutter: { value: reach } })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWind, uFlutter;')
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        transformed += objectNormal * uFlutter * uv.x * (sin(uWind * 4.6 - uv.x * 5.0 + uv.y * 4.0 + position.x) + 0.4 * sin(uWind * 9.1 - uv.x * 9.0 + position.z));`)
  }
  return material
}

export function parkOn(land: Land, [tail, nose]: Wall, parts: Object3D[]) {
  const [length, middle] = [spanLength(tail, nose), along(tail, nose, spanLength(tail, nose) / 2)]
  const heading = Math.atan2(nose[1] - tail[1], nose[0] - tail[0])
  const [rear, front, left, right] = [tail, nose, along(tail, nose, length / 2, -1), along(tail, nose, length / 2, 1)].map(land.surfaceHeightAt)
  const vehicle = new Group()
  vehicle.add(...parts)
  vehicle.rotation.set(Math.atan2(left - right, 2), heading, Math.atan2(front - rear, length), 'YZX')
  const middleOfModel = new Vector3(length / 2, 0, 0).applyEuler(vehicle.rotation)
  vehicle.position.copy(toWorld(middle, (rear + front + left + right) / 4)).sub(middleOfModel)
  return vehicle
}

export function placeOn(land: Land, at: MapPoint, heading: number, parts: Object3D[], lift = 0) {
  const group = new Group()
  group.add(...parts)
  group.position.copy(toWorld(at, land.surfaceHeightAt(at) + lift))
  group.rotation.y = heading
  return group
}
