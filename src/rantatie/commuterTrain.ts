import {
  AdditiveBlending, BufferGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, Group, Mesh, ShaderMaterial, Shape, Vector2,
  type Material, type Object3D,
} from 'three'
import { slateMetal } from '../kouvola/buildingParts'
import { addAll, Facade, neon, paintedPanel, wallPanel } from '../kouvola/facade'
import { box, wheelsets } from '../kouvola/railwayYard'
import { createSolidMaterial, type Rooms } from '../kouvola/wallMaterial'

type CabLights = 'leading' | 'trailing' | 'off'
type Car = { cabLights: CabLights; hasPantograph: boolean; number: string; seed: number }
export type Vehicle = { model: Group; glows: Object3D[]; length: number }

const length = 26.2
const halfWidth = 1.55
const levels = { floor: 0.95, stripe: 2.02, eaves: 3.42, ridge: 4.26 }
const noseBulge = 0.5
const bodyFront = -length / 2 + noseBulge
const paint = { red: '#d1281c', white: '#e4e2da', grey: '#868c8f', door: '#b71f17', glass: '#0d1116' }

const red = createSolidMaterial(paint.red, 'paintedMetal', { roughness: 0.3, metalness: 0.1 })
const white = createSolidMaterial(paint.white, 'paintedMetal', { roughness: 0.32 })
const grey = createSolidMaterial(paint.grey, 'paintedMetal', { roughness: 0.5 })
const underframe = createSolidMaterial('#25282b', 'paintedMetal', { roughness: 0.8 })
const bellows = createSolidMaterial('#17181b', 'rawConcrete', { roughness: 0.95 })
const headlamp = neon('#fff0cf', 14)
const tailLamp = neon('#ff2416', 7)
const darkLamp = createSolidMaterial('#b9bcb8', 'paintedMetal', { roughness: 0.15, metalness: 0.5 })

const saloon: Rooms = { size: [1.55, 2.3, 2.9], floorOffset: 0, litShare: 1, brightness: 2.1, light: '#ffe2ab', glassTint: '#ffffff', curtains: false, shelves: false }

const windowRows = [2.45, 3.95, 5.45, 9.35, 10.85, 12.35, 13.85, 17.75, 19.25, 20.75, 22.25]
const doors = [7.25, 15.7]

function paintSide({ number, seed }: Car, isMirrored: boolean) {
  const height = levels.eaves - levels.floor
  const sideLength = length - noseBulge
  const side = new Facade(sideLength, height, { colour: paint.white, roughness: 0.32 }, 64)
  const area = (x: number, bottom: number, width: number, tall: number) => ({ x: isMirrored ? sideLength - x - width : x, y: height - bottom - tall, width, height: tall })
  const beltline = levels.stripe - levels.floor
  side.panel(area(0, 0, sideLength, beltline), { colour: paint.red, roughness: 0.3 })
  side.panel(area(0, 0, sideLength, 0.09), { colour: '#5a5f62', roughness: 0.7 })
  side.panel(area(0.12, 1.36, 0.95, 0.86), { colour: '#1b1d20', roughness: 0.6 })
  side.panel(area(0.17, 1.41, 0.85, 0.76), { colour: paint.glass, roughness: 0.12 })
  side.lettering(number, area(1.3, 0, 0.95, 0).x, height - 1.3, '700 22px "Fira Sans"', '#8d8f8c', 0)
  for (const x of windowRows) side.window({ ...area(x, 1.32, 1.12, 0.88), frame: '#33373a', frameWidth: 0.055, rows: [0.3, 0.7] })
  for (const x of doors) {
    side.panel(area(x, 0.05, 1.42, 2.28), { colour: paint.door, relief: -0.5, roughness: 0.35 })
    for (const leaf of [0.1, 0.77]) side.window({ ...area(x + leaf, 1.12, 0.55, 1.02), frame: paint.door, frameWidth: 0.06 })
    side.panel(area(x + 0.69, 0.05, 0.035, 2.28), { colour: '#3b0f0c', relief: -0.8, roughness: 0.6 })
  }
  for (let x = 6.9; x < sideLength; x += 8.45) side.panel(area(x, beltline, 0.03, height - beltline), { colour: '#b9b8b1', relief: -0.4, roughness: 0.5 })
  return side.build('paintedMetal', saloon, { seed, dirt: 0.55, photoStrength: 0.35 })
}

const roofHeightAt = (z: number) => levels.eaves + (levels.ridge - levels.eaves) * Math.sqrt(Math.max(0, 1 - Math.abs(z / halfWidth) ** 2.4))

function createRoof() {
  const steps = 18
  const arch = Array.from({ length: steps + 1 }, (_, i) => -halfWidth + (i / steps) * halfWidth * 2).map((z) => new Vector2(z, roofHeightAt(z)))
  const geometry = new ExtrudeGeometry(new Shape(arch), { depth: length - noseBulge, bevelEnabled: false })
  return new Mesh(geometry.rotateY(-Math.PI / 2).translate(length / 2, 0, 0), grey)
}

function paintNose({ cabLights }: Car) {
  const [width, height] = [halfWidth * 2, levels.ridge - levels.floor + 0.02]
  const down = (level: number) => levels.ridge - level
  return paintedPanel({ width, height, pixelsPerMetre: 170 }, (wall, glow) => {
    wall.fillStyle = paint.grey
    wall.fillRect(0, 0, width, height)
    wall.fillStyle = paint.white
    wall.fillRect(0, down(levels.eaves + 0.02), width, levels.eaves - levels.stripe)
    wall.fillStyle = paint.red
    wall.fillRect(0, down(levels.stripe), width, levels.stripe - 1.18)
    wall.fillStyle = '#6d7376'
    wall.fillRect(0, down(1.18), width, 0.4)
    wall.fillStyle = paint.glass
    for (const [left, right] of [[0.1, 1.14], [1.27, 1.83], [1.96, 3]]) {
      wall.beginPath()
      wall.roundRect(left, down(3.34), right - left, 0.92, 0.09)
      wall.fill()
    }
    wall.strokeStyle = '#5b6063'
    wall.lineWidth = 0.02
    for (const [x, reach] of [[0.75, 0.32], [2.3, 0.32]]) {
      wall.beginPath()
      wall.moveTo(x, down(2.44))
      wall.lineTo(x + reach, down(2.98))
      wall.stroke()
    }
    for (const pen of [wall, glow]) {
      pen.save()
      pen.scale(0.01, 0.01)
      pen.textAlign = 'center'
      pen.fillStyle = pen === wall ? '#ffd873' : cabLights === 'off' ? '#000' : '#ffc14d'
      pen.font = '700 40px "Fira Sans"'
      pen.fillText('H', 155, down(2.83) * 100)
      pen.restore()
    }
    wall.save()
    wall.scale(0.01, 0.01)
    wall.fillStyle = '#eceae4'
    wall.textAlign = 'center'
    wall.font = 'italic 400 36px "Archivo Black"'
    wall.fillText('VR', 155, down(1.5) * 100)
    wall.restore()
    if (cabLights === 'leading') {
      const cabGlow = glow.createLinearGradient(0, down(3.34), 0, down(2.42))
      cabGlow.addColorStop(0, '#0d0a06')
      cabGlow.addColorStop(1, '#2a1f12')
      glow.globalCompositeOperation = 'lighter'
      glow.fillStyle = cabGlow
      glow.fillRect(0.1, down(3.34), 1.04, 0.92)
      glow.fillRect(1.96, down(3.34), 1.04, 0.92)
    }
  }, { roughness: 0.28 })
}

const noseDepthAt = (z: number, y: number) => {
  const roundness = 1 - Math.abs(z / halfWidth) ** 4
  const leaningBack = Math.max(0, y - levels.eaves + 0.1) * 0.42
  return -length / 2 + noseBulge * (1 - roundness) + leaningBack
}

function createNose(material: Material) {
  const [across, up] = [24, 20]
  const [positions, uvs]: [number[], number[]] = [[], []]
  for (let row = 0; row <= up; row++) {
    for (let column = 0; column <= across; column++) {
      const z = -halfWidth + (column / across) * halfWidth * 2
      const y = levels.floor + (row / up) * (roofHeightAt(z) - levels.floor)
      positions.push(noseDepthAt(z, y), y, z)
      uvs.push(column / across, (y - levels.floor + 0.02) / (levels.ridge - levels.floor + 0.02))
    }
  }
  const indices = Array.from({ length: up }, (_, row) => Array.from({ length: across }, (_, column) => {
    const a = row * (across + 1) + column
    const b = a + across + 1
    return [a, a + 1, b + 1, a, b + 1, b]
  })).flat(2)
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return new Mesh(geometry, material)
}

function lamp(z: number, y: number, radius: number, material: Material) {
  const lens = new Mesh(new CylinderGeometry(radius, radius, 0.08, 20).rotateZ(Math.PI / 2), material)
  lens.position.set(noseDepthAt(z, y) - 0.02, y, z)
  const rim = new Mesh(new CylinderGeometry(radius * 1.25, radius * 1.25, 0.07, 20).rotateZ(Math.PI / 2), slateMetal)
  rim.position.set(noseDepthAt(z, y) - 0.005, y, z)
  return [rim, lens]
}

function noseFittings(cabLights: CabLights) {
  const [white, tail] = [cabLights === 'leading' ? headlamp : darkLamp, cabLights === 'trailing' ? tailLamp : darkLamp]
  const plough = new Shape([[-1.4, 1.1], [1.4, 1.1], [1.15, 0.24], [-1.15, 0.24]].map(([x, y]) => new Vector2(x, y)))
  const ploughMesh = new Mesh(new ExtrudeGeometry(plough, { depth: 0.5, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(-length / 2 + 0.72, 0, 0), grey)
  return [
    ...[-1.12, 1.12].flatMap((z) => lamp(z, 1.62, 0.12, white)), ...[-0.86, 0.86].flatMap((z) => lamp(z, 1.62, 0.07, tail)), ...[-0.14, 0.14].flatMap((z) => lamp(z, 3.82, 0.11, white)),
    ploughMesh, box([-length / 2 - 0.12, 0.98, 0], [0.6, 0.3, 0.42], underframe), box([-length / 2 - 0.3, 0.98, 0], [0.22, 0.36, 0.3], slateMetal),
    ...[-1.2, 1.2].map((z) => box([-length / 2 + 0.2, 1.12, z], [0.34, 0.2, 0.26], underframe)),
  ]
}

function rod(from: [number, number, number], to: [number, number, number], thickness: number) {
  const [x, y] = [to[0] - from[0], to[1] - from[1]]
  const bar = box([(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2], [Math.hypot(x, y), thickness, thickness], slateMetal)
  bar.rotation.z = Math.atan2(y, x)
  return bar
}

function pantograph(at: number) {
  const [base, elbow, head] = [4.4, 4.86, 5.33]
  return [
    ...[-0.55, 0.55].flatMap((z) => [
      box([at, base, z], [2.2, 0.07, 0.07], slateMetal), rod([at - 0.75, base, z], [at - 1.3, elbow, z], 0.05), rod([at + 0.75, base, z], [at + 1.3, elbow, z], 0.05),
      rod([at - 1.3, elbow, z], [at - 0.1, head, z], 0.035), rod([at + 1.3, elbow, z], [at + 0.1, head, z], 0.035),
    ]),
    ...[-0.18, 0.18].map((x) => box([at + x, head + 0.02, 0], [0.06, 0.05, 1.75], slateMetal)),
    ...[-0.8, 0.8].flatMap((x) => [-0.55, 0.55].map((z) => box([at + x, 4.28, z], [0.14, 0.24, 0.14], white))),
  ]
}

function roofEquipment(hasPantograph: boolean) {
  const hump = (at: number, long: number, tall: number) => {
    const outline = new Shape([[-long / 2, 0], [-long / 2 + 0.25, tall], [long / 2 - 0.35, tall], [long / 2, 0]].map(([x, y]) => new Vector2(x, y)))
    return new Mesh(new ExtrudeGeometry(outline, { depth: 1.5, bevelEnabled: false }).translate(at, 4.12, -0.75), grey)
  }
  const louvres = Array.from({ length: 5 }, (_, i) => box([bodyFront + 1.35 + i * 0.22, 4.4, 0], [0.06, 0.2, 1.53], underframe))
  return [
    hump(bodyFront + 1.75, 2.2, 0.46), ...louvres, hump(bodyFront + 6.4, 1.3, 0.36), hump(4.4, 1.3, 0.34), hump(10.4, 1.5, 0.36),
    ...[-0.95, 0.95].map((z) => box([1, 4.06, z], [21, 0.05, 0.05], slateMetal)), ...(hasPantograph ? pantograph(7.3) : []),
  ]
}

function runningGear() {
  const bogie = (at: number) => [
    ...wheelsets([at - 1.3, at + 1.3], 0.46), ...[-1.08, 1.08].map((z) => box([at, 0.62, z], [3.3, 0.24, 0.16], underframe)),
    ...[-1.3, 0, 1.3].flatMap((x) => [-1.12, 1.12].map((z) => box([at + x, 0.55, z], [0.4, 0.34, 0.24], underframe))),
  ]
  const lockers = [[-4.6, 2.6], [-1.4, 2.9], [2, 2.2], [4.9, 2.4]].flatMap(([at, long]) => [box([at, 0.68, 0], [long, 0.56, 2.7], underframe), box([at, 0.72, 0], [long * 0.4, 0.3, 2.76], slateMetal)])
  return [...bogie(-9.3), ...bogie(9.1), ...lockers, box([0, 0.9, 0], [length - 1.4, 0.12, 2.9], underframe)]
}

function bodyShell(car: Car) {
  const offset = halfWidth + 0.012
  const [front, rear, tall] = [bodyFront, length / 2, levels.eaves - levels.floor]
  const middle = (front + rear) / 2
  return [
    box([middle, (levels.floor + levels.stripe) / 2, 0], [rear - front, levels.stripe - levels.floor, halfWidth * 2], red),
    box([middle, (levels.stripe + levels.eaves) / 2, 0], [rear - front, levels.eaves - levels.stripe, halfWidth * 2], white),
    wallPanel([front, -offset], [rear, -offset], levels.floor, tall, paintSide(car, false)), wallPanel([rear, offset], [front, offset], levels.floor, tall, paintSide(car, true)),
    createRoof(), box([length / 2 + 0.12, 2.15, 0], [0.45, 2.15, 1.25], bellows),
  ]
}

const glowVertex = /* glsl */ `varying vec2 vPlace; void main() { vPlace = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`

function headlightHaze() {
  const reach = 34
  const beam = new Mesh(new ConeGeometry(3.6, reach, 48, 8, true).rotateZ(-Math.PI / 2).translate(-length / 2 - reach / 2, 1.7, 0), new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vPlace; varying vec3 vNormalInView, vSight;
      void main() { vec4 inView = modelViewMatrix * vec4(position, 1.0); vPlace = uv; vNormalInView = normalMatrix * normal; vSight = inView.xyz; gl_Position = projectionMatrix * inView; }`,
    fragmentShader: /* glsl */ `
      varying vec2 vPlace; varying vec3 vNormalInView, vSight;
      void main() {
        float softEdge = pow(abs(dot(normalize(vNormalInView), normalize(vSight))), 2.0);
        float along = clamp(vPlace.y, 0.0, 1.0);
        gl_FragColor = vec4(vec3(1.0, 0.86, 0.6) * 0.075 * along * along * softEdge, 1.0);
      }`,
  }))
  const halo = (colour: string, size: number, y: number, z: number) => {
    const disc = new Mesh(new CircleGeometry(size, 32).rotateY(-Math.PI / 2), new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, vertexShader: glowVertex,
      fragmentShader: /* glsl */ `varying vec2 vPlace; void main() { gl_FragColor = vec4(${colour} * pow(max(0.0, 1.0 - length(vPlace - 0.5) * 2.0), 2.5), 1.0); }`,
    }))
    disc.position.set(-length / 2 - 0.12, y, z)
    return disc
  }
  return [beam, ...[-1.12, 1.12].map((z) => halo('vec3(1.6, 1.3, 0.85)', 0.95, 1.62, z)), halo('vec3(1.6, 1.3, 0.85)', 0.9, 3.82, 0)]
}

function createCar(car: Car, isCabFirst: boolean): Vehicle {
  const model = new Group()
  addAll(model, ...bodyShell(car), createNose(paintNose(car)), ...noseFittings(car.cabLights), ...roofEquipment(car.hasPantograph), ...runningGear())
  const oriented = new Group()
  model.rotation.y = isCabFirst ? 0 : Math.PI
  oriented.add(model)
  return { model: oriented, glows: car.cabLights === 'leading' ? headlightHaze() : [], length }
}

export const createCommuterTrain = (): Vehicle[] => [
  createCar({ cabLights: 'leading', hasPantograph: true, number: '6065', seed: 31 }, true),
  createCar({ cabLights: 'off', hasPantograph: false, number: '6265', seed: 32 }, false),
  createCar({ cabLights: 'off', hasPantograph: true, number: '6078', seed: 33 }, true),
  createCar({ cabLights: 'trailing', hasPantograph: false, number: '6278', seed: 34 }, false),
]
