import type { Hand } from '@/songs/hands'
import type { Song, SongNote } from '@/songs/types'
import { SongClock } from './clock'

export type PracticeMode = 'wait' | 'follow' | 'listen' // 'wait' behaves like 'follow' until M3

export const NOTE_PENDING = 0
export const NOTE_HIT = 1
export const NOTE_MISSED = 2
export const LEAD_IN = 1.5

const AUTOPLAY_LOOKAHEAD = 0.1
const STALL_GAP = 0.25
const TAIL = 0.6

export interface SessionDeps {
  now: () => number
  playNote: (midi: number, durationSec: number, atTime: number, velocity: number) => void
  stopSound: () => void
}

export type SessionEvent =
  | { type: 'auto'; index: number }
  | { type: 'hit'; index: number }
  | { type: 'miss'; index: number }
  | { type: 'wrong'; midi: number }
  | { type: 'state' }
  | { type: 'stats' }
  | { type: 'seek' }

type Listener = (e: SessionEvent) => void

export class PracticeSession {
  readonly notes: readonly SongNote[]
  readonly states: Uint8Array
  readonly duration: number
  private clock: SongClock
  private handsValue: readonly Hand[]
  private modeValue: PracticeMode = 'listen'
  private cursor = 0
  private finishedFlag = false
  private lastWall = 0
  private lastSongTime = -LEAD_IN
  private listeners = new Set<Listener>()

  constructor(song: Song, hands: Hand[], private deps: SessionDeps) {
    this.notes = song.notes
    this.handsValue = hands
    this.states = new Uint8Array(song.notes.length)
    this.duration = song.duration
    this.clock = new SongClock(deps.now)
    this.clock.seek(-LEAD_IN)
    this.lastWall = deps.now()
  }

  get hands(): readonly Hand[] {
    return this.handsValue
  }

  get mode(): PracticeMode {
    return this.modeValue
  }

  get time(): number {
    return this.clock.time
  }

  get playing(): boolean {
    return this.clock.running
  }

  get finished(): boolean {
    return this.finishedFlag
  }

  get rate(): number {
    return this.clock.rate
  }

  setMode(m: PracticeMode): void {
    if (m === this.modeValue) return
    this.clock.pause()
    this.deps.stopSound()
    this.modeValue = m
    this.states.fill(NOTE_PENDING)
    this.clock.seek(-LEAD_IN)
    this.cursor = 0
    this.finishedFlag = false
    this.lastSongTime = -LEAD_IN
    this.emit({ type: 'state' })
  }

  setHands(hands: Hand[]): void {
    this.handsValue = hands
  }

  play(): void {
    if (this.finishedFlag) this.restart()
    this.clock.start()
    this.lastWall = this.deps.now()
    this.emit({ type: 'state' })
  }

  pause(): void {
    if (!this.clock.running) return
    this.clock.pause()
    this.deps.stopSound()
    this.emit({ type: 'state' })
  }

  seek(t: number): void {
    const target = Math.min(this.duration, Math.max(-LEAD_IN, t))
    this.deps.stopSound()
    this.clock.seek(target)
    this.lastSongTime = target
    this.lastWall = this.deps.now()
    for (let i = this.notes.length - 1; i >= 0 && this.notes[i].time >= target; i--) {
      this.states[i] = NOTE_PENDING
    }
    this.cursor = this.notes.findIndex((n) => n.time >= target)
    if (this.cursor < 0) this.cursor = this.notes.length
    this.finishedFlag = false
    this.emit({ type: 'seek' })
  }

  restart(): void {
    this.seek(-LEAD_IN)
    this.emit({ type: 'state' })
  }

  setRate(r: number): void {
    this.clock.setRate(Math.min(1.5, Math.max(0.5, r)))
    this.emit({ type: 'state' })
  }

  update(): void {
    const wall = this.deps.now()
    if (this.clock.running && wall - this.lastWall > STALL_GAP) {
      this.clock.seek(this.lastSongTime)
    }
    this.lastWall = wall
    if (!this.clock.running) return

    const t = this.clock.time
    this.lastSongTime = t

    if (this.modeValue === 'listen') {
      const horizon = t + AUTOPLAY_LOOKAHEAD * this.clock.rate
      while (this.cursor < this.notes.length && this.notes[this.cursor].time < horizon) {
        const n = this.notes[this.cursor]
        const at = Math.max(wall, wall + (n.time - t) / this.clock.rate)
        this.deps.playNote(n.midi, n.duration / this.clock.rate, at, n.velocity)
        this.emit({ type: 'auto', index: this.cursor })
        this.cursor++
      }
    }

    if (t >= this.duration + TAIL) {
      this.clock.pause()
      this.finishedFlag = true
      this.emit({ type: 'state' })
    }
  }

  noteOn(_midi: number): void {
    // TODO(M3): judging
  }

  on(fn: Listener): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  dispose(): void {
    this.listeners.clear()
    this.deps.stopSound()
  }

  private emit(e: SessionEvent): void {
    for (const fn of this.listeners) fn(e)
  }
}
