import type { Vehicle } from './car/vehicle'

const catalogue = {
  corolla: {
    title: 'Corolla', description: 'Toyota, viritetty 1.6 GLi',
    load: async (): Promise<{ vehicle: Vehicle }> => import('./car/vehicles/corolla'),
  },
  charade: {
    title: 'Charade', description: '”Taikaratsu”, Daihatsu 1.3i',
    load: async (): Promise<{ vehicle: Vehicle }> => import('./car/vehicles/charade'),
  },
  sisu: {
    title: 'Sisu SK 181', description: 'Armeijan maastokuorma',
    load: async (): Promise<{ vehicle: Vehicle }> => import('./car/vehicles/sisu'),
  },
}

export type CarName = keyof typeof catalogue

export const cars = (Object.keys(catalogue) as CarName[]).map((name) => ({ name, ...catalogue[name] }))
export type CarEntry = (typeof cars)[number]

const storageKey = 'kouvola-cruising/car'

function rememberedCar() {
  try {
    return localStorage.getItem(storageKey)
  } catch {
    return null
  }
}

export function rememberCar({ name }: CarEntry) {
  try {
    localStorage.setItem(storageKey, name)
  } catch (error) {
    console.warn('Autovalintaa ei voitu tallentaa', error)
  }
}

const requested = new URLSearchParams(location.search).get('auto') ?? rememberedCar()
export const defaultCar = cars[0]
export const chosenCar = cars.find(({ name }) => name === requested) ?? defaultCar
