import type { Camera, Object3D } from 'three'

const fineDetailLayer = 1
const reflectionOnlyLayer = 2

function moveToLayer<Part extends Object3D>(part: Part, layer: number) {
  part.traverse((child) => child.layers.set(layer))
  return part
}

export const markAsFineDetail = <Detail extends Object3D>(detail: Detail) => moveToLayer(detail, fineDetailLayer)
export const markAsReflectionOnly = <StandIn extends Object3D>(standIn: StandIn) => moveToLayer(standIn, reflectionOnlyLayer)

export const showFineDetail = (camera: Camera) => camera.layers.enable(fineDetailLayer)
export const showReflectionStandIns = (camera: Object3D) => camera.layers.enable(reflectionOnlyLayer)
