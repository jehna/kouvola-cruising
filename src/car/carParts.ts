import { BoxGeometry, CylinderGeometry, Group, LatheGeometry, Mesh, MeshStandardMaterial, Vector2, type BufferGeometry, type Material } from 'three'
import { isLightScene } from '../atmosphere/sceneDetail'
import { mergeByMaterial } from '../kouvola/mergeByMaterial'
import type { Stance } from './vehicle'

type Spot = readonly [forward: number, up: number, right: number]

export const rubber = new MeshStandardMaterial({ color: '#0d0d0f', roughness: 0.88 })
export const blackPlastic = new MeshStandardMaterial({ color: '#0c0c0e', roughness: 0.7 })
export const shadedInside = new MeshStandardMaterial({ color: '#0c0c0e', roughness: 0.8, side: 2 })

export function placed(geometry: BufferGeometry, material: Material, [x, y, z]: Spot) {
  const part = new Mesh(geometry, material)
  part.position.set(x, y, z)
  return part
}

export const box = (size: Spot, material: Material, at: Spot) => placed(new BoxGeometry(...size), material, at)

export const mirrored = (create: (side: 1 | -1) => Mesh[]) => [...create(1), ...create(-1)]

export function wheelArch(radius: number, width: number, at: Spot, reach = 1.15) {
  const arc = new CylinderGeometry(radius, radius, width, 20, 1, true, Math.PI * (1 - reach / 2), Math.PI * reach)
  return placed(arc.rotateX(Math.PI / 2), shadedInside, at)
}

export const turned = (profile: readonly (readonly [radius: number, across: number])[], roundness: number) =>
  new LatheGeometry(profile.map(([radius, across]) => new Vector2(radius, across)), isLightScene ? Math.round(roundness * 0.65) : roundness).rotateX(Math.PI / 2)

export function mergeParts(parts: Mesh[]) {
  const loose = new Group()
  loose.add(...parts)
  return mergeByMaterial(loose)
}

export function mountWheels({ wheelbaseHalf, wheelRadius, halfTrack }: Stance, createWheel: () => Mesh[]) {
  const pattern = mergeParts(createWheel())
  const wheels = ([[1, -1], [1, 1], [-1, -1], [-1, 1]] as const).map(([axle, side]) => {
    const face = pattern.clone()
    face.rotation.y = side === 1 ? 0 : Math.PI
    const rolling = new Group()
    rolling.add(face)
    const mount = new Group()
    mount.position.set(axle * wheelbaseHalf, wheelRadius, side * halfTrack)
    mount.add(rolling)
    return { mount, rolling }
  })
  return { mounts: wheels.map(({ mount }) => mount), rollingWheels: wheels.map(({ rolling }) => rolling) }
}
