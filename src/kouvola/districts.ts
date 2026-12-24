import { Color, Group, InstancedMesh, Matrix4 } from 'three'
import { isLightScene } from '../atmosphere/sceneDetail'

export function groupedBy<Item, Key>(items: readonly Item[], keyOf: (item: Item) => Key) {
  const groups = new Map<Key, Item[]>()
  for (const item of items) {
    const group = groups.get(keyOf(item))
    if (group) group.push(item)
    else groups.set(keyOf(item), [item])
  }
  return groups
}

const districtSize = isLightScene ? 96 : 48

export function splitIntoDistricts(whole: InstancedMesh) {
  const matrices = Array.from({ length: whole.count }, (_, i) => {
    const matrix = new Matrix4()
    whole.getMatrixAt(i, matrix)
    return matrix
  })
  const districtOf = ({ elements }: Matrix4) => `${Math.floor(elements[12] / districtSize)},${Math.floor(elements[14] / districtSize)}`
  const districts = new Group()
  groupedBy([...matrices.keys()], (i) => districtOf(matrices[i])).forEach((members) => {
    const district = new InstancedMesh(whole.geometry, whole.material, members.length)
    members.forEach((member, i) => district.setMatrixAt(i, matrices[member]))
    if (whole.instanceColor) {
      const colours = whole.instanceColor
      members.forEach((member, i) => district.setColorAt(i, new Color().fromBufferAttribute(colours, member)))
    }
    district.castShadow = whole.castShadow
    district.receiveShadow = whole.receiveShadow
    districts.add(district)
  })
  return districts
}
