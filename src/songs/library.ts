import { create } from 'zustand'
import { BUILTIN_SONGS } from './builtin'
import type { Song } from './types'

interface LibraryState {
  songs: Song[]
  loaded: boolean
  load(): Promise<void>
  get(id: string): Song | undefined
}

export const useLibrary = create<LibraryState>()((set, get) => ({
  songs: [],
  loaded: false,
  load: async () => {
    set({ songs: BUILTIN_SONGS, loaded: true })
  },
  get: (id) => get().songs.find((s) => s.id === id),
}))
