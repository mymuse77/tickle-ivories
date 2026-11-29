import { describe, expect, it } from 'vitest'
import type { Song, SongNote } from '@/songs/types'
import { LEAD_IN, PracticeSession } from './session'

function makeSong(times: number[], noteDuration = 0.4, songDuration?: number): Song {
  const notes: SongNote[] = times.map((time, i) => ({
    midi: 60 + i,
    time,
    duration: noteDuration,
    velocity: 0.8,
    track: 0,
  }))
  return {
    id: 'test', title: 'test', source: 'builtin', kind: 'midi', bpm: 120,
    duration: songDuration ?? Math.max(...times) + noteDuration,
    notes, tracks: [{ name: 't', noteCount: notes.length, avgPitch: 62 }], createdAt: 0,
  }
}

interface Call {
  midi: number
  dur: number
  at: number
  vel: number
}

function makeDeps() {
  const now = { t: 0 }
  const calls: Call[] = []
  let stops = 0
  const deps = {
    now: () => now.t,
    playNote: (midi: number, dur: number, at: number, vel: number) => calls.push({ midi, dur, at, vel }),
    stopSound: () => stops++,
  }
  return { now, calls, deps, stops: () => stops }
}

const FRAME = 0.02

function run(session: PracticeSession, now: { t: number }, untilWall: number) {
  while (now.t < untilWall) {
    now.t += FRAME
    session.update()
  }
}

describe('PracticeSession autoplay', () => {
  it('listen mode schedules every note exactly once at the right wall time (rate 1)', () => {
    const { now, calls, deps } = makeDeps()
    const session = new PracticeSession(makeSong([0, 1, 2], 0.4, 3), ['rh', 'rh', 'rh'], deps)
    session.play()
    run(session, now, 5)
    expect(calls).toHaveLength(3)
    for (let i = 0; i < 3; i++) {
      expect(calls[i].midi).toBe(60 + i)
      expect(calls[i].at).toBeCloseTo(LEAD_IN + i, 1)
      expect(calls[i].dur).toBeCloseTo(0.4)
    }
  })

  it('schedules at the right wall time at rate 0.5 with halved durations', () => {
    const { now, calls, deps } = makeDeps()
    const session = new PracticeSession(makeSong([0, 1, 2], 0.4, 3), ['rh', 'rh', 'rh'], deps)
    session.setRate(0.5)
    session.play()
    run(session, now, 12)
    expect(calls).toHaveLength(3)
    for (let i = 0; i < 3; i++) {
      expect(calls[i].at).toBeCloseTo((LEAD_IN + i) / 0.5, 1)
      expect(calls[i].dur).toBeCloseTo(0.8)
    }
  })

  it('follow mode schedules nothing', () => {
    const { now, calls, deps } = makeDeps()
    const session = new PracticeSession(makeSong([0, 1, 2], 0.4, 3), ['rh', 'rh', 'rh'], deps)
    session.setMode('follow')
    session.play()
    run(session, now, 6)
    expect(calls).toHaveLength(0)
  })

  it('seeking back re-schedules notes', () => {
    const { now, calls, deps } = makeDeps()
    const session = new PracticeSession(makeSong([0, 1, 2], 0.4, 3), ['rh', 'rh', 'rh'], deps)
    session.play()
    run(session, now, 4)
    expect(calls).toHaveLength(3)
    session.seek(0)
    run(session, now, 6)
    expect(calls.length).toBeGreaterThan(3)
    expect(calls.slice(3).map((c) => c.midi)).toEqual([60, 61, 62])
  })

  it('stall guard: a 2 s gap between updates advances song time by < 0.3 s', () => {
    const { now, deps } = makeDeps()
    const session = new PracticeSession(makeSong([0, 1, 2], 0.4, 3), ['rh', 'rh', 'rh'], deps)
    session.play()
    run(session, now, 2)
    const before = session.time
    now.t += 2
    session.update()
    expect(session.time - before).toBeLessThan(0.3)
  })

  it('finishes after duration + 0.6', () => {
    const { now, deps } = makeDeps()
    const session = new PracticeSession(makeSong([0], 0.4, 1), ['rh'], deps)
    session.play()
    run(session, now, LEAD_IN + 1 + 0.6 + 0.5)
    expect(session.finished).toBe(true)
    expect(session.playing).toBe(false)
  })

  it('starts paused at -LEAD_IN', () => {
    const { deps } = makeDeps()
    const session = new PracticeSession(makeSong([0], 0.4, 1), ['rh'], deps)
    expect(session.time).toBe(-LEAD_IN)
    expect(session.playing).toBe(false)
  })
})
