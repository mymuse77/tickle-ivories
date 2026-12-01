import { useEffect, useRef } from 'react'
import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import { isBlackKey } from '@/lib/pitch'
import {
  FULL_RANGE,
  MAX_WHITE,
  midiOfWhite,
  MIN_WHITE,
  whiteIndex,
  zoomRange,
  type KeyRange,
} from '@/lib/keyRange'
import { readSkinColors } from '@/skins/colors'
import { useSettings, type KeyboardView } from '@/state/settings'
import { Button } from './ui/Button'

const WHITE_TOTAL = 52
const MINI_H = 14
const EDGE_PX = 8

interface Props {
  view: KeyboardView
  range: KeyRange
  onChange(r: KeyRange): void
  fit?: KeyRange
}

export function RangeBar({ view, range, onChange, fit }: Props) {
  const height = useSettings((s) => s.keyboards[view].height)
  const setKeyboard = useSettings((s) => s.setKeyboard)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rangeRef = useRef(range)
  rangeRef.current = range
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const drawRef = useRef<() => void>(() => {})

  useEffect(() => {
    const canvas = canvasRef.current!
    let w = 0
    const draw = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(MINI_H * dpr)
      const ctx = canvas.getContext('2d')!
      ctx.scale(dpr, dpr)
      const colors = readSkinColors()
      const whiteW = w / WHITE_TOTAL
      ctx.clearRect(0, 0, w, MINI_H)
      ctx.fillStyle = colors.muted
      ctx.globalAlpha = 0.55
      for (let i = 0; i < WHITE_TOTAL; i++) {
        ctx.fillRect(i * whiteW + 0.5, 0, whiteW - 1, MINI_H)
      }
      ctx.globalAlpha = 1
      ctx.fillStyle = colors.bg
      for (let m = 21; m <= 108; m++) {
        if (!isBlackKey(m)) continue
        const x = (whiteIndex(m) + 1) * whiteW
        ctx.fillRect(x - whiteW * 0.3, 0, whiteW * 0.6, MINI_H * 0.6)
      }
      const r = rangeRef.current
      const x0 = whiteIndex(r.low) * whiteW
      const x1 = (whiteIndex(r.high) + 1) * whiteW
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)'
      ctx.fillRect(0, 0, x0, MINI_H)
      ctx.fillRect(x1, 0, w - x1, MINI_H)
      ctx.strokeStyle = colors.text
      ctx.lineWidth = 2
      ctx.strokeRect(x0 + 1, 1, Math.max(2, x1 - x0 - 2), MINI_H - 2)
    }
    drawRef.current = draw

    const ro = new ResizeObserver(() => {
      w = canvas.clientWidth
      draw()
    })
    ro.observe(canvas)
    w = canvas.clientWidth
    draw()

    type Drag = { kind: 'pan'; grab: number } | { kind: 'lo' | 'hi' }
    let drag: Drag | null = null
    let pointer: number | null = null
    const winOf = () => {
      const whiteW = w / WHITE_TOTAL
      const r = rangeRef.current
      return { x0: whiteIndex(r.low) * whiteW, x1: (whiteIndex(r.high) + 1) * whiteW, whiteW }
    }
    const emit = (loI: number, hiI: number) => {
      hiI = Math.min(WHITE_TOTAL - 1, Math.max(hiI, loI))
      loI = Math.max(0, loI)
      onChangeRef.current({ low: midiOfWhite(loI), high: midiOfWhite(hiI) })
    }
    const onDown = (e: PointerEvent) => {
      if (pointer !== null || e.button !== 0 || !w) return
      pointer = e.pointerId
      e.preventDefault()
      canvas.setPointerCapture(e.pointerId)
      const x = e.offsetX
      const { x0, x1, whiteW } = winOf()
      const edge = e.pointerType === 'touch' ? Math.min(18, (x1 - x0) / 3) : EDGE_PX
      if (Math.abs(x - x0) <= edge) drag = { kind: 'lo' }
      else if (Math.abs(x - x1) <= edge) drag = { kind: 'hi' }
      else if (x > x0 && x < x1) drag = { kind: 'pan', grab: x - x0 }
      else {
        const r = rangeRef.current
        const size = whiteIndex(r.high) - whiteIndex(r.low) + 1
        const loI = Math.max(0, Math.min(WHITE_TOTAL - size, Math.round(x / whiteW - size / 2)))
        emit(loI, loI + size - 1)
        drag = { kind: 'pan', grab: x - loI * whiteW }
      }
    }
    const onMove = (e: PointerEvent) => {
      if (pointer !== null && e.pointerId !== pointer) return
      const x = e.offsetX
      const { x0, x1, whiteW } = winOf()
      if (!drag) {
        canvas.style.cursor =
          Math.abs(x - x0) <= EDGE_PX || Math.abs(x - x1) <= EDGE_PX ? 'ew-resize' : 'grab'
        return
      }
      const r = rangeRef.current
      const loI = whiteIndex(r.low)
      const hiI = whiteIndex(r.high)
      if (drag.kind === 'pan') {
        const size = hiI - loI + 1
        const nLo = Math.round((x - drag.grab) / whiteW)
        const clamped = Math.max(0, Math.min(WHITE_TOTAL - size, nLo))
        if (clamped !== loI) emit(clamped, clamped + size - 1)
      } else if (drag.kind === 'lo') {
        const nLo = Math.max(0, Math.min(hiI - MIN_WHITE + 1, Math.round(x / whiteW)))
        if (nLo !== loI) emit(nLo, hiI)
      } else {
        const nHi = Math.min(WHITE_TOTAL - 1, Math.max(loI + MIN_WHITE - 1, Math.round(x / whiteW) - 1))
        if (nHi !== hiI) emit(loI, nHi)
      }
    }
    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return
      pointer = null
      drag = null
    }
    canvas.addEventListener('pointerdown', onDown)
    canvas.addEventListener('pointermove', onMove)
    canvas.addEventListener('pointerup', onUp)
    canvas.addEventListener('pointercancel', onUp)
    canvas.addEventListener('lostpointercapture', onUp)
    return () => {
      ro.disconnect()
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onUp)
      canvas.removeEventListener('lostpointercapture', onUp)
    }
  }, [])

  const skin = useSettings((s) => s.skin)
  useEffect(() => {
    drawRef.current()
  }, [range, skin])

  return (
    <div className="ti-range flex shrink-0 flex-wrap items-center gap-x-1 border-t border-line bg-surface-1 px-2">
      <canvas ref={canvasRef} aria-label="拖动键域，拖动两端调整琴键宽度" className="ti-range-map min-w-0 flex-1 touch-none" />
      <Button
        variant="ghost"
        size="sm"
        iconOnly
        aria-label="显示更多琴键"
        onClick={() => {
          const size = whiteIndex(range.high) - whiteIndex(range.low) + 1
          onChange(zoomRange(range, Math.min(MAX_WHITE, size + 7), 0.5))
        }}
      >
        <ZoomOut size={15} />
      </Button>
      <Button
        variant="ghost"
        size="sm"
        iconOnly
        aria-label="显示更少琴键"
        onClick={() => {
          const size = whiteIndex(range.high) - whiteIndex(range.low) + 1
          onChange(zoomRange(range, Math.max(MIN_WHITE, size - 7), 0.5))
        }}
      >
        <ZoomIn size={15} />
      </Button>
      <Button variant="ghost" size="sm" onClick={() => onChange(FULL_RANGE)}>
        88 键
      </Button>
      {fit && (
        <Button variant="ghost" size="sm" onClick={() => onChange(fit)}>
          适配曲目
        </Button>
      )}
      <label className="flex items-center gap-1 whitespace-nowrap px-1 text-xs text-muted">
        键高
        <input type="range" aria-label="琴键高度" min={12} max={45} step={1}
          value={height ?? (view === 'free' ? 38 : 20)}
          onChange={(e) => setKeyboard(view, { height: Number(e.target.value) })}
          className="ti-slider w-14" />
      </label>
      <Button variant="ghost" size="sm" iconOnly aria-label="重置琴键布局" title="重置琴键布局"
        onClick={() => setKeyboard(view, { range: null, height: null })}>
        <RotateCcw size={15} />
      </Button>
    </div>
  )
}
