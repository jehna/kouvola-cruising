import { CapsuleGeometry, Color, CylinderGeometry, Group, InstancedMesh, LatheGeometry, MeshStandardMaterial, Object3D, Quaternion, SphereGeometry, SRGBColorSpace, Vector2, Vector3, type BufferGeometry, type Texture } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createPainting } from '../../atmosphere/painting'
import { splitIntoDistricts } from '../../kouvola/districts'
import { toWorld } from '../../kouvola/map'
import { swayInWind, wind } from '../../kouvola/wind'
import { seededRandom } from '../../seededRandom'
import type { Land } from '../land'
import type { Point } from './parts'
import type { Person } from './plan'

type Arm = { elbow: Point; hand: Point }
const [hanging, pocketed]: Arm[] = [{ elbow: [-0.03, 1.12, 0.265], hand: [0.06, 0.87, 0.255] }, { elbow: [-0.1, 1.12, 0.245], hand: [0.09, 0.95, 0.17] }]
const poses: Record<Person['pose'], { left: Arm; right: Arm | null }> = {
  watching: { left: pocketed, right: hanging }, cheering: { left: hanging, right: null }, filming: { left: { elbow: [0.17, 1.2, 0.23], hand: [0.33, 1.5, 0.06] }, right: { elbow: [0.17, 1.2, 0.23], hand: [0.33, 1.5, 0.06] } },
}
const raised: Arm = { elbow: [0.05, 1.6, 0.3], hand: [0.09, 1.9, 0.27] }
const shoulder: Point = [0, 1.385, 0.158]
const mirrored = ([x, y, z]: Point, side: number): Point => [x, y, z * side]

function limb(from: Point, to: Point, startRadius: number, endRadius: number) {
  const [start, end] = [new Vector3(...from), new Vector3(...to)]
  const reach = end.clone().sub(start)
  const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), reach.clone().normalize())
  const shaft = new CylinderGeometry(endRadius, startRadius, reach.length(), 9, 1, true).applyQuaternion(turn).translate(...start.clone().add(end).multiplyScalar(0.5).toArray())
  return mergeGeometries([shaft, new SphereGeometry(startRadius, 9, 6).translate(...from), new SphereGeometry(endRadius, 9, 6).translate(...to)])
}

const sleeve = ({ elbow, hand }: Arm, side: number) => mergeGeometries([limb(mirrored(shoulder, side), mirrored(elbow, side), 0.058, 0.049), limb(mirrored(elbow, side), mirrored(hand, side), 0.05, 0.04)])
const palm = ({ elbow, hand }: Arm, side: number) => {
  const beyond = hand.map((value, i) => value + (value - elbow[i]) * 0.22) as Point
  return new SphereGeometry(0.045, 8, 6).scale(1, 1.35, 0.75).translate(...mirrored(beyond, side))
}

const trousers = () => mergeGeometries([
  new SphereGeometry(0.16, 12, 8).scale(0.7, 0.75, 0.98).translate(0, 0.9, 0),
  ...[-1, 1].flatMap((side) => [limb([0, 0.86, side * 0.085], [0.025, 0.5, side * 0.105], 0.092, 0.066), limb([0.025, 0.5, side * 0.105], [-0.01, 0.1, side * 0.125], 0.066, 0.055)]),
])
const shoes = () => mergeGeometries([-1, 1].map((side) => new CapsuleGeometry(0.048, 0.15, 3, 8).rotateZ(Math.PI / 2).scale(1, 0.85, 1).rotateY(-side * 0.15).translate(0.05, 0.042, side * 0.135)))

const jacketProfile = [[0.135, 0.82], [0.168, 0.84], [0.165, 0.95], [0.15, 1.05], [0.162, 1.2], [0.172, 1.32], [0.15, 1.41], [0.095, 1.465], [0.06, 1.485]]
const jacket = ({ left, right }: { left: Arm; right: Arm | null }) => mergeGeometries([
  new LatheGeometry(jacketProfile.map(([radius, height]) => new Vector2(radius, height)), 16).scale(0.86, 1, 1.14), limb([0, 1.392, -0.15], [0, 1.392, 0.15], 0.066, 0.066), sleeve(left, -1), ...(right ? [sleeve(right, 1)] : []),
])
const bareSkin = ({ left, right }: { left: Arm; right: Arm | null }) => mergeGeometries([
  new SphereGeometry(0.1, 14, 11).scale(1.02, 1.24, 0.84).translate(0.012, 1.632, 0), new SphereGeometry(0.02, 6, 5).scale(1.1, 1.2, 0.8).translate(0.115, 1.622, 0), limb([-0.005, 1.44, 0], [0.005, 1.55, 0], 0.046, 0.042), palm(left, -1), ...(right ? [palm(right, 1)] : []),
])

const crown = (radius: number, cover: number) => new SphereGeometry(radius, 14, 7, 0, Math.PI * 2, 0, Math.PI * cover).scale(1.04, 1.12, 0.9)
const headgear: Record<Person['headgear'], () => BufferGeometry> = {
  short: () => crown(0.112, 0.6).rotateZ(0.72).translate(-0.004, 1.652, 0),
  long: () => mergeGeometries([crown(0.116, 0.62).rotateZ(0.68).translate(-0.004, 1.652, 0), new CapsuleGeometry(0.075, 0.13, 3, 10).scale(0.62, 1, 1.12).translate(-0.072, 1.53, 0)]),
  cap: () => mergeGeometries([crown(0.115, 0.5).rotateZ(0.08).translate(0, 1.66, 0), new CylinderGeometry(0.088, 0.088, 0.012, 14).scale(1.15, 1, 0.95).rotateZ(-0.1).translate(0.105, 1.672, 0)]),
  beanie: () => mergeGeometries([crown(0.117, 0.55).rotateZ(0.2).translate(-0.004, 1.662, 0), new SphereGeometry(0.03, 8, 6).translate(-0.02, 1.8, 0)]),
}

const eyes = () => mergeGeometries([-1, 1].flatMap((side) => [new SphereGeometry(0.0085, 6, 5).translate(0.097, 1.65, side * 0.034), new CapsuleGeometry(0.0038, 0.024, 2, 5).rotateX(Math.PI / 2).translate(0.096, 1.676, side * 0.035)]))

function garmentTexture() {
  const random = seededRandom(77)
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const pen = canvas.getContext('2d')!
  pen.fillStyle = '#e6e6e6'
  pen.fillRect(0, 0, size, size)
  pen.filter = 'blur(4px)'
  for (let i = 0; i < 46; i++) {
    const [x, y] = [random() * size, random() * size]
    pen.strokeStyle = random() < 0.6 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.4)'
    pen.lineWidth = 3 + random() * 6
    pen.beginPath()
    pen.moveTo(x, y)
    pen.quadraticCurveTo(x + 25, y + random() * 30 - 15, x + 30 + random() * 40, y + random() * 40 - 20)
    pen.stroke()
  }
  pen.filter = 'none'
  pen.fillStyle = 'rgba(0,0,0,0.3)'
  pen.fillRect(0, size * 0.92, size, size * 0.08)
  pen.fillRect(size * 0.243, 0, size * 0.014, size)
  for (const u of [0.13, 0.33]) pen.fillRect(size * u, size * 0.7, size * 0.045, size * 0.018)
  return createPainting(canvas, { colorSpace: SRGBColorSpace })
}
const garment = garmentTexture()

function wavingCloth(map: Texture | null) {
  const material = new MeshStandardMaterial({ roughness: 0.88, map })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = wind
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWind;')
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        float phase = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3;
        float swing = 0.32 * sin(uWind * (4.0 + fract(phase) * 2.5) + phase) * smoothstep(-0.3, 0.5, sin(uWind * 0.5 + phase * 2.0));
        vec2 fromShoulder = transformed.yz - vec2(${shoulder[1].toFixed(3)}, ${shoulder[2].toFixed(3)});
        transformed.yz = vec2(${shoulder[1].toFixed(3)}, ${shoulder[2].toFixed(3)}) + mat2(cos(swing), sin(swing), -sin(swing), cos(swing)) * fromShoulder;`)
  }
  return material
}

export function createPeople(land: Land, people: Person[]) {
  const group = new Group()
  const placement = new Object3D()
  const still = new MeshStandardMaterial({ roughness: 0.88 })
  swayInWind(still, 0.0014)
  const clothed = new MeshStandardMaterial({ roughness: 0.92, map: garment })
  swayInWind(clothed, 0.0014)
  const dress = (wearers: Person[], geometry: BufferGeometry, colourOf: (person: Person) => string, material = still) => {
    const mesh = new InstancedMesh(geometry, material, wearers.length)
    wearers.forEach((person, i) => {
      placement.position.copy(toWorld(person.at, land.surfaceHeightAt(person.at) + (person.lift ?? 0)))
      placement.rotation.y = person.heading
      placement.scale.set(person.height * person.build, person.height, person.height * person.build)
      placement.updateMatrix()
      mesh.setMatrixAt(i, placement.matrix)
      mesh.setColorAt(i, new Color(colourOf(person)))
    })
    mesh.castShadow = mesh.receiveShadow = true
    group.add(splitIntoDistricts(mesh))
  }
  dress(people, trousers(), ({ trousers }) => trousers, clothed)
  dress(people, eyes(), () => '#2a1c16')
  dress(people, shoes(), ({ shoes }) => shoes)
  for (const [pose, arms] of Object.entries(poses)) {
    const posing = people.filter((person) => person.pose === pose)
    dress(posing, jacket(arms), ({ top }) => top, clothed)
    dress(posing, bareSkin(arms), ({ skin }) => skin)
  }
  const cheering = people.filter(({ pose }) => pose === 'cheering')
  dress(cheering, sleeve(raised, 1), ({ top }) => top, wavingCloth(garment))
  dress(cheering, palm(raised, 1), ({ skin }) => skin, wavingCloth(null))
  for (const [kind, shape] of Object.entries(headgear)) dress(people.filter((person) => person.headgear === kind), shape(), ({ hair }) => hair)
  return group
}
