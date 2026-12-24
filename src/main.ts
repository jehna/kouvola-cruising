import { createSoundSettings } from './audio/soundSettings'
import { createGameController } from './gameController'
import { operateMenusWith } from './menu/controllerMenu'
import { isOnMobile, visitorTriesAnyway } from './menu/mobileWarning'
import { presentSoundControls } from './menu/soundControls'
import { offerStory } from './menu/story'
import { allowStart, presentTracks, showMenu } from './menu/trackMenu'
import { chosenTrack } from './tracks'

const controller = createGameController()
offerStory()
operateMenusWith(controller)
if (isOnMobile()) await visitorTriesAnyway()

const soundSettings = createSoundSettings()
presentTracks()
presentSoundControls(soundSettings)
showMenu()
const { startGame } = await import('./startGame')
await startGame(chosenTrack, soundSettings, controller)
allowStart()
