import { Minus, Plus, SlidersHorizontal } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { midiToName } from '@/lib/pitch'
import type { PracticeSession } from '@/practice/session'
import { assignHands, defaultHandConfig, type HandConfig } from '@/songs/hands'
import type { Song } from '@/songs/types'
import { resolveHandConfig, useSettings } from '@/state/settings'
import { skins, type SkinId } from '@/skins'
import { Button } from './ui/Button'
import { Segmented } from './ui/Segmented'
import { Select } from './ui/Select'

const SPLIT_MIN = 22
const SPLIT_MAX = 108

export function PracticeSettings({ song, session, onReset }: { song: Song; session: PracticeSession; onReset(): void }) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const savedCfg = useSettings((s) => s.handConfig[song.id])
  const setHandConfig = useSettings((s) => s.setHandConfig)
  const showKeyHints = useSettings((s) => s.showKeyHints)
  const setShowKeyHints = useSettings((s) => s.setShowKeyHints)
  const skin = useSettings((s) => s.skin)
  const setSkin = useSettings((s) => s.setSkin)
  const cfg = useMemo(() => resolveHandConfig(song), [song, savedCfg])
  const trackModeAvailable = song.tracks.length >= 2
  const trackDefaults = useMemo(() => {
    const d = defaultHandConfig(song)
    return d.mode === 'track' ? d : { mode: 'track' as const, rhTrack: 0, lhTrack: 1 }
  }, [song])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const apply = (next: HandConfig) => {
    setHandConfig(song.id, next)
    session.setHands(assignHands(song, next))
  }
  const rhTrack = cfg.mode === 'track' ? cfg.rhTrack : trackDefaults.rhTrack
  const lhTrack = cfg.mode === 'track' ? cfg.lhTrack : trackDefaults.lhTrack
  const split = cfg.mode === 'pitch' ? cfg.split : 60
  const setSplit = (v: number) =>
    apply({ mode: 'pitch', split: Math.min(SPLIT_MAX, Math.max(SPLIT_MIN, v)) })

  const trackOption = (i: number) => {
    const t = song.tracks[i]
    return `${i + 1} · ${t.name}（${t.noteCount} 个音符）`
  }

  return (
    <div ref={wrapRef} className="relative">
      <Button
        variant="ghost"
        size="md"
        iconOnly
        aria-label="练习设置"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <SlidersHorizontal size={17} />
      </Button>
      {open && (
        <div className="absolute right-0 top-full z-30 mt-1.5 max-h-[75dvh] w-[min(300px,94vw)] overflow-y-auto rounded-panel border border-line bg-surface-1 p-4 shadow-[0_16px_40px_rgb(0_0_0_/_0.45)]">
          <div className="font-ui text-[12px] font-semibold text-muted">分手方式</div>
          <div className="mt-2">
            <Segmented
              size="sm"
              aria-label="分手方式"
              value={cfg.mode}
              onChange={(mode) =>
                apply(
                  mode === 'track'
                    ? { mode: 'track', rhTrack, lhTrack }
                    : { mode: 'pitch', split },
                )
              }
              options={[
                { value: 'track', label: '按轨道', disabled: !trackModeAvailable },
                { value: 'pitch', label: '按音高' },
              ]}
            />
          </div>
          {!trackModeAvailable && (
            <p className="mt-2 font-ui text-[12px] text-muted">这首曲子只有一个轨道</p>
          )}

          {cfg.mode === 'track' ? (
            <div className="mt-4 space-y-3">
              <label className="block font-ui text-[12px] text-muted">
                右手
                <Select
                  className="mt-1 block"
                  value={rhTrack}
                  onChange={(e) =>
                    apply({ mode: 'track', rhTrack: Number(e.target.value), lhTrack })
                  }
                >
                  {song.tracks.map((_, i) => (
                    <option key={i} value={i}>
                      {trackOption(i)}
                    </option>
                  ))}
                </Select>
              </label>
              <label className="block font-ui text-[12px] text-muted">
                左手
                <Select
                  className="mt-1 block"
                  value={lhTrack}
                  onChange={(e) =>
                    apply({ mode: 'track', rhTrack, lhTrack: Number(e.target.value) })
                  }
                >
                  {song.tracks.map((_, i) => (
                    <option key={i} value={i}>
                      {trackOption(i)}
                    </option>
                  ))}
                </Select>
              </label>
            </div>
          ) : (
            <div className="mt-4">
              <div className="font-ui text-[12px] text-muted">分手点</div>
              <div className="mt-1.5 flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  iconOnly
                  aria-label="降低分手点"
                  onClick={() => setSplit(split - 1)}
                >
                  <Minus size={14} />
                </Button>
                <span className="tnum w-10 text-center font-ui text-[14px] text-text">
                  {midiToName(split)}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  iconOnly
                  aria-label="升高分手点"
                  onClick={() => setSplit(split + 1)}
                >
                  <Plus size={14} />
                </Button>
              </div>
              <p className="mt-2 font-ui text-[12px] text-muted">这个音及更高的音归右手</p>
            </div>
          )}

          <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
            <span className="font-ui text-[13px] text-text">皮肤</span>
            <Segmented<SkinId>
              size="sm"
              aria-label="皮肤"
              value={skin}
              onChange={setSkin}
              options={(Object.keys(skins) as SkinId[]).map((id) => ({
                value: id,
                label: skins[id].name,
              }))}
            />
          </div>

          <label className="mt-4 flex cursor-pointer items-center gap-2 border-t border-line pt-4 font-ui text-[13px] text-text">
            <input
              type="checkbox"
              checked={showKeyHints}
              onChange={(e) => setShowKeyHints(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            在琴键上显示电脑键位
          </label>
          <Button variant="secondary" className="mt-4" onClick={() => {
            onReset()
            session.setHands(assignHands(song, defaultHandConfig(song)))
            setOpen(false)
          }}>重置练习设置</Button>
        </div>
      )}
    </div>
  )
}
