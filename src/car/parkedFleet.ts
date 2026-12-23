import { Color, Group, InstancedMesh, Matrix4, Mesh, type CubeTexture, type Object3D } from 'three'
import { toWorld, type MapPoint, type ParkedCar } from '../kouvola/map'
import { seededRandom } from '../seededRandom'
import { createCorolla } from './corolla'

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
  pattern.model.traverse((part: Object3D) => {
    if (!(part instanceof Mesh)) return
    const copies = new InstancedMesh(part.geometry, part.material, cars.length)
    spots.forEach((spot, i) => copies.setMatrixAt(i, spot.clone().multiply(part.matrixWorld)))
    if (pattern.painted.includes(part)) colours.forEach((colour, i) => copies.setColorAt(i, colour))
    copies.castShadow = copies.receiveShadow = true
    fleet.add(copies)
  })
  return fleet
}
