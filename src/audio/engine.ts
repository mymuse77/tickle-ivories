import * as Tone from 'tone'
import { create } from 'zustand'
import { midiToFreq } from '@/lib/pitch'

export type AudioVoice = 'off' | 'synth' | 'loading' | 'sampler'

const useVoiceStore = create<{ voice: AudioVoice }>(() => ({ voice: 'off' }))
export const useAudioVoice: () => AudioVoice = () => useVoiceStore((s) => s.voice)
const setVoice = (voice: AudioVoice) => useVoiceStore.setState({ voice })

// Salamander Grand: every minor third A0..C8 (30 files, 's' = sharp in names)
// .sample instead of .mp3: download managers (e.g. IDM) hijack requests to media extensions and return an empty 204
const SAMPLE_URLS: Record<string, string> = { A0: 'A0.sample', C8: 'C8.sample' }
for (let o = 1; o <= 7; o++) {
  SAMPLE_URLS[`C${o}`] = `C${o}.sample`
  SAMPLE_URLS[`D#${o}`] = `Ds${o}.sample`
  SAMPLE_URLS[`F#${o}`] = `Fs${o}.sample`
  SAMPLE_URLS[`A${o}`] = `A${o}.sample`
}

const SAMPLE_TIMEOUT_MS = 12_000

let ctx: Tone.Context | null = null
let master: Tone.Gain | null = null
let synth: Tone.PolySynth<Tone.Synth> | null = null
let sampler: Tone.Sampler | null = null
let samplerActive = false
let initPromise: Promise<void> | null = null
let volume = 0.8
const held = new Map<number, { velocity: number; owners: Set<string> }>()
let lastCtx = 0
let perfAtLast = 0
let lastOut = 0

function triggerAttack(midi: number, velocity: number): void {
  const f = midiToFreq(midi)
  if (samplerActive && sampler) sampler.triggerAttack(f, Tone.now(), velocity)
  else synth?.triggerAttack(f, Tone.now(), velocity)
}

function triggerRelease(midi: number): void {
  const f = midiToFreq(midi)
  synth?.triggerRelease(f)
  sampler?.triggerRelease(f)
}

function loadSampler(): void {
  if (!master) return
  let settled = false
  let s: Tone.Sampler
  const fail = () => {
    if (settled) return
    settled = true
    clearTimeout(timer)
    s.dispose()
    setVoice('synth')
  }
  const timer = setTimeout(fail, SAMPLE_TIMEOUT_MS)
  try {
    s = new Tone.Sampler({
      urls: SAMPLE_URLS,
      baseUrl: `${import.meta.env.BASE_URL}samples/salamander/`,
      onload: () => {
        if (settled) return s.dispose()
        settled = true
        clearTimeout(timer)
        sampler = s
        samplerActive = true
        // New strikes use the samples. A key already ringing on the synth keeps its attack.
        setVoice('sampler')
      },
      onerror: fail,
    }).connect(master)
  } catch {
    fail()
  }
}

export const audio = {
  init(): Promise<void> {
    if (initPromise) return initPromise
    initPromise = (async () => {
      ctx = new Tone.Context({ latencyHint: 'interactive', lookAhead: 0 })
      Tone.setContext(ctx)
      await Tone.start()
      master = new Tone.Gain(volume).toDestination()
      try {
        const reverb = new Tone.Reverb({ decay: 1.8, wet: 1 })
        const reverbGain = new Tone.Gain(0.16).toDestination()
        master.connect(reverb)
        reverb.connect(reverbGain)
        void reverb.ready.catch(() => reverb.dispose())
      } catch {
        // dry path is unaffected if the reverb fails to build
      }
      synth = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'triangle' },
        envelope: { attack: 0.005, decay: 0.35, sustain: 0.2, release: 0.9 },
      })
      synth.maxPolyphony = 32
      synth.connect(master)
      setVoice('loading')
      for (const [midi, key] of held) synth.triggerAttack(midiToFreq(midi), Tone.now(), key.velocity)
      loadSampler()
    })()
    return initPromise
  },

  get ready(): boolean {
    return initPromise !== null
  },

  // Smooth and monotonic: AudioContext.currentTime advances in coarse steps
  // on some devices, so extrapolate from performance.now() between updates.
  now(): number {
    if (!ctx) return 0
    const c = ctx.currentTime
    const p = performance.now() / 1000
    if (c !== lastCtx) {
      lastCtx = c
      perfAtLast = p
    }
    return (lastOut = Math.max(lastOut, c + Math.min(p - perfAtLast, 0.05)))
  },

  resume(): void {
    if (ctx && ctx.rawContext.state !== 'running') void ctx.resume()
  },

  noteOn(midi: number, velocity: number, owner: string): void {
    let key = held.get(midi)
    if (key) {
      // A piano has one string group per pitch. Re-strike it, then damp it on the last lift.
      triggerRelease(midi)
      key.velocity = velocity
    } else {
      key = { velocity, owners: new Set() }
      held.set(midi, key)
    }
    key.owners.add(owner)
    if (synth || sampler) triggerAttack(midi, velocity)
  },

  noteOff(midi: number, owner: string): void {
    const key = held.get(midi)
    if (!key?.owners.delete(owner) || key.owners.size) return
    held.delete(midi)
    triggerRelease(midi)
  },

  playNote(midi: number, durationSec: number, time: number, velocity = 0.8): void {
    const f = midiToFreq(midi)
    if (samplerActive && sampler) sampler.triggerAttackRelease(f, durationSec, time, velocity)
    else synth?.triggerAttackRelease(f, durationSec, time, velocity)
  },

  releaseAll(): void {
    held.clear()
    synth?.releaseAll()
    sampler?.releaseAll()
  },

  setVolume(v: number): void {
    volume = Math.min(1, Math.max(0, v))
    if (master) master.gain.value = volume
  },
}
