import { describe, expect, it } from 'vitest'
import type { Song, SongNote } from '@/songs/types'
import { LEAD_IN, NOTE_MISSED, NOTE_PENDING, PracticeSession, type PracticeMode } from './session'

interface NoteSpec {
  midi: number
  time: number
  duration?: number
}

function makeSong(specs: NoteSpec[], songDuration?: number): Song {
  const notes: SongNote[] = specs
    .map((s, i) => ({
      midi: s.midi,
      time: s.time,
      duration: s.duration ?? 0.4,
      velocity: 0.8,
      track: i % 2,
    }))
    .sort((a, b) => a.time - b.time || a.midi - b.midi)
  return {
    id: 'test', title: 'test', source: 'builtin', kind: 'midi', bpm: 120,
    duration: songDuration ?? Math.max(...specs.map((s) => s.time)) + (specs[0]?.duration ?? 0.4),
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
  const deps = {
    now: () => now.t,
    playNote: (midi: number, dur: number, at: number, vel: number) => calls.push({ midi, dur, at, vel }),
    stopSound: () => {},
  }
  return { now, calls, deps }
}

const FRAME = 0.02

function run(session: PracticeSession, now: { t: number }, untilWall: number, step = FRAME) {
  while (now.t < untilWall) {
    now.t += step
    session.update()
  }
}

function makeSession(specs: NoteSpec[], mode: PracticeMode, duration?: number) {
  const { now, calls, deps } = makeDeps()
  const song = makeSong(specs, duration)
  const session = new PracticeSession(song, song.notes.map(() => 'rh'), deps)
  session.setMode(mode)
  return { session, now, calls }
}

describe('touch bars', () => {
  it('articulates on contact and lift, even for overlapping fingers on the same pitch', () => {
    const { session, calls, now } = makeSession([
      { midi: 60, time: 1, duration: 1 }, { midi: 64, time: 1 },
      { midi: 60, time: 1.1, duration: 1.8 }, { midi: 70, time: 4 },
    ], 'touch', 5)
    const events: string[] = []
    session.on((e) => { if (e.type === 'touchDown' || e.type === 'touchUp') events.push(`${e.type}:${e.index}`) })
    session.seek(0.7)
    session.setRate(0.5)
    expect(session.pressTouch(10, 2)).toBe(false)
    session.play()
    expect([...session.touchTargets()]).toEqual([0, 1, 2])
    expect(session.pressTouch(10, 2)).toBe(false)
    run(session, now, 0.68)
    expect(session.touchTiming(0)).toBe('late')
    expect(session.touchTiming(2)).toBe('early')
    expect(session.pressTouch(10, 2)).toBe(true)
    expect(session.pressTouch(11, 2)).toBe(false)
    expect(session.pressTouch(10, 1)).toBe(false)
    expect(session.pressTouch(11, 1)).toBe(true)
    expect(session.pressTouch(12, 0)).toBe(true)
    expect(session.pressTouch(13, 3)).toBe(false)
    expect([...session.touchTargets()]).toEqual([3])
    expect(session.stats.correct).toBe(1)
    run(session, now, 4.5)
    expect([...session.heldTouches].map((h) => h.index)).toEqual([2, 1, 0])
    expect(session.stats).toMatchObject({ correct: 3, maxCombo: 3 })
    session.releaseTouch(11)
    session.releaseTouch(12)
    session.releaseTouch(10)
    session.releaseTouch(12)
    expect(events).toEqual(['touchDown:2', 'touchDown:1', 'touchDown:0', 'touchUp:1', 'touchUp:0', 'touchUp:2'])
    expect(calls).toEqual([]) // No scheduled note-off can interrupt a held finger.
  })

  it('counts a dropped hold once and accepts release near the tail', () => {
    const { session, now } = makeSession([
      { midi: 60, time: 1, duration: 1 }, { midi: 64, time: 1, duration: 1 },
      { midi: 67, time: 1 },
    ], 'touch', 2.5)
    session.seek(1)
    session.play()
    expect(session.touchTiming(0)).toBe('perfect')
    session.pressTouch(1, 0)
    session.pressTouch(2, 1)
    session.pressTouch(3, 2)
    expect(session.stats.correct).toBe(1)
    run(session, now, 0.4)
    session.releaseTouch(1)
    session.releaseTouch(1)
    expect(session.stats).toMatchObject({ correct: 1, missed: 1, combo: 0 })
    run(session, now, 0.94)
    session.releaseTouch(2)
    expect(session.stats).toMatchObject({ correct: 2, missed: 1, combo: 1 })
  })

  it('re-arms a cancelled touch inside the window and treats held piano input the same way', () => {
    const { session } = makeSession([{ midi: 60, time: 1, duration: 1 }], 'touch', 3)
    session.seek(1)
    session.play()
    expect(session.pressTouch(1, 0)).toBe(true)
    session.releaseTouch(1, true)
    expect([...session.touchTargets()]).toEqual([0])
    expect(session.stats).toMatchObject({ correct: 0, missed: 0 })
    expect(session.noteOn(60, 'midi:60')).toEqual({ result: 'hit', index: 0 })
    expect(session.stats.correct).toBe(0)
    session.releaseTouch('midi:60')
    expect(session.stats).toMatchObject({ correct: 0, missed: 1 })
  })

  it('expires bars, drops the combo and re-arms only the current loop', () => {
    const { session, now } = makeSession([
      { midi: 48, time: 0.9 }, { midi: 60, time: 1 }, { midi: 64, time: 1.95 }, { midi: 67, time: 2 },
    ], 'touch', 3)
    session.setLoop(1, 2)
    session.play()
    expect([...session.touchTargets()]).toEqual([1, 2])
    expect(session.pressTouch(5, 0)).toBe(false)
    expect(session.pressTouch(5, 3)).toBe(false)
    run(session, now, 0.3)
    expect(session.pressTouch(5, 1)).toBe(false)
    expect(session.stats.missed).toBe(1)
    run(session, now, 1.02)
    expect(session.stats.missed).toBe(2)
    expect(session.pressTouch(5, 1)).toBe(true)
    session.pause()
    expect(session.pressTouch(5, 2)).toBe(false)
    session.setMode('listen')
    session.play()
    expect(session.pressTouch(5, 2)).toBe(false)
  })

  it('finishes a hold at the end of the loop even if the score continues past it', () => {
    const { session, now } = makeSession([{ midi: 60, time: 1, duration: 2 }], 'touch', 4)
    session.setLoop(1, 2)
    session.play()
    expect(session.pressTouch(1, 0)).toBe(true)
    run(session, now, 1.05)
    expect(session.stats).toMatchObject({ correct: 1, missed: 0 })
    expect([...session.heldTouches]).toEqual([])
    expect([...session.touchTargets()]).toEqual([0])
  })

  it.each(['pause', 'seek', 'restart', 'mode', 'loop', 'finish', 'dispose'] as const)(
    'releases every held finger once on %s, even if the browser later sends pointerup', (action) => {
      const { session, now } = makeSession([{ midi: 60, time: 0 }, { midi: 64, time: 0 }], 'touch', 1)
      const lifted: number[] = []
      session.on((e) => { if (e.type === 'touchUp') lifted.push(e.index) })
      session.seek(0)
      session.play()
      session.pressTouch(1, 0)
      session.pressTouch(2, 1)
      switch (action) {
        case 'pause': session.pause(); break
        case 'seek': session.seek(0.3); break
        case 'restart': session.restart(); break
        case 'mode': session.setMode('listen'); break
        case 'loop': session.setLoop(0, 0.5); run(session, now, 0.52); break
        case 'finish': run(session, now, 1.7); break
        case 'dispose': session.dispose(); break
      }
      expect([...session.heldTouches]).toEqual([])
      session.releaseTouch(1)
      session.releaseTouch(2)
      expect(lifted).toEqual([0, 1])
    },
  )
})

describe('autoplay', () => {
  it('listen mode schedules every note exactly once at the right wall time (rate 1)', () => {
    const { session, now, calls } = makeSession(
      [{ midi: 60, time: 0 }, { midi: 61, time: 1 }, { midi: 62, time: 2 }],
      'listen',
      3,
    )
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
    const { session, now, calls } = makeSession(
      [{ midi: 60, time: 0 }, { midi: 61, time: 1 }, { midi: 62, time: 2 }],
      'listen',
      3,
    )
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
    const { session, now, calls } = makeSession(
      [{ midi: 60, time: 0 }, { midi: 61, time: 1 }],
      'follow',
      3,
    )
    session.play()
    run(session, now, 6)
    expect(calls).toHaveLength(0)
  })

  it('seeking back re-schedules notes', () => {
    const { session, now, calls } = makeSession(
      [{ midi: 60, time: 0 }, { midi: 61, time: 1 }, { midi: 62, time: 2 }],
      'listen',
      3,
    )
    session.play()
    run(session, now, 4)
    expect(calls).toHaveLength(3)
    session.seek(0)
    run(session, now, 6)
    expect(calls.slice(3).map((c) => c.midi)).toEqual([60, 61, 62])
  })

  it('stall guard: a 2 s gap between updates advances song time by < 0.3 s', () => {
    const { session, now } = makeSession([{ midi: 60, time: 0 }], 'listen', 3)
    session.play()
    run(session, now, 2)
    const before = session.time
    now.t += 2
    session.update()
    expect(session.time - before).toBeLessThan(0.3)
  })

  it('starts paused at -LEAD_IN', () => {
    const { session } = makeSession([{ midi: 60, time: 0 }], 'listen', 3)
    expect(session.time).toBe(-LEAD_IN)
    expect(session.playing).toBe(false)
  })
})

describe('follow judging', () => {
  it('a press inside the window hits', () => {
    const { session } = makeSession([{ midi: 60, time: 1 }], 'follow', 3)
    session.seek(1.1)
    session.play()
    expect(session.noteOn(60)).toEqual({ result: 'hit', index: 0 })
    expect(session.stats.correct).toBe(1)
    expect(session.stats.combo).toBe(1)
  })

  it('a wrong pitch counts wrong, the note later misses, trouble accumulates', () => {
    const { session, now } = makeSession([{ midi: 60, time: 1 }], 'follow', 3)
    session.seek(1)
    session.play()
    expect(session.noteOn(65).result).toBe('wrong')
    expect(session.stats.wrong).toBe(1)
    expect(session.states[0]).toBe(NOTE_PENDING)
    run(session, now, 3) // t passes 1.18
    expect(session.states[0]).toBe(NOTE_MISSED)
    expect(session.stats.missed).toBe(1)
    expect(session.stats.accuracy).toBe(0)
    expect(session.stats.combo).toBe(0)
    expect(session.trouble()).toEqual([{ midi: 60, count: 2, firstTime: 1 }])
  })

  it('the window scales with rate', () => {
    const a = makeSession([{ midi: 60, time: 1 }], 'follow', 5)
    a.session.setRate(0.5)
    a.session.seek(1.08)
    a.session.play()
    expect(a.session.noteOn(60).result).toBe('hit')

    const b = makeSession([{ midi: 60, time: 1 }], 'follow', 5)
    b.session.setRate(0.5)
    b.session.seek(1.12)
    b.session.play()
    expect(b.session.noteOn(60).result).toBe('wrong')

    const c = makeSession([{ midi: 60, time: 1 }], 'follow', 5)
    c.session.setRate(1.5)
    c.session.seek(1.25)
    c.session.play()
    expect(c.session.noteOn(60).result).toBe('hit')
  })

  it('picks the nearest same-pitch pending note', () => {
    const { session } = makeSession([{ midi: 60, time: 1 }, { midi: 60, time: 1.2 }], 'follow', 3)
    session.seek(1.05)
    session.play()
    expect(session.noteOn(60)).toEqual({ result: 'hit', index: 0 })
    session.seek(1.15)
    expect(session.noteOn(60)).toEqual({ result: 'hit', index: 1 })
  })
})

describe('wait judging', () => {
  it('freezes exactly at group time until the right press', () => {
    const { session, now } = makeSession([{ midi: 60, time: 1 }], 'wait', 3)
    session.play()
    run(session, now, 3)
    expect(session.waiting).toBe(true)
    expect(session.playing).toBe(true)
    for (let i = 0; i < 5; i++) {
      now.t += FRAME
      session.update()
      expect(session.time).toBe(1)
    }
    expect(session.noteOn(90).result).toBe('wrong')
    expect(session.stats.wrong).toBe(1)
    expect(session.waiting).toBe(true)
    expect(session.noteOn(60).result).toBe('hit')
    expect(session.waiting).toBe(false)
    run(session, now, 3.3)
    expect(session.time).toBeGreaterThan(1)
  })

  it('chord of 3 keeps progress across a wrong press', () => {
    const { session, now } = makeSession(
      [{ midi: 60, time: 1 }, { midi: 64, time: 1 }, { midi: 67, time: 1 }],
      'wait',
      3,
    )
    session.play()
    run(session, now, 3)
    expect(session.waiting).toBe(true)
    expect([...session.waitingKeys.keys()]).toEqual([60, 64, 67])
    session.noteOn(60)
    session.noteOn(64)
    expect(session.noteOn(90).result).toBe('wrong')
    expect(session.waiting).toBe(true)
    expect([...session.waitingKeys.keys()]).toEqual([67])
    session.noteOn(67)
    expect(session.waiting).toBe(false)
    expect(session.waitingKeys.size).toBe(0)
    expect(session.stats.correct).toBe(3)
    expect(session.stats.wrong).toBe(1)
  })

  it('an early correct press inside the early window skips the wait', () => {
    const { session, now } = makeSession([{ midi: 60, time: 1 }], 'wait', 4)
    session.seek(0.8) // 0.2 s before the group, inside 0.25 window
    session.play()
    expect(session.noteOn(60).result).toBe('hit')
    run(session, now, 2)
    expect(session.waiting).toBe(false)
    expect(session.time).toBeGreaterThan(1)
  })

  it('a press 1 s before the group is none with no penalty, then it waits', () => {
    const { session, now } = makeSession([{ midi: 60, time: 1 }], 'wait', 4)
    session.seek(0)
    session.play()
    expect(session.noteOn(60).result).toBe('none')
    expect(session.stats.correct).toBe(0)
    expect(session.stats.wrong).toBe(0)
    run(session, now, 2.6)
    expect(session.waiting).toBe(true)
  })

  it('early window scales with rate (0.125 song seconds at 0.5x)', () => {
    const { session } = makeSession([{ midi: 60, time: 1 }], 'wait', 4)
    session.setRate(0.5)
    session.seek(0.87)
    session.play()
    expect(session.noteOn(60).result).toBe('none')
    session.seek(0.88)
    expect(session.noteOn(60).result).toBe('hit')
  })

  it('seek back re-arms earlier groups', () => {
    const { session, now } = makeSession([{ midi: 60, time: 1 }, { midi: 62, time: 2 }], 'wait', 4)
    session.play()
    run(session, now, 3) // freezes at group 1 (t=1)
    expect(session.waiting).toBe(true)
    session.noteOn(60) // completes group 1, clock resumes
    run(session, now, 4.2) // freezes at group 2 (t=2)
    expect(session.waiting).toBe(true)
    expect(session.time).toBe(2)
    session.seek(0)
    run(session, now, 5.3) // clock restarts at t=0, freezes again at group 1
    expect(session.waiting).toBe(true)
    expect(session.time).toBe(1)
  })

  it('cannot finish while waiting; finishes after the last group', () => {
    const { session, now } = makeSession([{ midi: 60, time: 1 }], 'wait', 1.4)
    session.play()
    run(session, now, 10)
    expect(session.waiting).toBe(true)
    expect(session.finished).toBe(false)
    session.noteOn(60)
    run(session, now, 12)
    expect(session.finished).toBe(true)
  })
})

describe('loop', () => {
  it('rejects ranges shorter than 0.5 and seeks to a when outside', () => {
    const { session } = makeSession([{ midi: 60, time: 1 }], 'follow', 5)
    session.setLoop(2, 2.4)
    expect(session.loop).toBeNull()
    session.setLoop(2, 4)
    expect(session.loop).toEqual({ a: 2, b: 4 })
    expect(session.time).toBe(2)
  })

  it('follow: misses count each pass, notes reset, never finishes', () => {
    const { session, now } = makeSession(
      [{ midi: 60, time: 1 }, { midi: 62, time: 1.5 }, { midi: 64, time: 2 }],
      'follow',
      5,
    )
    session.setLoop(1, 3)
    session.play()
    run(session, now, 2.05) // first pass reaches b at wall ~2
    expect(session.time).toBeLessThan(3)
    expect(session.stats.missed).toBe(3)
    for (const s of session.states) expect(s).toBe(NOTE_PENDING)
    run(session, now, 4.05) // second pass
    expect(session.stats.missed).toBe(6)
    expect(session.finished).toBe(false)
  })

  it('follow: a note pending at the wrap carries its window and misses when it closes', () => {
    const { session, now } = makeSession([{ midi: 60, time: 2.95 }], 'follow', 5)
    session.setLoop(1, 3)
    session.play()
    run(session, now, 2.3) // wrap at wall ~2.0, carry deadline ~2.13
    expect(session.stats.missed).toBe(1)
    expect(session.states[0]).toBe(NOTE_PENDING)
    run(session, now, 4.3) // second pass wraps at ~4.0, carry expires ~4.13
    expect(session.stats.missed).toBe(2)
    expect(session.finished).toBe(false)
  })

  it('follow: a carried note can still be hit after the wrap', () => {
    const { session, now } = makeSession([{ midi: 60, time: 2.95 }], 'follow', 5)
    session.setLoop(1, 3)
    session.play()
    run(session, now, 2.09) // just after the wrap, before the ~2.13 deadline
    session.noteOn(60)
    expect(session.stats.correct).toBe(1)
    expect(session.stats.missed).toBe(0)
    expect(session.states[0]).toBe(NOTE_PENDING)
  })

  it('follow: a note hit during the pass is not carried', () => {
    const { session, now } = makeSession(
      [{ midi: 60, time: 2 }, { midi: 62, time: 2.95 }],
      'follow',
      5,
    )
    session.setLoop(1, 3)
    session.play()
    run(session, now, 1.05) // t ~2.05
    session.noteOn(60)
    run(session, now, 2.05) // just after the wrap
    expect(session.stats.correct).toBe(1)
    expect(session.stats.missed).toBe(0)
    run(session, now, 2.25) // the pending 62 carry expires
    expect(session.stats.missed).toBe(1)
    expect(session.stats.correct).toBe(1)
  })

  it('follow: seek clears the carry', () => {
    const { session, now } = makeSession([{ midi: 60, time: 2.95 }], 'follow', 5)
    session.setLoop(1, 3)
    session.play()
    run(session, now, 2.05) // wrap happened, carry pending until ~2.13
    session.seek(1)
    run(session, now, 2.4)
    expect(session.stats.missed).toBe(0)
  })

  it('listen: notes inside are scheduled once per pass', () => {
    const { session, now, calls } = makeSession(
      [{ midi: 60, time: 1 }, { midi: 62, time: 2 }, { midi: 64, time: 3 }],
      'listen',
      5,
    )
    session.setLoop(1, 3)
    session.play()
    run(session, now, 3.9) // two passes of [1,3) → each note scheduled twice
    expect(calls.map((call) => call.midi)).toEqual([60, 62, 60, 62])
    expect(session.finished).toBe(false)
  })
})

describe('switching modes', () => {
  it('plays from the stalled chord and keeps its partial progress when switching back', () => {
    const { session, calls } = makeSession([
      { midi: 60, time: 1 }, { midi: 64, time: 1 }, { midi: 65, time: 2 },
    ], 'wait', 4)
    session.setLoop(1, 3)
    session.play()
    session.update()
    session.noteOn(60)

    session.setMode('listen')
    expect(session.playing).toBe(true)
    expect(session.waiting).toBe(false)
    expect(session.time).toBe(1)
    expect(session.stats.correct).toBe(1)
    expect(session.loop).toEqual({ a: 1, b: 3 })
    session.update()
    expect(calls.map((call) => call.midi)).toEqual([60, 64])

    session.pause()
    session.setMode('wait')
    expect(session.playing).toBe(false)
    expect(session.time).toBe(1)
    session.play()
    session.update()
    expect([...session.waitingKeys.keys()]).toEqual([64])
    session.noteOn(64)
    expect(session.stats.correct).toBe(2)
    expect(session.waiting).toBe(false)
  })

  it('skips notes already judged ahead of the clock and does not score the demo', () => {
    const { session, now } = makeSession([
      { midi: 60, time: 1 }, { midi: 62, time: 1.14 }, { midi: 64, time: 2.1 },
    ], 'touch', 3)
    session.seek(1)
    session.play()
    session.pressTouch(1, 0)
    session.pressTouch(2, 1)
    session.setMode('listen')
    run(session, now, 0.22)
    expect(session.elapsed).toBe(0)
    session.setMode('wait')
    run(session, now, 0.6)
    expect(session.time).toBeGreaterThan(1.14)
    expect(session.waiting).toBe(false)
    expect(session.stats.correct).toBe(2)
  })
})

describe('stats lifecycle', () => {
  it('restart at a requested position clears stats and elapsed', () => {
    const { session, now } = makeSession([{ midi: 60, time: 1 }], 'follow', 3)
    session.seek(1.1)
    session.play()
    session.noteOn(60)
    session.noteOn(90)
    run(session, now, 0.3)
    expect(session.stats.correct).toBe(1)
    expect(session.stats.wrong).toBe(1)
    expect(session.elapsed).toBeGreaterThan(0)
    session.restart(0.5)
    expect(session.time).toBe(0.5)
    expect(session.stats).toMatchObject({ correct: 0, wrong: 0, missed: 0, combo: 0, accuracy: 1 })
    expect(session.elapsed).toBe(0)
    expect(session.trouble()).toEqual([])
  })

  it('elapsed includes waiting time', () => {
    const { session, now } = makeSession([{ midi: 60, time: 1 }], 'wait', 3)
    session.play()
    run(session, now, 2.5) // freezes at t=1 (wall 2.5)
    const before = session.elapsed
    run(session, now, 3.5) // 1 s of real waiting
    expect(session.elapsed - before).toBeGreaterThan(0.5)
  })

  it('blames the nearest pending pitch', () => {
    const { session } = makeSession([{ midi: 60, time: 1 }, { midi: 61, time: 1 }], 'follow', 3)
    session.seek(1)
    session.play()
    session.noteOn(63)
    expect(session.trouble()).toEqual([{ midi: 61, count: 1, firstTime: 1 }])
  })

  it('keeps a score position for repeated errors on the same pitch', () => {
    const { session } = makeSession([{ midi: 60, time: 2 }, { midi: 60, time: 6 }], 'follow', 8)
    session.seek(6)
    session.play()
    session.noteOn(63)
    session.seek(2)
    session.noteOn(63)
    expect(session.trouble()).toEqual([{ midi: 60, count: 2, firstTime: 2 }])
  })
})
