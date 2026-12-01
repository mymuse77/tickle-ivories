import { describe, expect, it } from 'vitest'
import { ComboFx } from './comboFx'

const point = { x: 20, y: 70, hand: 'rh' as const }

describe('落键连击反馈', () => {
  it('links consecutive hits from the third hit and bounds dense chord trails', () => {
    const fx = new ComboFx()
    fx.hit(point, 1, 0)
    fx.hit(point, 2, 20)
    expect(fx.frame(20, false)).toBeUndefined()
    const next = { ...point, x: 100 }
    fx.hit(next, 3, 40)
    expect(fx.frame(40, false)?.links).toEqual([{ from: point, to: next, age: 0 }])
    for (let i = 4; i <= 9; i++) fx.hit(next, i, 40)
    expect(fx.frame(40, false)?.links).toHaveLength(4)
    expect(fx.frame(400, false)).toBeUndefined()
    fx.hit(next, 10, 4000)
    expect(fx.frame(4000, false)?.links).toEqual([])
  })

  it('keeps a milestone visible through the next hit and offers static reduced-motion feedback', () => {
    const fx = new ComboFx()
    for (let i = 1; i <= 51; i++) fx.hit(point, i, i * 50)
    const frame = fx.frame(2550, true)
    expect(frame?.accent).toMatchObject({ kind: 'milestone', count: 50 })
    expect(frame?.links).toEqual([])
    expect(fx.frame(3450, true)).toBeUndefined()
  })

  it('shows the lost streak once and starts a fresh trail after a miss', () => {
    const fx = new ComboFx()
    fx.hit(point, 2, 0)
    fx.interrupt(20)
    expect(fx.frame(20, false)).toBeUndefined()
    for (let i = 1; i <= 10; i++) fx.hit(point, i, 100 + i)
    fx.interrupt(200)
    fx.interrupt(300)
    fx.hit(point, 1, 310)
    expect(fx.frame(310, false)).toMatchObject({ links: [], accent: { kind: 'break', count: 10 } })
    expect(fx.frame(1150, false)).toBeUndefined()
  })
})
