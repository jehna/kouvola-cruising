import {
  BoxGeometry, CylinderGeometry, ExtrudeGeometry, Group, LatheGeometry, Mesh, MeshStandardMaterial, PlaneGeometry, Shape,
  SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, type CubeTexture,
} from 'three'
import { createPainting } from '../atmosphere/painting'
import { sceneDetail } from '../atmosphere/sceneDetail'
import { corollaShells, meshDetail, wheelbaseHalf, wheelRadius, type Detail } from './corollaBody'
import { createCarLights, createCarPaint } from './corollaPaint'
import type { CarModel, Lamps } from './vehicle'

const rubber = new MeshStandardMaterial({ color: '#0d0d0f', roughness: 0.88 })
const alloy = new MeshStandardMaterial({ color: '#c9ccd2', roughness: 0.24, metalness: 0.85 })
const blackPlastic = new MeshStandardMaterial({ color: '#0c0c0e', roughness: 0.7 })
const steel = new MeshStandardMaterial({ color: '#d8d8dc', roughness: 0.18, metalness: 0.95 })
const brakeDisc = new MeshStandardMaterial({ color: '#5d5d60', roughness: 0.4, metalness: 0.8 })

function spokeShape() {
  const spoke = new Shape()
  ;[[-0.034, 0.03], [-0.022, 0.2], [0.022, 0.2], [0.034, 0.03]].forEach(([x, y]) => spoke.lineTo(x, y))
  return new ExtrudeGeometry(spoke, { depth: 0.022, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 })
}

function createWheel(side: 1 | -1, detail: Detail) {
  const roundness = meshDetail[detail].wheelSides
  const tyreProfile = [[0.205, -0.092], [0.245, -0.1], [0.285, -0.092], [0.299, -0.07], [0.3, 0], [0.299, 0.07], [0.285, 0.092], [0.245, 0.1], [0.205, 0.092]]
  const rimProfile = [[0.19, -0.09], [0.206, 0.086], [0.214, 0.096], [0.2, 0.094], [0.186, 0.05], [0.18, -0.09]]
  const lathe = (profile: number[][], material: MeshStandardMaterial) =>
    new Mesh(new LatheGeometry(profile.map(([radius, across]) => new Vector2(radius, across)), roundness).rotateX(Math.PI / 2), material)
  const face = new Group()
  const spokes = spokeShape()
  for (let i = 0; i < 5; i++) {
    const spoke = new Mesh(spokes, alloy)
    spoke.rotation.z = (i / 5) * Math.PI * 2
    spoke.position.z = 0.05
    face.add(spoke)
  }
  const hub = new Mesh(new CylinderGeometry(0.042, 0.048, 0.05, 20).rotateX(Math.PI / 2), alloy)
  hub.position.z = 0.062
  const disc = new Mesh(new CylinderGeometry(0.135, 0.135, 0.02, 32).rotateX(Math.PI / 2), brakeDisc)
  disc.position.z = 0.01
  const rim = lathe(rimProfile, alloy)
  rim.material = alloy.clone()
  rim.material.side = 2
  const wheel = new Group()
  wheel.add(lathe(tyreProfile, rubber), rim, face, hub, disc)
  wheel.scale.z = side
  const spin = new Group()
  spin.add(wheel)
  return spin
}

export function decal(width: number, height: number, paint: (pen: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = Math.round((1024 * height) / width)
  const pen = canvas.getContext('2d')!
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  paint(pen)
  const map = createPainting(canvas, { colorSpace: SRGBColorSpace, anisotropy: Math.min(8, sceneDetail.anisotropy) })
  return new Mesh(new PlaneGeometry(width, height), new MeshStandardMaterial({ map, transparent: true, alphaTest: 0.35, roughness: 0.4 }))
}

export function licencePlate(registration: string) {
  const plate = decal(0.45, 0.1, (pen) => {
    pen.fillStyle = '#eceae2'
    pen.fillRect(0, 0, 1024, 228)
    pen.strokeStyle = '#111'
    pen.lineWidth = 12
    pen.strokeRect(12, 12, 1000, 204)
    pen.fillStyle = '#111'
    pen.font = '700 190px "DIN Alternate", Helvetica'
    pen.fillText(registration, 512, 122)
  })
  plate.material.emissive.set('#3a3833')
  return plate
}

export const badge = (text: string, width: number, height: number) => decal(width, height, (pen) => {
  const shine = pen.createLinearGradient(0, 0, 0, pen.canvas.height)
  shine.addColorStop(0, '#f6f8fa')
  shine.addColorStop(1, '#a9b0b8')
  pen.fillStyle = shine
  pen.font = `italic 700 ${Math.round(pen.canvas.height * 0.82)}px "Fira Sans"`
  pen.fillText(text, 512, pen.canvas.height * 0.54, 1000)
})

function rearDetails() {
  const [name, engine] = [badge('COROLLA', 0.27, 0.042), badge('1.6 GLi', 0.19, 0.04)]
  name.position.set(-1.957, 0.845, -0.36)
  engine.position.set(-1.957, 0.845, 0.4)
  for (const lettering of [name, engine]) lettering.rotation.y = -Math.PI / 2
  const wiper = new Mesh(new BoxGeometry(0.014, 0.016, 0.42), blackPlastic)
  wiper.position.set(-1.86, 0.985, 0.17)
  wiper.rotation.x = 0.06
  const pivot = new Mesh(new CylinderGeometry(0.022, 0.026, 0.04, 14).rotateZ(Math.PI / 2), blackPlastic)
  pivot.position.set(-1.885, 0.965, 0)
  return [name, engine, wiper, pivot]
}

const rearWindowSticker = () => decal(0.92, 0.12, (pen) => {
  pen.fillStyle = '#f4f2ea'
  pen.font = 'italic 800 84px "Avenir Next", Helvetica'
  pen.fillText('KOUVOLA CRUISING', 512, 68)
})

function rearSpoiler(paint: MeshStandardMaterial) {
  const profile = new Shape()
  ;[[0, 0], [-0.05, 0.028], [-0.2, 0.052], [-0.225, 0.045], [-0.2, 0.026], [-0.06, -0.012]].forEach(([x, y]) => profile.lineTo(x, y))
  const wing = new Mesh(new ExtrudeGeometry(profile, { depth: 1.1, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.02, bevelSegments: 3 }), paint)
  wing.position.set(-1.27, 1.372, -0.55)
  const brakeLight = new Mesh(new BoxGeometry(0.012, 0.014, 0.34), new MeshStandardMaterial({ color: '#4a0508', emissive: '#ff1208', emissiveIntensity: 0.6 }))
  brakeLight.position.set(-1.492, 1.414, 0)
  return [wing, brakeLight]
}

function mirrors(paint: MeshStandardMaterial) {
  return [-1, 1].map((side) => {
    const housing = new Mesh(new SphereGeometry(0.1, 24, 16), paint)
    housing.scale.set(0.62, 0.66, 1.05)
    housing.position.set(0.66, 1.0, side * 0.865)
    return housing
  })
}

function exhaust() {
  const pipe = new Mesh(new CylinderGeometry(0.042, 0.042, 0.26, 28, 1, true).rotateZ(Math.PI / 2), steel.clone())
  pipe.material.side = 2
  pipe.position.set(-1.95, 0.205, 0.48)
  const lip = new Mesh(new TorusGeometry(0.042, 0.007, 10, 32).rotateY(Math.PI / 2), steel)
  lip.position.set(-2.08, 0.205, 0.48)
  const soot = new Mesh(new CylinderGeometry(0.039, 0.039, 0.02, 24).rotateZ(Math.PI / 2), blackPlastic)
  soot.position.set(-2.0, 0.205, 0.48)
  return [pipe, lip, soot]
}

function underbody() {
  const floor = new Mesh(new BoxGeometry(3.7, 0.3, 1.14), blackPlastic)
  floor.position.y = 0.36
  const wells = [-1, 1].map((axle) => {
    const well = new Mesh(new CylinderGeometry(0.35, 0.35, 1.52, 40, 1, true).rotateX(Math.PI / 2), blackPlastic.clone())
    well.material.side = 2
    well.position.set(axle * wheelbaseHalf, wheelRadius, 0)
    return well
  })
  return [floor, ...wells]
}

const lamps: Lamps = { headlights: [1.9, 0.62], tailLights: [-2.5, 0.65], underglow: '#8a3cff' }

export function createCorolla(colour: string, surroundings: CubeTexture, detail: Detail): CarModel {
  const shells = corollaShells(detail)
  const lights = createCarLights()
  const paint = createCarPaint(colour, surroundings, lights)
  const accessoryPaint = new MeshStandardMaterial({ color: colour, roughness: 0.3, metalness: 0.42 })
  const body = new Group()
  const [spoiler, brakeLight] = rearSpoiler(accessoryPaint)
  const painted = [new Mesh(shells.lowerBody, paint), new Mesh(shells.cabin, paint), ...mirrors(accessoryPaint)]
  body.add(...painted, ...underbody())
  if (detail === 'hero') body.add(spoiler, brakeLight, ...exhaust(), ...rearDetails())

  const rearPlate = licencePlate('AMI-598')
  rearPlate.position.set(-1.962, 0.69, 0)
  rearPlate.rotation.y = -Math.PI / 2
  const frontPlate = licencePlate('AMI-598')
  frontPlate.position.set(2.066, 0.44, 0)
  frontPlate.rotation.y = Math.PI / 2
  const sticker = rearWindowSticker()
  sticker.position.set(-1.79, 1.05, 0)
  sticker.rotation.set(0, -Math.PI / 2, 0)
  sticker.rotateX(-0.83)
  body.add(rearPlate, frontPlate)
  if (detail === 'hero') body.add(sticker)

  const wheels = ([[1, -1], [1, 1], [-1, -1], [-1, 1]] as const).map(([axle, side]) => {
    const wheel = createWheel(side, detail)
    const mount = new Group()
    mount.position.set(axle * wheelbaseHalf, wheelRadius, side * 0.748)
    mount.add(wheel)
    return { mount, wheel }
  })
  body.position.y = -0.045

  const model = new Group()
  model.add(body, ...wheels.map(({ mount }) => mount))
  model.traverse((part) => { part.castShadow = part.receiveShadow = true })
  return { model, painted, body, lights, lamps, steeredWheels: wheels.slice(0, 2).map(({ mount }) => mount), rollingWheels: wheels.map(({ wheel }) => wheel) }
}
