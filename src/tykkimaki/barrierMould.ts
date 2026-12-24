import { ExtrudeGeometry, Mesh, Shape, type Material } from 'three'
import { spanLength, toWorld, type MapPoint } from '../kouvola/map'
import type { Land } from './land'
import { spotsAlong } from './map'

type Mould = { spacing: number; height: number; foot: number; paints: readonly Material[] }

function mouldProfile(height: number, foot: number) {
  const profile = new Shape()
  const half = [[foot / 2, 0], [foot / 2, height * 0.2], [foot * 0.34, height * 0.42], [foot * 0.27, height * 0.55], [foot * 0.3, height * 0.6], [foot * 0.3, height * 0.7], [foot * 0.24, height * 0.75], [foot * 0.2, height * 0.96], [foot * 0.14, height]]
  half.forEach(([x, y]) => profile.lineTo(x, y))
  ;[...half].reverse().forEach(([x, y]) => profile.lineTo(-x, y))
  return profile
}

export function mouldedBarrier(land: Land, line: MapPoint[], { spacing, height, foot, paints }: Mould) {
  const joints = spotsAlong(line, spacing).map(({ at }) => at)
  const profile = mouldProfile(height, foot)
  return joints.slice(1).map((to, i) => {
    const from = joints[i]
    const bevel = 0.035
    const length = spanLength(from, to) - 0.05
    const body = new ExtrudeGeometry(profile, { depth: length - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 2 }).translate(0, 0, bevel).rotateY(Math.PI / 2)
    const barrier = new Mesh(body, paints[i % paints.length])
    const [here, there] = [from, to].map((at) => toWorld(at, land.surfaceHeightAt(at) - 0.05))
    barrier.position.copy(here)
    barrier.rotation.set(0, Math.atan2(to[1] - from[1], to[0] - from[0]), Math.atan2(there.y - here.y, length), 'YXZ')
    return barrier
  })
}
