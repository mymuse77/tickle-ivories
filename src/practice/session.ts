import type { Hand } from '@/songs/hands'
import type { Song, SongNote } from '@/songs/types'
import { SongClock } from './clock'
import { HIGHWAY_WINDOW } from './highwayLayout'

export type PracticeMode = 'wait' | 'follow' | 'listen' | 'touch'
export type TouchTiming = 'perfect' | 'early' | 'late'

export const NOTE_PENDING = 0
export const NOTE_HIT = 1
export const NOTE_MISSED = 2
export const LEAD_IN = 1.5
export const HIT_WINDOW = 0.18 // real seconds
export const EARLY_WINDOW = 0.25 // real seconds, wait mode
export const CHORD_EPS = 0.04 // song seconds
export const MIN_LOOP_DURATION = 0.5

const AUTOPLAY_LOOKAHEAD = 0.1
const STALL_GAP = 0.25
const TAIL = 0.6
const NOTE_HELD = 3
const TOUCH_PERFECT_WINDOW = 0.065 // real seconds
const HOLD_RELEASE_WINDOW = 0.09 // real seconds
const MIN_TOUCH_HOLD = 0.6 // song seconds
const NO_WAITING_KEYS: ReadonlyMap<number, Hand> = new Map()

// The piano's string IDs already own their audio. Stage contacts use numeric IDs.
type TouchId = number | string

export interface SessionDeps {
  now: () => number
  playNote: (midi: number, durationSec: number, atTime: number, velocity: number) => void
  stopSound: () => void
}

export type SessionEvent =
  | { type: 'auto'; index: number }
  | { type: 'touchDown'; index: number; contact: TouchId; timing: TouchTiming }
  | { type: 'touchUp'; index: number; contact: TouchId }
  | { type: 'touchComplete'; index: number }
  | { type: 'hit'; index: number }
  | { type: 'miss'; index: number; droppedHold?: boolean }
  | { type: 'wrong'; midi: number }
  | { type: 'state' }
  | { type: 'stats' }
  | { type: 'seek' }

export interface SessionStats {
  correct: number
  wrong: number
  missed: number
  combo: number
  maxCombo: number
  accuracy: number
}

export interface TroubleNote {
  midi: number
  count: number
  firstTime: number
}

export type NoteOnResult =
  | { result: 'hit'; index: number }
  | { result: 'wrong' }
  | { result: 'none' }

type Listener = (e: SessionEvent) => void

function lowerBound<T>(arr: readonly T[], t: number, key: (x: T) => number): number {
  let lo = 0
  let hi = arr.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (key(arr[mid]) < t) lo = mid + 1
    else hi = mid
  }
  return lo
}

interface Group {
  time: number
  start: number
  end: number // [start, end) into notes
}

export class PracticeSession {
  readonly notes: readonly SongNote[]
  readonly states: Uint8Array
  readonly duration: number
  private clock: SongClock
  private handsValue: readonly Hand[]
  private modeValue: PracticeMode = 'wait'
  private groups: Group[]
  private autoCursor = 0
  private missCursor = 0
  private groupCursor = 0
  private touches = new Map<TouchId, { index: number; endAt: number | null }>()
  private playingFlag = false
  private waitingFlag = false
  private finishedFlag = false
  private loopValue: { a: number; b: number } | null = null
  private carry: { index: number; midi: number; deadline: number }[] = []
  private counts = { correct: 0, wrong: 0, missed: 0, combo: 0, maxCombo: 0 }
  private troubleMap = new Map<number, TroubleNote>()
  private elapsedSec = 0
  private lastWall = 0
  private lastSongTime = -LEAD_IN
  private listeners = new Set<Listener>()

  constructor(song: Song, hands: Hand[], private deps: SessionDeps) {
    this.notes = song.notes
    this.handsValue = hands
    this.states = new Uint8Array(song.notes.length)
    this.duration = song.duration
    this.groups = []
    for (let i = 0; i < song.notes.length; i++) {
      const n = song.notes[i]
      const last = this.groups[this.groups.length - 1]
      if (last && n.time - last.time <= CHORD_EPS) {
        last.end = i + 1
      } else {
        this.groups.push({ time: n.time, start: i, end: i + 1 })
      }
    }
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
    return this.playingFlag
  }

  get waiting(): boolean {
    return this.waitingFlag
  }

  get waitingKeys(): ReadonlyMap<number, Hand> {
    const group = this.groups[this.groupCursor]
    if (!this.playingFlag || !this.waitingFlag || !group) return NO_WAITING_KEYS
    const keys = new Map<number, Hand>()
    for (let i = group.start; i < group.end; i++) {
      const { midi } = this.notes[i]
      if (this.states[i] === NOTE_PENDING && !keys.has(midi)) keys.set(midi, this.handsValue[i])
    }
    return keys
  }

  get finished(): boolean {
    return this.finishedFlag
  }

  get rate(): number {
    return this.clock.rate
  }

  get loop(): { a: number; b: number } | null {
    return this.loopValue
  }

  get elapsed(): number {
    return this.elapsedSec
  }

  get stats(): SessionStats {
    const judged = this.counts.correct + this.counts.wrong + this.counts.missed
    return { ...this.counts, accuracy: judged ? this.counts.correct / judged : 1 }
  }

  trouble(): TroubleNote[] {
    return [...this.troubleMap.values()]
      .sort((a, b) => b.count - a.count || a.midi - b.midi)
  }

  setMode(m: PracticeMode): void {
    if (m === this.modeValue) return
    const wasPlaying = this.playingFlag
    this.halt()
    this.modeValue = m
    this.waitingFlag = false
    this.carry.length = 0
    this.lastSongTime = this.clock.time
    this.pointCursors(this.lastSongTime)
    if (wasPlaying) this.play()
    else this.emit({ type: 'state' })
  }

  setHands(hands: Hand[]): void {
    this.handsValue = hands
    this.emit({ type: 'state' })
  }

  play(): void {
    if (this.finishedFlag) this.restart()
    this.playingFlag = true
    if (!this.waitingFlag) this.clock.start()
    this.lastWall = this.deps.now()
    this.emit({ type: 'state' })
  }

  pause(): void {
    if (!this.playingFlag) return
    this.halt()
    this.emit({ type: 'state' })
  }

  seek(t: number): void {
    const target = Math.min(this.duration, Math.max(-LEAD_IN, t))
    this.releaseTouches()
    this.deps.stopSound()
    this.clock.seek(target)
    this.lastSongTime = target
    this.lastWall = this.deps.now()
    this.waitingFlag = false
    this.carry.length = 0
    this.resetStatesAfter(target)
    this.pointCursors(target)
    this.finishedFlag = false
    if (this.playingFlag) this.clock.start()
    this.emit({ type: 'seek' })
  }

  restart(from = -LEAD_IN): void {
    this.zeroStats()
    this.seek(from)
  }

  setRate(r: number): void {
    this.clock.setRate(Math.min(1.5, Math.max(0.5, r)))
    this.emit({ type: 'state' })
  }

  setLoop(a: number, b: number): void {
    const lo = Math.min(this.duration, Math.max(0, a))
    const hi = Math.min(this.duration, Math.max(0, b))
    if (hi - lo < MIN_LOOP_DURATION) return
    this.loopValue = { a: lo, b: hi }
    this.carry.length = 0
    const t = this.clock.time
    if (t < lo || t >= hi) this.seek(lo)
    this.emit({ type: 'state' })
  }

  clearLoop(): void {
    this.loopValue = null
    this.carry.length = 0
    this.emit({ type: 'state' })
  }

  update(): void {
    const wall = this.deps.now()
    const gap = wall - this.lastWall
    if (this.clock.running && gap > STALL_GAP) this.clock.seek(this.lastSongTime)
    if (this.playingFlag && this.modeValue !== 'listen' && gap <= STALL_GAP) {
      this.elapsedSec += Math.max(0, gap)
    }
    this.lastWall = wall
    if (!this.playingFlag) return

    let t = this.clock.time
    this.lastSongTime = t
    const loop = this.loopValue
    for (const { index, endAt } of this.touches.values()) {
      if (endAt !== null && t >= Math.min(endAt, loop?.b ?? Infinity) && this.states[index] === NOTE_HELD) {
        this.completeTouch(index)
      }
    }
    if (loop && t >= loop.b) {
      this.loopJump(loop)
      t = this.clock.time
      this.lastSongTime = t
    }
    if (this.waitingFlag) return

    if (this.modeValue === 'listen') {
      const horizon = Math.min(t + AUTOPLAY_LOOKAHEAD * this.clock.rate, loop?.b ?? Infinity)
      while (this.autoCursor < this.notes.length && this.notes[this.autoCursor].time < horizon) {
        const n = this.notes[this.autoCursor]
        const at = Math.max(wall, wall + (n.time - t) / this.clock.rate)
        this.deps.playNote(n.midi, n.duration / this.clock.rate, at, n.velocity)
        this.emit({ type: 'auto', index: this.autoCursor })
        this.autoCursor++
      }
    }

    if (this.modeValue === 'follow' || this.modeValue === 'touch') {
      const w = HIT_WINDOW * this.clock.rate
      while (this.missCursor < this.notes.length && this.notes[this.missCursor].time < t - w) {
        const i = this.missCursor++
        if (this.states[i] === NOTE_PENDING) {
          this.markMissed(i)
        }
      }
      if (this.carry.length) {
        this.carry = this.carry.filter((c) => {
          if (wall <= c.deadline) return true
          this.counts.missed++
          this.counts.combo = 0
          this.addTrouble(this.notes[c.index])
          this.emit({ type: 'miss', index: c.index })
          this.emit({ type: 'stats' })
          return false
        })
      }
    }

    if (this.modeValue === 'wait') {
      const g = this.nextWaitGroup()
      if (g && g.time <= t && (!loop || g.time < loop.b)) {
        this.clock.pause()
        this.clock.seek(g.time)
        this.lastSongTime = g.time
        this.waitingFlag = true
        this.emit({ type: 'state' })
        return
      }
    }

    if (!loop && t >= this.duration + TAIL) {
      this.releaseTouches()
      this.clock.pause()
      this.playingFlag = false
      this.finishedFlag = true
      this.emit({ type: 'state' })
    }
  }

  noteOn(midi: number, contact = String(midi)): NoteOnResult {
    if (!this.playingFlag || this.finishedFlag || this.modeValue === 'listen') {
      return { result: 'none' }
    }
    const t = this.clock.time
    return this.modeValue === 'wait'
      ? this.waitNoteOn(midi, t)
      : this.followNoteOn(midi, t, this.modeValue === 'touch' ? contact : undefined)
  }

  // Only expose notes from this pass, including after a seek into a dense passage.
  *touchTargets(t = this.time): Generator<number> {
    if (this.modeValue !== 'touch') return
    const end = Math.min(t + HIGHWAY_WINDOW, this.loopValue?.b ?? Infinity)
    for (let i = this.missCursor; i < this.notes.length && this.notes[i].time < end; i++) {
      if (this.states[i] === NOTE_PENDING && this.notes[i].time >= t - HIT_WINDOW * this.rate) yield i
    }
  }

  get heldTouches() {
    return this.touches.values()
  }

  touchTiming(index: number, t = this.time): TouchTiming | undefined {
    const error = (t - this.notes[index].time) / this.rate
    const distance = Math.abs(error)
    if (distance > HIT_WINDOW) return undefined
    if (distance <= TOUCH_PERFECT_WINDOW) return 'perfect'
    return error < 0 ? 'early' : 'late'
  }

  touchEnd(index: number): number | null {
    const { time, duration } = this.notes[index]
    const sustain = Math.min(duration, (this.loopValue?.b ?? Infinity) - time)
    return sustain >= MIN_TOUCH_HOLD ? time + sustain : null
  }

  pressTouch(contact: TouchId, index: number, t = this.time): boolean {
    if (!this.playing || this.modeValue !== 'touch' || this.touches.has(contact)) return false
    const note = this.notes[index]
    const b = this.loopValue?.b ?? Infinity
    if (!note || index < this.missCursor || this.states[index] !== NOTE_PENDING || t >= b || note.time >= b) return false
    const timing = this.touchTiming(index, t)
    if (!timing) return false
    const endAt = this.touchEnd(index)
    this.touches.set(contact, { index, endAt })
    if (endAt !== null) this.states[index] = NOTE_HELD
    this.emit({ type: 'touchDown', index, contact, timing })
    if (endAt === null) this.markHit(index)
    return true
  }

  releaseTouch(contact: TouchId, cancelled = false): void {
    const touch = this.touches.get(contact)
    if (!touch) return
    const { index, endAt } = touch
    this.touches.delete(contact)
    this.emit({ type: 'touchUp', index, contact })
    if (endAt === null || this.states[index] !== NOTE_HELD) return
    const end = Math.min(endAt, this.loopValue?.b ?? Infinity)
    if (cancelled) {
      this.states[index] = NOTE_PENDING
      this.missCursor = Math.min(index, this.missCursor)
    } else if (this.time >= end - HOLD_RELEASE_WINDOW * this.rate) {
      this.completeTouch(index)
    } else {
      this.markMissed(index, true)
    }
  }

  releaseTouches(): void {
    for (const contact of this.touches.keys()) this.releaseTouch(contact, true)
  }

  on(fn: Listener): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  dispose(): void {
    this.halt()
    this.listeners.clear()
  }

  private followNoteOn(midi: number, t: number, contact?: string): NoteOnResult {
    const wall = this.deps.now()
    let ci = -1
    for (let k = 0; k < this.carry.length; k++) {
      const c = this.carry[k]
      if (c.midi === midi && wall <= c.deadline && (ci < 0 || c.deadline < this.carry[ci].deadline)) {
        ci = k
      }
    }
    if (ci >= 0) {
      const [c] = this.carry.splice(ci, 1)
      this.counts.correct++
      this.bumpCombo(1)
      this.emit({ type: 'hit', index: c.index })
      this.emit({ type: 'stats' })
      return { result: 'hit', index: c.index }
    }

    const w = HIT_WINDOW * this.clock.rate
    let best = -1
    let bestDt = Infinity
    let blamed: SongNote | null = null
    let blamePitch = Infinity
    let blameDt = Infinity
    const start = lowerBound(this.notes, t - w, (n) => n.time)
    for (let i = start; i < this.notes.length && this.notes[i].time <= t + w; i++) {
      const n = this.notes[i]
      if (this.modeValue === 'touch' && (i < this.missCursor || (this.loopValue && n.time >= this.loopValue.b))) continue
      if (this.states[i] !== NOTE_PENDING) continue
      const dt = Math.abs(n.time - t)
      if (n.midi === midi && dt < bestDt) {
        best = i
        bestDt = dt
      }
      const pd = Math.abs(n.midi - midi)
      if (pd < blamePitch || (pd === blamePitch && dt < blameDt)) {
        blamed = n
        blamePitch = pd
        blameDt = dt
      }
    }
    if (best >= 0) {
      if (contact !== undefined) {
        return this.pressTouch(contact, best, t) ? { result: 'hit', index: best } : { result: 'none' }
      }
      this.markHit(best)
      return { result: 'hit', index: best }
    }
    this.counts.wrong++
    this.counts.combo = 0
    if (blamed) this.addTrouble(blamed)
    this.emit({ type: 'wrong', midi })
    this.emit({ type: 'stats' })
    return { result: 'wrong' }
  }

  private waitNoteOn(midi: number, t: number): NoteOnResult {
    const g = this.nextWaitGroup()
    if (!g || (this.loopValue && g.time >= this.loopValue.b)) return { result: 'none' }
    const active = this.waitingFlag || t >= g.time - EARLY_WINDOW * this.clock.rate
    let first = -1
    let marked = 0
    let belongsToGroup = false
    let blamed: SongNote | undefined
    for (let i = g.start; i < g.end; i++) {
      const note = this.notes[i]
      if (note.midi === midi) {
        belongsToGroup = true
        if (!active || this.states[i] !== NOTE_PENDING) continue
        this.states[i] = NOTE_HIT
        this.counts.correct++
        marked++
        if (first < 0) first = i
        this.emit({ type: 'hit', index: i })
      } else if (this.states[i] === NOTE_PENDING && (
        !blamed || Math.abs(note.midi - midi) < Math.abs(blamed.midi - midi)
      )) {
        blamed = note
      }
    }
    if (marked) {
      this.bumpCombo(marked)
      this.emit({ type: 'stats' })
      if (this.nextWaitGroup() !== g && this.waitingFlag) {
        this.waitingFlag = false
        this.clock.start()
        this.emit({ type: 'state' })
      }
      return { result: 'hit', index: first }
    }
    if (belongsToGroup) return { result: 'none' }
    this.counts.wrong++
    this.counts.combo = 0
    if (blamed) this.addTrouble(blamed)
    this.emit({ type: 'wrong', midi })
    this.emit({ type: 'stats' })
    return { result: 'wrong' }
  }

  private nextWaitGroup(): Group | undefined {
    while (this.groupCursor < this.groups.length) {
      const group = this.groups[this.groupCursor]
      for (let i = group.start; i < group.end; i++) {
        if (this.states[i] === NOTE_PENDING) return group
      }
      this.groupCursor++
    }
  }

  private loopJump(loop: { a: number; b: number }): void {
    if (this.modeValue === 'touch') {
      this.releaseTouches()
      for (let i = this.missCursor; i < this.notes.length && this.notes[i].time < loop.b; i++) {
        if (this.states[i] === NOTE_PENDING) this.markMissed(i)
      }
    }
    // follow: pending notes carry their open hit window across the wrap
    if (this.modeValue === 'follow') {
      const w = HIT_WINDOW * this.clock.rate
      const t = this.clock.time
      const wall = this.deps.now()
      const start = lowerBound(this.notes, loop.a, (n) => n.time)
      for (let i = start; i < this.notes.length && this.notes[i].time < loop.b; i++) {
        if (this.states[i] !== NOTE_PENDING) continue
        const remain = (this.notes[i].time + w - t) / this.clock.rate
        if (remain <= 0) this.markMissed(i)
        else this.carry.push({ index: i, midi: this.notes[i].midi, deadline: wall + remain })
      }
    }
    this.resetStatesAfter(loop.a)
    this.clock.seek(loop.a)
    this.waitingFlag = false
    this.pointCursors(loop.a)
    this.emit({ type: 'seek' })
  }

  private completeTouch(index: number): void {
    this.markHit(index)
    this.emit({ type: 'touchComplete', index })
  }

  private markMissed(i: number, droppedHold?: boolean): void {
    this.states[i] = NOTE_MISSED
    this.counts.missed++
    this.counts.combo = 0
    this.addTrouble(this.notes[i])
    this.emit({ type: 'miss', index: i, droppedHold })
    this.emit({ type: 'stats' })
  }

  private markHit(index: number): void {
    this.states[index] = NOTE_HIT
    this.counts.correct++
    this.bumpCombo(1)
    this.emit({ type: 'hit', index })
    this.emit({ type: 'stats' })
  }

  private bumpCombo(by: number): void {
    this.counts.combo += by
    this.counts.maxCombo = Math.max(this.counts.maxCombo, this.counts.combo)
  }

  private addTrouble({ midi, time }: SongNote): void {
    const prior = this.troubleMap.get(midi)
    this.troubleMap.set(midi, {
      midi,
      count: (prior?.count ?? 0) + 1,
      firstTime: Math.min(prior?.firstTime ?? time, time),
    })
  }

  private resetStatesAfter(t: number): void {
    for (let i = this.notes.length - 1; i >= 0 && this.notes[i].time >= t; i--) {
      this.states[i] = NOTE_PENDING
    }
  }

  private pointCursors(t: number): void {
    this.autoCursor = this.missCursor = lowerBound(this.notes, t, (n) => n.time)
    this.groupCursor = lowerBound(this.groups, t, (g) => g.time)
  }

  private halt(): void {
    this.clock.pause()
    this.playingFlag = false
    this.releaseTouches()
    this.deps.stopSound()
  }

  private zeroStats(): void {
    this.counts = { correct: 0, wrong: 0, missed: 0, combo: 0, maxCombo: 0 }
    this.troubleMap.clear()
    this.elapsedSec = 0
  }

  private emit(e: SessionEvent): void {
    for (const fn of this.listeners) fn(e)
  }
}

