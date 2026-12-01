import { useEffect, useRef, type RefObject } from 'react'
import { attachRangeWheel, panRange, whiteIndex, zoomRange, type KeyRange } from '@/lib/keyRange'

// Keep the gesture's starting keyboard under the fingers while React redraws it.
export function useStageRange(canvasRef: RefObject<HTMLCanvasElement>, low: number, high: number,
  onChange?: (range: KeyRange) => void) {
  const current = useRef({ low, high })
  current.current = { low, high }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !onChange) return
    const detachWheel = attachRangeWheel(canvas, () => current.current, onChange)
    let start: { range: KeyRange; span: number; center: number; left: number; width: number } | null = null
    const measure = (a: Touch, b: Touch) => ({
      span: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)),
      center: (a.clientX + b.clientX) / 2,
    })
    const begin = (event: TouchEvent) => {
      const touches = event.targetTouches
      start = null
      if (touches.length !== 2) return
      const { left, width } = canvas.getBoundingClientRect()
      if (width) start = { range: current.current, left, width, ...measure(touches[0], touches[1]) }
    }
    const move = (event: TouchEvent) => {
      if (!start || event.targetTouches.length !== 2) return
      const { span, center } = measure(event.targetTouches[0], event.targetTouches[1])
      const count = whiteIndex(start.range.high) - whiteIndex(start.range.low) + 1
      const zoomed = zoomRange(start.range, count * start.span / span, (start.center - start.left) / start.width)
      const visible = whiteIndex(zoomed.high) - whiteIndex(zoomed.low) + 1
      const range = panRange(zoomed, Math.round((start.center - center) * visible / start.width))
      if (range.low !== current.current.low || range.high !== current.current.high) onChange(range)
    }
    canvas.addEventListener('touchstart', begin, { passive: true })
    canvas.addEventListener('touchmove', move, { passive: true })
    canvas.addEventListener('touchend', begin)
    canvas.addEventListener('touchcancel', begin)
    return () => {
      detachWheel()
      canvas.removeEventListener('touchstart', begin)
      canvas.removeEventListener('touchmove', move)
      canvas.removeEventListener('touchend', begin)
      canvas.removeEventListener('touchcancel', begin)
    }
  }, [canvasRef, onChange])
}
