import { useEffect, useMemo, useRef } from 'react'
import { keyLights } from '@/instrument/keyLights'
import { frameLoop } from '@/lib/frameLoop'
import { isBlackKey, midiToName } from '@/lib/pitch'
import { HighwayFx } from '@/practice/highwayFx'
import { ComboFx } from '@/practice/comboFx'
import { NOTE_HIT, NOTE_PENDING, type PracticeSession } from '@/practice/session'
import { arrangeTouchLanes, touchBar, touchLaneAt, touchLaneKeys, touchLineY } from '@/practice/touchBoard'
import { getSkin } from '@/skins'
import { readSkinColors } from '@/skins/colors'
import { paintTouchFlashes, paintTouchPads, TOUCH_FLASH_MS, type TouchFeedback, type TouchFlash, type TouchPad } from '@/skins/touchPainter'
import type { HighwayNote, SkinColors } from '@/skins/types'
import type { Hand } from '@/songs/hands'
import { useSettings } from '@/state/settings'

interface Tile extends HighwayNote {
  index: number
  sustain: boolean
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
    const finePointer = matchMedia('(any-pointer: fine)')
    const keyCodes = touchLaneKeys(count)
    const keyLabels = keyCodes.map((code) => code === 'Semicolon' ? ';' : code.slice(3))
    const pads: TouchPad[] = Array.from({ length: count }, () => ({}))
    const readyDistance = new Array<number>(count)
    const visible: Tile[] = []
    const flashes = new Map<number, TouchFlash>()
    let contact: { x: number; y: number } | undefined
    let usedKeys = false
    let fx = new HighwayFx()
    let comboFx = new ComboFx()
    let drewCombo = false
    let width = 0
    let height = 0
    let lineY = 0
    let lastFrame = 0
    let lastTime = NaN
    let lastSkin = ''
    let lastColors: SkinColors | undefined
    const clearEffects = () => {
      flashes.clear()
      fx = new HighwayFx()
      comboFx = new ComboFx()
      lastTime = NaN
    }
    const resize = new ResizeObserver(([entry]) => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      width = entry.contentRect.width
      height = entry.contentRect.height
      lineY = touchLineY(height)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      backdrop.width = canvas.width
      backdrop.height = Math.round(lineY * dpr)
      groundCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
      clearEffects()
      lastSkin = ''
    })
    const laneCenter = (lane: number) => (lane + 0.5) * width / count
    const mark = (lane: number, kind: TouchFeedback, x: number, y: number, hand?: Hand) => {
      flashes.set(lane, { x, y, kind, hand, at: performance.now() })
    }

    const strike = (id: number, lane: number, x: number, y: number): boolean => {
      if (!session.playing || session.mode !== 'touch' || !width || !lineY) return false
      const t = session.time
      const atPads = y >= lineY - 22
      let best: number | undefined
      let bestDistance = Infinity
      let early = false
      for (const index of session.touchTargets(t)) {
        if (lanes[index] !== lane) continue
        const note = session.notes[index]
        if (!atPads) {
          const bar = touchBar(note, t, lineY, session.touchEnd(index))
          if (bar.bottom <= 0 || y < bar.top - 8 || y > bar.bottom + 8) continue
        }
        if (session.touchTiming(index, t)) {
          const distance = Math.abs(note.time - t)
          if (distance < bestDistance) {
            best = index
            bestDistance = distance
          }
        } else if (note.time > t && (!atPads || note.time - t < 0.42 * session.rate)) {
          early = true
        }
      }
      if (best === undefined) {
        if (early || atPads) mark(lane, early ? 'tooEarly' : 'empty', x, Math.min(y, lineY))
        return false
      }
      contact = { x, y: Math.min(y, lineY) }
      const struck = session.pressTouch(id, best, t)
      contact = undefined
      return struck
    }

    const press = (event: PointerEvent) => {
      if (event.button !== 0) return
      const lane = touchLaneAt(event.offsetX, width, count)
      if (lane === undefined) return
      if (strike(event.pointerId, lane, event.offsetX, event.offsetY)) canvas.setPointerCapture(event.pointerId)
    }
    const lift = (event: PointerEvent) => session.releaseTouch(event.pointerId)
    const cancel = (event: PointerEvent) => session.releaseTouch(event.pointerId, true)
    const releaseAll = () => session.releaseTouches()
    const keyDown = (event: KeyboardEvent) => {
      const lane = keyCodes.indexOf(event.code)
      if (!session.playing || lane < 0 || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return
      const target = event.target
      if (target instanceof HTMLElement && (
        target.isContentEditable || target.closest('input:not([type="range"]), select, textarea')
      )) return
      event.preventDefault()
      usedKeys = true
      if (!event.repeat) strike(-lane - 1, lane, laneCenter(lane), lineY)
    }
    const keyUp = (event: KeyboardEvent) => {
      const lane = keyCodes.indexOf(event.code)
      if (lane >= 0) session.releaseTouch(-lane - 1)
    }

    resize.observe(canvas)
    canvas.addEventListener('pointerdown', press)
    canvas.addEventListener('pointerup', lift)
    canvas.addEventListener('pointercancel', cancel)
    canvas.addEventListener('lostpointercapture', cancel)
    window.addEventListener('keydown', keyDown, true)
    window.addEventListener('keyup', keyUp, true)
    window.addEventListener('blur', releaseAll)

    const unsubscribe = session.on((event) => {
      if (event.type === 'seek') clearEffects()
      if (event.type === 'wrong') comboFx.interrupt(performance.now())
      if (event.type === 'touchUp') lastTime = NaN
      if (event.type !== 'touchDown' && event.type !== 'touchComplete' && event.type !== 'hit' && event.type !== 'miss') return
      const lane = lanes[event.index]
      const hand = session.hands[event.index]
      const x = contact?.x ?? laneCenter(lane)
      const y = contact?.y ?? lineY
      if (event.type === 'miss') {
        comboFx.interrupt(performance.now())
        mark(lane, event.droppedHold ? 'drop' : 'miss', x, y)
      } else if (event.type === 'hit') {
        comboFx.hit({ x, y, hand }, session.stats.combo, performance.now())
      } else {
        mark(lane, event.type === 'touchComplete' ? 'complete' : event.timing, x, y, hand)
        if (!reducedMotion.matches) fx.burst(x - 22, 44, hand, y)
        keyLights.flash(session.notes[event.index].midi, hand, 120)
      }
    })

    const appendBar = (index: number, t: number, endAt: number | null, active = false) => {
      const note = session.notes[index]
      const black = isBlackKey(note.midi)
      const laneW = width / count
      const w = Math.min(black ? 90 : 116, laneW * 0.76)
      const bounds = touchBar(note, t, lineY, endAt, active)
      if (bounds.bottom <= 0) return
      visible.push({
        index, x: laneCenter(lanes[index]) - w / 2, w, ...bounds, sustain: endAt !== null,
        hand: session.hands[index], black, active, state: active ? NOTE_HIT : NOTE_PENDING,
      })
    }
    const stopFrame = frameLoop.subscribe((now) => {
      if (!width || !lineY) return
      const hadFx = fx.active
      if (hadFx) fx.step(Math.min(0.1, (now - lastFrame) / 1000))
      lastFrame = now
      const hadFlashes = flashes.size > 0
      for (const [lane, flash] of flashes) if (now - flash.at >= TOUCH_FLASH_MS) flashes.delete(lane)
      const t = session.time
      const skin = useSettings.getState().skin
      const colors = readSkinColors()
      const redrawGround = skin !== lastSkin || colors !== lastColors
      const reduced = reducedMotion.matches
      const combo = comboFx.frame(now, reduced)
      if (!session.playing && !hadFx && !hadFlashes && !combo && !drewCombo && t === lastTime && !redrawGround) return
      drewCombo = !!combo
      lastTime = t
      const painter = getSkin(skin)
      if (redrawGround) {
        painter.paintGround({ ctx: groundCtx, width, height: lineY, laneCount: count, colors })
        lastSkin = skin
        lastColors = colors
      }
      visible.length = 0
      readyDistance.fill(Infinity)
      const showKeys = finePointer.matches || usedKeys
      for (let lane = 0; lane < pads.length; lane++) {
        const pad = pads[lane]
        pad.key = showKeys ? keyLabels[lane] : undefined
        pad.ready = pad.held = undefined
      }
      for (const index of session.touchTargets(t)) {
        appendBar(index, t, session.touchEnd(index))
        const lane = lanes[index]
        const distance = Math.abs(session.notes[index].time - t)
        if (session.playing && distance < readyDistance[lane] && session.touchTiming(index, t)) {
          pads[lane].ready = session.hands[index]
          readyDistance[lane] = distance
        }
      }
      for (const { index, endAt } of session.heldTouches) {
        if (endAt !== null && session.states[index] !== NOTE_HIT) {
          appendBar(index, t, Math.min(endAt, session.loop?.b ?? Infinity), true)
        }
        pads[lanes[index]].held = session.hands[index]
      }
      painter.paintHighway({
        ctx, width, height: lineY, backdrop, laneCount: count, nowMs: reduced ? 0 : now,
        colors, combo, notes: visible, columns: reduced ? [] : fx.columns,
        sparks: reduced ? [] : fx.sparks, ripples: reduced ? [] : fx.ripples,
        edges: [], waiting: false,
      })
      const paint = { ctx, width, height, lineY, colors, skin }
      paintTouchPads(paint, pads)
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = skin === 'minecraft' ? 'bold 14px "Pixelify Sans Variable", monospace' : '600 13px "Figtree Variable", sans-serif'
      for (const tile of visible) {
        const top = Math.max(0, tile.top)
        const heightOnScreen = tile.bottom - top
        const middle = tile.x + tile.w / 2
        if (tile.sustain && heightOnScreen > 26) {
          ctx.fillStyle = colors.bg
          ctx.globalAlpha = 0.26
          ctx.fillRect(middle - 1, top, 2, heightOnScreen - 21)
          ctx.globalAlpha = 1
          if (tile.top >= 1) {
            ctx.fillStyle = colors.text
            ctx.fillRect(middle - tile.w * 0.24, tile.top + 2, tile.w * 0.48, 2)
          }
        }
        if (heightOnScreen >= 16 && tile.w >= 18) {
          ctx.fillStyle = '#14161c'
          ctx.fillText(midiToName(session.notes[tile.index].midi), middle, tile.bottom - 10, tile.w - 2)
        }
      }
      paintTouchFlashes(paint, flashes.values(), now, reduced)
    })
    return () => {
      canvas.removeEventListener('pointerdown', press)
      canvas.removeEventListener('pointerup', lift)
      canvas.removeEventListener('pointercancel', cancel)
      canvas.removeEventListener('lostpointercapture', cancel)
      window.removeEventListener('keydown', keyDown, true)
      window.removeEventListener('keyup', keyUp, true)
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
