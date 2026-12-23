import { Group, type Object3D } from 'three'
import { addAll } from '../../kouvola/facade'
import { mergeByMaterial } from '../../kouvola/mergeByMaterial'
import type { Land } from '../land'
import { slogans } from '../raceway'
import { createKiosk } from './kiosk'
import { createPeople } from './people'
import { ambulance, arrowBoards, fireTruck, kiosks, marshalPosts, people, pitTrucks, teamStands } from './plan'
import { createTeamStand, festoonLights } from './teamStand'
import { createArch, createArrowBoard, createCrowdFence, createFeatherFlags, createLoudspeakers, createMarshalPost, wayBarriers } from './trackside'
import { createFireEngine, createTransporter, createVan } from './vehicles'

export function createRaceDay(land: Land) {
  const props = new Group()
  const parts: Object3D[] = [
    ...teamStands.flatMap((stand) => [...createTeamStand(land, stand), createVan(land, stand.van, stand.team)]), ...festoonLights(land, teamStands), createVan(land, ambulance), createFireEngine(land, fireTruck),
    ...pitTrucks.map((truck, i) => createTransporter(land, truck, slogans[3 - i * 2])), ...kiosks.map((kiosk) => createKiosk(land, kiosk)),
    ...wayBarriers(land), ...arrowBoards.map((board) => createArrowBoard(land, board)), ...createArch(land), ...createFeatherFlags(land), ...createCrowdFence(land), ...marshalPosts.flatMap((post) => createMarshalPost(land, post)), ...createLoudspeakers(land),
  ]
  addAll(props, ...parts)
  const raceDay = new Group()
  raceDay.add(mergeByMaterial(props), createPeople(land, people))
  return raceDay
}
