import { describe, expect, it } from 'vitest'
import { SongClock } from './clock'

describe('SongClock', () => {
  it('stays put while paused', () => {
    let now = 100
    const clock = new SongClock(() => now)
    now += 5
    expect(clock.time).toBe(0)
    expect(clock.running).toBe(false)
  })

  it('advances by delta * rate when running', () => {
    let now = 100
    const clock = new SongClock(() => now)
    clock.start()
    now += 2
    expect(clock.time).toBeCloseTo(2)
  })

  it('keeps time continuous across setRate', () => {
    let now = 100
    const clock = new SongClock(() => now)
    clock.start()
    now += 1
    clock.setRate(2)
    expect(clock.time).toBeCloseTo(1)
    now += 1
    expect(clock.time).toBeCloseTo(3)
  })

  it('seeks while running', () => {
    let now = 100
    const clock = new SongClock(() => now)
    clock.start()
    now += 1
    clock.seek(10)
    now += 1
    expect(clock.time).toBeCloseTo(11)
  })

  it('freezes on pause and resumes from there', () => {
    let now = 100
    const clock = new SongClock(() => now)
    clock.start()
    now += 1
    clock.pause()
    now += 10
    expect(clock.time).toBeCloseTo(1)
    clock.start()
    now += 1
    expect(clock.time).toBeCloseTo(2)
  })
})
