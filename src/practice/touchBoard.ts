import type { SongNote } from '@/songs/types'
import { highwayY } from './highwayLayout'
import { CHORD_EPS } from './session'

// A sustained bar occupies its lane until its tail, including across chord boundaries.
export function arrangeTouchLanes(notes: readonly SongNote[]) {
  const lanes: number[] = []
  const freeAt = [0, 0, 0, 0]
  for (const note of notes) {
    let lane = note.midi % 4
    if (freeAt[lane] > note.time) {
      lane = freeAt.findIndex((end) => end <= note.time)
      if (lane < 0) lane = freeAt.length
    }
    lanes.push(lane)
    freeAt[lane] = note.time + Math.max(note.duration, 2 * CHORD_EPS)
  }
  return { lanes, count: freeAt.length }
}

const LEFT_KEYS = ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyA', 'KeyS', 'KeyD', 'KeyF']
const RIGHT_KEYS = ['KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'KeyU', 'KeyI', 'KeyO', 'KeyP']

export function touchLaneKeys(count: number): string[] {
  return [...LEFT_KEYS.slice(-Math.ceil(count / 2)), ...RIGHT_KEYS.slice(0, Math.floor(count / 2))]
}

export function touchLineY(height: number): number {
  return height - Math.min(60, height * 0.22)
}

export function touchLaneAt(x: number, width: number, count: number): number | undefined {
  if (x < 0 || x >= width) return undefined
  return Math.floor(x * count / width)
}

export function touchBar(note: SongNote, time: number, lineY: number, endAt: number | null, held = false) {
  const bottom = held ? lineY : Math.min(lineY, highwayY(note.time, time, lineY))
  const headTop = bottom - Math.min(22, lineY * 0.16)
  // The head snaps to the line on contact. The tail follows the same clock until it reaches the line.
  const top = endAt === null ? headTop : Math.min(headTop, highwayY(endAt, time, lineY))
  return { bottom, top }
}
