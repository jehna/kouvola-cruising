import { CubeCamera, HalfFloatType, WebGLCubeRenderTarget, type Object3D, type PerspectiveCamera, type Scene, type Vector3, type WebGLRenderer } from 'three'
import { showReflectionStandIns } from './fineDetail'
import { sceneDetail } from './sceneDetail'

export function createCarReflections(renderer: WebGLRenderer) {
  const target = new WebGLCubeRenderTarget(256, { type: HalfFloatType })
  const camera = new CubeCamera(0.5, 240, target)
  camera.children.forEach(showReflectionStandIns)
  let nextFace = 0
  let framesWaited = 0

  const capture = (scene: Scene, position: Vector3, hidden: Object3D) => {
    if (framesWaited++ % sceneDetail.framesPerReflection > 0) return
    hidden.visible = false
    camera.position.copy(position).setY(position.y + 1)
    if (camera.coordinateSystem !== renderer.coordinateSystem) {
      camera.coordinateSystem = renderer.coordinateSystem
      camera.updateCoordinateSystem()
    }
    camera.updateMatrixWorld()
    renderer.setRenderTarget(target, nextFace)
    renderer.clear()
    renderer.render(scene, camera.children[nextFace] as PerspectiveCamera)
    renderer.setRenderTarget(null)
    hidden.visible = true
    nextFace = (nextFace + 1) % 6
  }
  return { camera, texture: target.texture, capture }
}
