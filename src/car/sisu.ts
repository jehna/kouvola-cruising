import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, type CubeTexture } from 'three'
import { blackPlastic, box, mergeParts, mirrored, mountWheels, placed, rubber, turned, wheelArch } from './carParts'
import { badge, decal, licencePlate } from './corolla'
import { createCarLights, createCarPaint } from './corollaPaint'
import { bed, bodywork, cabShell, canvasCover } from './sisuBody'
import { sisuSkin } from './sisuPaint'
import type { CarModel, Stance } from './vehicle'

export const sisuStance: Stance = { wheelbaseHalf: 2.2, wheelRadius: 0.62, halfTrack: 1.02, tyreWidth: 0.34 }

const armyGreen = '#5d6b45'
const greenSteel = new MeshStandardMaterial({ color: '#465034', roughness: 0.6, metalness: 0.2 })
const canvas = new MeshStandardMaterial({ color: '#3f5239', roughness: 0.95, side: 2 })

function treadBlocks() {
  return Array.from({ length: 28 }, (_, i) => [-1, 1].map((edge) => {
    const angle = ((i + (edge > 0 ? 0.5 : 0)) / 28) * Math.PI * 2
    const lug = box([0.075, 0.035, 0.17], rubber, [Math.sin(angle) * 0.604, Math.cos(angle) * 0.604, edge * 0.092])
    lug.rotation.set(0, edge * 0.35, 0)
    lug.rotation.order = 'ZYX'
    lug.rotation.z = -angle
    return lug
  })).flat()
}

function wheelNuts() {
  return Array.from({ length: 10 }, (_, i) => {
    const angle = (i / 10) * Math.PI * 2
    return placed(new CylinderGeometry(0.017, 0.017, 0.03, 6).rotateX(Math.PI / 2), blackPlastic, [Math.cos(angle) * 0.17, Math.sin(angle) * 0.17, 0.075])
  })
}

const offRoadWheel = () => [
  new Mesh(turned([[0.27, -0.15], [0.36, -0.178], [0.5, -0.182], [0.575, -0.168], [0.6, -0.12], [0.602, 0], [0.6, 0.12], [0.575, 0.168], [0.5, 0.182], [0.36, 0.178], [0.27, 0.15]], 36), rubber),
  new Mesh(turned([[0.26, -0.15], [0.25, 0.1], [0.285, 0.16], [0.275, 0.168], [0.245, 0.14], [0.225, 0.07], [0.12, 0.06], [0.115, 0.15], [0.09, 0.185], [0, 0.19]], 28), greenSteel),
  ...treadBlocks(), ...wheelNuts(),
]

function spareWheel() {
  const spare = mergeParts(offRoadWheel())
  spare.rotation.y = Math.PI / 2
  spare.position.set(1.7, 2.3, 0.4)
  return spare
}

const grille = () => [
  box([0.5, 0.4, 2.2], blackPlastic, [3.31, 1.23, 0]),
  ...Array.from({ length: 6 }, (_, i) => box([0.05, 0.022, 1.3], blackPlastic, [3.57, 1.09 + i * 0.056, 0])),
]

const bumperSlots = () => [-0.52, 0, 0.52].map((right) => box([0.012, 0.075, right ? 0.2 : 0.34], blackPlastic, [3.592, 0.87, right]))

const mirrorsAndSteps = () => mirrored((side) => [
  box([0.07, 0.46, 0.22], blackPlastic, [3.2, 2.48, side * 1.44]),
  box([0.07, 0.18, 0.2], blackPlastic, [3.2, 2.82, side * 1.44]),
  box([0.025, 0.025, 0.3], blackPlastic, [3.16, 2.94, side * 1.28]),
  box([0.025, 0.025, 0.3], blackPlastic, [3.16, 2.2, side * 1.3]),
  box([0.36, 0.04, 0.3], blackPlastic, [3.08, 0.72, side * 1.05]),
  box([0.03, 0.34, 0.28], blackPlastic, [2.93, 0.87, side * 1.05]),
])

const wipers = () => [0.62, -0.3].map((right) => {
  const blade = box([0.02, 0.022, 0.72], blackPlastic, [3.44, 2.17, right])
  blade.rotation.set(-0.1, 0.03, 0)
  return blade
})

const chassis = () => [
  box([7, 0.24, 0.86], blackPlastic, [-0.35, 0.92, 0]),
  box([1.4, 0.75, 1.1], blackPlastic, [2.5, 1.1, 0]),
  box([5.1, 0.18, 2.1], blackPlastic, [-1.24, 1.22, 0]),
  box([0.3, 0.3, 1.9], blackPlastic, [2.2, 0.62, 0]),
  box([0.3, 0.3, 1.9], blackPlastic, [-2.2, 0.62, 0]),
  box([0.08, 0.22, 2.36], blackPlastic, [-3.83, 0.98, 0]),
  box([0.1, 0.9, 0.08], blackPlastic, [1.5, 1.9, 0.75]),
  box([0.1, 0.9, 0.08], blackPlastic, [1.5, 1.9, 0.05]),
  placed(new CylinderGeometry(0.27, 0.27, 1.35, 20).rotateZ(Math.PI / 2), greenSteel, [-0.45, 0.93, 0.95]),
  box([1.3, 0.42, 0.42], greenSteel, [-0.4, 0.96, -0.98]),
  ...[1.02, 0.74].map((forward) => placed(new CylinderGeometry(0.13, 0.13, 0.62, 16).rotateX(Math.PI / 2), blackPlastic, [forward, 1.05, 0.85])),
  placed(new CylinderGeometry(0.055, 0.055, 0.5, 12).rotateX(Math.PI / 2), blackPlastic, [0.7, 0.8, -1.0]),
]

const bedFittings = () => mirrored((side) => [
  wheelArch(0.72, 0.44, [-2.2, 0.62, side * 1.03], 0.86),
  box([0.02, 0.45, 0.4], blackPlastic, [-2.92, 0.62, side * 1.02]),
  ...[1.12, -1.0, -1.45, -3.58].map((forward) => box([0.24, 0.07, 0.03], blackPlastic, [forward, 2.12, side * (bed.halfWidth + 0.015)])),
  ...Array.from({ length: 9 }, (_, i) => box([0.018, 0.34, 0.012], blackPlastic, [1.05 - i * 0.58, 2.06, side * (bed.halfWidth + 0.012)])),
])

const tailgate = () => [
  ...[-0.85, 0.85].map((right) => box([0.03, 0.3, 0.07], blackPlastic, [bed.rear - 0.01, 2.15, right])),
  ...[-0.55, 0.55].map((right) => placed(new BoxGeometry(0.012, 0.98, 0.045), blackPlastic, [bed.rear - 0.012, 2.68, right])),
]

const boldLettering = (text: string, width: number, height: number) => decal(width, height, (pen) => {
  pen.fillStyle = '#e8e9e4'
  pen.font = `400 ${Math.round(pen.canvas.height * 0.95)}px "Archivo Black"`
  text.split('').forEach((letter, i, letters) => pen.fillText(letter, (1024 * (i + 0.5)) / letters.length, pen.canvas.height * 0.54))
})

function lettering() {
  const name = boldLettering('SISU', 1.12, 0.17)
  name.position.set(3.566, 1.64, 0)
  name.rotation.y = Math.PI / 2
  const allWheel = badge('4×4', 0.3, 0.1)
  allWheel.position.set(3.565, 1.24, 0.86)
  allWheel.rotation.y = Math.PI / 2
  const allWheelLeft = allWheel.clone()
  allWheelLeft.position.z = -0.86
  const model = badge('SK 181', 0.34, 0.075)
  model.position.set(2.72, 2.09, 1.212)
  const modelLeft = model.clone()
  modelLeft.position.z = -1.212
  modelLeft.rotation.y = Math.PI
  return [name, allWheel, allWheelLeft, model, modelLeft]
}

function plates() {
  const front = licencePlate('SA-181')
  front.position.set(3.605, 1.1, 0)
  front.rotation.y = Math.PI / 2
  const rear = front.clone()
  rear.position.set(-3.88, 1.02, -0.45)
  rear.rotation.y = -Math.PI / 2
  return [front, rear]
}

export function createSisu(surroundings: CubeTexture): CarModel {
  const lights = createCarLights()
  const paint = createCarPaint(armyGreen, surroundings, lights, sisuSkin)
  const painted = [new Mesh(cabShell(), paint), new Mesh(bodywork(), paint)]
  const sprung = [...grille(), ...bumperSlots(), ...mirrorsAndSteps(), ...wipers(), ...chassis(), ...bedFittings(), ...tailgate()]
  const body = new Group()
  body.add(...painted, new Mesh(canvasCover(), canvas), mergeParts(sprung), spareWheel(), ...lettering(), ...plates())

  const { mounts, rollingWheels } = mountWheels(sisuStance, offRoadWheel)
  const model = new Group()
  model.add(body, ...mounts)
  model.traverse((part) => { part.castShadow = part.receiveShadow = true })
  return { model, painted, body, lights, lamps: { headlights: [3.6, 0.95], tailLights: [-4.4, 1], underglow: null }, steeredWheels: mounts.slice(0, 2), rollingWheels }
}
