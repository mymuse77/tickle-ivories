import type { SongNote } from '@/songs/types'
import { barHeight, highwayY, MIN_BAR_HEIGHT } from './highwayLayout'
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

export function touchBar(note: SongNote, time: number, height: number, heldSince?: number) {
  const head = highwayY(note.time, time, height)
  // On contact the head stays put and the tail keeps travelling at the listening speed.
  const bottom = Math.min(height, heldSince === undefined ? head : highwayY(note.time, heldSince, height))
  return { bottom, top: Math.min(bottom - MIN_BAR_HEIGHT, head - barHeight(note.duration, height)) }
}

export interface TileBounds {
  x: number
  w: number
  top: number
  bottom: number
}

export function tileAt<T extends TileBounds>(
  tiles: readonly T[], x: number, y: number, height: number, minSize: number,
): T | undefined {
  let nearest: T | undefined
  let bestDistance = Infinity
  for (let i = tiles.length - 1; i >= 0; i--) {
    const tile = tiles[i]
    const top = Math.max(0, tile.top)
    const bottom = Math.min(height, tile.bottom)
    if (bottom <= top) continue
    const dx = Math.max(tile.x - x, 0, x - tile.x - tile.w)
    const dy = Math.max(top - y, 0, y - bottom)
    if (dx === 0 && dy === 0) return tile
    if (dx > Math.max(0, (minSize - tile.w) / 2)) continue
    // Slide a short target inward at the viewport edges to keep its whole hit area usable.
    const hitHeight = Math.min(height, Math.max(minSize, bottom - top))
    const hitTop = Math.max(0, Math.min(height - hitHeight, (top + bottom - hitHeight) / 2))
    if (y < hitTop || y > hitTop + hitHeight) continue
    const distance = dx * dx + dy * dy
    if (distance < bestDistance) {
      bestDistance = distance
      nearest = tile
    }
  }
  return nearest
}
