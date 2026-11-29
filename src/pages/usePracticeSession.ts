import { useEffect, useRef, useState } from 'react'
import { audio } from '@/audio/engine'
import { attachComputerKeyboard } from '@/instrument/computerKeyboard'
import { instrument } from '@/instrument/instrument'
import { keyLights } from '@/instrument/keyLights'
import { frameLoop } from '@/lib/frameLoop'
import {
  PracticeSession,
  type PracticeMode,
  type SessionStats,
} from '@/practice/session'
import { assignHands, defaultHandConfig } from '@/songs/hands'
import type { Song } from '@/songs/types'
import { useSettings } from '@/state/settings'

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
    const s = new PracticeSession(song, assignHands(song, defaultHandConfig(song)), {
      now: () => audio.now(),
      playNote: (midi, dur, at, vel) => audio.playNote(midi, dur, at, vel),
      stopSound: () => audio.releaseAll(),
    })
    s.setMode(useSettings.getState().practiceMode)
    return s
  })
  const [ui, setUi] = useState<PracticeUi>(() => snap(session))
  const litRef = useRef(new Set<number>())

  useEffect(() => {
    const notes = session.notes
    const maxDur = Math.max(0, ...notes.map((n) => n.duration))

    const clearLit = () => {
      for (const i of litRef.current) keyLights.unhold(notes[i].midi, `auto:${i}`)
      litRef.current.clear()
    }

    const syncLights = (t: number) => {
      const next = new Set<number>()
      if (session.mode === 'listen' && session.playing) {
        let hi = notes.length
        let lo = 0
        while (lo < hi) {
          const mid = (lo + hi) >> 1
          if (notes[mid].time <= t) lo = mid + 1
          else hi = mid
        }
        for (let i = lo - 1; i >= 0 && notes[i].time + maxDur > t; i--) {
          if (notes[i].time + notes[i].duration > t) next.add(i)
        }
      }
      for (const i of next) {
        if (!litRef.current.has(i)) keyLights.hold(notes[i].midi, `auto:${i}`, session.hands[i])
      }
      for (const i of litRef.current) {
        if (!next.has(i)) keyLights.unhold(notes[i].midi, `auto:${i}`)
      }
      litRef.current = next
    }

    const toggle = async () => {
      await audio.init()
      if (session.playing) session.pause()
      else session.play()
    }

    const unsubscribeSession = session.on((e) => {
      if (e.type === 'seek' || e.type === 'state' || e.type === 'stats') {
        if (e.type === 'seek' || session.mode !== 'listen') clearLit()
        setUi(snap(session))
      }
    })
    const interval = setInterval(() => {
      setUi((prev) => (Math.abs(prev.time - session.time) < 0.05 ? prev : snap(session)))
    }, 100)
    const unsubscribeFrame = frameLoop.subscribe(() => {
      session.update()
      syncLights(session.time)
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
      clearLit()
      keyLights.clear()
      session.dispose()
    }
  }, [session])

  return { session, ui }
}
