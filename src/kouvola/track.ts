import type { Track } from '../tracks'
import { kouvolaCourse } from './course'
import { createWorld } from './world'

export const loadTrack = async (): Promise<Track> => ({ course: kouvolaCourse, createWorld })
