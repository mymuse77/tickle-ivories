import { useEffect, useMemo, useRef } from 'react'
import { computeLayout, keyRect, type KeyboardLayout } from '@/lib/keyboardLayout'
import { attachRangeWheel, type KeyRange } from '@/lib/keyRange'
import { frameLoop } from '@/lib/frameLoop'
import { HighwayFx } from '@/practice/highwayFx'
import { NOTE_HIT, type PracticeSession } from '@/practice/session'
import { getSkin } from '@/skins'
import { readSkinColors } from '@/skins/colors'
import type { EdgeMarker, HighwayNote } from '@/skins/types'
import { useSettings } from '@/state/settings'

const WINDOW_SEC = 3
const TAIL_SEC = 0.4
const MIN_NOTE_H = 4

interface Props {
  session: PracticeSession
  low: number
  high: number
  onRangeChange?(r: KeyRange): void
  className?: string
}

export function NoteHighway({ session, low, high, onRangeChange, className = '' }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const viewRef = useRef({ w: 0, h: 0, layout: null as KeyboardLayout | null })
  const fxRef = useRef(new HighwayFx())
  const lastNowRef = useRef(0)
  const maxDur = useMemo(
    () => Math.max(0, ...session.notes.map((n) => n.duration)),
    [session],
  )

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
    return attachRangeWheel(canvas, () => ({ low, high }), onRangeChange)
  }, [low, high, onRangeChange])

  useEffect(() => {
    return session.on((e) => {
      if (e.type !== 'auto' && e.type !== 'hit') return
      const view = viewRef.current
      const rect = view.layout && keyRect(view.layout, session.notes[e.index].midi)
      if (rect) fxRef.current.burst(rect.x, rect.w, session.hands[e.index], view.h)
    })
  }, [session])

  useEffect(() => {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    const notes = session.notes
    return frameLoop.subscribe((now) => {
      const view = viewRef.current
      const { w, h } = view
      if (!w || !h) return
      const dt = lastNowRef.current ? Math.min(0.1, (now - lastNowRef.current) / 1000) : 0
      lastNowRef.current = now
      fxRef.current.step(dt)
      if (!view.layout || view.layout.low !== low || view.layout.high !== high) {
        view.layout = computeLayout(low, high, w)
      }
      const layout = view.layout

      const t = session.time
      const pxPerSec = h / WINDOW_SEC
      const yLine = h
      const visible: HighwayNote[] = []
      const edges: EdgeMarker[] = []
      const edgeBuckets = { left: -1, right: -1 }

      let lo = 0
      let hi = notes.length
      while (lo < hi) {
        const mid = (lo + hi) >> 1
        if (notes[mid].time < t - TAIL_SEC - maxDur) lo = mid + 1
        else hi = mid
      }
      for (let i = lo; i < notes.length && notes[i].time < t + WINDOW_SEC; i++) {
        const n = notes[i]
        if (n.time + n.duration <= t - TAIL_SEC) continue
        const rect = keyRect(layout, n.midi)
        const bottom = yLine - (n.time - t) * pxPerSec
        if (!rect) {
          if (n.time >= t) {
            const side = n.midi < layout.low ? 'left' : 'right'
            const bucket = Math.floor(bottom / 24)
            if (edgeBuckets[side] !== bucket) {
              edgeBuckets[side] = bucket
              edges.push({ side, y: Math.max(6, Math.min(h - 6, bottom)), hand: session.hands[i] })
            }
          }
          continue
        }
        let top = yLine - (n.time + n.duration - t) * pxPerSec
        if (bottom - top < MIN_NOTE_H) top = bottom - MIN_NOTE_H
        const sounding = n.time <= t && t < n.time + n.duration
        visible.push({
          x: rect.x + 1,
          w: Math.max(1, rect.w - 2),
          top,
          bottom,
          hand: session.hands[i],
          black: rect.black,
          state: session.states[i] as 0 | 1 | 2,
          active: sounding && (session.mode === 'listen' || session.states[i] === NOTE_HIT),
        })
      }

      const L = session.loop
      const loop = L
        ? {
            yA: L.a >= t && L.a <= t + WINDOW_SEC ? yLine - (L.a - t) * pxPerSec : null,
            yB: L.b >= t && L.b <= t + WINDOW_SEC ? yLine - (L.b - t) * pxPerSec : null,
          }
        : undefined

      getSkin(useSettings.getState().skin).paintHighway({
        ctx,
        width: w,
        height: h,
        layout,
        nowMs: now,
        colors: readSkinColors(),
        notes: visible,
        columns: fxRef.current.columns,
        sparks: fxRef.current.sparks,
        ripples: fxRef.current.ripples,
        edges,
        waiting: session.waiting,
        loop,
      })
    })
  }, [session, low, high, maxDur])

  return (
    <div ref={wrapRef} className={className}>
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  )
}
