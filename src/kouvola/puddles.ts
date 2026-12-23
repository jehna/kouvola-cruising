import { DataTexture, DataUtils, HalfFloatType, LinearFilter, RedFormat } from 'three'
import { mapBounds, type MapPoint } from './map'

const texelsPerMetre = 3
const width = (mapBounds.east - mapBounds.west) * texelsPerMetre
const height = (mapBounds.north - mapBounds.south) * texelsPerMetre

const fract = (x: number) => x - Math.floor(x)
export const smoothstep = (low: number, high: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - low) / (high - low)))
  return t * t * (3 - 2 * t)
}

function hash(x: number, y: number) {
  const [a, b] = [fract(x * 0.1031), fract(y * 0.1137)]
  const mixed = a * (b + 33.33) + b * (a + 41.7)
  return fract((a + mixed) * (b + mixed) * 17.13)
}

export function valueNoise(x: number, y: number, period = Infinity) {
  const [column, row] = [Math.floor(x), Math.floor(y)]
  const [fx, fy] = [smoothstep(0, 1, x - column), smoothstep(0, 1, y - row)]
  const [left, right] = [column % period, (column + 1) % period]
  const lower = hash(left, row) * (1 - fx) + hash(right, row) * fx
  const upper = hash(left, row + 1) * (1 - fx) + hash(right, row + 1) * fx
  return lower * (1 - fy) + upper * fy
}

const octaves = [[1, 0.5, 0], [2.03, 0.25, 7.1], [4.1, 0.125, 3.7], [8.3, 0.0625, 0]] as const

const dampnessAt = (east: number, north: number) =>
  octaves.reduce((sum, [scale, strength, shift]) => sum + strength * valueNoise(east * 0.13 * scale + shift, -north * 0.21 * scale + shift), 0)

const dampness = Float32Array.from({ length: width * height }, (_, i) =>
  dampnessAt(mapBounds.west + ((i % width) + 0.5) / texelsPerMetre, mapBounds.south + (Math.floor(i / width) + 0.5) / texelsPerMetre))

export const puddleEdges = { from: 0.47, to: 0.6 }

export function createDampnessTexture() {
  const texture = new DataTexture(Uint16Array.from(dampness, DataUtils.toHalfFloat), width, height, RedFormat, HalfFloatType)
  texture.minFilter = texture.magFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}

export function puddleDepthAt([east, north]: MapPoint) {
  const [column, row] = [Math.floor((east - mapBounds.west) * texelsPerMetre), Math.floor((north - mapBounds.south) * texelsPerMetre)]
  const isOnMap = column >= 0 && column < width && row >= 0 && row < height
  return isOnMap ? smoothstep(puddleEdges.from, puddleEdges.to, dampness[row * width + column] + 0.025) : 0
}
