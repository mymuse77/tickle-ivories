import { useEffect, useMemo, useRef } from 'react'
import { keyLights } from '@/instrument/keyLights'
import { frameLoop } from '@/lib/frameLoop'
import { isBlackKey, midiToName } from '@/lib/pitch'
import { HighwayFx } from '@/practice/highwayFx'
import { ComboFx } from '@/practice/comboFx'
import { NOTE_HIT, NOTE_PENDING, type PracticeSession } from '@/practice/session'
import { arrangeTouchLanes, tileAt, touchBar } from '@/practice/touchBoard'
import { getSkin } from '@/skins'
import { readSkinColors } from '@/skins/colors'
import type { HighwayNote, SkinColors } from '@/skins/types'
import { useSettings } from '@/state/settings'

interface Tile extends HighwayNote {
  index: number
}

export function TouchStage({ session }: { session: PracticeSession }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { lanes, count } = useMemo(() => arrangeTouchLanes(session.notes), [session])

  useEffect(() => {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    const backdrop = document.createElement('canvas')
    const groundCtx = backdrop.getContext('2d', { alpha: false })!
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
    const visible: Tile[] = []
    const targets: Tile[] = []
    let contact: PointerEvent | undefined
    let fx = new HighwayFx()
    let comboFx = new ComboFx()
    let drewCombo = false
    let width = 0
    let height = 0
    let lastFrame = 0
    let lastTime = NaN
    let lastSkin = ''
    let lastColors: SkinColors | undefined
    const resize = new ResizeObserver(([entry]) => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      width = entry.contentRect.width
      height = entry.contentRect.height
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      backdrop.width = canvas.width
      backdrop.height = canvas.height
      groundCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
      targets.length = visible.length = 0
      fx = new HighwayFx()
      comboFx = new ComboFx()
      lastTime = NaN
      lastSkin = ''
    })
    resize.observe(canvas)

    const press = (event: PointerEvent) => {
      if (event.button !== 0 || !session.playing) return
      const minSize = event.pointerType === 'mouse' ? 12 : 52
      const tile = tileAt(targets, event.offsetX, event.offsetY, height, minSize)
      if (!tile) return
      contact = event
      if (session.pressTouch(event.pointerId, tile.index)) canvas.setPointerCapture(event.pointerId)
      contact = undefined
    }
    const lift = (event: PointerEvent) => session.releaseTouch(event.pointerId)
    const releaseAll = () => session.releaseTouches()
    canvas.addEventListener('pointerdown', press)
    canvas.addEventListener('pointerup', lift)
    canvas.addEventListener('pointercancel', lift)
    canvas.addEventListener('lostpointercapture', lift)
    window.addEventListener('blur', releaseAll)

    const unsubscribe = session.on((event) => {
      if (event.type === 'seek') {
        targets.length = visible.length = 0
        fx = new HighwayFx()
        comboFx = new ComboFx()
        lastTime = NaN
      }
      if (event.type === 'miss' || event.type === 'wrong') comboFx.interrupt(performance.now())
      if (event.type === 'touchUp') {
        lastTime = NaN
        if (session.playing && !reducedMotion.matches) {
          const tile = visible.find((t) => t.index === event.index)
          if (tile) fx.ripple(tile.x, tile.w, tile.hand, tile.bottom)
        }
      }
      if (event.type !== 'hit') return
      const hand = session.hands[event.index]
      keyLights.flash(session.notes[event.index].midi, hand, 120)
      const pos = targets.findIndex((t) => t.index === event.index)
      const tile = targets[pos]
      if (tile) targets.splice(pos, 1) // A second finger can land before the next frame.
      const x = contact?.offsetX ?? (lanes[event.index] + 0.5) * width / count
      const y = contact?.offsetY ?? tile?.bottom ?? height
      comboFx.hit({ x, y, hand }, session.stats.combo, performance.now())
      if (tile && !reducedMotion.matches) {
        fx.burst(x - tile.w / 2, tile.w, hand, y)
      }
    })
    const appendBar = (index: number, t: number, heldSince?: number) => {
      const note = session.notes[index]
      const black = isBlackKey(note.midi)
      const laneW = width / count
      const w = Math.min(black ? 34 : 48, laneW * 0.88)
      const active = heldSince !== undefined
      const tile: Tile = {
        index, x: (lanes[index] + 0.5) * laneW - w / 2, w,
        ...touchBar(note, t, height, heldSince),
        hand: session.hands[index], black, active, state: active ? NOTE_HIT : NOTE_PENDING,
      }
      visible.push(tile)
      if (!active) targets.push(tile)
    }
    const stopFrame = frameLoop.subscribe((now) => {
      if (!width || !height) return
      const hadFx = fx.active
      if (hadFx) fx.step(Math.min(0.1, (now - lastFrame) / 1000))
      lastFrame = now
      const t = session.time
      const skin = useSettings.getState().skin
      const colors = readSkinColors()
      const redrawGround = skin !== lastSkin || colors !== lastColors
      const combo = comboFx.frame(now, reducedMotion.matches)
      if (!session.playing && !hadFx && !combo && !drewCombo && t === lastTime && !redrawGround) return
      drewCombo = !!combo
      lastTime = t
      const painter = getSkin(skin)
      if (redrawGround) {
        painter.paintGround({ ctx: groundCtx, width, height, laneCount: count, colors })
        lastSkin = skin
        lastColors = colors
      }
      targets.length = visible.length = 0
      for (const { index, startedAt } of session.heldTouches) appendBar(index, t, startedAt)
      for (const index of session.touchTargets(t)) appendBar(index, t)
      painter.paintHighway({
        ctx, width, height, backdrop, laneCount: count, nowMs: reducedMotion.matches ? 0 : now,
        colors, combo, notes: visible, columns: fx.columns, sparks: fx.sparks, ripples: fx.ripples,
        edges: [], waiting: false,
      })
      ctx.fillStyle = '#14161c'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = skin === 'minecraft' ? 'bold 14px "Pixelify Sans Variable", monospace' : '600 13px "Figtree Variable", sans-serif'
      for (const tile of visible) {
        const heightOnScreen = tile.bottom - Math.max(0, tile.top)
        if (heightOnScreen >= 17) {
          ctx.fillText(midiToName(session.notes[tile.index].midi), tile.x + tile.w / 2,
            tile.bottom - Math.min(13, heightOnScreen / 2), tile.w)
        }
      }
    })
    return () => {
      canvas.removeEventListener('pointerdown', press)
      canvas.removeEventListener('pointerup', lift)
      canvas.removeEventListener('pointercancel', lift)
      canvas.removeEventListener('lostpointercapture', lift)
      window.removeEventListener('blur', releaseAll)
      resize.disconnect()
      unsubscribe()
      stopFrame()
      releaseAll()
      backdrop.width = 0
    }
  }, [session, lanes, count])

  return (
    <canvas ref={canvasRef} aria-label="落键游戏音轨" className="mx-auto block h-full w-full touch-none select-none border-x border-line [-webkit-touch-callout:none]"
      style={{ maxWidth: Math.max(768, count * 56) }}
      onContextMenu={(event) => event.preventDefault()}
    />
  )
}
