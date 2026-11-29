import { keyLights } from '@/instrument/keyLights'
import type { PracticeSession } from './session'

export interface AutoLights {
  sync(t: number): void
  clear(): void
}

export function createAutoLights(session: PracticeSession): AutoLights {
  const notes = session.notes
  const maxDur = Math.max(0, ...notes.map((n) => n.duration))
  let lit = new Set<number>()

  return {
    sync(t) {
      const next = new Set<number>()
      if (session.mode === 'listen' && session.playing) {
        let hi = notes.length
        let lo = 0
        while (lo < hi) {
          const mid = (lo + hi) >> 1
          if (notes[mid].time <= t) lo = mid + 1
          else hi = mid
        }
        for (let i = lo - 1; i >= 0 && notes[i].time + maxDur > t; i--) {
          if (notes[i].time + notes[i].duration > t) next.add(i)
        }
      }
      for (const i of next) {
        if (!lit.has(i)) keyLights.hold(notes[i].midi, `auto:${i}`, session.hands[i])
      }
      for (const i of lit) {
        if (!next.has(i)) keyLights.unhold(notes[i].midi, `auto:${i}`)
      }
      lit = next
    },
    clear() {
      for (const i of lit) keyLights.unhold(notes[i].midi, `auto:${i}`)
      lit = new Set()
    },
  }
}
