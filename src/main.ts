import { PCFShadowMap, WebGLRenderer } from 'three'
import { placeKeyLight } from './atmosphere/keyLight'
import { createSoundSettings } from './audio/soundSettings'
import { playCourse } from './game'
import { loadSignFonts } from './kouvola/signage'
import { presentSoundControls } from './menu/soundControls'
import { offerStory } from './menu/story'
import { allowStart, presentTracks } from './menu/trackMenu'
import { chosenTrack } from './tracks'

function createRenderer() {
  const renderer = new WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.autoClear = false
  document.body.prepend(renderer.domElement)
  return renderer
}

const soundSettings = createSoundSettings()
presentTracks()
offerStory()
presentSoundControls(soundSettings)
const [{ course, createWorld }] = await Promise.all([chosenTrack.load(), loadSignFonts()])
placeKeyLight(course.atmosphere.light)
const renderer = createRenderer()
playCourse(renderer, course, createWorld(renderer), soundSettings)
allowStart()
