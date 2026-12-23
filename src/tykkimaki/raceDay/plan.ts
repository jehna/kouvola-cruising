import type { Obstacle } from '../../car/driving'
import { along, spanLength, type MapPoint, type ParkedCar, type Wall } from '../../kouvola/map'
import { seededRandom } from '../../seededRandom'
import { spotsAlong } from '../map'

type Pose = 'watching' | 'cheering' | 'filming'
type Headgear = 'short' | 'long' | 'cap' | 'beanie'
export type Person = { at: MapPoint; heading: number; pose: Pose; top: string; trousers: string; shoes: string; skin: string; headgear: Headgear; hair: string; height: number; build: number; lift?: number }
export type Team = { name: string; canopy: string; accent: string; ink: string; racer: string }
export type Van = { tail: MapPoint; nose: MapPoint; paint: string; isAmbulance?: boolean }
export type TeamStand = { front: Wall; team: Team; number: number; racer: ParkedCar; van: Van }

const headingFrom = (from: MapPoint, to: MapPoint) => Math.atan2(to[1] - from[1], to[0] - from[0])
const wallsOf = (line: MapPoint[]): Wall[] => line.slice(1).map((to, i) => [line[i], to])

export const canopySize = { width: 6, depth: 4.4 }
const standSpacing = 12.5
const standRows: Wall[] = [[[903, -135.6], [981, -146]], [[993, -172], [932, -161]], [[899, -111], [937, -116]]]
const teams: Team[] = [
  { name: 'Pöly Racing', canopy: '#1b1c20', accent: '#d9541e', ink: '#f1ede2', racer: '#d9541e' }, { name: 'Kymi RX', canopy: '#1b448f', accent: '#e6b422', ink: '#f1ede2', racer: '#1f56c4' }, { name: 'Sora Motorsport', canopy: '#c9c5ba', accent: '#b0222a', ink: '#23252b', racer: '#c2222b' },
  { name: 'Team Jokeri', canopy: '#1b1c20', accent: '#6d34a8', ink: '#f0c93a', racer: '#7a34b8' }, { name: 'Rengasrinki', canopy: '#94181f', accent: '#d8d4c8', ink: '#f1ede2', racer: '#d9d6cc' }, { name: 'Hiekka & Kumi', canopy: '#c9c5ba', accent: '#2f7a3a', ink: '#1f5a2b', racer: '#3fa535' }, { name: 'Assan Baari RT', canopy: '#174a4c', accent: '#e8a21f', ink: '#f6e3b0', racer: '#e6b81c' },
]
const vanPaints = ['#a6a59f', '#9b9da0', '#a6a59f', '#a09c90']

export const teamStands: TeamStand[] = standRows.flatMap(([from, to], row) =>
  Array.from({ length: Math.floor(spanLength(from, to) / standSpacing) + 1 }, (_, i): TeamStand => {
    const seed = row * 8 + i
    const team = teams[seed % teams.length]
    const place = (metre: number, outward: number) => along(from, to, i * standSpacing + metre, outward)
    const lean = (seed % 3 - 1) * 0.12
    return {
      front: [place(-canopySize.width / 2, canopySize.depth / 2), place(canopySize.width / 2, canopySize.depth / 2)],
      team,
      number: 7 + ((seed * 37) % 90),
      racer: { at: place(-0.6, 0.2), heading: headingFrom(place(0, 0), place(0, 1)) + lean, colour: team.racer },
      van: { tail: place(-2.7, -4.6), nose: place(2.7, -4.6), paint: vanPaints[seed % vanPaints.length] },
    }
  }))

const spectatorCars = spotsAlong([[1002, 27], [1172, 29]], 3.1).filter((_, i) => i % 8 !== 5).map(({ at }, i): ParkedCar =>
  ({ at, heading: -Math.PI / 2, colour: ['#8d1a1c', '#c9ccd0', '#1f2f57', '#d8d4c8', '#1d3a2a', '#20242b', '#2f5c86'][(i * 5) % 7] }))
export const raceDayCars: ParkedCar[] = [...teamStands.map(({ racer }) => racer), ...spectatorCars]

export const ambulance: Van = { tail: [1072, -10.5], nose: [1077.4, -11], paint: '#a3a29c', isAmbulance: true }
export const fireTruck: Wall = [[1081.5, -11], [1088.5, -11.8]]
export const pitTrucks: Wall[] = [[[975.6, -92.6], [972, -86]], [[983.4, -106], [979.8, -99.4]]]

export const plasticBarriers: MapPoint[][] = [
  [[962.8, -72.6], [966, -84], [976, -101], [990, -126], [1002, -149]],
  [[998, -172], [1008, -171], [1017, -167.6], [1025, -162], [1029.4, -157]],
  [[961, -46], [955, -36], [946, -27]],
]
export const archFeet: Wall = [[997.6, -134.4], [1010.4, -127.8]]

export type ArrowBoard = { at: MapPoint; facing: number; pointsTo: 'left' | 'right' | 'ahead'; size: number; bottom: number }
export const arrowBoards: ArrowBoard[] = [
  { at: [889, -137.6], facing: 188, pointsTo: 'ahead', size: 3.4, bottom: 1.1 }, { at: [986, -150.4], facing: 172, pointsTo: 'ahead', size: 3.4, bottom: 1.1 },
  { at: [1011.6, -168.4], facing: 162, pointsTo: 'left', size: 4.4, bottom: 0.9 }, { at: [1020.6, -163.6], facing: 178, pointsTo: 'left', size: 4.4, bottom: 0.9 },
  { at: [963, -41.6], facing: 284, pointsTo: 'right', size: 4.4, bottom: 1.2 },
]

export type Kiosk = { counter: Wall; menu: string; sells: 'pancakes' | 'sausages' | 'liquorice'; prices: string[]; paint: string }
export const kiosks: Kiosk[] = [
  { counter: [[892.4, -157.4], [887.6, -156.8]], menu: 'Lettuja', sells: 'pancakes', prices: ['Lettu  10 mk', 'Hillolla  12 mk', 'Kahvi  5 mk', 'Mehu  4 mk'], paint: '#b8322c' }, { counter: [[976, -20.4], [981, -20]], menu: 'Makkaraa', sells: 'sausages', prices: ['Makkara  8 mk', 'Kaksi  15 mk', 'Ranskikset  12 mk', 'Limsa  6 mk'], paint: '#b9761a' }, { counter: [[984, -19.6], [989, -19]], menu: 'Metrilakua', sells: 'liquorice', prices: ['Metri  5 mk', '10 m  40 mk', 'Mansikka', 'Salmiakki'], paint: '#2a639c' },
]
export const kioskDepth = 2.4

export const bannerFence: MapPoint[] = [[996, -5.4], [1060, -3.6], [1120, -3.4], [1182, -5]]
export const featherFlags: MapPoint[] = [
  [868, -135.4], [869, -150], [1001, -153.4], [995.4, -139], [1012.6, -124], [983.6, -112], [968, -80.6], [992, -36], [1014, -28], [1040, -25], [1066, -22.6], [1092, -19], [1118, -16], [1036, -66], [1108, -78], [1160, -140],
]

export type MarshalPost = { at: MapPoint; facing: number; flag: string }
export const marshalPosts: MarshalPost[] = [
  { at: [1026, -66], facing: 180, flag: '#f4d21f' }, { at: [1134, -56], facing: 10, flag: '#35b04a' }, { at: [1128, -88.6], facing: 200, flag: '#f4d21f' }, { at: [1098, -104.4], facing: 90, flag: '#35b04a' }, { at: [1158, -136], facing: 0, flag: '#f4d21f' }, { at: [1050, -108], facing: 0, flag: '#35b04a' },
  { at: [1015.6, -170.4], facing: 170, flag: '#35b04a' },
]

const tops = ['#a8292f', '#23508f', '#b9b4a6', '#26282d', '#4c6b3c', '#c0752a', '#6d7883', '#c9a532', '#5d3a6a', '#343947', '#7fa3ba', '#9a4458', '#3f5f56', '#8a6a4a']
const trouserColours = ['#24304a', '#1c1d21', '#3b4a66', '#6d6250', '#4b4c50', '#2b2f28']
const skins = ['#b07a56', '#ba8661', '#9c6a48', '#c08f6c']
const hairColours = ['#2a1d14', '#5a3d22', '#8f7040', '#b39a66', '#1b1b1e', '#6b3a22']
const hatColours = ['#9a2424', '#23408a', '#b5b0a2', '#1f2023', '#2f6a4a', '#c08a22']
const hiVis = '#b9d01e'

const random = seededRandom(1998)
const pick = <Item>(items: readonly Item[]) => items[Math.floor(random() * items.length)]

function someone(): Pick<Person, 'top' | 'trousers' | 'shoes' | 'skin' | 'headgear' | 'hair' | 'height' | 'build'> {
  const headgear = pick(['short', 'short', 'long', 'long', 'cap', 'cap', 'beanie'] as const)
  const isChild = random() < 0.09
  return {
    top: pick(tops), trousers: pick(trouserColours), shoes: pick(['#1b1b1d', '#8f8b80', '#4a3322']), skin: pick(skins), headgear, hair: pick(headgear === 'cap' || headgear === 'beanie' ? hatColours : hairColours),
    height: isChild ? 0.62 + random() * 0.16 : 0.92 + random() * 0.16, build: 0.92 + random() * 0.24,
  }
}

function crowd() {
  const spectator = (at: MapPoint, towards: MapPoint): Person => ({ ...someone(), at, heading: headingFrom(at, towards) + (random() - 0.5) * 0.9, pose: pick(['watching', 'watching', 'watching', 'cheering', 'filming']) })
  const onTheBank = Array.from({ length: 74 }, () => [1000 + random() * 178, -1.6 + random() ** 1.5 * 22] as const).flatMap(([east, north]) =>
    Array.from({ length: 2 + Math.floor(random() * 6) }, () => {
      const at: MapPoint = [east + (random() - 0.5) * 6, Math.max(-2.4, north + (random() - 0.5) * 2.2)]
      return spectator(at, [at[0] * 0.6 + 1090 * 0.4, -60])
    }))
  const byTheStands = teamStands.flatMap(({ front: [left, right], racer }) => [
    spectator(along(left, right, 4.9, -0.6), racer.at), spectator(along(left, right, 6.8, 0.5), racer.at), ...(random() < 0.6 ? [spectator(along(left, right, 7.7, 0.1), along(left, right, 6.8, 0.5))] : []),
  ])
  const queueing = kiosks.flatMap(({ counter: [left, right] }) => [1, 1.9, 2.9, 3.6].map((step, i) => spectator(along(left, right, 2 + Math.sin(i * 2) * 0.5, step), along(left, right, 2.4))))
  const byThePitWall = spotsAlong([[960, -79], [972.4, -101], [986.6, -126]], 2.3, 1).filter(() => random() < 0.6).map(({ at }) => spectator([at[0] - random() * 1.6, at[1] - random()], [1000, -96]))
  const serving = kiosks.flatMap(({ counter: [left, right] }) => [1.5, 3.2].map((metre): Person => ({ ...someone(), at: along(left, right, metre, -0.85), heading: headingFrom(along(left, right, metre, -1), along(left, right, metre)), pose: 'watching', top: '#b9b4a6', headgear: 'cap', height: 1, lift: 0.46 })))
  return [...serving, ...onTheBank, ...byTheStands, ...queueing, ...byThePitWall]
}

const marshals = marshalPosts.flatMap(({ at, facing }): Person[] => {
  const heading = (facing * Math.PI) / 180
  const beside: MapPoint = [at[0] - Math.sin(heading) * 1.5, at[1] + Math.cos(heading) * 1.5]
  return [{ ...someone(), at, heading, pose: 'cheering', top: hiVis, headgear: 'cap', hair: '#b02a22', height: 1 }, { ...someone(), at: beside, heading: heading + 0.4, pose: 'watching', top: hiVis, height: 0.96 }]
})
export const people: Person[] = [...crowd(), ...marshals]

const boxed = ([from, to]: Wall, halfWidth: number): Obstacle => {
  const inset = Math.min(halfWidth, spanLength(from, to) / 2)
  return { wall: [along(from, to, inset), along(from, to, spanLength(from, to) - inset)], thickness: halfWidth }
}

export const raceDaySolids: Obstacle[] = [
  ...plasticBarriers.flatMap(wallsOf).map((wall) => ({ wall, thickness: 0.3 })),
  ...wallsOf(bannerFence).map((wall) => ({ wall, thickness: 0.08 })),
  ...teamStands.flatMap(({ front: [left, right], van }) => [boxed([van.tail, van.nose], 1), ...[left, right].flatMap((_, i) => [0, -canopySize.depth].map((back): Obstacle => {
    const post = along(left, right, i * canopySize.width, back)
    return { wall: [post, post], thickness: 0.06 }
  }))]),
  ...[fireTruck, ...pitTrucks].map((truck) => boxed(truck, 1.15)), boxed([ambulance.tail, ambulance.nose], 1),
  ...kiosks.map(({ counter: [left, right] }) => boxed([along(left, right, 0, -kioskDepth / 2), along(left, right, spanLength(left, right), -kioskDepth / 2)], kioskDepth / 2)),
  ...archFeet.map((foot): Obstacle => ({ wall: [foot, foot], thickness: 0.6 })),
  ...arrowBoards.map(({ at }): Obstacle => ({ wall: [at, at], thickness: 0.3 })),
  ...featherFlags.map((at): Obstacle => ({ wall: [at, at], thickness: 0.05 })),
]
