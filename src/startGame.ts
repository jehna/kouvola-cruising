import { PCFShadowMap, WebGLRenderer } from 'three'
import { placeKeyLight } from './atmosphere/keyLight'
import type { SoundSettings } from './audio/soundSettings'
import { playCourse } from './game'
import type { GameController } from './gameController'
import { loadSignFonts } from './kouvola/signage'
import type { TrackEntry } from './tracks'

function createRenderer() {
  const renderer = new WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.autoClear = false
  document.body.prepend(renderer.domElement)
  return renderer
}

export async function startGame(track: TrackEntry, soundSettings: SoundSettings, controller: GameController) {
  const [{ course, createWorld }] = await Promise.all([track.load(), loadSignFonts()])
  placeKeyLight(course.atmosphere.light)
  const renderer = createRenderer()
  playCourse(renderer, course, createWorld(renderer), soundSettings, controller)
}
