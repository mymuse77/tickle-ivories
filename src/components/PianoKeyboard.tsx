import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { computeLayout, keyAt, type KeyboardLayout } from '@/lib/keyboardLayout'
import { attachRangeWheel, type KeyRange } from '@/lib/keyRange'
import { frameLoop } from '@/lib/frameLoop'
import { instrument } from '@/instrument/instrument'
import { PianoPointers } from '@/instrument/pianoPointers'
import { keyLights } from '@/instrument/keyLights'
import { useOctaveShift } from '@/instrument/computerKeyboard'
import { getSkin } from '@/skins'
import { readSkinColors } from '@/skins/colors'
import type { Hand } from '@/songs/hands'
import { useSettings } from '@/state/settings'

const FELT_H = 5
const VELOCITY = 0.8

interface Props {
  low: number
  high: number
  height?: number | null
  waitingKeys?: ReadonlyMap<number, Hand>
  onRangeChange?(r: KeyRange): void
  className?: string
}

export function PianoKeyboard({ low, high, height, waitingKeys, onRangeChange, className = '' }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rangeRef = useRef({ low, high })
  const waitingKeysRef = useRef(waitingKeys)
  const viewRef = useRef({ w: 0, h: 0, layout: null as KeyboardLayout | null, sig: '' })
  const [pointers] = useState(() => new PianoPointers(
    (midi) => instrument.noteOn(midi, VELOCITY, 'pointer'),
    (midi) => instrument.noteOff(midi, 'pointer'),
  ))
  rangeRef.current = { low, high }
  waitingKeysRef.current = waitingKeys

  useEffect(() => {
    const release = () => pointers.clear()
    const onVisibility = () => { if (document.hidden) release() }
    window.addEventListener('blur', release)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('blur', release)
      document.removeEventListener('visibilitychange', onVisibility)
      release()
    }
  }, [pointers, low, high])

  useEffect(() => {
    const wrap = wrapRef.current!
    const canvas = canvasRef.current!
    const ro = new ResizeObserver(([entry]) => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const { width: w, height: h } = entry.contentRect
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      canvas.getContext('2d')!.setTransform(dpr, 0, 0, dpr, 0, 0)
      viewRef.current.w = w
      viewRef.current.h = h
      viewRef.current.layout = null
      viewRef.current.sig = ''
    })
    ro.observe(wrap)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    if (!onRangeChange) return
    const canvas = canvasRef.current!
    return attachRangeWheel(canvas, () => rangeRef.current, onRangeChange)
  }, [onRangeChange])

  useEffect(() => {
    const canvas = canvasRef.current!
    const view = viewRef.current
    let wasAnimating = false
    let lastWaitingKeys: Props['waitingKeys']
    return frameLoop.subscribe((now) => {
      const { w, h } = view
      if (!w || !h) return
      const { skin, showKeyHints } = useSettings.getState()
      const { shift } = useOctaveShift.getState()
      const { low, high } = rangeRef.current
      const sig = `${w}x${h}|${low}-${high}|${skin}|${showKeyHints}|${shift}|${keyLights.version}`
      const animating = keyLights.animating(now)
      const waitingKeys = waitingKeysRef.current
      if (sig === view.sig && waitingKeys === lastWaitingKeys && !animating && !wasAnimating) return
      wasAnimating = animating
      lastWaitingKeys = waitingKeys
      view.sig = sig
      if (!view.layout || view.layout.low !== low || view.layout.high !== high) {
        view.layout = computeLayout(low, high, w)
      }
      getSkin(skin).paintKeyboard({
        ctx: canvas.getContext('2d')!,
        width: w,
        height: h,
        layout: view.layout,
        nowMs: now,
        colors: readSkinColors(),
        hints: showKeyHints,
        octaveShift: shift,
        waitingKeys,
      })
    })
  }, [])

  const midiAt = (e: PointerEvent<HTMLCanvasElement>): number | undefined => {
    const view = viewRef.current
    if (!view.layout) return undefined
    const rect = e.currentTarget.getBoundingClientRect()
    const y = e.clientY - rect.top
    if (y < FELT_H || y >= rect.height) return undefined
    const yFrac = (y - FELT_H) / (rect.height - FELT_H)
    return keyAt(view.layout, e.clientX - rect.left, yFrac)
  }

  return (
    <div ref={wrapRef} className={className} style={height != null ? { height: height + 'dvh' } : undefined}>
      <canvas
        ref={canvasRef}
        role="application"
        aria-label="钢琴键盘"
        className="block h-full w-full touch-none"
        onPointerDown={(e) => {
          if (e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          pointers.move(e.pointerId, midiAt(e) ?? null)
        }}
        onPointerMove={(e) => {
          if (pointers.has(e.pointerId)) pointers.move(e.pointerId, midiAt(e) ?? null)
        }}
        onPointerUp={(e) => pointers.release(e.pointerId)}
        onPointerCancel={(e) => pointers.release(e.pointerId)}
        onLostPointerCapture={(e) => pointers.release(e.pointerId)}
        onContextMenu={(e) => e.preventDefault()}
      />
    </div>
  )
}
