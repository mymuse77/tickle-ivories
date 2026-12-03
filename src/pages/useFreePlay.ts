import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { audio } from '@/audio/engine'
import { attachComputerKeyboard } from '@/instrument/computerKeyboard'
import { instrument } from '@/instrument/instrument'
import { keyLights } from '@/instrument/keyLights'
import type { PlayedStageHandle } from '@/components/PlayedStage'
import { createBacking, type Backing } from '@/free/backing'
import { PlayedNotes } from '@/free/playedNotes'
import { Recorder, TakePlayer, type Take } from '@/free/recorder'
import { loadLatestTake, saveLatestTake } from '@/free/takeStorage'
import { frameLoop } from '@/lib/frameLoop'
import { useLibrary } from '@/songs/library'
import type { Hand } from '@/songs/hands'
import { useSettings } from '@/state/settings'

export interface FreeUi {
  backingKind: 'audio' | 'midi' | null
  backingTime: number
  backingDuration: number
  backingPlaying: boolean
  recording: boolean
  recElapsed: number
  takePlaying: boolean
}

type TakeStorageStatus = 'loading' | 'ready' | 'saving' | 'read-error' | 'write-error'

const PLAYER_DEPS = {
  now: () => audio.now(),
  playNote: (midi: number, dur: number, at: number, vel: number) =>
    audio.playNote(midi, dur, at, vel),
  stopSound: () => audio.releaseAll(),
}

const handOf = (midi: number): Hand => (midi >= 60 ? 'rh' : 'lh')

export function useFreePlay(songId: string | null) {
  const songs = useLibrary((s) => s.songs)
  const song = songs.find((s) => s.id === songId)
  const played = useMemo(() => new PlayedNotes(), [])
  const recorder = useMemo(() => new Recorder(), [])
  const stageRef = useRef<PlayedStageHandle>(null)
  const backingRef = useRef<Backing | null>(null)
  const playerRef = useRef<TakePlayer | null>(null)
  const takeRef = useRef<Take | null>(null)
  const litPlayback = useRef(new Set<number>())
  const recStartAt = useRef(0)

  const [ui, setUi] = useState<FreeUi>({
    backingKind: null,
    backingTime: 0,
    backingDuration: 0,
    backingPlaying: false,
    recording: false,
    recElapsed: 0,
    takePlaying: false,
  })
  const volume = useSettings((s) => s.backingVolume)
  const [held, setHeld] = useState<number[]>([])
  const [recent, setRecent] = useState<number[]>([])
  const [take, setTake] = useState<Take | null>(null)
  const [takeStatus, setTakeStatus] = useState<TakeStorageStatus>('loading')
  const [emptyTake, setEmptyTake] = useState(false)

  const installTake = useCallback((next: Take) => {
    const previous = takeRef.current
    if (previous) {
      for (const i of litPlayback.current) {
        const { midi } = previous.notes[i]
        keyLights.unhold(midi, `playback:${i}`)
        played.noteOff(midi, audio.now())
      }
      litPlayback.current.clear()
    }
    takeRef.current = next
    playerRef.current = new TakePlayer(next, PLAYER_DEPS)
    setTake(next)
  }, [played])

  useEffect(() => {
    let active = true
    void loadLatestTake().then((saved) => {
      if (!active) return
      if (saved) installTake(saved)
      setTakeStatus('ready')
    }, () => {
      if (active) setTakeStatus('read-error')
    })
    return () => { active = false }
  }, [installTake])

  const persistTake = (next: Take) => {
    setTakeStatus('saving')
    void saveLatestTake(next).then(() => setTakeStatus('ready'), () => setTakeStatus('write-error'))
  }

  const snapUi = (over: Partial<FreeUi> = {}): FreeUi => {
    const b = backingRef.current
    const rec = recorder.recording
    return {
      backingKind: b?.kind ?? null,
      backingTime: b?.time ?? 0,
      backingDuration: b?.duration ?? 0,
      backingPlaying: b?.playing ?? false,
      recording: rec,
      recElapsed: rec ? Math.max(0, audio.now() - recStartAt.current) : 0,
      takePlaying: playerRef.current?.playing ?? false,
      ...over,
    }
  }

  useEffect(() => {
    const b = song ? createBacking(song) : null
    backingRef.current = b
    if (b?.kind === 'audio') b.setVolume(volume)
    setUi(snapUi())
    return () => {
      backingRef.current = null
      b?.dispose()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [song])

  useEffect(() => {
    const unsubscribeInstrument = instrument.subscribe((e) => {
      const hand = handOf(e.midi)
      const now = audio.now()
      if (e.type === 'on') {
        keyLights.hold(e.midi, 'user', hand)
        played.noteOn(e.midi, hand, now)
        recorder.noteOn(e.midi, e.velocity, now)
        stageRef.current?.burst(e.midi, hand)
        setHeld((h) => (h.includes(e.midi) ? h : [...h, e.midi]))
        setRecent((r) => [...r.slice(-15), e.midi])
      } else {
        keyLights.unhold(e.midi, 'user')
        played.noteOff(e.midi, now)
        recorder.noteOff(e.midi, now)
        setHeld((h) => h.filter((m) => m !== e.midi))
      }
    })

    const syncPlayback = () => {
      const player = playerRef.current
      const tk = takeRef.current
      const active = new Set<number>()
      if (player?.playing && tk) {
        const t = player.time
        for (let i = 0; i < tk.notes.length; i++) {
          const n = tk.notes[i]
          if (n.start <= t && t < n.start + n.duration) active.add(i)
        }
      }
      for (const i of active) {
        if (!litPlayback.current.has(i) && tk) {
          const n = tk.notes[i]
          keyLights.hold(n.midi, `playback:${i}`, handOf(n.midi))
          played.noteOn(n.midi, handOf(n.midi), audio.now())
          stageRef.current?.burst(n.midi, handOf(n.midi))
        }
      }
      for (const i of litPlayback.current) {
        if (!active.has(i) && tk) {
          const n = tk.notes[i]
          keyLights.unhold(n.midi, `playback:${i}`)
          played.noteOff(n.midi, audio.now())
        }
      }
      litPlayback.current = active
    }

    const unsubscribeFrame = frameLoop.subscribe(() => {
      backingRef.current?.update()
      playerRef.current?.update()
      syncPlayback()
    })
    const interval = setInterval(() => setUi(snapUi()), 100)
    const detach = attachComputerKeyboard()

    return () => {
      unsubscribeInstrument()
      unsubscribeFrame()
      clearInterval(interval)
      detach()
      const tk = takeRef.current
      if (tk) {
        for (const i of litPlayback.current) keyLights.unhold(tk.notes[i].midi, `playback:${i}`)
      }
      litPlayback.current.clear()
      keyLights.clear()
      audio.releaseAll()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const toggleBacking = async () => {
    const b = backingRef.current
    if (!b) return
    await audio.init()
    if (b.playing) b.pause()
    else b.play()
    setUi(snapUi())
  }

  const startRecording = async () => {
    await audio.init()
    if (recorder.recording) return
    setEmptyTake(false)
    playerRef.current?.stop()
    recStartAt.current = audio.now()
    recorder.start(recStartAt.current)
    setUi(snapUi())
  }

  const stopRecording = () => {
    if (!recorder.recording) return
    const next = recorder.stop(audio.now())
    if (next.notes.length) {
      installTake(next)
      persistTake(next)
    } else {
      setEmptyTake(true)
    }
    setUi(snapUi())
  }

  const togglePlayback = async () => {
    const player = playerRef.current
    if (!player) return
    await audio.init()
    if (player.playing) player.stop()
    else player.play()
    setUi(snapUi())
  }

  return {
    ui,
    played,
    stageRef,
    held,
    recent,
    take,
    takeStatus,
    emptyTake,
    retryTakeSave: () => { if (take) persistTake(take) },
    volume,
    hasBacking: !!song,
    toggleBacking,
    seekBacking: (t: number) => {
      backingRef.current?.seek(t)
      setUi(snapUi())
    },
    setBackingVolume: (v: number) => {
      useSettings.getState().setBackingVolume(v)
      backingRef.current?.setVolume(v)
    },
    startRecording,
    stopRecording,
    togglePlayback,
  }
}
