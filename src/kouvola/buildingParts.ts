import { BoxGeometry, CylinderGeometry, DoubleSide, Mesh } from 'three'
import { seededRandom } from '../seededRandom'
import { toWorld, type MapPoint } from './map'
import { createSolidMaterial } from './wallMaterial'

export const steelBlue = createSolidMaterial('#34507f', 'paintedMetal', { roughness: 0.42, metalness: 0.45 })
export const paleMetal = createSolidMaterial('#b4b7ba', 'paintedMetal', { roughness: 0.4, metalness: 0.5 })
export const slateMetal = createSolidMaterial('#3c434d', 'paintedMetal', { roughness: 0.5, metalness: 0.3 })
export const paintedConcrete = createSolidMaterial('#cdcdc8', 'paintedConcrete')
export const rawConcrete = createSolidMaterial('#8d8a84', 'rawConcrete')
export const creamPlaster = createSolidMaterial('#dccda4', 'creamPlaster')
export const pinkPlaster = createSolidMaterial('#d8a792', 'wornPlaster')
export const tanColumn = createSolidMaterial('#a39a8b', 'rawConcrete')
export const darkRecess = createSolidMaterial('#1b1c20', 'paintedMetal')
export const roofTile = createSolidMaterial('#8a4230', 'wornPlaster')
roofTile.side = DoubleSide

export function roofDetails(footprintCentre: MapPoint, height: number, seed: number) {
  const random = seededRandom(seed)
  const vents = Array.from({ length: 5 }, () => {
    const size = 0.5 + random() * 1.1
    const vent = new Mesh(new BoxGeometry(size, size * 1.2, size), paleMetal)
    vent.position.copy(toWorld([footprintCentre[0] + (random() - 0.5) * 11, footprintCentre[1] + (random() - 0.5) * 11], height + size * 0.6))
    return vent
  })
  const mast = new Mesh(new CylinderGeometry(0.03, 0.05, 4.5), paleMetal)
  mast.position.copy(toWorld(footprintCentre, height + 2.2))
  return [...vents, mast]
}
