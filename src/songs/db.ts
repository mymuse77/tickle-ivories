import { openDB, type IDBPDatabase } from 'idb'
import type { Song } from './types'

let dbPromise: Promise<IDBPDatabase> | null = null

function db(): Promise<IDBPDatabase> {
  dbPromise ??= openDB('tickle-ivories', 1, {
    upgrade(d) {
      d.createObjectStore('songs', { keyPath: 'id' })
    },
  })
  return dbPromise
}

export async function dbGetAllSongs(): Promise<Song[]> {
  return (await db()).getAll('songs')
}

export async function dbPutSong(song: Song): Promise<void> {
  await (await db()).put('songs', song)
}

export async function dbDeleteSong(id: string): Promise<void> {
  await (await db()).delete('songs', id)
}
