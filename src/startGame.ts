import { PCFShadowMap, WebGLRenderer } from 'three'
import { placeKeyLight } from './atmosphere/keyLight'
import { forgetGeometryAfterUpload, uploadPaintingsWith } from './atmosphere/painting'
import { rememberHeavyScene } from './atmosphere/sceneDetail'
import type { SoundSettings } from './audio/soundSettings'
import { playCourse } from './game'
import type { CarEntry } from './cars'
import type { GameController } from './gameController'
import { loadSignFonts } from './kouvola/signage'
import { showFailure } from './menu/failure'
import { courseForCar } from './race/carCourse'
import type { TrackEntry } from './tracks'

function createRenderer() {
  try {
    const renderer = new WebGLRenderer({ antialias: false, depth: false, powerPreference: 'high-performance' })
    const canDrawLight = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float')
    if (!canDrawLight) return null
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = PCFShadowMap
    renderer.autoClear = false
    return renderer
  } catch (error) {
    console.error(error)
    return null
  }
}

const settlingMilliseconds = 60_000

function reportLostContext(renderer: WebGLRenderer) {
  renderer.domElement.addEventListener('webglcontextlost', () => {
    if (performance.now() < settlingMilliseconds) rememberHeavyScene()
    renderer.setAnimationLoop(null)
    showFailure('contextLost')
  })
}

export async function startGame(track: TrackEntry, car: CarEntry, soundSettings: SoundSettings, controller: GameController) {
  const renderer = createRenderer()
  if (!renderer) {
    showFailure('graphics')
    return false
  }
  reportLostContext(renderer)
  const [{ course, createWorld }, { vehicle }] = await Promise.all([track.load(), car.load(), loadSignFonts()])
  placeKeyLight(course.atmosphere.light)
  uploadPaintingsWith(renderer)
  const world = createWorld(renderer, vehicle)
  forgetGeometryAfterUpload(world.scene)
  document.body.prepend(renderer.domElement)
  playCourse(renderer, courseForCar(course, track, car, vehicle), world, vehicle, soundSettings, controller)
  return true
}
