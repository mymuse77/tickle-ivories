import { expect, it, vi } from 'vitest'
import { PianoPointers } from './pianoPointers'

it('keeps a shared key down until the last finger slides off or is cancelled', () => {
  const press = vi.fn()
  const lift = vi.fn()
  const fingers = new PianoPointers(press, lift)
  fingers.move(1, 60)
  fingers.move(2, 60)
  fingers.move(1, 62)
  expect(lift).not.toHaveBeenCalled()
  fingers.move(2, null)
  expect(fingers.has(2)).toBe(true)
  fingers.move(2, 64)
  fingers.release(1)
  fingers.release(1)
  fingers.clear()
  expect(press.mock.calls).toEqual([[60], [62], [64]])
  expect(lift.mock.calls).toEqual([[60], [62], [64]])
  expect(fingers.has(2)).toBe(false)
})
