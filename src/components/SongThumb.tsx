import { useEffect, useMemo, useRef } from 'react'
import { assignHands, defaultHandConfig } from '@/songs/hands'
import type { Song } from '@/songs/types'
import { readSkinColors } from '@/skins/colors'

interface Props {
  song: Song
  width?: number
  height?: number
  className?: string
}

export function SongThumb({ song, width = 144, height = 40, className = '' }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const hands = useMemo(() => assignHands(song, defaultHandConfig(song)), [song])

  useEffect(() => {
    const canvas = canvasRef.current!
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = width * dpr
    canvas.height = height * dpr
    const ctx = canvas.getContext('2d')!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const colors = readSkinColors()
    ctx.clearRect(0, 0, width, height)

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
      const x = pad + (n.time / song.duration) * (width - pad * 2)
      const w = Math.max(1, (n.duration / song.duration) * (width - pad * 2))
      const y = pad + (1 - (n.midi - min) / span) * (innerH - 2)
      ctx.fillStyle = colors[hands[i]]
      ctx.fillRect(x, y, w, 2)
    }
  }, [song, hands, width, height])

  return (
    <canvas
      ref={canvasRef}
      className={`rounded-md bg-surface-2 ${className}`}
      style={{ width, height }}
    />
  )
}
