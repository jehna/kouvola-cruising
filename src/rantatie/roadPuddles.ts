import { ClampToEdgeWrapping, DataTexture, DataUtils, HalfFloatType, LinearFilter, RedFormat, RepeatWrapping } from 'three'
import type { MapPoint } from '../kouvola/map'
import { puddleEdges, smoothstep, valueNoise } from '../kouvola/puddles'
import { crossSection, type Land } from './land'

const texelsPerMetre = 3
export const puddlePattern = { length: 900, width: 8 }
const [columns, rows] = [puddlePattern.length * texelsPerMetre, puddlePattern.width * texelsPerMetre]
const noiseCells = 90
const octaves = [[1, 0.5, 0], [2, 0.25, 7.1], [4, 0.125, 3.7], [8, 0.0625, 0]] as const
const dryness = 0.115

const wheelTrack = (left: number) => Math.exp(-(((Math.abs(Math.abs(left) - 1.75) - 0.72) / 0.35) ** 2))
const kerbside = (left: number) => smoothstep(2.4, 3.4, Math.abs(left))

function dampnessAt(along: number, left: number) {
  const patches = octaves.reduce((sum, [scale, strength, shift]) => (
    sum + strength * valueNoise((along / puddlePattern.length) * noiseCells * scale, left * 0.3 * scale + shift + 40, noiseCells * scale)
  ), 0)
  return patches + 0.045 * wheelTrack(left) + 0.04 * kerbside(left) - dryness
}

const dampness = Float32Array.from({ length: columns * rows }, (_, i) =>
  dampnessAt(((i % columns) + 0.5) / texelsPerMetre, (Math.floor(i / columns) + 0.5) / texelsPerMetre - puddlePattern.width / 2))

export function createRoadDampnessTexture() {
  const texture = new DataTexture(Uint16Array.from(dampness, DataUtils.toHalfFloat), columns, rows, RedFormat, HalfFloatType, undefined, RepeatWrapping, ClampToEdgeWrapping, LinearFilter, LinearFilter)
  texture.needsUpdate = true
  return texture
}

export const createPuddleProbe = (land: Land) => (point: MapPoint) => {
  const place = land.roadPlaceAt(point)
  if (!place || Math.abs(place.left) > crossSection.halfRoad) return 0
  const column = Math.floor((place.along % puddlePattern.length) * texelsPerMetre)
  const row = Math.floor((place.left + puddlePattern.width / 2) * texelsPerMetre)
  return smoothstep(puddleEdges.from, puddleEdges.to, dampness[row * columns + column] + 0.025)
}
