import type { Hand } from '@/songs/hands'

export interface PlayedNote {
  midi: number
  hand: Hand
  on: number // audio-clock seconds
  off: number | null
}

export class PlayedNotes {
  readonly list: PlayedNote[] = []

  noteOn(midi: number, hand: Hand, now: number): void {
    this.list.push({ midi, hand, on: now, off: null })
  }

  noteOff(midi: number, now: number): void {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const n = this.list[i]
      if (n.midi === midi && n.off === null) {
        n.off = now
        return
      }
    }
  }

  prune(now: number, keepSec: number): void {
    let w = 0
    for (let r = 0; r < this.list.length; r++) {
      const n = this.list[r]
      if (n.off === null || n.off >= now - keepSec) this.list[w++] = n
    }
    this.list.length = w
  }

  clear(): void {
    this.list.length = 0
  }
}
