import { Color, FogExp2, Group, HalfFloatType, LinearMipmapLinearFilter, Matrix4, MirroredRepeatWrapping, PMREMGenerator, Scene, WebGLRenderTarget, type WebGLRenderer } from 'three'
import { createCarReflections } from '../atmosphere/carReflections'
import { markAsFineDetail } from '../atmosphere/fineDetail'
import { lightDirection } from '../atmosphere/keyLight'
import { createHeadlights, createLightsAround } from '../atmosphere/lights'
import { createSky } from '../atmosphere/sky'
import type { Surroundings } from '../car/driving'
import type { Vehicle } from '../car/vehicle'
import type { FrameMoment, World } from '../game'
import { toWorld, type Checkpoint, type MapPoint } from '../kouvola/map'
import { mergeByMaterial } from '../kouvola/mergeByMaterial'
import { createForestHorizon } from '../kouvola/trees'
import { createMirrorRenderer } from '../kouvola/wetGround'
import { createCarParticles } from '../particles/carParticles'
import { createSkidMarks } from '../particles/skidMarks'
import { createSummerAir } from '../particles/summerAir'
import { createCheckpointMarkers } from '../race/checkpointMarkers'
import { createForest } from './forest'
import { createRoad, createSideRoads, createTerrain } from './ground'
import { crossSection, type Land } from './land'
import { moonlitNight } from './moonlitNight'
import { createJunction } from './junction'
import { islandHeight } from './junctionPlan'
import { createPassingTrains } from './passingTrains'
import { createRailwayBridge } from './railwayBridge'
import { createRiver, createRiverMist } from './river'
import { createPuddleProbe } from './roadPuddles'
import { createCottages, createGuardRails, createLamps, createObstacles, createRoadClosure, createRoadsideGrowth, lampHeight, lampSpots } from './roadside'

function gripOn(land: Land, at: MapPoint) {
  const left = land.roadPlaceAt(at)?.left ?? 99
  const sideRoad = land.sideRoadAt(at)
  const isOnSideRoad = sideRoad !== null && sideRoad.beyondEdge < 0.2
  const isPaved = Math.abs(left) < crossSection.halfRoad + 0.1 || (left > crossSection.path.from && left < crossSection.path.to) || (isOnSideRoad && sideRoad.road.isPaved)
  if (isPaved || land.junctionProbe.coverAt(at) === 1) return 1
  return isOnSideRoad || Math.abs(left) < crossSection.shoulder ? 0.8 : 0.58
}

function pavingHeightAt(land: Land, at: MapPoint) {
  if (land.junctionProbe.coverAt(at) === 1) return 0.08 + (land.junctionProbe.isOnIsland(at) ? islandHeight : 0)
  const sideRoad = land.sideRoadAt(at)
  return sideRoad && sideRoad.beyondEdge < 0 ? 0.06 : 0
}

const createSurroundings = (land: Land): Surroundings => ({
  obstaclesNear: createObstacles(land),
  gripAt: (at) => gripOn(land, at),
  slopeAhead: ({ position: [east, north], heading }) => {
    const [forwardEast, forwardNorth] = [Math.cos(heading) * 1.2, Math.sin(heading) * 1.2]
    return (land.surfaceHeightAt([east + forwardEast, north + forwardNorth]) - land.surfaceHeightAt([east - forwardEast, north - forwardNorth])) / 2.4
  },
})

function createRoadMirror(roadBed: Group) {
  const target = new WebGLRenderTarget(4, 4, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, wrapS: MirroredRepeatWrapping, wrapT: MirroredRepeatWrapping })
  const uniforms = { uRoadMirror: { value: target.texture }, uRoadMirrorMatrix: { value: new Matrix4() } }
  return { target, uniforms, render: createMirrorRenderer(roadBed, target, uniforms.uRoadMirrorMatrix.value) }
}

function lightBySky(renderer: WebGLRenderer, scene: Scene) {
  const { dome, paint } = createSky()
  dome.scale.setScalar(2.4)
  paint(moonlitNight.sky, lightDirection)
  const skyOnly = new Scene()
  skyOnly.add(dome.clone())
  scene.add(dome)
  const generator = new PMREMGenerator(renderer)
  scene.environment = generator.fromScene(skyOnly, 0, 0.1, 2000).texture
  generator.dispose()
  scene.environmentIntensity = moonlitNight.skyLight
  scene.fog = new FogExp2(new Color(moonlitNight.fog.colour), moonlitNight.fog.density)
}

export function createWorld(renderer: WebGLRenderer, vehicle: Vehicle, land: Land, checkpoints: readonly Checkpoint[]): World {
  const scene = new Scene()
  const reflections = createCarReflections(renderer)
  const playerCar = vehicle.build(reflections.texture)
  createHeadlights(playerCar, moonlitNight.headlights)
  const roadPuddleDepthAt = createPuddleProbe(land)
  const puddleDepthAt = (at: MapPoint) => (land.junctionProbe.coverAt(at) === 1 ? 0 : roadPuddleDepthAt(at))
  const groundHeightAt = (at: MapPoint) => land.surfaceHeightAt(at) + pavingHeightAt(land, at)
  const lampPosts = lampSpots(land).map(({ head }) => head)
  const lampHeads = lampPosts.map((head) => toWorld(head, land.surfaceHeightAt(head) + lampHeight))
  const carParticles = createCarParticles({ lampPosts, steamVents: [], puddleDepthAt }, vehicle)
  const skidMarks = createSkidMarks(groundHeightAt, vehicle)
  const checkpointMarkers = createCheckpointMarkers(checkpoints, land.surfaceHeightAt)
  const river = createRiver()
  const mist = createRiverMist(land)
  const forest = createForest(land, renderer)
  const growth = createRoadsideGrowth(land)
  const air = createSummerAir(lampHeads)
  const horizon = createForestHorizon({ radius: 1050, centreEast: 0 })

  const roadBed = new Group()
  const roadMirror = createRoadMirror(roadBed)
  roadBed.add(createTerrain(land), createRoad(land, roadMirror.uniforms), createSideRoads(land), river.water)
  const junction = createJunction(land)
  roadBed.add(junction.surface)
  const passingTrains = createPassingTrains(land)
  const cars = new Group()
  cars.add(playerCar.model, carParticles.cloud)
  scene.add(cars, reflections.camera, roadBed, forest.forest, horizon, mergeByMaterial(createLamps(land)), createGuardRails(land), createCottages(land), createRailwayBridge(land), createRoadClosure(land), junction.furniture, passingTrains.train, checkpointMarkers.group,
    markAsFineDetail(growth.group), markAsFineDetail(skidMarks.mesh), markAsFineDetail(air.air), markAsFineDetail(mist.mist))
  const lights = createLightsAround(scene, lampHeads, moonlitNight.light)
  lightBySky(renderer, scene)

  let framesUntilPlanting = 2
  let rumble = 0
  let roadPlace = { along: 0, height: 4 }
  const prepareFrame = ({ camera, seconds, dt, race, car }: FrameMoment) => {
    rumble = passingTrains.run(car, race, dt)
    const { position } = playerCar.model
    if (framesUntilPlanting-- === 0) forest.plantCards()
    roadPlace = land.roadPlaceAt([position.x, -position.z]) ?? roadPlace
    growth.follow(roadPlace.along)
    markAsFineDetail(growth.group)
    mist.drift(seconds)
    river.uniforms.uSeconds.value = seconds
    air.drift(seconds, camera.position)
    forest.follow(camera.position)
    horizon.position.set(camera.position.x, 0, camera.position.z)
    lights.follow(position)
    lights.sun.shadow.autoUpdate = false
    reflections.capture(scene, position, cars)
    river.renderMirror(renderer, scene, camera)
    roadMirror.render(renderer, scene, camera, roadPlace.height)
    lights.sun.shadow.autoUpdate = true
  }
  const resizeMirror = (width: number, height: number) => {
    river.mirror.setSize(Math.ceil(width / 2), Math.ceil(height / 2))
    roadMirror.target.setSize(Math.ceil(width / 2.5), Math.ceil(height / 2.5))
  }
  return { scene, playerCar, carParticles, skidMarks, checkpointMarkers, prepareFrame, resizeMirror, puddleDepthAt, groundHeightAt, trainRumble: () => rumble, surroundings: createSurroundings(land) }
}
