import { create } from 'zustand'
import { useSettings } from '@/state/settings'
import { BUILTIN_SONGS } from './builtin'
import { dbDeleteSong, dbGetAllSongs, dbPutSong } from './db'
import { ImportError, importFile } from './midiImport'
import type { Song } from './types'

const STORAGE_ERROR = '浏览器不允许本地存储，上传的曲子无法保存'

interface LibraryState {
  songs: Song[]
  loaded: boolean
  storageError: string | null
  load(): Promise<void>
  addFiles(files: File[]): Promise<{ name: string; message: string }[]>
  remove(id: string): Promise<void>
  get(id: string): Song | undefined
}

export const useLibrary = create<LibraryState>()((set, get) => ({
  songs: [],
  loaded: false,
  storageError: null,
  load: async () => {
    let uploads: Song[] = []
    let storageError: string | null = null
    try {
      uploads = (await dbGetAllSongs()).sort((a, b) => b.createdAt - a.createdAt)
    } catch {
      storageError = STORAGE_ERROR
    }
    set({ songs: [...BUILTIN_SONGS, ...uploads], loaded: true, storageError })
  },
  addFiles: async (files) => {
    const errors: { name: string; message: string }[] = []
    for (const file of files) {
      try {
        const song = await importFile(file)
        try {
          await dbPutSong(song)
        } catch {
          errors.push({ name: file.name, message: '保存到浏览器失败' })
          continue
        }
        set((s) => {
          const uploads = s.songs.filter((x) => x.source === 'upload')
          const builtins = s.songs.filter((x) => x.source === 'builtin')
          return { songs: [...builtins, song, ...uploads] }
        })
      } catch (e) {
        errors.push({ name: file.name, message: e instanceof ImportError ? e.message : '导入失败' })
      }
    }
    return errors
  },
  remove: async (id) => {
    const song = get().songs.find((s) => s.id === id)
    if (!song || song.source !== 'upload') return
    set((s) => ({ songs: s.songs.filter((x) => x.id !== id) }))
    useSettings.getState().clearSong(id)
    try {
      await dbDeleteSong(id)
    } catch {
      set({ storageError: STORAGE_ERROR })
    }
  },
  get: (id) => get().songs.find((s) => s.id === id),
}))
