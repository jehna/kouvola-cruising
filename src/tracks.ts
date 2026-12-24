import type { WebGLRenderer } from 'three'
import type { Vehicle } from './car/vehicle'
import type { World } from './game'
import type { Course } from './race/course'

export type Track = { course: Course; createWorld: (renderer: WebGLRenderer, vehicle: Vehicle) => World }

const catalogue = {
  assa: {
    title: 'Assa', place: 'Kouvolan asema, kesäyö', start: 'Aja kolme kierrosta', credits: 'Kartta © OpenStreetMap',
    load: async (): Promise<Track> => (await import('./kouvola/track')).loadTrack(),
  },
  rantatie: {
    title: 'Rantatie', place: 'Kymijoen varsi, täysikuu', start: 'Aja Karttenniemen sillalle', credits: 'Kartta © OpenStreetMap · Metsävaratieto © Suomen metsäkeskus (CC BY 4.0)',
    load: async (): Promise<Track> => (await import('./rantatie/track')).loadTrack(),
  },
  tykkimaki: {
    title: 'Tykkimäki', place: 'Moottorirata, elokuun ilta', start: 'Aja moottoriradalle', credits: 'Kartta © OpenStreetMap · Ilmakuva © Esri, Maxar',
    load: async (): Promise<Track> => (await import('./tykkimaki/track')).loadTrack(),
  },
}

export type TrackName = keyof typeof catalogue

export const tracks = (Object.keys(catalogue) as TrackName[]).map((name) => ({ name, ...catalogue[name] }))
export type TrackEntry = (typeof tracks)[number]

const requested = new URLSearchParams(location.search).get('rata')
export const chosenTrack = tracks.find(({ name }) => name === requested) ?? tracks[0]
