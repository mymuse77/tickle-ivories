import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { useCallback } from 'react'
import type { KeyRange } from '@/lib/keyRange'
import type { PracticeMode } from '@/practice/session'
import { defaultHandConfig, type HandConfig } from '@/songs/hands'
import type { Song } from '@/songs/types'
import type { SkinId } from '@/skins/types'

export type KeyboardView = 'free' | 'practice'
interface KeyboardPrefs {
  range: KeyRange | null
  height: number | null // percentage of viewport height
}
const automaticKeyboard: KeyboardPrefs = { range: null, height: null }
export const DEFAULT_BACKING_VOLUME = 0.7
const practiceDefaults = { skin: 'classic', showKeyHints: true, practiceMode: 'wait', speed: 1 } as const

interface Settings {
  skin: SkinId
  showKeyHints: boolean
  volume: number
  practiceMode: PracticeMode
  speed: number
  backingVolume: number
  setBackingVolume(volume: number): void
  keyboards: Record<KeyboardView, KeyboardPrefs>
  setKeyboard(view: KeyboardView, prefs: Partial<KeyboardPrefs>): void
  setSpeed(speed: number): void
  resetPractice(songId: string): void
  defaultSongId: string | null
  handConfig: Record<string, HandConfig>
  setSkin(skin: SkinId): void
  setShowKeyHints(showKeyHints: boolean): void
  setVolume(volume: number): void
  setPracticeMode(mode: PracticeMode): void
  setDefaultSong(id: string | null): void
  setHandConfig(songId: string, cfg: HandConfig): void
  clearSong(songId: string): void
}

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      ...practiceDefaults,
      volume: 0.8,
      backingVolume: DEFAULT_BACKING_VOLUME,
      setBackingVolume: (backingVolume) => set({ backingVolume }),
      keyboards: { free: automaticKeyboard, practice: automaticKeyboard },
      setKeyboard: (view, prefs) => set((s) => ({
        keyboards: { ...s.keyboards, [view]: { ...s.keyboards[view], ...prefs } },
      })),
      setSpeed: (speed) => set({ speed }),
      resetPractice: (songId) => set((s) => {
        const handConfig = { ...s.handConfig }
        delete handConfig[songId]
        return { ...practiceDefaults, handConfig, keyboards: { ...s.keyboards, practice: automaticKeyboard } }
      }),
      defaultSongId: null,
      handConfig: {},
      setSkin: (skin) => set({ skin }),
      setShowKeyHints: (showKeyHints) => set({ showKeyHints }),
      setVolume: (volume) => set({ volume: Math.min(1, Math.max(0, volume)) }),
      setPracticeMode: (practiceMode) => set({ practiceMode }),
      setDefaultSong: (defaultSongId) => set({ defaultSongId }),
      setHandConfig: (songId, cfg) =>
        set((s) => ({ handConfig: { ...s.handConfig, [songId]: cfg } })),
      clearSong: (songId) =>
        set((s) => {
          const handConfig = { ...s.handConfig }
          delete handConfig[songId]
          return {
            handConfig,
            defaultSongId: s.defaultSongId === songId ? null : s.defaultSongId,
          }
        }),
    }),
    { name: 'tickle-ivories:settings' },
  ),
)

export function useKeyboardPrefs(view: KeyboardView) {
  const prefs = useSettings((s) => s.keyboards[view])
  const setRange = useCallback((range: KeyRange) => {
    useSettings.getState().setKeyboard(view, { range })
  }, [view])
  return { ...prefs, setRange }
}

export function resolveHandConfig(song: Song): HandConfig {
  const cfg = useSettings.getState().handConfig[song.id]
  if (cfg) {
    if (
      cfg.mode === 'pitch' ||
      (cfg.rhTrack >= 0 && cfg.rhTrack < song.tracks.length &&
        cfg.lhTrack >= 0 && cfg.lhTrack < song.tracks.length)
    ) {
      return cfg
    }
  }
  return defaultHandConfig(song)
}
