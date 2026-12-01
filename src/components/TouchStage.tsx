import { useEffect, useMemo, useRef } from 'react'
import { keyLights } from '@/instrument/keyLights'
import { frameLoop } from '@/lib/frameLoop'
import { isBlackKey, midiToName } from '@/lib/pitch'
import { HighwayFx } from '@/practice/highwayFx'
import { ComboFx } from '@/practice/comboFx'
import { TOUCH_LOOKAHEAD, type PracticeSession } from '@/practice/session'
import { arrangeTouchLanes, tileAt } from '@/practice/touchBoard'
import { getSkin } from '@/skins'
import { readSkinColors } from '@/skins/colors'
import type { HighwayNote } from '@/skins/types'
import { useSettings } from '@/state/settings'

interface Tile extends HighwayNote {
  index: number
}

export function TouchStage({ session }: { session: PracticeSession }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const tiles = useRef<Tile[]>([])
  const { lanes, count } = useMemo(() => arrangeTouchLanes(session.notes), [session])

  useEffect(() => {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
    let fx = new HighwayFx()
    let comboFx = new ComboFx()
    let drewCombo = false
    let width = 0
    let height = 0
    let lastFrame = 0
    let lastTime = NaN
    let lastSkin = ''
    const resize = new ResizeObserver(([entry]) => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      width = entry.contentRect.width
      height = entry.contentRect.height
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      tiles.current = []
      comboFx = new ComboFx()
      lastTime = NaN
    })
    resize.observe(canvas)
    const unsubscribe = session.on((event) => {
      if (event.type === 'seek') {
        tiles.current = []
        fx = new HighwayFx()
        comboFx = new ComboFx()
        lastTime = NaN
      }
      if (event.type === 'miss' || event.type === 'wrong') comboFx.interrupt(performance.now())
      if (event.type !== 'hit') return
      const hand = session.hands[event.index]
      keyLights.flash(session.notes[event.index].midi, hand)
      const tile = tiles.current.find((t) => t.index === event.index)
      const x = tile ? tile.x + tile.w / 2 : (lanes[event.index] + 0.5) * width / count
      const y = Math.max(0, tile ? (tile.top + tile.bottom) / 2 : height - 22)
      comboFx.hit({ x, y, hand }, session.stats.combo, performance.now())
      if (tile && !reducedMotion.matches) {
        fx.burst(tile.x, tile.w, hand, y)
      }
    })
    const stopFrame = frameLoop.subscribe((now) => {
      if (!width || !height) return
      const hadFx = fx.active
      if (hadFx) fx.step(Math.min(0.1, (now - lastFrame) / 1000))
      lastFrame = now
      const t = session.time
      const skin = useSettings.getState().skin
      const combo = comboFx.frame(now, reducedMotion.matches)
      if (!session.playing && !hadFx && !combo && !drewCombo && t === lastTime && skin === lastSkin) return
      drewCombo = !!combo
      lastTime = t
      lastSkin = skin
      const laneW = width / count
      const gutter = Math.min(6, laneW * 0.06)
      const tileH = Math.min(58, Math.max(44, height * 0.12))
      const visible: Tile[] = []
      for (const index of session.touchTargets()) {
        const n = session.notes[index]
        const bottom = Math.min(height, height * (1 - (n.time - t) / TOUCH_LOOKAHEAD))
        visible.push({
          index, x: lanes[index] * laneW + gutter, w: laneW - 2 * gutter,
          top: bottom - tileH, bottom, hand: session.hands[index],
          black: isBlackKey(n.midi), state: 0, active: false,
        })
      }
      tiles.current = visible
      const colors = readSkinColors()
      getSkin(skin).paintHighway({
        ctx, width, height, laneCount: count, nowMs: reducedMotion.matches ? 0 : now,
        colors, combo, notes: visible, columns: fx.columns, sparks: fx.sparks, ripples: fx.ripples,
        edges: [], waiting: false,
      })
      ctx.fillStyle = '#14161c'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = skin === 'minecraft' ? 'bold 16px "Pixelify Sans Variable", monospace' : '600 16px "Figtree Variable", sans-serif'
      for (const tile of visible) {
        ctx.fillText(midiToName(session.notes[tile.index].midi), tile.x + tile.w / 2, tile.bottom - tileH / 2, tile.w)
      }
    })
    return () => {
      resize.disconnect()
      unsubscribe()
      stopFrame()
      tiles.current = []
    }
  }, [session, lanes, count])

  return (
    <canvas ref={canvasRef} aria-label="落键游戏音轨" className="mx-auto block h-full w-full max-w-3xl touch-none select-none border-x border-line"
      onPointerDown={(event) => {
        if (event.button !== 0) return
        const rect = event.currentTarget.getBoundingClientRect()
        const tile = tileAt(tiles.current, event.clientX - rect.left - event.currentTarget.clientLeft, event.clientY - rect.top)
        if (tile) session.tapNote(tile.index)
      }}
      onContextMenu={(event) => event.preventDefault()}
    />
  )
}
