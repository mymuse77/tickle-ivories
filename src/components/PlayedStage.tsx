import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { computeLayout, keyRect, type KeyboardLayout } from '@/lib/keyboardLayout'
import { attachRangeWheel, type KeyRange } from '@/lib/keyRange'
import { frameLoop } from '@/lib/frameLoop'
import type { PlayedNotes } from '@/free/playedNotes'
import { HighwayFx } from '@/practice/highwayFx'
import type { Hand } from '@/songs/hands'
import { getSkin } from '@/skins'
import { readSkinColors } from '@/skins/colors'
import type { HighwayNote } from '@/skins/types'
import { useSettings } from '@/state/settings'

const WINDOW_SEC = 3
const MIN_NOTE_H = 4

export interface PlayedStageHandle {
  burst(midi: number, hand: Hand): void
}

interface Props {
  played: PlayedNotes
  now: () => number // audio clock, seconds
  low: number
  high: number
  onRangeChange?(r: KeyRange): void
  className?: string
}

export const PlayedStage = forwardRef<PlayedStageHandle, Props>(function PlayedStage(
  { played, now, low, high, onRangeChange, className = '' },
  ref,
) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const viewRef = useRef({ w: 0, h: 0, layout: null as KeyboardLayout | null })
  const fxRef = useRef(new HighwayFx())
  const lastNowRef = useRef(0)

  useImperativeHandle(
    ref,
    () => ({
      burst(midi, hand) {
        const view = viewRef.current
        const rect = view.layout && keyRect(view.layout, midi)
        if (rect) fxRef.current.burst(rect.x, rect.w, hand, view.h)
      },
    }),
    [],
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
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    return frameLoop.subscribe((nowMs) => {
      const view = viewRef.current
      const { w, h } = view
      if (!w || !h) return
      const dt = lastNowRef.current ? Math.min(0.1, (nowMs - lastNowRef.current) / 1000) : 0
      lastNowRef.current = nowMs
      fxRef.current.step(dt)
      if (!view.layout || view.layout.low !== low || view.layout.high !== high) {
        view.layout = computeLayout(low, high, w)
      }
      const layout = view.layout

      const t = now()
      const pxPerSec = h / WINDOW_SEC
      const yLine = h
      played.prune(t, WINDOW_SEC + 0.5)
      const visible: HighwayNote[] = []
      for (const p of played.list) {
        const rect = keyRect(layout, p.midi)
        if (!rect) continue
        const bottom = yLine - (t - (p.off ?? t)) * pxPerSec
        if (bottom <= 0) continue
        let top = yLine - (t - p.on) * pxPerSec
        if (bottom - top < MIN_NOTE_H) top = bottom - MIN_NOTE_H
        visible.push({
          x: rect.x + 1,
          w: Math.max(1, rect.w - 2),
          top,
          bottom,
          hand: p.hand,
          black: rect.black,
          state: p.off === null ? 1 : 0,
          active: p.off === null,
        })
      }

      getSkin(useSettings.getState().skin).paintHighway({
        ctx,
        width: w,
        height: h,
        layout,
        nowMs,
        colors: readSkinColors(),
        notes: visible,
        columns: fxRef.current.columns,
        sparks: fxRef.current.sparks,
        ripples: fxRef.current.ripples,
        edges: [],
        waiting: false,
      })
    })
  }, [played, now, low, high])

  return (
    <div ref={wrapRef} className={className}>
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  )
})
