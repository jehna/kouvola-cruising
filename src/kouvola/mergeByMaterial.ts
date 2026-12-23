import { BufferGeometry, Group, InstancedMesh, Mesh, type Material, type Object3D } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

function worldGeometry(mesh: Mesh): BufferGeometry {
  const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()
  geometry.clearGroups()
  return geometry.applyMatrix4(mesh.matrixWorld)
}

export function mergeByMaterial(root: Object3D) {
  root.updateMatrixWorld(true)
  const geometries = new Map<Material, BufferGeometry[]>()
  root.traverse((node) => {
    if (!(node instanceof Mesh) || node instanceof InstancedMesh || Array.isArray(node.material)) return
    geometries.set(node.material, [...(geometries.get(node.material) ?? []), worldGeometry(node)])
  })
  const merged = new Group()
  geometries.forEach((parts, material) => {
    const mesh = new Mesh(mergeGeometries(parts), material)
    mesh.castShadow = !material.transparent
    mesh.receiveShadow = true
    merged.add(mesh)
  })
  return merged
}
