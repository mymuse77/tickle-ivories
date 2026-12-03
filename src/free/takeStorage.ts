import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Take } from './recorder'

interface RecordingDb extends DBSchema {
  recordings: { key: 'latest'; value: Take }
}

let database: Promise<IDBPDatabase<RecordingDb>> | undefined

function db(): Promise<IDBPDatabase<RecordingDb>> {
  database ??= openDB<RecordingDb>('tickle-ivories-recordings', 1, {
    upgrade(db) {
      db.createObjectStore('recordings')
    },
  }).catch((error) => {
    database = undefined
    throw error
  })
  return database
}

export async function loadLatestTake(): Promise<Take | undefined> {
  return (await db()).get('recordings', 'latest')
}

export async function saveLatestTake(take: Take): Promise<void> {
  await (await db()).put('recordings', take, 'latest')
}
