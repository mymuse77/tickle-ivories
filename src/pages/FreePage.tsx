import { Circle, Pause, Play, Square, Volume2 } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { audio } from '@/audio/engine'
import { PianoKeyboard } from '@/components/PianoKeyboard'
import { PlayedStage } from '@/components/PlayedStage'
import { RangeBar } from '@/components/RangeBar'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Select'
import { Slider } from '@/components/ui/Slider'
import { useOctaveShift } from '@/instrument/computerKeyboard'
import { formatDuration } from '@/lib/format'
import { fitRange } from '@/lib/keyRange'
import { DEFAULT_BACKING_VOLUME, useKeyboardPrefs } from '@/state/settings'
import { midiToName } from '@/lib/pitch'
import { useLibrary } from '@/songs/library'
import { useFreePlay } from './useFreePlay'

export function FreePage() {
  const [params, setParams] = useSearchParams()
  const songId = params.get('song')
  const f = useFreePlay(songId)
  const songs = useLibrary((s) => s.songs)
  const shift = useOctaveShift((s) => s.shift)
  const audioSongs = songs.filter((s) => s.kind === 'audio')
  const midiSongs = songs.filter((s) => s.kind === 'midi')
  const selectValue = songId && songs.some((s) => s.id === songId) ? songId : ''
  const nothingPlayed = f.recent.length === 0 && f.held.length === 0
  const keyboard = useKeyboardPrefs('free')
  const range = keyboard.range ?? (matchMedia('(pointer: coarse)').matches ? fitRange(60, 72) : { low: 48, high: 84 })
  const takeBusy = f.takeStatus === 'loading' || f.takeStatus === 'saving'
  const takeNotice = f.emptyTake ? '未录到琴音' : {
    loading: '正在读取录制…',
    saving: '正在保存…',
    'read-error': '无法读取本地录制',
    'write-error': '保存失败，可在本页回放',
    ready: '',
  }[f.takeStatus]

  return (
    <div className="flex h-full flex-col">
      <div className="ti-free-controls flex min-h-12 shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-line bg-surface-1 px-4 py-1 shadow-[var(--panel-shadow),var(--chrome-highlight)]">
        <div className="flex min-w-0 items-center gap-3 max-lg:flex-wrap">
          <span className="shrink-0 font-ui text-[13px] text-muted">伴奏</span>
          <Select
            className="w-[200px]"
            value={selectValue}
            onChange={(e) => {
              const v = e.target.value
              setParams(v ? { song: v } : {}, { replace: true })
            }}
            aria-label="伴奏"
          >
            <option value="">无伴奏</option>
            {audioSongs.length > 0 && (
              <optgroup label="音频">
                {audioSongs.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label="曲目">
              {midiSongs.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </optgroup>
          </Select>
          <Button
            variant="ghost"
            size="md"
            iconOnly
            aria-label={f.ui.backingPlaying ? '暂停伴奏' : '播放伴奏'}
            disabled={!f.hasBacking}
            onClick={() => void f.toggleBacking()}
          >
            {f.ui.backingPlaying ? <Pause size={16} /> : <Play size={16} />}
          </Button>
          <span className="tnum shrink-0 font-ui text-[13px] text-muted">
            {formatDuration(f.ui.backingTime)} / {formatDuration(f.ui.backingDuration)}
          </span>
          <Slider
            className="w-[180px] shrink-0"
            min={0}
            max={Math.max(0.01, f.ui.backingDuration)}
            step={0.01}
            value={f.ui.backingTime}
            disabled={!f.hasBacking}
            onChange={(e) => f.seekBacking(Number(e.target.value))}
            aria-label="伴奏进度"
          />
          {f.ui.backingKind === 'audio' && (
            <>
              <Button variant="ghost" size="sm" iconOnly aria-label="恢复默认伴奏音量" title="恢复默认伴奏音量"
                onClick={() => f.setBackingVolume(DEFAULT_BACKING_VOLUME)}><Volume2 size={15} /></Button>
              <Slider
                className="w-[90px] shrink-0"
                min={0}
                max={1}
                step={0.01}
                value={f.volume}
                onChange={(e) => f.setBackingVolume(Number(e.target.value))}
                aria-label="伴奏音量"
              />
            </>
          )}
        </div>

        <div className="ml-auto flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
          {f.ui.recording ? (
            <>
              {f.take && <span className="text-[12px] text-muted">保存后替换上次录制</span>}
              <span className="tnum font-ui text-[13px] text-bad">
                {formatDuration(f.ui.recElapsed)}
              </span>
              <Button variant="secondary" size="sm" onClick={f.stopRecording}>
                <Square size={13} />
                停止并保存
              </Button>
            </>
          ) : (
            <>
              <span role="status" className={takeNotice ? 'text-[12px] text-muted' : 'sr-only'}>{takeNotice}</span>
              {f.takeStatus === 'write-error' && (
                <Button variant="ghost" size="sm" onClick={f.retryTakeSave}>重试保存</Button>
              )}
              {f.take && (
                <>
                  <span className="tnum whitespace-nowrap font-ui text-[13px] text-muted">
                    最近录制 · {formatDuration(f.take.duration)} · {f.take.notes.length} 个音
                  </span>
                  <Button variant="ghost" size="sm" onClick={() => void f.togglePlayback()}>
                    {f.ui.takePlaying ? <Square size={13} /> : <Play size={13} />}
                    {f.ui.takePlaying ? '停止回放' : '回放'}
                  </Button>
                </>
              )}
              <Button variant="secondary" size="sm" disabled={takeBusy} onClick={() => void f.startRecording()}>
                <Circle size={13} className="fill-bad text-bad" />
                {f.take ? '新录制' : '录制'}
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="relative min-h-0 flex-1 overflow-hidden">
        <PlayedStage
          ref={f.stageRef}
          played={f.played}
          now={audioNow}
          low={range.low}
          high={range.high}
          onRangeChange={keyboard.setRange}
          className="h-full"
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-3.5 bg-[image:var(--stage-shadow)]" />
        <div className="pointer-events-none absolute left-6 top-6">
          {nothingPlayed ? (
            <p className="max-w-xl font-ui text-[14px] leading-relaxed text-muted">
              <span className="ti-desktop-hint">用鼠标或电脑键盘弹奏（Z–M 为 C3–B3，Q–] 为 C4–G5，← → 切换八度）</span>
              <span className="ti-touch-hint">轻点或滑过琴键弹奏，在上方音轨用双指缩放或平移键域。</span>
            </p>
          ) : (
            <>
              <div className="tnum font-ui text-[48px] font-semibold leading-none tracking-wide text-text">
                {f.held.length ? (
                  [...f.held].sort((a, b) => a - b).map(midiToName).join('  ')
                ) : (
                  <span className="text-faint">—</span>
                )}
              </div>
              <div className="mt-5 font-ui text-[13px] text-muted">最近弹过</div>
              <div className="tnum mt-1.5 flex items-center gap-2.5 font-ui text-[15px] text-text">
                {f.recent.slice(-16).map((m, i, arr) => (
                  <span key={i} style={{ opacity: 0.35 + (0.65 * i) / Math.max(1, arr.length - 1) }}>
                    {midiToName(m)}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
        {shift !== 0 && (
          <div className="tnum absolute right-6 top-6 font-ui text-[13px] text-faint">
            键盘八度 {shift > 0 ? `+${shift}` : shift}
          </div>
        )}
      </div>

      <PianoKeyboard
        low={range.low}
        high={range.high}
        onRangeChange={keyboard.setRange}
        height={keyboard.height}
        className="h-[clamp(180px,38vh,340px)] w-full shrink-0"
      />
      <RangeBar view="free" range={range} onChange={keyboard.setRange} />
    </div>
  )
}

const audioNow = () => audio.now()
