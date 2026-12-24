import {
  BoxGeometry, CircleGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry, type CubeTexture,
} from 'three'
import { blackPlastic, box, mergeParts, mirrored, mountWheels, placed, rubber, turned, wheelArch } from './carParts'
import { charadeShells, charadeWheels } from './charadeBody'
import { charadeSkin } from './charadePaint'
import { decal, licencePlate } from './corolla'
import { createCarLights, createCarPaint } from './corollaPaint'
import type { CarModel, Stance } from './vehicle'

export const charadeStance: Stance = { ...charadeWheels, halfTrack: 0.688, tyreWidth: 0.15 }

const candyRed = '#ba071b'
const iceBlue = '#1cc4ff'
const silverSteel = new MeshStandardMaterial({ color: '#a9abad', roughness: 0.42, metalness: 0.55 })
const mirrorGlass = new MeshStandardMaterial({ color: '#9fb0bd', roughness: 0.08, metalness: 0.9 })
const { wheelbaseHalf, wheelRadius } = charadeWheels

function steelWheel() {
  const slots = Array.from({ length: 10 }, (_, i) => {
    const slot = placed(new CylinderGeometry(0.0165, 0.0165, 0.012, 14).rotateX(Math.PI / 2), blackPlastic, [0.121, 0, 0.052])
    slot.position.applyAxisAngle(slot.up.clone().set(0, 0, 1), (i / 10) * Math.PI * 2)
    return slot
  })
  return [
    new Mesh(turned([[0.172, -0.07], [0.22, -0.078], [0.262, -0.07], [0.279, -0.05], [0.28, 0], [0.279, 0.05], [0.262, 0.07], [0.22, 0.078], [0.172, 0.07]], 40), rubber),
    new Mesh(turned([[0.17, -0.07], [0.166, 0.05], [0.182, 0.07], [0.172, 0.074], [0.16, 0.05], [0.15, 0.03], [0.142, 0.03], [0.134, 0.052], [0.106, 0.057], [0.088, 0.046], [0.074, 0.03], [0.05, 0.028], [0.046, 0.034]], 40), silverSteel),
    new Mesh(turned([[0.046, 0.02], [0.044, 0.05], [0.036, 0.058], [0, 0.06]], 20), blackPlastic),
    ...slots,
  ]
}

function roundedBlock([length, height, width]: [number, number, number]) {
  const block = new SphereGeometry(1, 16, 12)
  const corners = block.attributes.position
  const squared = (value: number) => Math.sign(value) * Math.abs(value) ** 0.55
  for (let i = 0; i < corners.count; i++) corners.setXYZ(i, squared(corners.getX(i)) * length, squared(corners.getY(i)) * height, squared(corners.getZ(i)) * width)
  block.computeVertexNormals()
  return block
}

const mirrors = () => mirrored((side) => {
  const housing = placed(roundedBlock([0.05, 0.06, 0.095]), blackPlastic, [0.6, 1.005, side * 0.81])
  housing.rotation.y = side * -0.16
  const glass = placed(new CircleGeometry(1, 20).scale(0.075, 0.046, 1).rotateY(-Math.PI / 2), mirrorGlass, [0.548, 1.005, side * 0.818])
  return [housing, glass, box([0.07, 0.03, 0.09], blackPlastic, [0.6, 0.955, side * 0.72])]
})

const headlampWashers = () => mirrored((side) => [box([0.05, 0.022, 0.05], blackPlastic, [1.825, 0.503, side * 0.56])])

function wipers() {
  return [[0.3, -0.12], [-0.24, 0.05]].map(([right, turn]) => {
    const blade = box([0.014, 0.014, 0.5], blackPlastic, [0.87, 0.94, right])
    blade.rotation.set(-0.06, turn, 0)
    return blade
  })
}

const underbody = () => [
  placed(new BoxGeometry(3.5, 0.26, 1.06), blackPlastic, [-0.12, 0.36, 0]),
  ...[1, -1].map((axle) => wheelArch(0.328, axle === 1 ? 1.5 : 1.6, [axle * wheelbaseHalf, wheelRadius, 0])),
  placed(new CylinderGeometry(0.02, 0.02, 0.3, 12).rotateZ(Math.PI / 2), silverSteel, [-1.94, 0.25, 0.42]),
]

type Lettering = { size: readonly [width: number, height: number]; colour: string; isOutlined?: boolean }

const lettered = (text: string, { size: [width, height], colour, isOutlined }: Lettering) => decal(width, height, (pen) => {
  pen.fillStyle = pen.strokeStyle = colour
  pen.lineWidth = 6
  pen.font = `700 ${Math.round(pen.canvas.height * 0.86)}px "Fira Sans"`
  const write = (isOutlined ? pen.strokeText : pen.fillText).bind(pen)
  write(text, 512, pen.canvas.height * 0.54, 1000)
})

const badgeSilver = '#d4d8dc'

function bootLettering() {
  const name = lettered('C H A R A D E', { size: [0.5, 0.055], colour: badgeSilver, isOutlined: true })
  name.position.set(-2.003, 0.735, 0)
  name.rotation.y = -Math.PI / 2
  const badges = ([['SG', -1], ['DAIHATSU', 1]] as const).map(([text, side]) => {
    const badge = lettered(text, { size: [0.2, 0.034], colour: badgeSilver })
    badge.position.set(-2.004, 0.845, side * 0.46)
    badge.rotation.y = -Math.PI / 2 + side * 0.11
    return badge
  })
  return [name, ...badges]
}

function grilleLettering() {
  const maker = lettered('DAIHATSU', { size: [0.21, 0.03], colour: badgeSilver })
  maker.position.set(1.852, 0.551, 0)
  maker.rotation.y = Math.PI / 2
  return maker
}

function sideLettering() {
  const engine = lettered('16 VALVE EFi', { size: [0.28, 0.034], colour: badgeSilver })
  return ([1, -1] as const).map((side) => {
    const label = engine.clone()
    label.position.set(-0.6, 0.482, side * 0.812)
    label.rotation.y = side === 1 ? 0 : Math.PI
    return label
  })
}

function plates() {
  const front = licencePlate('GSA-102')
  const rear = front.clone()
  front.position.set(1.913, 0.305, 0)
  front.rotation.y = Math.PI / 2
  rear.position.set(-2.068, 0.352, 0)
  rear.rotation.y = -Math.PI / 2
  return [front, rear]
}

export function createCharade(surroundings: CubeTexture): CarModel {
  const shells = charadeShells()
  const lights = createCarLights()
  const paint = createCarPaint(candyRed, surroundings, lights, charadeSkin)
  const painted = [new Mesh(shells.lowerBody, paint), new Mesh(shells.cabin, paint)]
  const body = new Group()
  body.add(...painted, mergeParts([...underbody(), ...mirrors(), ...headlampWashers(), ...wipers()]), ...bootLettering(), grilleLettering(), ...sideLettering(), ...plates())
  body.position.y = -0.03

  const { mounts, rollingWheels } = mountWheels(charadeStance, steelWheel)
  const model = new Group()
  model.add(body, ...mounts)
  model.traverse((part) => { part.castShadow = part.receiveShadow = true })
  return { model, painted, body, lights, lamps: { headlights: [1.8, 0.65], tailLights: [-2.5, 0.72], underglow: iceBlue }, steeredWheels: mounts.slice(0, 2), rollingWheels }
}
