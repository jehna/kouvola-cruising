import type { Track } from '../tracks'
import { createTykkimakiCourse } from './course'
import { loadLand } from './land'
import { createWorld } from './world'

export async function loadTrack(): Promise<Track> {
  const land = await loadLand()
  const course = createTykkimakiCourse(land)
  return { course, createWorld: (renderer, vehicle) => createWorld(renderer, vehicle, land, course.checkpoints) }
}
