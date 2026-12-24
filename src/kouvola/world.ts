import { Color, FogExp2, Group, PMREMGenerator, Scene, type WebGLRenderer } from 'three'
import { createCarReflections } from '../atmosphere/carReflections'
import { createHeadlights, createLightsAround } from '../atmosphere/lights'
import { createParkedFleet } from '../car/parkedFleet'
import type { Vehicle } from '../car/vehicle'
import { createParkedBuses, createRailwayYard } from './railwayYard'
import { createGrass, createHills } from './terrain'
import { createBuildings } from './buildings'
import { puddleDepthAt } from './puddles'
import { checkpoints, groundHeightAt, lampPosts, manholes, parkedCars, toWorld } from './map'
import { mergeByMaterial } from './mergeByMaterial'
import { createLampBeams, createStreetFurniture, lampHeight } from './streetFurniture'
import { createBicycleShelters } from './bicycleShelter'
import { createForestHorizon, createTrees } from './trees'
import { createWetGround } from './wetGround'
import { markAsFineDetail } from '../atmosphere/fineDetail'
import { createSky } from '../atmosphere/sky'
import { lightDirection } from '../atmosphere/keyLight'
import { summerNight } from '../atmosphere/summerNight'
import { createStationClock } from './station'
import { createCarParticles } from '../particles/carParticles'
import { createSkidMarks } from '../particles/skidMarks'
import { createSummerAir } from '../particles/summerAir'
import { createCheckpointMarkers } from '../race/checkpointMarkers'
import type { Race } from '../race/race'
import type { FrameMoment, World } from '../game'
import { kouvolaSurroundings } from './obstacles'

function clockTextDuring(race: Race) {
  if (race.phase !== 'racing' && race.phase !== 'finished') return '22:48'
  const seconds = Math.floor(race.elapsed)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

export function createWorld(renderer: WebGLRenderer, vehicle: Vehicle): World {
  const scene = new Scene()
  const sky = createSky()
  const ground = createWetGround()
  const lampBeams = createLampBeams()
  const reflections = createCarReflections(renderer)
  const playerCar = vehicle.build(reflections.texture)
  createHeadlights(playerCar, summerNight.headlights)
  const cars = new Group()
  const railway = createRailwayYard()
  const stationClock = createStationClock()
  const carParticles = createCarParticles({ lampPosts, steamVents: manholes, puddleDepthAt }, vehicle)
  const skidMarks = createSkidMarks(groundHeightAt, vehicle)
  const summerAir = createSummerAir(lampPosts.map((post) => toWorld(post, 9)))
  const checkpointMarkers = createCheckpointMarkers(checkpoints, groundHeightAt)

  scene.add(mergeByMaterial(createBuildings()), mergeByMaterial(createStreetFurniture()), markAsFineDetail(mergeByMaterial(createBicycleShelters())), createTrees(), createForestHorizon(), createHills(), markAsFineDetail(createGrass()),
    mergeByMaterial(railway.yardGroup), markAsFineDetail(railway.sleepers), mergeByMaterial(createParkedBuses()), ground.ground, lampBeams,
    stationClock.clock, markAsFineDetail(summerAir.air), checkpointMarkers.group)
  cars.add(playerCar.model, createParkedFleet(parkedCars, reflections.texture), carParticles.cloud)
  scene.add(markAsFineDetail(skidMarks.mesh))
  scene.add(cars, reflections.camera)
  const lights = createLightsAround(scene, lampPosts.map((post) => toWorld(post, lampHeight - 0.4)), summerNight.light)
  scene.add(sky.dome)
  lightScene()

  function lightScene() {
    sky.paint(summerNight.sky, lightDirection)
    const skyOnly = new Scene()
    skyOnly.add(sky.dome.clone())
    const generator = new PMREMGenerator(renderer)
    scene.environment = generator.fromScene(skyOnly, 0, 0.1, 900).texture
    generator.dispose()
    scene.environmentIntensity = summerNight.skyLight
    scene.fog = new FogExp2(new Color(summerNight.fog.colour), summerNight.fog.density)
    ground.uniforms.uLampBrightness.value = 3.2
  }

  const prepareFrame = ({ camera, seconds, race }: FrameMoment) => {
    stationClock.show(clockTextDuring(race))
    lights.follow(playerCar.model.position)
    lights.sun.shadow.autoUpdate = false
    reflections.capture(scene, playerCar.model.position, cars)
    summerAir.drift(seconds, camera.position)
    ground.renderMirror(renderer, scene, camera)
    lights.sun.shadow.autoUpdate = true
  }
  const resizeMirror = (width: number, height: number) => ground.mirror.setSize(Math.ceil(width / 2), Math.ceil(height / 2))

  return { scene, playerCar, carParticles, skidMarks, checkpointMarkers, prepareFrame, resizeMirror, groundHeightAt, puddleDepthAt, trainRumble: () => 0, surroundings: kouvolaSurroundings }
}
