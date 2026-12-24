import { createSoundSettings } from './audio/soundSettings'
import { chosenCar } from './cars'
import { createGameController } from './gameController'
import { presentCars } from './menu/carMenu'
import { operateMenusWith } from './menu/controllerMenu'
import { isOnMobile, visitorTriesAnyway } from './menu/mobileWarning'
import { showFailure } from './menu/failure'
import { presentSoundControls } from './menu/soundControls'
import { offerStory } from './menu/story'
import { allowStart, presentTracks, showMenu } from './menu/trackMenu'
import { followInputMethod } from './touchControls'
import { chosenTrack } from './tracks'

const controller = createGameController()
followInputMethod(controller)
offerStory()
operateMenusWith(controller)
if (isOnMobile()) await visitorTriesAnyway()

const soundSettings = createSoundSettings()
presentTracks()
presentCars()
presentSoundControls(soundSettings)
showMenu()
try {
  const { startGame } = await import('./startGame')
  if (await startGame(chosenTrack, chosenCar, soundSettings, controller)) allowStart()
} catch (error) {
  console.error(error)
  showFailure('loading')
}
