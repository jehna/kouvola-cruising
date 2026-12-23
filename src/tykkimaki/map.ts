import { CatmullRomCurve3 } from 'three'
import { spanLength, toWorld, type MapPoint, type Wall } from '../kouvola/map'

export type Bounds = { west: number; south: number; east: number; north: number }
export const paintedBounds: Bounds = { west: -100, south: -255, east: 1290, north: 125 }

export const smoothLine = (points: MapPoint[], { isLoop = false, spacing = 2 } = {}) => {
  const curve = new CatmullRomCurve3(points.map((point) => toWorld(point)), isLoop, 'centripetal')
  return curve.getSpacedPoints(Math.ceil(curve.getLength() / spacing)).map(({ x, z }): MapPoint => [x, -z])
}

export function shifted(line: MapPoint[], leftOf: number | ((metre: number) => number)) {
  let metre = 0
  return line.map((point, i): MapPoint => {
    if (i) metre += spanLength(line[i - 1], point)
    const [before, after] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]]
    const length = spanLength(before, after)
    const left = typeof leftOf === 'number' ? leftOf : leftOf(metre)
    return [point[0] - ((after[1] - before[1]) / length) * left, point[1] + ((after[0] - before[0]) / length) * left]
  })
}

export const lengthOf = (line: MapPoint[]) => line.slice(1).reduce((sum, point, i) => sum + spanLength(line[i], point), 0)

export function spotsAlong(line: MapPoint[], spacing: number, first = 0) {
  const spots: { at: MapPoint; heading: number }[] = []
  let [travelled, next] = [0, first]
  for (let i = 1; i < line.length; i++) {
    const [from, to] = [line[i - 1], line[i]]
    const length = spanLength(from, to)
    for (; next <= travelled + length; next += spacing) {
      const t = (next - travelled) / length
      spots.push({ at: [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t], heading: Math.atan2(to[1] - from[1], to[0] - from[0]) })
    }
    travelled += length
  }
  return spots
}

export const karjalankatu = smoothLine([
  [-140, -243], [-92, -222], [-49, -206], [-17, -194], [30, -176], [54, -166], [82, -156], [104, -148.5], [125, -141], [152, -129.5], [180, -116], [198, -106.5], [222, -93], [290, -50], [351, -11], [378, 3], [404.6, 13.7], [427, 22.9], [450, 30.8],
  [479, 38.7], [505, 42.8], [528, 44.4], [574, 43.4], [656, 42.4], [759, 42], [819, 43], [847.5, 45], [870.7, 47.5], [888, 50.8], [908, 55], [927.6, 59.7], [940.7, 63.2], [960, 71], [994, 86.7], [1035.7, 106.7], [1081, 130.6], [1136, 157], [1170, 170], [1228, 184.7],
])
export const narrowsAt = { from: 300, to: 400 }
export const karjalankatuHalfWidth = (metre: number) => {
  const t = Math.min(1, Math.max(0, (metre - narrowsAt.from) / (narrowsAt.to - narrowsAt.from)))
  return 5.3 - 1.5 * t
}

export const tehontie = smoothLine([[940, 62], [938, 52], [933, 42.5], [922, 34.5], [905, 26.5], [890, 16], [878, 5], [870, -7], [865, -22], [862, -40], [858.5, -60], [855, -85], [853, -105], [854, -120], [856.5, -140], [859, -160], [864, -200], [868, -240], [874, -290], [876, -330]])
export const huvipuistonraitti = smoothLine([[-120, -174], [-90, -161], [-76, -156], [-56, -152.5], [-39, -152.5], [-29, -150.5], [0, -138.5], [30, -127], [60, -115.5], [84, -107], [93, -103.5]])
export const kanuunakuja = smoothLine([[81, -38], [84, -58], [87.5, -76], [91.5, -95], [95, -112], [98, -128], [101, -140], [104, -148]])
export const eastParkingLane = smoothLine([[86, -56], [100, -54], [140, -39], [181, -21]])
export const frontLane = smoothLine([[26, -88], [24.5, -96], [27, -106], [30, -118], [32, -126]])
export const cyclePaths = [
  smoothLine([[-153, -239], [-93, -210], [-28, -184], [51, -154], [66, -149], [78, -144], [92, -132]]),
  smoothLine([[105, -126.5], [117.5, -126], [130, -124.5], [144, -120.5], [157, -115], [183, -102], [216, -80.5], [350, 4], [390, 25], [405.6, 31.6], [435.5, 43.3], [448, 48], [470, 54.5], [488.7, 57.9], [509, 58.6], [585, 55.8], [765, 54.9], [796, 56], [836, 60], [874, 67.4], [922, 77.7], [937, 81], [958, 89.5], [989, 105], [1022, 123], [1087, 161]]),
  smoothLine([[866, 8], [857, -10], [848, -36], [845, -56], [842, -85], [842, -110], [846, -135], [851, -178], [857, -216], [864, -277]]),
]

export const carPark: MapPoint[] = [[19, -92], [16.5, -80], [22, -73.5], [46, -64], [70, -53.5], [78, -52], [86, -56], [82, -66], [74, -70.5], [52, -79], [31, -89], [30, -94]]
export const plaza: MapPoint[] = [[-29, -91], [-1.5, -84], [6, -100], [22, -122], [-28, -139]]

export const openViews: MapPoint[][] = [[[26, -71], [27, -96], [-10, -112], [-24, -96], [-8, -78]], [[857, -106], [872, -112], [874, -140], [858, -136]]]

export const circuit = smoothLine([
  [1061, -40], [1085, -36], [1110, -32], [1135, -29.5], [1150, -30], [1162, -35], [1169.5, -44], [1171.5, -55], [1168, -66], [1160, -74.5], [1150, -80], [1140, -81], [1130, -77.5], [1120, -70], [1110, -63], [1101, -60.5], [1093, -63.5], [1087.5, -71],
  [1088, -80], [1095, -88], [1108, -94], [1130, -102.5], [1155, -112], [1172, -120], [1180, -130], [1182, -141], [1179, -152], [1172, -160], [1163, -161.5], [1155, -156.5], [1145, -144], [1133, -129.5], [1122, -120.5], [1110, -116], [1099, -118], [1090, -125.5],
  [1083, -138], [1076, -151], [1066, -160], [1054, -162.5], [1043, -158], [1037, -148.5], [1038.5, -138], [1047, -130], [1058, -122], [1066, -111], [1071, -98], [1070, -88.5], [1062, -82.5], [1052, -83], [1042, -89], [1032, -95], [1020, -96.5], [1009, -91],
  [1002, -81], [1000, -69], [1003.5, -57], [1013, -48.5], [1030, -44],
], { isLoop: true })
export const circuitWidth = 10.6
export const mainStraight: MapPoint[] = [[1000, -38], [1062, -31], [1100, -25.5], [1145, -20], [1165, -24], [1178, -40], [1185, -64], [1172, -60], [1160, -42], [1140, -37], [1100, -41], [1062, -49], [1010, -54]]
export const pitLane: MapPoint[] = [[964, -46], [972, -41.5], [1005, -38], [1005, -56], [980, -58.5], [977, -66], [994, -92], [1018, -136], [1031, -159], [1062, -170], [1062, -176], [1040, -190], [1025, -172], [1012, -150], [985, -100], [963, -73], [966, -60], [963, -57]]
export const rallyLoop = smoothLine([[1174, -70], [1200, -105], [1235, -130], [1265, -155], [1274, -185], [1262, -207], [1230, -222], [1185, -234], [1130, -228], [1080, -220], [1056, -206], [1052, -190]])
export const paddock: MapPoint[] = [[866, -14], [900, -34], [944, -24], [961, -40], [959, -72], [982, -104], [1012, -156], [1038, -192], [1010, -174], [960, -170], [905, -174], [876, -178], [868, -140], [863, -80], [866, -40]]
export const paddockDrive = smoothLine([[857, -142], [872, -143.5], [900, -147], [940, -150], [975, -155], [1010, -161], [1022, -166]])

export const startLine: Wall = [[1060, -31], [1063, -48.5]]
export const pitRoof: MapPoint[] = [[970.9, -66.8], [964.7, -70.7], [970.1, -79.5], [976.4, -75.6]]

const kerbCorners: MapPoint[][] = [
  [[1012, -37.4], [1062, -31.6]], [[1140, -36.6], [1147, -37.5], [1153, -40], [1160, -46], [1163.5, -55]], [[1010, -56], [1007.5, -66], [1009, -78], [1014, -87]],
  [[1042.4, -145], [1046, -153], [1053, -157], [1061, -155.6], [1068, -149]], [[1078.5, -98], [1080.6, -93], [1086, -91], [1092, -92]], [[1134, -98.6], [1152, -105.6], [1170, -114]], [[1167, -128], [1173, -137], [1171.5, -147], [1165, -153.6]],
]
export const innerKerbs = kerbCorners.map((kerb) => smoothLine(kerb, { spacing: 1 }))

export const pipeBarriers: MapPoint[][] = [
  [[992, -38.6], [975, -40.6], [966, -43], [961.6, -50], [961.6, -57], [963.6, -64]],
  [[978, -65], [980, -59.6], [993.5, -57.8], [992.6, -72], [996, -92], [1005, -110], [1018, -135], [1030, -157], [1047, -176]],
  [[1046, -140.6], [1052, -145], [1060, -147]],
]
export const concreteBarriers: MapPoint[][] = [
  [[1046, -184], [1062, -174.6], [1078, -170.6], [1110, -174.6], [1150, -178.6], [1163, -187]], [[1163, -187], [1175, -174], [1187.6, -158], [1191, -140], [1186, -125], [1175, -113.6]], [[1057, -150], [1090, -101]],
]
export const sponsorBoards: Wall[] = [[[1053, -55.5], [1063, -48.8]], [[1014, -73], [1021, -80]], [[1117, -50], [1125, -45]], [[1116, -88.6], [1124, -85]], [[1012, -9], [1034, -6.4]], [[1004, -24], [1052, -17]]]

export const fences: MapPoint[][] = [
  [[884, 4], [875, -8], [869, -22], [866.6, -40], [863.4, -60], [860, -85], [858.4, -105], [859, -120], [861, -134.6]], [[862.4, -149.6], [864.6, -170], [869, -200], [873, -240], [879, -290]],
]
export const gatePosts: MapPoint[] = [[861, -134.6], [862.4, -149.6]]

export type House = { corners: MapPoint[]; height: number; colour: string; roof: string; rise: number }
const redWood = '#8f2f25'
export const houses: House[] = [
  { corners: [[31, -67], [76, -49.5], [71.5, -37.5], [26.5, -55]], height: 3.4, colour: redWood, roof: '#4a4440', rise: 2.4 },
  { corners: [[72.8, -24.7], [83.8, -22.2], [73.5, 24], [62.5, 21.5]], height: 4, colour: '#2f8a80', roof: '#5a5652', rise: 2.2 },
  { corners: [[88.6, 1.6], [92.8, -19], [107.9, -15.9], [101.4, 30.4]], height: 4.6, colour: '#3c8f86', roof: '#6a6259', rise: 2.4 },
  { corners: [[-87.8, -41.8], [-63.5, -44.8], [-59.6, -67.5], [-79, -66]], height: 4, colour: '#c9b48c', roof: '#5f5a52', rise: 2.8 },
  { corners: [[908, -54.7], [922.4, -77.2], [930.3, -72.2], [913.5, -45.9]], height: 4.2, colour: '#d8d5cc', roof: '#4a4a48', rise: 1.6 },
  { corners: [[891.3, -41.3], [888.1, -34.5], [901.7, -28], [905, -34.8]], height: 2.8, colour: '#b9b4a8', roof: '#57534c', rise: 1 },
  { corners: [[870.3, -125.6], [871, -116.9], [875.5, -117.3], [874.9, -126]], height: 2.6, colour: '#d9b44c', roof: '#d9b44c', rise: 0.1 },
  { corners: [[810.9, -240.7], [817.5, -249.8], [850.8, -225.8], [844.3, -216.7]], height: 6, colour: '#d5d6d2', roof: '#8d8f8e', rise: 1.2 },
  { corners: [[812.2, -271.3], [834.3, -301.9], [845.3, -294], [823.2, -263.4]], height: 6, colour: '#b9bdbd', roof: '#717371', rise: 1.2 },
  { corners: [[898.3, -303], [908.9, -302.4], [910.5, -332.6], [899.9, -333.1]], height: 5, colour: '#a5443a', roof: '#8a5a4e', rise: 1 },
  { corners: [[1062.4, 46.7], [1078.4, 49], [1078.9, 46.1], [1062.8, 43.8]], height: 2.6, colour: '#d5d6d2', roof: '#9a9c9a', rise: 0.2 },
  { corners: [[977, 38], [983.4, 38.4], [983.6, 41], [976.6, 40.4]], height: 2.6, colour: '#e4e4e0', roof: '#d8d8d4', rise: 0.2 },
]

export const gateWings = {
  westWing: [[-48, -56], [-43.4, -75.4], [-28.4, -83.6], [-19, -78], [-29, -72.7], [-32.7, -62.3], [-31, -55]],
  middle: [[-28.4, -83.6], [-19, -86], [-7, -80.5], [-9.6, -73], [-19, -77]],
  eastWing: [[-7, -80.5], [3.2, -75.9], [9.3, -61.1], [-6.5, -63.6], [-9.6, -73]],
  back: [[-42, -58], [-35.7, -45.4], [-18.7, -38.6], [-1.9, -45.4], [4.6, -63.6], [-6.5, -63.6], [-8.3, -58], [-19.3, -49.3], [-29.4, -53.6], [-32.7, -62.3]],
} satisfies Record<string, MapPoint[]>
export const towerCorner: MapPoint = [-20.5, -90]

export const flagpoles: MapPoint[] = [
  ...[-25, -16.5, -8, 0.5].flatMap((east) => [-96, -105, -114, -123].map((north): MapPoint => [east + (north + 96) * 0.02, north])), [9, -112], [10, -122], [-24.6, -132], [-14, -129],
]

export type Crossing = { from: MapPoint; to: MapPoint; depth: number }
export const crossings: Crossing[] = [{ from: [91.6, -131.8], to: [103.6, -127.6], depth: 3.6 }, { from: [18, -97.6], to: [29, -94.6], depth: 3.2 }, { from: [77.5, -50.6], to: [86, -50.2], depth: 3 }]
export const junctionIsland: MapPoint[] = [[98.4, -133.4], [99.6, -133.8], [101.4, -139.6], [100.4, -140.4], [99.4, -139]]
export const roadIsland: MapPoint[] = [[122, -142.7], [138, -136.3], [146, -132.6], [145.6, -131.8], [137, -135], [121.6, -141.6]]
