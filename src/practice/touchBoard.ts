import type { SongNote } from '@/songs/types'
import { CHORD_EPS } from './session'

// Reserve a different lane for each finger in a chord, even on a two-track MIDI.
export function arrangeTouchLanes(notes: readonly SongNote[]) {
  const lanes: number[] = []
  let count = 4
  for (let start = 0; start < notes.length;) {
    let end = start + 1
    while (end < notes.length && notes[end].time - notes[start].time <= CHORD_EPS) end++
    const size = end - start
    count = Math.max(count, size)
    const first = size > 1 ? 0 : (notes[start].midi + start) % 4
    for (let i = start; i < end; i++) lanes.push(first + i - start)
    start = end
  }
  return { lanes, count }
}

export interface TileBounds {
  x: number
  w: number
  top: number
  bottom: number
}

// Later tiles are painted on top. Use the same order for overlapping short notes.
export function tileAt<T extends TileBounds>(tiles: readonly T[], x: number, y: number): T | undefined {
  for (let i = tiles.length - 1; i >= 0; i--) {
    const tile = tiles[i]
    if (x >= tile.x && x <= tile.x + tile.w && y >= tile.top && y <= tile.bottom) return tile
  }
}
