import { useEffect, useRef, type PointerEvent } from 'react'
import { computeLayout, keyAt, type KeyboardLayout } from '@/lib/keyboardLayout'
import { attachRangeWheel, type KeyRange } from '@/lib/keyRange'
import { frameLoop } from '@/lib/frameLoop'
import { instrument } from '@/instrument/instrument'
import { keyLights } from '@/instrument/keyLights'
import { useOctaveShift } from '@/instrument/computerKeyboard'
import { getSkin } from '@/skins'
import { readSkinColors } from '@/skins/colors'
import { useSettings } from '@/state/settings'

const FELT_H = 5
const VELOCITY = 0.8

interface Props {
  low: number
  high: number
  onRangeChange?(r: KeyRange): void
  className?: string
}

export function PianoKeyboard({ low, high, onRangeChange, className = '' }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rangeRef = useRef({ low, high })
  const viewRef = useRef({ w: 0, h: 0, layout: null as KeyboardLayout | null, sig: '' })
  const pointersRef = useRef(new Map<number, number | null>())
  rangeRef.current = { low, high }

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
    return frameLoop.subscribe((now) => {
      const { w, h } = view
      if (!w || !h) return
      const { skin, showKeyHints } = useSettings.getState()
      const { shift } = useOctaveShift.getState()
      const { low, high } = rangeRef.current
      const sig = `${w}x${h}|${low}-${high}|${skin}|${showKeyHints}|${shift}|${keyLights.version}`
      if (sig === view.sig && !keyLights.animating(now)) return
      view.sig = sig
      view.layout = computeLayout(low, high, w)
      getSkin(skin).paintKeyboard({
        ctx: canvas.getContext('2d')!,
        width: w,
        height: h,
        layout: view.layout,
        nowMs: now,
        colors: readSkinColors(),
        hints: showKeyHints,
        octaveShift: shift,
      })
    })
  }, [])

  const midiAt = (e: PointerEvent<HTMLCanvasElement>): number | undefined => {
    const view = viewRef.current
    if (!view.layout) return undefined
    const rect = e.currentTarget.getBoundingClientRect()
    const y = e.clientY - rect.top
    if (y < FELT_H) return undefined
    const yFrac = (y - FELT_H) / (rect.height - FELT_H)
    return keyAt(view.layout, e.clientX - rect.left, yFrac)
  }

  const sound = (id: number, midi: number | null | undefined) => {
    const prev = pointersRef.current.get(id)
    if (prev === midi) return
    if (prev != null) instrument.noteOff(prev, 'pointer')
    if (midi != null) instrument.noteOn(midi, VELOCITY, 'pointer')
    pointersRef.current.set(id, midi ?? null)
  }

  const release = (id: number) => {
    const prev = pointersRef.current.get(id)
    if (prev != null) instrument.noteOff(prev, 'pointer')
    pointersRef.current.delete(id)
  }

  return (
    <div ref={wrapRef} className={className}>
      <canvas
        ref={canvasRef}
        role="application"
        aria-label="钢琴键盘"
        className="block h-full w-full touch-none"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          sound(e.pointerId, midiAt(e) ?? null)
        }}
        onPointerMove={(e) => {
          if (pointersRef.current.has(e.pointerId)) sound(e.pointerId, midiAt(e) ?? null)
        }}
        onPointerUp={(e) => release(e.pointerId)}
        onPointerCancel={(e) => release(e.pointerId)}
        onLostPointerCapture={(e) => release(e.pointerId)}
        onContextMenu={(e) => e.preventDefault()}
      />
    </div>
  )
}
