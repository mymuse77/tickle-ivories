import { useEffect, useMemo, useRef, useState } from 'react'
import { assignHands } from '@/songs/hands'
import type { Song } from '@/songs/types'
import { readSkinColors } from '@/skins/colors'
import { withAlpha } from '@/skins/color'
import { resolveHandConfig, useSettings } from '@/state/settings'

interface Props {
  song: Song
  width?: number // px; omit to fill the container's width
  height?: number
  barHeight?: number
  glow?: boolean
  className?: string
}

export function SongThumb({ song, width, height = 40, barHeight = 2, glow = false, className = '' }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const savedCfg = useSettings((s) => s.handConfig[song.id])
  const hands = useMemo(() => assignHands(song, resolveHandConfig(song)), [song, savedCfg])
  const [measured, setMeasured] = useState(0)
  const w = width ?? measured

  useEffect(() => {
    if (width !== undefined) return
    const canvas = canvasRef.current!
    const ro = new ResizeObserver(() => setMeasured(canvas.clientWidth))
    ro.observe(canvas)
    return () => ro.disconnect()
  }, [width])

  useEffect(() => {
    if (!w) return
    const canvas = canvasRef.current!
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = w * dpr
    canvas.height = height * dpr
    const ctx = canvas.getContext('2d')!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const colors = readSkinColors()
    ctx.clearRect(0, 0, w, height)

    let min = 108
    let max = 21
    for (const n of song.notes) {
      if (n.midi < min) min = n.midi
      if (n.midi > max) max = n.midi
    }
    const span = Math.max(1, max - min)
    const pad = 4
    const innerH = height - pad * 2
    for (let i = 0; i < song.notes.length; i++) {
      const n = song.notes[i]
      const x = pad + (n.time / song.duration) * (w - pad * 2)
      const bw = Math.max(1, (n.duration / song.duration) * (w - pad * 2))
      const y = pad + (1 - (n.midi - min) / span) * (innerH - barHeight)
      const c = colors[hands[i]]
      if (glow) {
        ctx.globalCompositeOperation = 'lighter'
        ctx.fillStyle = withAlpha(c, 0.22)
        ctx.fillRect(x - 2, y - 2, bw + 4, barHeight + 4)
        ctx.fillStyle = withAlpha(c, 0.08)
        ctx.fillRect(x - 5, y - 5, bw + 10, barHeight + 10)
        ctx.globalCompositeOperation = 'source-over'
      }
      ctx.fillStyle = c
      ctx.fillRect(x, y, bw, barHeight)
    }
  }, [song, hands, w, height, barHeight, glow])

  return (
    <canvas
      ref={canvasRef}
      className={`block rounded-md bg-surface-2 ${className}`}
      style={{ width: width ?? '100%', height }}
    />
  )
}
