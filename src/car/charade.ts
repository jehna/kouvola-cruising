import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry, type CubeTexture } from 'three'
import { blackPlastic, box, mergeParts, mirrored, mountWheels, placed, rubber, turned, wheelArch } from './carParts'
import { charadeShells, charadeWheels } from './charadeBody'
import { charadeSkin } from './charadePaint'
import { decal, licencePlate } from './corolla'
import { createCarLights, createCarPaint } from './corollaPaint'
import type { CarModel, Stance } from './vehicle'

export const charadeStance: Stance = { ...charadeWheels, halfTrack: 0.688, tyreWidth: 0.15 }

const silverSteel = new MeshStandardMaterial({ color: '#a9abad', roughness: 0.42, metalness: 0.55 })
const { wheelbaseHalf, wheelRadius } = charadeWheels

function steelWheel() {
  const slots = Array.from({ length: 10 }, (_, i) => {
    const slot = placed(new CylinderGeometry(0.017, 0.017, 0.012, 10).rotateX(Math.PI / 2), blackPlastic, [0.118, 0, 0.058])
    slot.position.applyAxisAngle(slot.up.clone().set(0, 0, 1), (i / 10) * Math.PI * 2)
    return slot
  })
  return [
    new Mesh(turned([[0.172, -0.07], [0.22, -0.078], [0.262, -0.07], [0.279, -0.05], [0.28, 0], [0.279, 0.05], [0.262, 0.07], [0.22, 0.078], [0.172, 0.07]], 32), rubber),
    new Mesh(turned([[0.17, -0.07], [0.166, 0.05], [0.182, 0.07], [0.172, 0.074], [0.158, 0.046], [0.14, 0.04], [0.116, 0.058], [0.09, 0.052], [0.062, 0.03], [0.045, 0.034], [0.04, 0.062], [0, 0.068]], 32), silverSteel),
    ...slots,
  ]
}

const mirrors = () => mirrored((side) => {
  const housing = placed(new SphereGeometry(0.1, 14, 10), blackPlastic, [0.6, 0.985, side * 0.8])
  housing.scale.set(0.55, 0.62, 0.95)
  return [housing]
})

function wipers() {
  return [0.36, -0.2].map((right) => {
    const blade = box([0.014, 0.014, 0.5], blackPlastic, [0.87, 0.94, right])
    blade.rotation.set(-0.06, 0.14, 0)
    return blade
  })
}

const underbody = () => [
  placed(new BoxGeometry(3.5, 0.26, 1.06), blackPlastic, [-0.12, 0.36, 0]),
  ...[1, -1].map((axle) => wheelArch(0.328, 1.42, [axle * wheelbaseHalf, wheelRadius, 0])),
  placed(new CylinderGeometry(0.02, 0.02, 0.3, 12).rotateZ(Math.PI / 2), silverSteel, [-1.94, 0.25, 0.42]),
]

const lettered = (text: string, width: number, colour: string) => decal(width, 0.045, (pen) => {
  pen.fillStyle = colour
  pen.font = `700 ${Math.round(pen.canvas.height * 0.86)}px "Fira Sans"`
  pen.fillText(text, 512, pen.canvas.height * 0.54, 1000)
})

function lettering() {
  const [name, trim, maker] = [lettered('CHARADE', 0.4, '#ff8c80'), lettered('1.3i', 0.24, '#17181a'), lettered('DAIHATSU', 0.24, '#17181a')]
  name.position.set(-2.004, 0.73, 0)
  trim.position.set(-1.997, 0.872, -0.42)
  maker.position.set(-1.992, 0.872, 0.44)
  for (const label of [name, trim, maker]) label.rotation.y = -Math.PI / 2
  return [name, trim, maker]
}

function plates() {
  const front = licencePlate('GSA-102')
  const rear = front.clone()
  front.position.set(1.927, 0.325, 0)
  front.rotation.y = Math.PI / 2
  rear.position.set(-2.082, 0.4, 0)
  rear.rotation.y = -Math.PI / 2
  return [front, rear]
}

export function createCharade(surroundings: CubeTexture): CarModel {
  const shells = charadeShells()
  const lights = createCarLights()
  const paint = createCarPaint('#d6d5cd', surroundings, lights, charadeSkin)
  const painted = [new Mesh(shells.lowerBody, paint), new Mesh(shells.cabin, paint)]
  const body = new Group()
  body.add(...painted, mergeParts([...underbody(), ...mirrors(), ...wipers()]), ...lettering(), ...plates())
  body.position.y = -0.03

  const { mounts, rollingWheels } = mountWheels(charadeStance, steelWheel)
  const model = new Group()
  model.add(body, ...mounts)
  model.traverse((part) => { part.castShadow = part.receiveShadow = true })
  return { model, painted, body, lights, lamps: { headlights: [1.8, 0.65], tailLights: [-2.5, 0.72], underglow: null }, steeredWheels: mounts.slice(0, 2), rollingWheels }
}
