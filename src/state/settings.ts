import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { PracticeMode } from '@/practice/session'
import { defaultHandConfig, type HandConfig } from '@/songs/hands'
import type { Song } from '@/songs/types'
import type { SkinId } from '@/skins/types'

interface Settings {
  skin: SkinId
  showKeyHints: boolean
  volume: number
  practiceMode: PracticeMode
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
      skin: 'classic',
      showKeyHints: true,
      volume: 0.8,
      practiceMode: 'wait',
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
