export interface TakeNote {
  midi: number
  start: number
  duration: number
  velocity: number
}

export interface Take {
  notes: TakeNote[]
  duration: number
}

export class Recorder {
  private startAt = 0
  private open = new Map<number, { start: number; velocity: number }[]>()
  private done: TakeNote[] = []
  private recordingFlag = false

  get recording(): boolean {
    return this.recordingFlag
  }

  start(now: number): void {
    this.startAt = now
    this.open.clear()
    this.done = []
    this.recordingFlag = true
  }

  noteOn(midi: number, velocity: number, now: number): void {
    if (!this.recordingFlag) return
    const list = this.open.get(midi) ?? []
    list.push({ start: now - this.startAt, velocity })
    this.open.set(midi, list)
  }

  noteOff(midi: number, now: number): void {
    if (!this.recordingFlag) return
    const list = this.open.get(midi)
    const held = list?.shift()
    if (!held) return
    if (!list!.length) this.open.delete(midi)
    this.done.push({
      midi,
      start: held.start,
      duration: Math.max(0.01, now - this.startAt - held.start),
      velocity: held.velocity,
    })
  }

  stop(now: number): Take {
    const end = now - this.startAt
    for (const [midi, list] of this.open) {
      for (const held of list) {
        this.done.push({
          midi,
          start: held.start,
          duration: Math.max(0.01, end - held.start),
          velocity: held.velocity,
        })
      }
    }
    this.open.clear()
    this.recordingFlag = false
    this.done.sort((a, b) => a.start - b.start)
    return { notes: this.done, duration: Math.max(0, end) }
  }
}

export interface TakePlayerDeps {
  now: () => number
  playNote: (midi: number, durationSec: number, atTime: number, velocity: number) => void
  stopSound: () => void
}

export class TakePlayer {
  private anchor = 0
  private cursor = 0
  private playingFlag = false

  constructor(
    private take: Take,
    private deps: TakePlayerDeps,
  ) {}

  get playing(): boolean {
    return this.playingFlag
  }

  get time(): number {
    return this.playingFlag ? this.deps.now() - this.anchor : 0
  }

  play(): void {
    this.anchor = this.deps.now()
    this.cursor = 0
    this.playingFlag = true
  }

  stop(): void {
    if (!this.playingFlag) return
    this.playingFlag = false
    this.deps.stopSound()
  }

  update(): void {
    if (!this.playingFlag) return
    const now = this.deps.now()
    const t = now - this.anchor
    const notes = this.take.notes
    while (this.cursor < notes.length && notes[this.cursor].start < t + 0.1) {
      const n = notes[this.cursor]
      this.deps.playNote(n.midi, n.duration, Math.max(now, this.anchor + n.start), n.velocity)
      this.cursor++
    }
    if (t >= this.take.duration + 0.3) this.stop()
  }

  activeNotes(): TakeNote[] {
    const t = this.time
    return this.take.notes.filter((n) => n.start <= t && t < n.start + n.duration)
  }
}
