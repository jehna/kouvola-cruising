import {
  BoxGeometry, BufferGeometry, Color, ExtrudeGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial, NoColorSpace, PlaneGeometry, RepeatWrapping, Shape, SRGBColorSpace, Vector2,
  type Material, type Object3D, type Texture,
} from 'three'
import { createPainting } from '../atmosphere/painting'
import { sceneDetail } from '../atmosphere/sceneDetail'
import { along, spanLength, toWorld, type MapPoint, type Wall } from './map'
import { createFacadeMaterial, type Photograph, type Rooms } from './wallMaterial'

type Pen = CanvasRenderingContext2D
type FacadeSize = { width: number; height: number; pixelsPerMetre?: number }
type Look = { roughness?: number; metalness?: number }

function facadeCanvas({ width, height, pixelsPerMetre = 48 }: FacadeSize) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * pixelsPerMetre * sceneDetail.wallPaint)
  canvas.height = Math.round(height * pixelsPerMetre * sceneDetail.wallPaint)
  const pen = canvas.getContext('2d')!
  pen.scale(canvas.width / width, canvas.height / height)
  return pen
}

const facadeTexture = (pen: Pen, settings = {}) => createPainting(pen.canvas, { colorSpace: SRGBColorSpace, anisotropy: Math.min(8, sceneDetail.anisotropy), ...settings })

function darkCanvas(size: FacadeSize) {
  const pen = facadeCanvas(size)
  pen.fillStyle = '#000'
  pen.fillRect(0, 0, size.width, size.height)
  return pen
}

let unlitTexture: Texture | null = null
const unlit = () => (unlitTexture ??= facadeTexture(darkCanvas({ width: 1, height: 1 })))

export function paintedPanel(size: FacadeSize, paint: (wall: Pen, glow: Pen) => void, look: Look = {}) {
  const wall = facadeCanvas(size)
  const glow = darkCanvas(size)
  paint(wall, glow)
  const material = new MeshStandardMaterial({
    map: facadeTexture(wall), emissiveMap: facadeTexture(glow), emissive: new Color('#fff'), roughness: 0.8, ...look,
  })
  return material
}

type Area = { x: number; y: number; width: number; height: number }
type Finish = { colour?: string; relief?: number; roughness?: number; glow?: number }
type Window = Area & { frame: string; columns?: number[]; rows?: number[]; frameWidth?: number }

const wallPlane = 128
const byte = (value: number) => Math.round(Math.min(255, Math.max(0, value)))

export class Facade {
  readonly colour: Pen
  private readonly relief: Pen
  private paintedGlow: Pen | null = null

  constructor(readonly width: number, readonly height: number, wall: { colour: string; roughness: number }, readonly pixelsPerMetre = 56) {
    const size = { width, height, pixelsPerMetre }
    ;[this.colour, this.relief] = [facadeCanvas(size), facadeCanvas(size)]
    this.panel({ x: 0, y: 0, width, height }, { ...wall, relief: 0 })
  }

  get glow() {
    return (this.paintedGlow ??= darkCanvas(this))
  }

  panel({ x, y, width, height }: Area, { colour, relief = 0, roughness = 0.8, glow = 0 }: Finish) {
    this.relief.fillStyle = `rgb(${byte(wallPlane + relief * 127)},${byte(roughness * 255)},0)`
    this.relief.fillRect(x, y, width, height)
    if (!colour) return
    this.colour.fillStyle = colour
    this.colour.fillRect(x, y, width, height)
    if (glow === 0) return
    this.glow.globalAlpha = glow
    this.glow.fillStyle = colour
    this.glow.fillRect(x, y, width, height)
    this.glow.globalAlpha = 1
  }

  groove(area: Area, roughness = 0.85) {
    this.panel(area, { colour: 'rgba(20,18,18,0.45)', relief: -0.5, roughness })
  }

  window({ x, y, width, height, frame, columns = [1], rows = [1], frameWidth = 0.06 }: Window) {
    const openingRelief = (glass: boolean, raised: number) => `rgb(${wallPlane + raised},${glass ? 10 : 110},${glass ? 255 : 128})`
    this.relief.fillStyle = openingRelief(false, 24)
    this.relief.fillRect(x, y, width, height)
    this.colour.fillStyle = frame
    this.colour.fillRect(x, y, width, height)
    this.relief.fillStyle = openingRelief(true, 0)
    let top = y
    for (const row of rows) {
      let left = x
      for (const column of columns) {
        const pane = [left + frameWidth, top + frameWidth, column * width - 2 * frameWidth, row * height - 2 * frameWidth] as const
        this.relief.fillRect(...pane)
        this.colour.fillStyle = '#06080a'
        this.colour.fillRect(...pane)
        left += column * width
      }
      top += row * height
    }
  }

  lettering(text: string, x: number, y: number, font: string, colour: string, glow = 1) {
    for (const [pen, strength] of glow > 0 ? [[this.colour, 1], [this.glow, glow]] as const : [[this.colour, 1]] as const) {
      pen.save()
      pen.translate(x, y)
      pen.scale(0.01, 0.01)
      pen.globalAlpha = strength
      pen.font = font
      pen.fillStyle = colour
      pen.textBaseline = 'middle'
      pen.fillText(text, 0, 0)
      pen.restore()
    }
  }

  build(photo: Photograph, rooms: Rooms, { isTiled = false, ...options }: { dirt?: number; photoStrength?: number; seed?: number; isTiled?: boolean } = {}) {
    const wrapping = isTiled ? { wrapS: RepeatWrapping, wrapT: RepeatWrapping } : {}
    const sheets = {
      size: [this.width, this.height] as [number, number], colour: facadeTexture(this.colour, wrapping), glow: this.paintedGlow ? facadeTexture(this.paintedGlow, wrapping) : unlit(),
      relief: facadeTexture(this.relief, { colorSpace: NoColorSpace, ...wrapping }),
    }
    const material = createFacadeMaterial(sheets, photo, rooms, options)
      return material
  }
}

export function neon(colour: string, strength = 3) {
  const material = new MeshStandardMaterial({ color: colour, emissive: new Color(colour).multiplyScalar(strength), roughness: 0.4 })
  return material
}

const headingBetween = (from: MapPoint, to: MapPoint) => Math.atan2(to[1] - from[1], to[0] - from[0])
const midpoint = (from: MapPoint, to: MapPoint): MapPoint => [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]

export function wallPanel(leftEdge: MapPoint, rightEdge: MapPoint, bottom: number, height: number, material: Material) {
  const panel = new Mesh(new PlaneGeometry(spanLength(leftEdge, rightEdge), height), material)
  panel.position.copy(toWorld(midpoint(leftEdge, rightEdge), bottom + height / 2))
  panel.rotation.y = headingBetween(leftEdge, rightEdge)
  return panel
}

export type WallTile = { width: number; height: number; material: Material }

export function tiledWall(leftEdge: MapPoint, rightEdge: MapPoint, bottom: number, height: number, tile: WallTile) {
  const wall = wallPanel(leftEdge, rightEdge, bottom, height, tile.material)
  const repeats = Math.max(1, Math.round(spanLength(leftEdge, rightEdge) / tile.width * 4) / 4)
  const uv = wall.geometry.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * repeats, (uv.getY(i) * height) / tile.height)
  return wall
}

export function beam(from: MapPoint, to: MapPoint, bottom: number, height: number, thickness: number, material: Material) {
  const mesh = new Mesh(new BoxGeometry(spanLength(from, to), height, thickness), material)
  mesh.position.copy(toWorld(midpoint(from, to), bottom + height / 2))
  mesh.rotation.y = headingBetween(from, to)
  return mesh
}

export function mountOnWall<Mounted extends Object3D>(object: Mounted, wall: Wall, metres: number, bottom: number, outward: number) {
  object.position.copy(toWorld(along(...wall, metres, outward), bottom))
  object.rotation.y = headingBetween(...wall)
  return object
}

export function prism(footprint: MapPoint[], bottom: number, height: number, material: Material) {
  const outline = new Shape(footprint.map(([east, north]) => new Vector2(east, north)))
  const mesh = new Mesh(new ExtrudeGeometry(outline, { depth: height, bevelEnabled: false }).rotateX(-Math.PI / 2), material)
  mesh.position.y = bottom
  return mesh
}

export function gabledRoof([southWest, southEast, northEast, northWest]: MapPoint[], eaves: number, rise: number, material: Material, { hasGables = true } = {}) {
  const middle = (a: MapPoint, b: MapPoint): MapPoint => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  const [sw, se, ne, nw] = [southWest, southEast, northEast, northWest].map((corner) => toWorld(corner, eaves).toArray())
  const [westRidge, eastRidge] = [middle(southWest, northWest), middle(southEast, northEast)].map((point) => toWorld(point, eaves + rise).toArray())
  const geometry = new BufferGeometry()
  const slopes = [sw, se, eastRidge, sw, eastRidge, westRidge, ne, nw, westRidge, ne, westRidge, eastRidge]
  const faces = hasGables ? [...slopes, se, ne, eastRidge, nw, sw, westRidge] : slopes
  geometry.setAttribute('position', new Float32BufferAttribute(faces.flat(), 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(new Array(faces.length * 2).fill(0), 2))
  geometry.computeVertexNormals()
  return new Mesh(geometry, material)
}

export function addAll(parent: Object3D, ...children: Object3D[]) {
  if (children.length) parent.add(...children)
}
