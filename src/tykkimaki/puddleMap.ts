import { DataTexture, DataUtils, HalfFloatType, LinearFilter, MirroredRepeatWrapping, RedFormat, RepeatWrapping } from 'three'
import type { MapPoint } from '../kouvola/map'
import { puddleEdges, smoothstep, valueNoise } from '../kouvola/puddles'

export const patternSize = 128
const texelsPerMetre = 4
const texels = patternSize * texelsPerMetre
const octaves = [[1, 0.5, 0], [2, 0.25, 7.1], [4, 0.125, 3.7], [8, 0.0625, 0]] as const
const dryness = 0.1
const cells = 18

const dampnessAt = (east: number, north: number) =>
  octaves.reduce((sum, [scale, strength, shift]) => sum + strength * valueNoise((east / patternSize) * cells * scale, north * 0.21 * scale + shift, cells * scale), 0) - dryness

const dampness = Float32Array.from({ length: texels * texels }, (_, i) => dampnessAt(((i % texels) + 0.5) / texelsPerMetre, (Math.floor(i / texels) + 0.5) / texelsPerMetre))

export function createDampnessPattern() {
  const texture = new DataTexture(Uint16Array.from(dampness, DataUtils.toHalfFloat), texels, texels, RedFormat, HalfFloatType, undefined, RepeatWrapping, MirroredRepeatWrapping, LinearFilter, LinearFilter)
  texture.needsUpdate = true
  return texture
}

const wrapped = (x: number, period: number) => ((x % period) + period) % period

export function patternPuddleAt([east, north]: MapPoint) {
  const row = wrapped(north, 2 * patternSize)
  const mirroredRow = row < patternSize ? row : 2 * patternSize - row
  const [x, y] = [wrapped(east, patternSize), mirroredRow].map((metres) => Math.min(texels - 1, Math.floor(metres * texelsPerMetre)))
  return smoothstep(puddleEdges.from, puddleEdges.to, dampness[y * texels + x] + 0.025)
}
