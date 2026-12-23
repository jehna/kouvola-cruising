import type { MapPoint } from '../kouvola/map'
import type { Minimap } from './course'

const minimapSize = { width: 290, height: 125, margin: 14 }

export function createMinimap(track: MapPoint[]): Minimap {
  const [first, last] = [track[0], track[track.length - 1]]
  const turn = Math.atan2(last[1] - first[1], last[0] - first[0])
  const turned = ([east, north]: MapPoint) => [east * Math.cos(turn) + north * Math.sin(turn), east * Math.sin(turn) - north * Math.cos(turn)] as const
  const [xs, ys] = [track.map((point) => turned(point)[0]), track.map((point) => turned(point)[1])]
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const scale = Math.min((minimapSize.width - 2 * minimapSize.margin) / (right - left), (minimapSize.height - 2 * minimapSize.margin) / (bottom - top))
  const place = (point: MapPoint) => {
    const [x, y] = turned(point)
    return [minimapSize.margin + (x - left) * scale, minimapSize.height - minimapSize.margin - (bottom - y) * scale] as const
  }
  return { track, isLoop: false, turn, place }
}
