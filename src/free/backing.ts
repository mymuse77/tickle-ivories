import { audio } from '@/audio/engine'
import { createAutoLights, type AutoLights } from '@/practice/autoLights'
import { PracticeSession } from '@/practice/session'
import { assignHands } from '@/songs/hands'
import type { Song } from '@/songs/types'
import { resolveHandConfig } from '@/state/settings'

export interface Backing {
  readonly kind: 'audio' | 'midi'
  readonly duration: number
  readonly time: number
  readonly playing: boolean
  play(): void
  pause(): void
  seek(t: number): void
  setVolume(v: number): void
  update(): void
  dispose(): void
}

class AudioBacking implements Backing {
  readonly kind = 'audio'
  private el: HTMLAudioElement
  private url: string
  private fallbackDuration: number

  constructor(song: Song) {
    this.url = URL.createObjectURL(song.audio!)
    this.fallbackDuration = song.duration
    this.el = new Audio(this.url)
  }

  get duration(): number {
    return Number.isFinite(this.el.duration) ? this.el.duration : this.fallbackDuration
  }
  get time(): number {
    return this.el.currentTime
  }
  get playing(): boolean {
    return !this.el.paused && !this.el.ended
  }
  play(): void {
    void this.el.play()
  }
  pause(): void {
    this.el.pause()
  }
  seek(t: number): void {
    this.el.currentTime = Math.min(this.duration, Math.max(0, t))
  }
  setVolume(v: number): void {
    this.el.volume = Math.min(1, Math.max(0, v))
  }
  update(): void {}
  dispose(): void {
    this.el.pause()
    this.el.src = ''
    URL.revokeObjectURL(this.url)
  }
}

class MidiBacking implements Backing {
  readonly kind = 'midi'
  private session: PracticeSession
  private lights: AutoLights

  constructor(song: Song) {
    this.session = new PracticeSession(song, assignHands(song, resolveHandConfig(song)), {
      now: () => audio.now(),
      playNote: (midi, dur, at, vel) => audio.playNote(midi, dur, at, vel),
      stopSound: () => audio.releaseAll(),
    })
    this.session.setMode('listen')
    this.lights = createAutoLights(this.session)
  }

  get duration(): number {
    return this.session.duration
  }
  get time(): number {
    return Math.max(0, this.session.time)
  }
  get playing(): boolean {
    return this.session.playing && !this.session.finished
  }
  play(): void {
    this.session.play()
  }
  pause(): void {
    this.session.pause()
  }
  seek(t: number): void {
    this.session.seek(t)
  }
  setVolume(): void {}
  update(): void {
    this.session.update()
    this.lights.sync(this.session.time)
  }
  dispose(): void {
    this.lights.clear()
    this.session.dispose()
  }
}

export function createBacking(song: Song): Backing {
  return song.kind === 'audio' ? new AudioBacking(song) : new MidiBacking(song)
}
