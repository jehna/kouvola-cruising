import { createRoute } from '../car/autopilot'
import type { Tripod } from '../car/trackside'
import type { Checkpoint, MapPoint } from '../kouvola/map'
import type { Course } from '../race/course'
import { createMinimap } from '../race/minimap'
import type { Land } from './land'
import { moonlitNight } from './moonlitNight'

const startAt = 30
const checkpointSpacing = 520
const showcaseAt = 4200

const metresFrom = (from: number, to: number, spacing: number) => Array.from({ length: Math.floor((to - from) / spacing) + 1 }, (_, i) => from + i * spacing)

const headingBetween = (from: MapPoint, to: MapPoint) => Math.atan2(to[1] - from[1], to[0] - from[0])
const middleOfTurn = 5
const betweenBridgeRails = { mouth: -17, justPastFinish: 2 }

function turningCheckpoint({ junction: { lane }, finish, pointBeside }: Land): Checkpoint {
  return {
    at: lane[middleOfTurn], heading: headingBetween(lane[middleOfTurn - 1], lane[middleOfTurn + 1]),
    alsoAt: pointBeside(finish + betweenBridgeRails.mouth, 0),
  }
}

function placeCheckpoints(land: Land): Checkpoint[] {
  const count = Math.round((land.finish - startAt) / checkpointSpacing)
  const alongTheRoad = Array.from({ length: count }, (_, i): Checkpoint => {
    const along = startAt + ((i + 1) * (land.finish - startAt)) / count
    const [at, ahead] = [land.pointBeside(along, -1), land.pointBeside(along + 4, -1)]
    return { at, heading: headingBetween(at, ahead) }
  })
  const finishLine = { ...alongTheRoad[count - 1], alsoAt: land.pointBeside(land.finish + betweenBridgeRails.justPastFinish, 0) }
  return [...alongTheRoad.slice(0, -1), turningCheckpoint(land), finishLine]
}

function createRacingLine(land: Land) {
  const { lane } = land.junction
  const [enters, leaves] = [lane[0], lane[lane.length - 1]].map((point) => land.roadPlaceAt(point)!.along)
  const onRightLane = (from: number, to: number) => metresFrom(from, to, 8).map((along) => land.pointBeside(along, -1.75))
  return [...onRightLane(startAt, enters - 6), ...lane, ...onRightLane(leaves + 6, land.length - 12)]
}

const lampSpacing = 48

function placeTripods(land: Land): Tripod[] {
  const isBehindLamp = (along: number) => Math.abs(((along - startAt + lampSpacing / 2) % lampSpacing) - lampSpacing / 2) < 7
  return metresFrom(20, land.length - 20, 70).filter((along) => Math.abs(along - land.finish) > 45).map((along, i) => {
    const at = land.pointBeside(isBehindLamp(along) ? along + 12 : along, i % 3 === 2 ? -5.8 : 9.6)
    return { at, height: land.surfaceHeightAt(at) + 1.3 + (i % 4) * 0.45 }
  })
}

export function createRantatieCourse(land: Land): Course {
  return {
    atmosphere: moonlitNight,
    route: createRoute(createRacingLine(land), { isLoop: false }),
    checkpoints: placeCheckpoints(land), laps: 1,
    medals: [['kulta', 254], ['hopea', 270], ['pronssi', 300]],
    topMedalPraise: 'Rantatien kuningas',
    recordKey: 'rantatie/best-splits',
    minimap: createMinimap(metresFrom(0, land.length, 60).map((along) => land.pointBeside(along, 0))),
    tripods: placeTripods(land),
    viewDistance: 1700, showcaseFrom: showcaseAt - startAt,
  }
}
