import { Color, Group, InstancedMesh, Matrix4, Mesh, type CubeTexture, type Object3D } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { groupedBy, splitIntoDistricts } from '../kouvola/districts'
import { toWorld, type MapPoint, type ParkedCar } from '../kouvola/map'
import { seededRandom } from '../seededRandom'
import { createCorolla } from './corolla'

function meshesOf(model: Object3D) {
  const meshes: Mesh[] = []
  model.traverse((part) => { if (part instanceof Mesh) meshes.push(part) })
  return meshes
}

function mergeParts(parts: Mesh[]) {
  const toFirst = parts[0].matrixWorld.clone().invert()
  const isIndexed = parts.every(({ geometry }) => geometry.index)
  return mergeGeometries(parts.map(({ geometry, matrixWorld }) => (isIndexed || !geometry.index ? geometry.clone() : geometry.toNonIndexed()).applyMatrix4(toFirst.clone().multiply(matrixWorld))))
}

export function createParkedFleet(cars: ParkedCar[], surroundings: CubeTexture, groundHeightAt: (point: MapPoint) => number = () => 0) {
  const pattern = createCorolla('#ffffff', surroundings, 'parked')
  pattern.lights.uDriver.value = pattern.lights.uTailLight.value = pattern.lights.uHeadlight.value = 0
  pattern.model.updateMatrixWorld(true)
  const random = seededRandom(24)
  const spots = cars.map(({ at, heading }) => {
    const place = new Matrix4().makeRotationY(heading).setPosition(toWorld(at, groundHeightAt(at)))
    const isEstate = random() < 0.4
    return place.scale(new Group().scale.set(isEstate ? 1.07 : 1, isEstate ? 1.05 : 1, isEstate ? 1.03 : 1))
  })
  const colours = cars.map(({ colour }) => new Color(colour))
  const fleet = new Group()
  groupedBy(meshesOf(pattern.model), ({ material }) => material).forEach((parts) => {
    const copies = new InstancedMesh(mergeParts(parts), parts[0].material, cars.length)
    spots.forEach((spot, i) => copies.setMatrixAt(i, spot.clone().multiply(parts[0].matrixWorld)))
    if (pattern.painted.includes(parts[0])) colours.forEach((colour, i) => copies.setColorAt(i, colour))
    copies.castShadow = copies.receiveShadow = true
    fleet.add(splitIntoDistricts(copies))
  })
  return fleet
}
