import { BoxGeometry, CylinderGeometry, Group, Mesh, type Material } from 'three'
import { creamPlaster, darkRecess, paleMetal, pinkPlaster, roofTile, slateMetal } from './buildingParts'
import { addAll, beam, gabledRoof, paintedPanel, prism, wallPanel } from './facade'
import { along, spanLength, toWorld, type MapPoint } from './map'
import { createSolidMaterial } from './wallMaterial'

const agedBoard = createSolidMaterial('#b0a08a', 'rawConcrete', { roughness: 0.9 })
const pillars: MapPoint[] = [[-126.6, 7.2], [-120.4, 7.9]]

function gatePillar(at: MapPoint) {
  const part = (width: number, height: number, bottom: number, material: Material) => {
    const block = new Mesh(new BoxGeometry(width, height, width), material)
    block.position.copy(toWorld(at, bottom + height / 2))
    block.rotation.y = 0.11
    return block
  }
  return [part(0.62, 0.25, 0, slateMetal), part(0.54, 2.05, 0.2, pinkPlaster), part(0.68, 0.07, 2.25, slateMetal), part(0.3, 0.16, 2.32, darkRecess)]
}

function boardFence(from: MapPoint, to: MapPoint) {
  const length = spanLength(from, to)
  const posts = Math.max(2, Math.round(length / 1.55))
  const boards = [0.24, 0.5, 0.76].map((height) => beam(along(from, to, 0, 0.05), along(from, to, length, 0.05), height, 0.13, 0.03, agedBoard))
  const uprights = Array.from({ length: posts + 1 }, (_, i) => {
    const at = (i * length) / posts
    return beam(along(from, to, at - 0.035), along(from, to, at + 0.035), 0, 1.02, 0.07, darkRecess)
  })
  return [...boards, ...uprights]
}

function pipeFence(from: MapPoint, to: MapPoint) {
  const length = spanLength(from, to)
  const rails = [0.32, 0.98].map((height) => beam(from, to, height, 0.035, 0.035, darkRecess))
  const uprights = Array.from({ length: Math.round(length / 2.3) + 1 }, (_, i) => {
    const post = new Mesh(new CylinderGeometry(0.028, 0.028, 1.05, 8), darkRecess)
    post.position.copy(toWorld(along(from, to, Math.min(length, i * 2.3)), 0.52))
    return post
  })
  return [...rails, ...uprights]
}

function rugBeatingRack(from: MapPoint, to: MapPoint) {
  const length = spanLength(from, to)
  return [
    ...[0, length].map((at) => beam(along(from, to, at - 0.03), along(from, to, at + 0.03), 0, 1.95, 0.06, darkRecess)),
    ...[1.15, 1.9].map((height) => beam(from, to, height, 0.055, 0.055, darkRecess)),
  ]
}

function shed() {
  const corners: MapPoint[] = [[-137.6, 16.6], [-132.6, 17.2], [-133, 20.6], [-138, 20]]
  const [southWest, southEast] = corners
  const eaves: MapPoint[] = [[-138.1, 16.1], [-132.1, 16.8], [-132.6, 21.1], [-138.5, 20.4]]
  const louvres = [0.55, 3].flatMap((start) => Array.from({ length: 5 }, (_, i) =>
    beam(along(southWest, southEast, start, 0.03), along(southWest, southEast, start + 1.4, 0.03), 1.45 + i * 0.13, 0.06, 0.06, darkRecess)))
  const cladding = Array.from({ length: 9 }, (_, i) => beam(along(southWest, southEast, 0, 0.012), along(southWest, southEast, spanLength(southWest, southEast), 0.012), 0.2 + i * 0.24, 0.012, 0.03, slateMetal))
  return [prism(corners, 0, 2.3, creamPlaster), ...cladding, ...louvres, gabledRoof(eaves, 2.3, 0.95, roofTile, { hasGables: false }), gabledRoof(corners, 2.3, 0.82, creamPlaster)]
}

function noticeBoard(at: MapPoint, width: number, height: number, lines: string[], ground: string, ink: string) {
  const face = paintedPanel({ width, height, pixelsPerMetre: 180 }, (surface, glow) => {
    glow.globalAlpha = 0.06
    for (const pen of [surface, glow]) {
      pen.fillStyle = ground
      pen.fillRect(0, 0, width, height)
      pen.save()
      pen.scale(0.01, 0.01)
      pen.fillStyle = ink
      lines.forEach((line, i) => {
        pen.font = `700 ${i === 0 ? 13 : 9}px "Fira Sans"`
        pen.fillText(line, 6, 18 + i * 14, width * 100 - 12)
      })
      pen.restore()
    }
  })
  const [left, right]: MapPoint[] = [[at[0] - width / 2, at[1] - width * 0.055], [at[0] + width / 2, at[1] + width * 0.055]]
  const legs = [0.12, width - 0.12].map((offset) => beam(along(left, right, offset - 0.02, -0.03), along(left, right, offset + 0.02, -0.03), 0, 1.25 + height, 0.04, paleMetal))
  return [wallPanel(left, right, 1.2, height, face), ...legs]
}

export function createYardGate() {
  const gate = new Group()
  const [west, east] = pillars
  addAll(gate,
    ...pillars.flatMap(gatePillar),
    ...boardFence([-132.4, 15.6], [west[0] - 0.3, west[1] + 0.2]),
    ...boardFence([east[0] + 0.3, east[1] + 0.05], [-115.5, 8.5]),
    ...shed(),
    ...pipeFence([-166, 14.6], [-138.2, 17.4]),
    ...rugBeatingRack([-145.4, 18], [-142.6, 18.3]), ...rugBeatingRack([-160.4, 16.6], [-157.6, 16.9]),
    ...noticeBoard([-119.2, 7.6], 0.72, 1.05, ['PYSÄKÖINTI', 'Vain asukkaille', 'Hallituskatu 1'], '#e8e8e4', '#1a2c5c'),
    ...noticeBoard([-117.6, 7.9], 1.15, 1.2, ['HALLITUSKATU 1', 'A  B  C  D', 'Opaskartta'], '#dfe5df', '#24402f'))
  return gate
}
