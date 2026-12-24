import type { Track } from '../tracks'
import { createRantatieCourse } from './course'
import { loadLand } from './land'
import { createWorld } from './world'

export async function loadTrack(): Promise<Track> {
  const land = await loadLand()
  const course = createRantatieCourse(land)
  return { course, createWorld: (renderer, vehicle) => createWorld(renderer, vehicle, land, course.checkpoints) }
}
