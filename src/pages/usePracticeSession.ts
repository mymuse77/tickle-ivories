import { useEffect, useState } from 'react'
import { audio } from '@/audio/engine'
import { attachComputerKeyboard } from '@/instrument/computerKeyboard'
import { instrument } from '@/instrument/instrument'
import { keyLights } from '@/instrument/keyLights'
import { frameLoop } from '@/lib/frameLoop'
import { createAutoLights } from '@/practice/autoLights'
import {
  PracticeSession,
  type PracticeMode,
  type SessionStats,
} from '@/practice/session'
import { assignHands } from '@/songs/hands'
import type { Song } from '@/songs/types'
import { resolveHandConfig, useSettings } from '@/state/settings'

export interface PracticeUi {
  mode: PracticeMode
  playing: boolean
  waiting: boolean
  finished: boolean
  time: number
  duration: number
  rate: number
  stats: SessionStats
  elapsed: number
}

const snap = (s: PracticeSession): PracticeUi => ({
  mode: s.mode,
  playing: s.playing,
  waiting: s.waiting,
  finished: s.finished,
  time: s.time,
  duration: s.duration,
  rate: s.rate,
  stats: s.stats,
  elapsed: s.elapsed,
})

function isFormTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    !!target.closest('input, select, textarea, button, [contenteditable="true"]')
  )
}

export function usePracticeSession(song: Song) {
  const [session] = useState(() => {
    const s = new PracticeSession(song, assignHands(song, resolveHandConfig(song)), {
      now: () => audio.now(),
      playNote: (midi, dur, at, vel) => audio.playNote(midi, dur, at, vel),
      stopSound: () => audio.releaseAll(),
    })
    s.setMode(useSettings.getState().practiceMode)
    s.setRate(useSettings.getState().speed)
    return s
  })
  const [ui, setUi] = useState<PracticeUi>(() => snap(session))

  useEffect(() => {
    if (import.meta.env.DEV) {
      ;(window as unknown as { __tiSession?: PracticeSession }).__tiSession = session
    }
    const autoLights = createAutoLights(session)

    const toggle = async () => {
      await audio.init()
      if (session.playing) session.pause()
      else session.play()
    }

    const unsubscribeSession = session.on((e) => {
      if (e.type === 'seek' || e.type === 'state' || e.type === 'stats') {
        if (e.type === 'seek' || session.mode !== 'listen') autoLights.clear()
        setUi(snap(session))
      }
    })
    const interval = setInterval(() => {
      setUi((prev) => (Math.abs(prev.time - session.time) < 0.05 ? prev : snap(session)))
    }, 100)
    const unsubscribeFrame = frameLoop.subscribe(() => {
      session.update()
      autoLights.sync(session.time)
    })
    const detachKeyboard = attachComputerKeyboard()
    const unsubscribeInstrument = instrument.subscribe((e) => {
      if (e.type === 'on') {
        const r = session.noteOn(e.midi)
        if (r.result === 'hit') {
          keyLights.hold(e.midi, 'user', session.hands[r.index])
        } else if (r.result === 'wrong') {
          keyLights.hold(e.midi, 'user', 'bad')
          keyLights.flash(e.midi, 'bad')
        } else {
          keyLights.hold(e.midi, 'user', e.midi >= 60 ? 'rh' : 'lh')
        }
      } else {
        keyLights.unhold(e.midi, 'user')
      }
    })
    const onSpace = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat && !isFormTarget(e.target)) {
        e.preventDefault()
        void toggle()
      }
    }
    const onVisibility = () => {
      if (document.hidden) session.pause()
    }
    window.addEventListener('keydown', onSpace)
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      unsubscribeSession()
      clearInterval(interval)
      unsubscribeFrame()
      detachKeyboard()
      unsubscribeInstrument()
      window.removeEventListener('keydown', onSpace)
      document.removeEventListener('visibilitychange', onVisibility)
      autoLights.clear()
      keyLights.clear()
      session.dispose()
      if (import.meta.env.DEV) {
        delete (window as unknown as { __tiSession?: PracticeSession }).__tiSession
      }
    }
  }, [session])

  return { session, ui }
}
