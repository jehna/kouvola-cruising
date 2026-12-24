import { Color, FogExp2, Group, HalfFloatType, LinearMipmapLinearFilter, Matrix4, MirroredRepeatWrapping, PMREMGenerator, Scene, WebGLRenderTarget, type WebGLRenderer } from 'three'
import { createCarReflections } from '../atmosphere/carReflections'
import { markAsFineDetail } from '../atmosphere/fineDetail'
import { lightDirection } from '../atmosphere/keyLight'
import { createHeadlights, createLightsAround } from '../atmosphere/lights'
import { createSky } from '../atmosphere/sky'
import type { Surroundings } from '../car/driving'
import type { Vehicle } from '../car/vehicle'
import { createParkedFleet } from '../car/parkedFleet'
import type { FrameMoment, World } from '../game'
import { toWorld, type Checkpoint, type MapPoint } from '../kouvola/map'
import { createForestHorizon } from '../kouvola/trees'
import { createMirrorRenderer } from '../kouvola/wetGround'
import { createCarParticles } from '../particles/carParticles'
import { createSkidMarks } from '../particles/skidMarks'
import { createSummerAir } from '../particles/summerAir'
import { createCheckpointMarkers } from '../race/checkpointMarkers'
import { createForest } from '../rantatie/forest'
import { augustEvening } from './augustEvening'
import { roadAndLap } from './course'
import { createParkBuildings, createRocks } from './gate'
import { createGround, createMarkings } from './ground'
import type { Land } from './land'
import { patternPuddleAt } from './puddleMap'
import { createRaceDay } from './raceDay/raceDay'
import { createRaceway, floodlights } from './raceway'
import { createRides } from './rides'
import { createObstacles, createRoadFurniture, createUndergrowth, lampHeight, lampSpots, parkedCars } from './roadside'

const gripOnKind = { forest: 0.56, grass: 0.58, sand: 0.6, gravel: 0.72 }
const gripOnPaving = { asphalt: 1, gravel: 0.8 }

function createSurroundings(land: Land): Surroundings {
  return {
    obstaclesNear: createObstacles(land),
    gripAt: (at) => {
      const paving = land.pavingAt(at)
      return paving === 'none' ? gripOnKind[land.kindAt(at)] : gripOnPaving[paving]
    },
    slopeAhead: ({ position: [east, north], heading }) => {
      const [forwardEast, forwardNorth] = [Math.cos(heading) * 1.2, Math.sin(heading) * 1.2]
      return (land.surfaceHeightAt([east + forwardEast, north + forwardNorth]) - land.surfaceHeightAt([east - forwardEast, north - forwardNorth])) / 2.4
    },
  }
}

function lightBySky(renderer: WebGLRenderer, scene: Scene) {
  const { dome, paint } = createSky()
  dome.scale.setScalar(2.4)
  paint(augustEvening.sky, lightDirection)
  const skyOnly = new Scene()
  skyOnly.add(dome.clone())
  scene.add(dome)
  const generator = new PMREMGenerator(renderer)
  scene.environment = generator.fromScene(skyOnly, 0, 0.1, 2000).texture
  generator.dispose()
  scene.environmentIntensity = augustEvening.skyLight
  scene.fog = new FogExp2(new Color(augustEvening.fog.colour), augustEvening.fog.density)
}

function createRoadMirror(ground: Group) {
  const target = new WebGLRenderTarget(4, 4, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, wrapS: MirroredRepeatWrapping, wrapT: MirroredRepeatWrapping })
  const uniforms = { uRoadMirror: { value: target.texture }, uRoadMirrorMatrix: { value: new Matrix4() } }
  return { target, uniforms, render: createMirrorRenderer(ground, target, uniforms.uRoadMirrorMatrix.value) }
}

export function createWorld(renderer: WebGLRenderer, vehicle: Vehicle, land: Land, checkpoints: readonly Checkpoint[]): World {
  const scene = new Scene()
  const reflections = createCarReflections(renderer)
  const playerCar = vehicle.build(reflections.texture)
  createHeadlights(playerCar, augustEvening.headlights)
  const puddleDepthAt = (at: MapPoint) => (land.pavingAt(at) === 'asphalt' ? patternPuddleAt(at) : 0)
  const lampPosts = lampSpots(land).map(({ head }) => head)
  const lampHeads = [...lampPosts.map((head) => toWorld(head, land.surfaceHeightAt(head) + lampHeight - 0.3)), ...floodlights(land)]
  const carParticles = createCarParticles({ lampPosts, steamVents: [], puddleDepthAt }, vehicle)
  const skidMarks = createSkidMarks(land.surfaceHeightAt, vehicle)
  const checkpointMarkers = createCheckpointMarkers(checkpoints, land.surfaceHeightAt)
  const forest = createForest(land, renderer, '#a99f92')
  const undergrowth = createUndergrowth(land, roadAndLap)
  const air = createSummerAir(lampHeads)
  const horizon = createForestHorizon({ radius: 1050, centreEast: 0 })
  const rides = createRides(land)

  const roadBed = new Group()
  const roadMirror = createRoadMirror(roadBed)
  const { ground, shadowsAround } = createGround(land, roadMirror.uniforms)
  roadBed.add(ground, createMarkings(land))
  const cars = new Group()
  cars.add(playerCar.model, createParkedFleet(parkedCars, reflections.texture, land.surfaceHeightAt), carParticles.cloud)
  scene.add(cars, reflections.camera, roadBed, forest.forest, horizon, createParkBuildings(land), createRocks(land), rides.group, createRaceway(land), createRaceDay(land), createRoadFurniture(land),
    checkpointMarkers.group, markAsFineDetail(undergrowth.group), markAsFineDetail(skidMarks.mesh), markAsFineDetail(air.air))
  const lights = createLightsAround(scene, lampHeads, augustEvening.light)
  lightBySky(renderer, scene)

  let framesUntilPlanting = 2
  const prepareFrame = ({ camera, seconds }: FrameMoment) => {
    const { position } = playerCar.model
    const here: MapPoint = [position.x, -position.z]
    if (framesUntilPlanting-- === 0) forest.plantCards()
    undergrowth.follow(here)
    markAsFineDetail(undergrowth.group)
    rides.run(seconds)
    air.drift(seconds, camera.position)
    forest.follow(camera.position)
    horizon.position.set(camera.position.x, camera.position.y - 14, camera.position.z)
    shadowsAround.value.copy(position)
    lights.follow(position)
    lights.sun.shadow.autoUpdate = false
    reflections.capture(scene, position, cars)
    roadMirror.render(renderer, scene, camera, land.surfaceHeightAt(here))
    lights.sun.shadow.autoUpdate = true
  }
  const resizeMirror = (width: number, height: number) => roadMirror.target.setSize(Math.ceil(width / 2.5), Math.ceil(height / 2.5))
  return { scene, playerCar, carParticles, skidMarks, checkpointMarkers, prepareFrame, resizeMirror, puddleDepthAt, groundHeightAt: land.surfaceHeightAt, trainRumble: () => 0, surroundings: createSurroundings(land) }
}
