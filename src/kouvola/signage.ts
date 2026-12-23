import { ExtrudeGeometry, Mesh, Shape, Vector2, type Material } from 'three'
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js'
import { FontLoader, type Font } from 'three/addons/loaders/FontLoader.js'

const paintedFonts = { KaushanScript: 'Kaushan Script', LilitaOne: 'Lilita One', ArchivoBlack: 'Archivo Black', FiraSans: 'Fira Sans' } as const
const solidFontFiles = { michroma: 'michroma', firaSans: 'fira-sans-bold' } as const

type SolidFont = keyof typeof solidFontFiles
const solidFonts = new Map<SolidFont, Font>()
const fontUrl = (file: string) => `${import.meta.env.BASE_URL}fonts/${file}`

export async function loadSignFonts() {
  const painted = Object.entries(paintedFonts).map(async ([file, family]) => {
    document.fonts.add(await new FontFace(family, `url(${fontUrl(`${file}.ttf`)})`).load())
  })
  const solid = (Object.keys(solidFontFiles) as SolidFont[]).map(async (font) => {
    solidFonts.set(font, await new FontLoader().loadAsync(fontUrl(`${solidFontFiles[font]}.json`)))
  })
  await Promise.all([...painted, ...solid])
}

export function solidLetters(text: string, font: SolidFont, width: number, depth: number, faces: Material) {
  const geometry = new TextGeometry(text, { font: solidFonts.get(font)!, size: 1, depth: 0.1, curveSegments: 6, bevelEnabled: false })
  geometry.computeBoundingBox()
  const { min, max } = geometry.boundingBox!
  const scale = width / (max.x - min.x)
  geometry.translate(-(min.x + max.x) / 2, 0, 0).scale(scale, scale, depth / 0.1)
  geometry.clearGroups()
  return new Mesh(geometry, faces)
}

export function solidShape(corners: (readonly [number, number])[], depth: number, material: Material) {
  const shape = new Shape(corners.map(([x, y]) => new Vector2(x, y)))
  return new Mesh(new ExtrudeGeometry(shape, { depth, bevelEnabled: false }), material)
}
