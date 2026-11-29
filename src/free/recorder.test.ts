import { describe, expect, test } from 'vitest'
import { Recorder, TakePlayer, type Take } from './recorder'

function makeNow(t = 0) {
  const now = { t }
  return { now: () => now.t, adv: (dt: number) => (now.t += dt) }
}

describe('Recorder', () => {
  test('on/off pairs become notes with correct start and duration', () => {
    const r = new Recorder()
    r.start(10)
    r.noteOn(60, 0.8, 10.5)
    r.noteOff(60, 11.0)
    r.noteOn(64, 0.6, 11.2)
    r.noteOff(64, 11.8)
    const take = r.stop(12)
    expect(take.notes.length).toBe(2)
    expect(take.notes[0]).toMatchObject({ midi: 60, velocity: 0.8 })
    expect(take.notes[0].start).toBeCloseTo(0.5, 9)
    expect(take.notes[0].duration).toBeCloseTo(0.5, 9)
    expect(take.notes[1]).toMatchObject({ midi: 64, velocity: 0.6 })
    expect(take.notes[1].start).toBeCloseTo(1.2, 9)
    expect(take.notes[1].duration).toBeCloseTo(0.6, 9)
    expect(take.duration).toBe(2)
    expect(r.recording).toBe(false)
  })

  test('two overlapping presses of the same pitch close in order', () => {
    const r = new Recorder()
    r.start(0)
    r.noteOn(60, 0.5, 0)
    r.noteOn(60, 0.9, 0.1)
    r.noteOff(60, 0.4)
    r.noteOff(60, 0.6)
    const take = r.stop(1)
    expect(take.notes).toEqual([
      { midi: 60, start: 0, duration: 0.4, velocity: 0.5 },
      { midi: 60, start: 0.1, duration: 0.5, velocity: 0.9 },
    ])
  })

  test('a note still held at stop is closed there', () => {
    const r = new Recorder()
    r.start(0)
    r.noteOn(60, 0.7, 0.5)
    const take = r.stop(2)
    expect(take.notes).toEqual([{ midi: 60, start: 0.5, duration: 1.5, velocity: 0.7 }])
    expect(take.duration).toBe(2)
  })

  test('events while not recording are ignored', () => {
    const r = new Recorder()
    r.noteOn(60, 1, 0)
    r.noteOff(60, 1)
    r.start(5)
    const take = r.stop(6)
    expect(take.notes).toEqual([])
    expect(take.duration).toBe(1)
  })
})

describe('TakePlayer', () => {
  const take: Take = {
    notes: [
      { midi: 60, start: 0, duration: 0.5, velocity: 0.8 },
      { midi: 64, start: 1, duration: 0.5, velocity: 0.7 },
      { midi: 67, start: 2, duration: 0.5, velocity: 0.6 },
    ],
    duration: 2.5,
  }

  test('schedules each note exactly once at anchor + start and stops after the end', () => {
    const clock = makeNow(100)
    const calls: number[][] = []
    const player = new TakePlayer(take, {
      now: clock.now,
      playNote: (midi, dur, at, vel) => calls.push([midi, dur, at, vel]),
      stopSound: () => calls.push([-1]),
    })
    player.play()
    player.update()
    expect(calls).toEqual([[60, 0.5, 100, 0.8]])
    clock.adv(1)
    player.update()
    expect(calls.slice(1)).toEqual([[64, 0.5, 101, 0.7]])
    clock.adv(1)
    player.update()
    expect(calls.slice(2)).toEqual([[67, 0.5, 102, 0.6]])
    expect(player.playing).toBe(true)
    clock.adv(1) // t = 3 >= 2.5 + 0.3
    player.update()
    expect(player.playing).toBe(false)
    expect(calls[3]).toEqual([-1]) // self-stop releases sound
    expect(calls.length).toBe(4) // no note scheduled twice
  })

  test('activeNotes reflects the current playback time', () => {
    const clock = makeNow(0)
    const player = new TakePlayer(take, {
      now: clock.now,
      playNote: () => {},
      stopSound: () => {},
    })
    player.play()
    clock.adv(0.25)
    expect(player.activeNotes().map((n) => n.midi)).toEqual([60])
    clock.adv(0.9)
    expect(player.activeNotes().map((n) => n.midi)).toEqual([64])
    clock.adv(1)
    expect(player.activeNotes().map((n) => n.midi)).toEqual([67])
  })

  test('stop() calls stopSound and freezes time', () => {
    const clock = makeNow(50)
    let stopped = 0
    let scheduled = 0
    const player = new TakePlayer(take, {
      now: clock.now,
      playNote: () => scheduled++,
      stopSound: () => stopped++,
    })
    player.play()
    clock.adv(1)
    player.update()
    expect(scheduled).toBe(2) // notes at start 0 and 1 (lookahead 0.1)
    player.stop()
    expect(stopped).toBe(1)
    expect(player.time).toBe(0)
    clock.adv(10)
    player.update() // no-op while stopped
    expect(scheduled).toBe(2)
    expect(player.time).toBe(0)
  })
})
