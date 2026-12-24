import { CanvasTexture, StaticDrawUsage, type Object3D, type Mesh, type Texture, type WebGLRenderer } from 'three'

type Settings = Partial<Pick<Texture, 'colorSpace' | 'anisotropy' | 'wrapS' | 'wrapT'>>

let uploader: WebGLRenderer | null = null
export const uploadPaintingsWith = (renderer: WebGLRenderer) => { uploader = renderer }

export function createPainting(canvas: HTMLCanvasElement, settings: Settings = {}) {
  const painting = Object.assign(new CanvasTexture(canvas), settings)
  painting.onUpdate = () => { canvas.width = canvas.height = 0 }
  uploader?.initTexture(painting)
  return painting
}

export const forgetImageAfterUpload = (texture: Texture) => {
  texture.onUpdate = () => { texture.source.data = null }
  return texture
}

const nothing = new Float32Array(0)

export function forgetGeometryAfterUpload(scene: Object3D) {
  scene.traverse((part) => {
    const { geometry } = part as Partial<Mesh>
    if (!geometry) return
    if (!geometry.boundingSphere) geometry.computeBoundingSphere()
    for (const attribute of [...Object.values(geometry.attributes), geometry.index]) {
      if (attribute && 'onUpload' in attribute && attribute.usage === StaticDrawUsage) attribute.onUpload(() => { attribute.array = nothing })
    }
  })
}
