import type { PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import { createRenderLevels, pixelRatioAt } from './atmosphere/renderLevels'
import { createRenderPipeline } from './atmosphere/renderPipeline'
import { createGameAudio } from './audio/gameAudio'
import type { SoundSettings } from './audio/soundSettings'
import { createAutopilot, parkedOn, startOf, type Style } from './car/autopilot'
import { createCarPose } from './car/carPose'
import { createChaseCamera } from './car/chaseCamera'
import { createDrivetrain } from './car/drivetrain'
import { carSpine, drive, impactBetween, type CarState, type Controls, type Surroundings } from './car/driving'
import { createTracksideCamera } from './car/trackside'
import type { CarModel, Vehicle } from './car/vehicle'
import { createPlayer } from './controls'
import type { GameController } from './gameController'
import type { MapPoint } from './kouvola/map'
import { blowWind } from './kouvola/wind'
import type { createCarParticles } from './particles/carParticles'
import type { createSkidMarks } from './particles/skidMarks'
import type { createCheckpointMarkers } from './race/checkpointMarkers'
import type { Course } from './race/course'
import { showFailure } from './menu/failure'
import { createHud } from './race/hud'
import { loadPersonalBest, savePersonalBest } from './race/personalBest'
import { advanceRace, inMenu, onStartingGrid, passedCheckpoints, type Race } from './race/race'

export type FrameMoment = { camera: PerspectiveCamera; seconds: number; race: Race; car: CarState; dt: number }

export type World = {
  scene: Scene
  playerCar: CarModel
  carParticles: ReturnType<typeof createCarParticles>
  skidMarks: ReturnType<typeof createSkidMarks>
  checkpointMarkers: ReturnType<typeof createCheckpointMarkers>
  surroundings: Surroundings
  groundHeightAt: (point: MapPoint) => number
  puddleDepthAt: (point: MapPoint) => number
  trainRumble: () => number
  prepareFrame: (moment: FrameMoment) => void
  resizeMirror: (width: number, height: number) => void
}

export function playCourse(renderer: WebGLRenderer, course: Course, world: World, vehicle: Vehicle, soundSettings: SoundSettings, controller: GameController) {
  const { handling, viewpoint } = vehicle
  const pipeline = createRenderPipeline(renderer, course.atmosphere)
  const levels = createRenderLevels()
  const chase = createChaseCamera(viewpoint, course.viewDistance)
  const filmFromTrackside = createTracksideCamera(chase.camera, course.tripods, viewpoint.showcaseHeight)
  const poseCar = createCarPose(world.playerCar, vehicle, world.groundHeightAt)
  const { checkpoints, laps, route } = course
  const hud = createHud(course)

  const audio = createGameAudio(checkpoints.length, soundSettings, vehicle)
  controller.onPress(audio.wake)
  const runEngine = createDrivetrain(vehicle)

  const waitingAtTheLine: Controls = { throttle: 0, steer: 0, handbrake: true }
  let race: Race = inMenu
  let car = parkedOn(route, course.showcaseFrom)
  let autopilot = createAutopilot(route)
  let raceDriver: () => Controls = () => player.read()
  let strongestImpact = 0
  let personalBest = loadPersonalBest(course)
  hud.showTarget(personalBest)

  function goTo(next: Race) {
    race = next
    car = next.phase === 'menu' ? parkedOn(route, course.showcaseFrom) : startOf(route)
    autopilot = createAutopilot(route)
    chase.snap()
  }

  function returnToRoad() {
    car = parkedOn(route, route.nearestMetre(car.position))
    chase.snap()
  }

  const player = createPlayer(controller, (code) => {
    const isOffTrack = race.phase === 'menu' || race.phase === 'finished'
    if (code === 'Enter' && isOffTrack) goTo(onStartingGrid)
    if (code === 'KeyR' && race.phase !== 'menu') goTo(onStartingGrid)
    if (code === 'KeyT' && race.phase === 'racing') returnToRoad()
    if (code === 'Escape') goTo(inMenu)
    if (code === 'KeyM') soundSettings.toggle('master')
    if (code === 'KeyN') soundSettings.toggle('music')
  })
  document.querySelectorAll('[data-start]').forEach((button) => button.addEventListener('click', () => goTo(onStartingGrid)))

  function currentControls(): Controls {
    if (race.phase === 'racing') return raceDriver()
    return race.phase === 'countdown' ? waitingAtTheLine : autopilot(car)
  }

  function finishRace() {
    if (race.phase !== 'finished') return
    hud.showResults(race.splits, personalBest)
    if (!personalBest || race.elapsed < personalBest.at(-1)!) {
      personalBest = race.splits
      savePersonalBest(course, personalBest)
      hud.showTarget(personalBest)
    }
    autopilot = createAutopilot(route)
  }

  function simulate(controls: Controls, dt: number) {
    const previous = car
    car = drive(car, controls, dt, world.surroundings, handling)
    strongestImpact = Math.max(strongestImpact, impactBetween(previous, car))
    const wasRacing = race.phase === 'racing'
    race = advanceRace(race, { from: carSpine(previous, handling), to: carSpine(car, handling), halfWidth: handling.halfWidth }, dt, course)
    if (wasRacing && race.phase === 'finished') finishRace()
  }

  function fitToWindow() {
    const [width, height] = [window.innerWidth, window.innerHeight]
    const level = levels.now()
    renderer.setPixelRatio(pixelRatioAt(level, width, height))
    renderer.setSize(width, height)
    chase.camera.aspect = width / height
    const internal = pipeline.resize(width, height, level)
    world.resizeMirror(internal.width * level.mirrorShare, internal.height * level.mirrorShare)
  }

  const inspection: { place: ((camera: typeof chase.camera) => void) | null } = { place: null }
  if (import.meta.env.DEV) {
    Object.assign(window, {
      inspection, world, course,
      teleport: (next: typeof car) => { car = next; chase.snap() },
      letBotRace: (style: Style) => { const bot = createAutopilot(route, style); raceDriver = () => bot(car) },
      raceState: () => race, carState: () => car,
      pretendPassed: (count: number) => { if (race.phase === 'racing') race = { ...race, splits: new Array<number>(count).fill(race.elapsed) } },
    })
  }

  const physicsStep = 1 / 120
  const longestFrame = 0.25
  let unsimulated = 0
  let previousTime = performance.now()

  function frame(now: number) {
    const sinceLastFrame = Math.max(0, (now - previousTime) / 1000)
    const elapsed = Math.min(longestFrame, sinceLastFrame)
    previousTime = now
    if (levels.dropsAfter(sinceLastFrame)) fitToWindow()
    if (race.phase === 'menu' && route.hasEndedAt(route.nearestMetre(car.position))) goTo(inMenu)
    const controls = currentControls()
    for (unsimulated += elapsed; unsimulated >= physicsStep; unsimulated -= physicsStep) simulate(controls, physicsStep)

    const { position } = world.playerCar.model
    poseCar(car, controls, elapsed)
    const isOnTheLine = race.phase === 'countdown'
    const engine = runEngine(car, Math.max(0, isOnTheLine ? player.read().throttle : controls.throttle), isOnTheLine, elapsed)
    world.carParticles.emitFrom(car, controls, engine, position.y, elapsed)
    world.skidMarks.mark(car, controls, now / 1000)
    const isFollowing = race.phase === 'countdown' || race.phase === 'racing'
    if (isFollowing) chase.follow(car, position, elapsed)
    else filmFromTrackside(position, elapsed)
    inspection.place?.(chase.camera)
    audio.hear({ car, engine, race, impact: strongestImpact, listenerDistance: chase.camera.position.distanceTo(position), puddleDepth: world.puddleDepthAt(car.position), trainRumble: world.trainRumble() })
    strongestImpact = 0

    if (race.phase === 'menu') world.checkpointMarkers.hideAll()
    else world.checkpointMarkers.update(passedCheckpoints(race), checkpoints.length * laps, chase.camera.position, now / 1000, elapsed)
    hud.update(race, car, personalBest)
    blowWind(now / 1000)
    world.prepareFrame({ camera: chase.camera, seconds: now / 1000, race, car, dt: elapsed })
    pipeline.render(world.scene, chase.camera, now / 1000, { distance: chase.camera.position.distanceTo(position), aperture: isFollowing ? 1 : 2.1 })
  }

  function runFrame(now: number) {
    try {
      frame(now)
    } catch (error) {
      console.error(error)
      renderer.setAnimationLoop(null)
      showFailure('running')
    }
  }

  window.addEventListener('resize', fitToWindow)
  fitToWindow()
  renderer.setAnimationLoop(runFrame)
}
