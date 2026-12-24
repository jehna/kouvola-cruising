import type { Vehicle } from '../car/vehicle'
import { defaultCar, type CarEntry } from '../cars'
import type { TrackEntry } from '../tracks'
import type { Course } from './course'

export function courseForCar(course: Course, track: TrackEntry, car: CarEntry, { medalPace }: Vehicle): Course {
  const pace = medalPace[track.name]
  return {
    ...course,
    medals: course.medals.map(([medal, seconds]) => [medal, Math.round(seconds * pace)]),
    recordKey: car === defaultCar ? course.recordKey : `${course.recordKey}/${car.name}`,
  }
}
