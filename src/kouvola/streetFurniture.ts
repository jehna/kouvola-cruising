import {
  AdditiveBlending, BoxGeometry, ConeGeometry, CylinderGeometry, DodecahedronGeometry, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  SphereGeometry, Vector3, type Object3D,
} from 'three'
import { seededRandom } from '../seededRandom'
import { addAll, beam, neon, paintedPanel, prism, wallPanel } from './facade'
import { createSolidMaterial } from './wallMaterial'
import { along, spanLength, busShelterLine, signPosts, trafficLightPosts, barricades, lampPosts, toWorld, type MapPoint, type Wall } from './map'

const galvanised = new MeshStandardMaterial({ color: '#7d8284', roughness: 0.5, metalness: 0.6 })
const darkSteel = new MeshStandardMaterial({ color: '#23282c', roughness: 0.5, metalness: 0.4 })
const concrete = new MeshStandardMaterial({ color: '#8f8b84', roughness: 0.9 })

export const lampHeight = 9.4

function pole(at: MapPoint, height: number, radius: number, material = galvanised) {
  const mesh = new Mesh(new CylinderGeometry(radius * 0.7, radius, height, 10), material)
  mesh.position.copy(toWorld(at, height / 2))
  return mesh
}

function box(at: MapPoint, bottom: number, [width, height, depth]: [number, number, number], material: MeshStandardMaterial, turn = 0.11) {
  const mesh = new Mesh(new BoxGeometry(width, height, depth), material)
  mesh.position.copy(toWorld(at, bottom + height / 2))
  mesh.rotation.y = turn
  return mesh
}

const sodium = neon('#ffb163', 9)

const streetLamp = (at: MapPoint) => [
  pole(at, lampHeight, 0.12), box(at, lampHeight, [1.15, 0.24, 0.62], galvanised), box(at, lampHeight - 0.05, [0.9, 0.06, 0.46], sodium),
]

export function createLampBeams() {
  const haze = new MeshBasicMaterial({ color: '#ff9a45', transparent: true, opacity: 0.028, blending: AdditiveBlending, depthWrite: false, fog: false })
  const beams = new Group()
  for (const at of lampPosts) {
    for (const radius of [1.6, 3, 4.6]) {
      const cone = new Mesh(new ConeGeometry(radius, lampHeight, 28, 1, true), haze)
      cone.position.copy(toWorld(at, lampHeight / 2))
      beams.add(cone)
    }
  }
  return beams
}

export function barricade([from, to]: Wall): Object3D[] {
  const length = spanLength(from, to)
  const board = paintedPanel({ width: length, height: 0.32, pixelsPerMetre: 40 }, (wall, glow) => {
    for (const [pen, yellow, red] of [[wall, '#ffcf1a', '#d3261c'], [glow, '#2e2205', '#260503']] as const) {
      pen.fillStyle = yellow
      pen.fillRect(0, 0, length, 0.32)
      pen.fillStyle = red
      for (let x = -0.3; x < length; x += 0.6) {
        pen.beginPath()
        ;[[x, 0.32], [x + 0.3, 0.32], [x + 0.6, 0], [x + 0.3, 0]].forEach(([px, py]) => pen.lineTo(px, py))
        pen.fill()
      }
    }
  })
  board.side = 2
  const parts: Object3D[] = [wallPanel(from, to, 0.88, 0.32, board), wallPanel(from, to, 0.42, 0.32, board)]
  const amber = neon('#ff9a1f', 7)
  for (let metres = 0.4; metres < length; metres += 2.6) {
    const foot = along(from, to, metres)
    const lamp = new Mesh(new SphereGeometry(0.1, 12, 8), amber)
    lamp.position.copy(toWorld(foot, 1.36))
    parts.push(pole(foot, 1.26, 0.035, darkSteel), box(foot, 0, [0.7, 0.12, 0.3], concrete, Math.PI / 2), lamp)
  }
  return parts
}

function busShelter(): Object3D[] {
  const [west, east] = busShelterLine
  const glass = new MeshStandardMaterial({ color: '#9fc0c4', roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.26 })
  const posts = [0, 2.5, 5].flatMap((metres) => [pole(along(west, east, metres), 2.4, 0.05, darkSteel), pole(along(west, east, metres, -1.5), 2.4, 0.05, darkSteel)])
  const advert = paintedPanel({ width: 1.25, height: 1.8, pixelsPerMetre: 140 }, (wall, glow) => {
    for (const pen of [wall, glow]) {
      const sky = pen.createLinearGradient(0, 0, 0, 1.8)
      sky.addColorStop(0, '#2338a8')
      sky.addColorStop(0.6, '#ff6b9c')
      sky.addColorStop(1, '#ffc24a')
      pen.fillStyle = sky
      pen.fillRect(0, 0, 1.25, 1.8)
      pen.save()
      pen.scale(0.01, 0.01)
      pen.fillStyle = '#fff'
      pen.font = 'italic 800 21px Helvetica'
      pen.fillText('KESÄ -98', 13, 40)
      pen.font = '700 9px Helvetica'
      pen.fillText('Kouvolan yössä tavataan', 9, 162)
      pen.restore()
    }
  })
  return [
    ...posts, beam(along(west, east, 0, -0.75), along(west, east, 5, -0.75), 2.4, 0.1, 1.9, darkSteel),
    beam(west, east, 0.35, 1.9, 0.03, glass), beam(along(west, east, 0.6, -0.4), along(west, east, 3.6, -0.4), 0.45, 0.06, 0.4, concrete),
    wallPanel(along(west, east, 3.7, 0.06), along(west, east, 4.95, 0.06), 0.4, 1.8, advert),
  ]
}

function bollardRow(): Object3D[] {
  const [west, east]: MapPoint[] = [[-120, -34], [-41, -25]]
  const count = 24
  return Array.from({ length: count }, (_, i) => pole(along(west, east, (spanLength(west, east) * i) / (count - 1)), 1.05, 0.06, darkSteel))
}

const signPlate = new MeshStandardMaterial({ color: '#8e9396', roughness: 0.5, metalness: 0.5 })

function crossingSigns(): Object3D[] {
  const face = paintedPanel({ width: 1, height: 1, pixelsPerMetre: 160 }, (wall, glow) => {
    glow.globalAlpha = 0.12
    for (const pen of [wall, glow]) {
      const polygon = (corners: number[][], colour: string) => {
        pen.fillStyle = colour
        pen.beginPath()
        corners.forEach(([x, y]) => pen.lineTo(x, y))
        pen.fill()
      }
      polygon([[0, 0], [1, 0], [1, 1], [0, 1]], '#e9ecef')
      polygon([[0.03, 0.03], [0.97, 0.03], [0.97, 0.97], [0.03, 0.97]], '#1550b0')
      polygon([[0.5, 0.1], [0.92, 0.88], [0.08, 0.88]], '#f4f5f3')
      polygon([[0.46, 0.4], [0.55, 0.4], [0.57, 0.6], [0.47, 0.6]], '#111')
      polygon([[0.47, 0.58], [0.54, 0.58], [0.42, 0.82], [0.36, 0.8]], '#111')
      polygon([[0.51, 0.58], [0.57, 0.58], [0.66, 0.8], [0.6, 0.82]], '#111')
      polygon([[0.47, 0.42], [0.5, 0.46], [0.4, 0.58], [0.37, 0.55]], '#111')
      polygon([[0.53, 0.42], [0.56, 0.41], [0.65, 0.53], [0.62, 0.56]], '#111')
      pen.beginPath()
      pen.arc(0.515, 0.335, 0.05, 0, Math.PI * 2)
      pen.fill()
    }
  })
  const [size, bottom, poleRadius] = [0.72, 2.2, 0.045]
  return signPosts.flatMap(([east, north]) => {
    const [south, up]: MapPoint[] = [[east, north - size / 2], [east, north + size / 2]]
    const clearOfPole = poleRadius + 0.012
    return [
      pole([east, north], 3, poleRadius),
      ...[clearOfPole, -clearOfPole].map((outward) => beam(along(south, up, 0, outward), along(south, up, size, outward), bottom, size, 0.012, signPlate)),
      wallPanel(along(south, up, 0, clearOfPole + 0.008), along(south, up, size, clearOfPole + 0.008), bottom, size, face),
      wallPanel(along(south, up, size, -clearOfPole - 0.008), along(south, up, 0, -clearOfPole - 0.008), bottom, size, face),
    ]
  })
}

function scandicCorner(): Object3D[] {
  const red = new MeshStandardMaterial({ color: '#a3261e', roughness: 0.6 })
  const cloth = new MeshStandardMaterial({ color: '#1c1b20', roughness: 0.85, side: 2 })
  const [west, east]: MapPoint[] = [[13.4, 42.6], [36, 45.2]]
  const length = spanLength(west, east)
  const pillars = Array.from({ length: 10 }, (_, i) => box(along(west, east, (i * length) / 9), 0, [0.34, 1.15, 0.34], red))
  const rails = [0.35, 0.62, 0.9].map((height) => beam(west, east, height, 0.07, 0.05, red))
  const parasols = [3, 7.6, 12.2, 16.8, 20.6].flatMap((metres) => {
    const at = along(west, east, metres, -2)
    const shade = new Mesh(new ConeGeometry(1.7, 0.6, 8, 1, true), cloth)
    shade.position.copy(toWorld(at, 2.6))
    return [shade, pole(at, 2.7, 0.035), box(at, 0, [0.8, 0.74, 0.8], darkSteel)]
  })
  const [benchWest, benchEast]: MapPoint[] = [[11.2, 32.2], [13, 32.4]]
  const bench = [beam(benchWest, benchEast, 0.42, 0.05, 0.42, concrete), beam(along(benchWest, benchEast, 0, -0.22), along(benchWest, benchEast, 1.8, -0.22), 0.62, 0.3, 0.05, concrete),
    ...[0.25, 1.55].map((at) => beam(along(benchWest, benchEast, at - 0.04), along(benchWest, benchEast, at + 0.04), 0, 0.42, 0.4, darkSteel))]
  return [...pillars, ...rails, ...parasols, ...bench]
}

function hotelFlagpoles(): Object3D[] {
  const white = new MeshStandardMaterial({ color: '#e4e6e8', roughness: 0.35, metalness: 0.2 })
  const cloth = new MeshStandardMaterial({ color: '#b3211c', roughness: 0.85, side: 2 })
  return [91, 96.5, 102, 107.5].flatMap((north): Object3D[] => {
    const at: MapPoint = [-9.2 - (north - 91) * 0.11, north]
    const flag = new Mesh(new BoxGeometry(0.02, 1.9, 0.85), cloth)
    flag.position.copy(toWorld([at[0], at[1] - 0.5], 9.4))
    return [pole(at, 11, 0.09, white), flag]
  })
}

function lampPostAdvert(): Object3D[] {
  const post: MapPoint = [9.8, -1.1]
  const [width, height, bottom] = [1.25, 1.75, 3.3]
  const poster = paintedPanel({ width, height, pixelsPerMetre: 150 }, (wall, glow) => {
    glow.globalAlpha = 0.55
    for (const pen of [wall, glow]) {
      const dusk = pen.createLinearGradient(0, 0, 0, height)
      dusk.addColorStop(0, '#ffc21f')
      dusk.addColorStop(1, '#f0851c')
      pen.fillStyle = dusk
      pen.fillRect(0, 0, width, height)
      pen.save()
      pen.scale(0.01, 0.01)
      pen.textAlign = 'center'
      pen.fillStyle = '#3a1608'
      pen.font = '400 21px "Archivo Black"'
      pen.fillText('TIVOLI', 62, 32)
      pen.font = '400 34px "Kaushan Script"'
      pen.fillText('Tykkimäki', 62, 72, 112)
      pen.font = '700 11px "Fira Sans"'
      pen.fillText('Auki koko kesän', 62, 158)
      pen.lineWidth = 3
      pen.strokeStyle = '#3a1608'
      pen.beginPath()
      pen.arc(62, 113, 25, 0, Math.PI * 2)
      for (let spoke = 0; spoke < 4; spoke++) {
        const [x, y] = [Math.cos((spoke * Math.PI) / 4) * 25, Math.sin((spoke * Math.PI) / 4) * 25]
        pen.moveTo(62 - x, 113 - y)
        pen.lineTo(62 + x, 113 + y)
      }
      pen.stroke()
      pen.restore()
    }
  })
  const [near, far]: MapPoint[] = [[post[0] + 0.02, post[1] - 0.16 - width], [post[0] + 0.02, post[1] - 0.16]]
  return [
    beam(near, far, bottom - 0.04, height + 0.08, 0.12, darkSteel),
    wallPanel(along(near, far, 0, 0.07), along(near, far, width, 0.07), bottom, height, poster),
    wallPanel(along(near, far, width, -0.07), along(near, far, 0, -0.07), bottom, height, poster),
    ...[bottom + 0.15, bottom + height - 0.2].map((level) => beam(far, post, level, 0.05, 0.05, galvanised)),
  ]
}

function trafficLights(): Object3D[] {
  const amber = neon('#ffae22', 9)
  return trafficLightPosts.flatMap((at) => {
    const lens = new Mesh(new SphereGeometry(0.11, 12, 8), amber)
    lens.position.copy(toWorld([at[0] - 0.18, at[1]], 3))
    return [pole(at, 3.5, 0.07), box(at, 2.55, [0.3, 0.95, 0.32], darkSteel), lens]
  })
}

function terrace(): Object3D[] {
  const random = seededRandom(8)
  const parasol = new MeshStandardMaterial({ color: '#0f8a4a', roughness: 0.8, side: 2 })
  const flowers = ['#d8447a', '#e9c53a', '#c93030'].map((color) => new MeshStandardMaterial({ color, roughness: 0.8 }))
  const furniture = Array.from({ length: 6 }, (_, i): Object3D[] => {
    const at: MapPoint = [-37 + i * 3.3, -30.2 + i * 0.4 + random() * 0.5]
    const shade = new Mesh(new ConeGeometry(1.3, 0.55, 8, 1, true), parasol)
    shade.position.copy(toWorld(at, 2.45))
    const table = new Mesh(new CylinderGeometry(0.42, 0.42, 0.04, 16), galvanised)
    table.position.copy(toWorld(at, 0.8))
    const chairs = [0, 2.1, 4.2].map((turn) => box([at[0] + Math.cos(turn) * 0.85, at[1] + Math.sin(turn) * 0.85], 0.1, [0.4, 0.75, 0.4], darkSteel, turn))
    return [shade, table, pole(at, 2.5, 0.03), ...chairs]
  }).flat()
  const planters = Array.from({ length: 6 }, (_, i): Object3D[] => {
    const at: MapPoint = [-38 + i * 3.8, -26.6 + i * 0.44]
    const blooms = Array.from({ length: 14 }, () => {
      const bloom = new Mesh(new DodecahedronGeometry(0.08 + random() * 0.07), flowers[Math.floor(random() * 3)])
      bloom.position.copy(toWorld([at[0] + (random() - 0.5) * 1.3, at[1] + (random() - 0.5) * 0.4], 0.62 + random() * 0.18))
      return bloom
    })
    return [box(at, 0.08, [1.6, 0.5, 0.6], concrete), ...blooms]
  }).flat()
  return [...furniture, ...planters]
}

function weatheredBoulder(radius: number, random: () => number) {
  const geometry = new IcosahedronGeometry(radius, 5)
  const positions = geometry.getAttribute('position')
  const facets = Array.from({ length: 11 }, () => ({
    direction: new Vector3(random() - 0.5, random() - 0.4, random() - 0.5).normalize(), reach: radius * (0.62 + random() * 0.3),
  }))
  for (let i = 0; i < positions.count; i++) {
    const point = new Vector3().fromBufferAttribute(positions, i)
    for (const { direction, reach } of facets) {
      const excess = point.dot(direction) - reach
      if (excess > 0) point.addScaledVector(direction, -excess * 0.93)
    }
    point.addScaledVector(point.clone().normalize(), 0.035 * Math.sin(point.x * 7 + point.y * 5) * Math.sin(point.z * 6 + point.y * 9))
    positions.setXYZ(i, point.x, point.y, point.z)
  }
  geometry.computeVertexNormals()
  return geometry
}

function graniteOutcrop(): Object3D[] {
  const random = seededRandom(77)
  const granite = createSolidMaterial('#8d817a', 'rawConcrete', { roughness: 0.95 })
  return Array.from({ length: 30 }, () => {
    const boulder = new Mesh(weatheredBoulder(1.2 + random() * 1.5, random), granite)
    boulder.position.copy(toWorld([-88 + random() * 11, 12.5 + random() * 9], random() * 1.4))
    boulder.rotation.y = random() * 6
    boulder.scale.set(1.35, 0.8, 1.1)
    return boulder
  })
}

export function createStreetFurniture() {
  const furniture = new Group()
  const hedge = new MeshStandardMaterial({ color: '#1c2a16', roughness: 1 })
  addAll(furniture,
    ...lampPosts.flatMap(streetLamp), ...barricades.flatMap(barricade), ...busShelter(), ...bollardRow(), ...crossingSigns(),
    ...trafficLights(), ...terrace(), ...graniteOutcrop(),
    prism([[17, -8.2], [31, -9.1], [33.9, -14], [35.9, -20], [36.6, -25], [38.4, -25], [38.4, -20], [35.6, -13], [32, -7.8], [17, -7]], 0, 0.7, hedge),
    ...lampPostAdvert(), ...scandicCorner(), ...hotelFlagpoles())
  return furniture
}
