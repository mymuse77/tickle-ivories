import { ArrowLeft, Check, Minus, Pause, Play, RotateCcw, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { audio } from '@/audio/engine'
import { MidiStatus } from '@/components/MidiStatus'
import { NoteHighway } from '@/components/NoteHighway'
import { PracticeSettings } from '@/components/PracticeSettings'
import { PianoKeyboard } from '@/components/PianoKeyboard'
import { ResultPanel } from '@/components/ResultPanel'
import { Button } from '@/components/ui/Button'
import { Segmented } from '@/components/ui/Segmented'
import { Slider } from '@/components/ui/Slider'
import { formatDuration } from '@/lib/format'
import { LEAD_IN, type PracticeMode } from '@/practice/session'
import { useLibrary } from '@/songs/library'
import type { Song } from '@/songs/types'
import { useSettings } from '@/state/settings'
import { usePracticeSession } from './usePracticeSession'

export function PracticePage() {
  const { songId = '' } = useParams()
  const loaded = useLibrary((s) => s.loaded)
  const song = useLibrary((s) => s.songs.find((x) => x.id === songId))
  const navigate = useNavigate()

  if (loaded && !song) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-4">
        <p className="font-ui text-[14px] text-muted">找不到这首曲子</p>
        <Button variant="secondary" onClick={() => navigate('/')}>
          返回曲库
        </Button>
      </div>
    )
  }
  if (!song) return <div className="h-dvh" />
  return <PracticeView key={song.id} song={song} goBack={() => navigate('/')} />
}

function dataState(ui: { playing: boolean; waiting: boolean; finished: boolean; time: number }): string {
  if (ui.finished) return 'finished'
  if (ui.waiting) return 'waiting'
  if (ui.playing) return 'playing'
  return ui.time > -LEAD_IN ? 'paused' : 'idle'
}

function PracticeView({ song, goBack }: { song: Song; goBack: () => void }) {
  const { session, ui } = usePracticeSession(song)
  const setPracticeMode = useSettings((s) => s.setPracticeMode)
  const [dismissed, setDismissed] = useState(false)
  const wasFinished = useRef(false)

  useEffect(() => {
    if (ui.finished && !wasFinished.current) setDismissed(false)
    wasFinished.current = ui.finished
  }, [ui.finished])

  useEffect(() => {
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDismissed(true)
    }
    window.addEventListener('keydown', onEscape)
    return () => window.removeEventListener('keydown', onEscape)
  }, [])

  const toggle = async () => {
    await audio.init()
    if (session.playing) session.pause()
    else session.play()
  }

  const meta = `${song.source === 'builtin' ? '内置' : '上传'}${song.bpm ? ` · ${song.bpm} BPM` : ''} · ${song.notes.length} 个音符`
  const showResults = ui.finished && ui.mode !== 'listen' && !dismissed

  return (
    <div className="flex h-dvh flex-col overflow-hidden" data-state={dataState(ui)}>
      <header className="flex h-[52px] shrink-0 items-center gap-4 border-b border-line bg-surface-1 px-3">
        <Button variant="ghost" size="md" iconOnly aria-label="返回曲库" onClick={goBack}>
          <ArrowLeft size={18} />
        </Button>
        <div className="flex min-w-0 items-baseline gap-3">
          <h1 className="truncate font-ui text-[15px] font-semibold text-text">{song.title}</h1>
          <span className="tnum hidden shrink-0 font-ui text-[12px] text-muted sm:inline">{meta}</span>
        </div>
        <div className="mx-auto">
          <Segmented<PracticeMode>
            aria-label="练习模式"
            value={ui.mode}
            onChange={(m) => {
              session.setMode(m)
              setPracticeMode(m)
            }}
            options={[
              { value: 'wait', label: '等待' },
              { value: 'follow', label: '跟随' },
              { value: 'listen', label: '聆听' },
            ]}
          />
        </div>
        {ui.mode !== 'listen' ? (
          <div className="flex w-[240px] shrink-0 items-center justify-end gap-4 font-ui text-[13px]">
            <span className="flex items-center gap-1" title="正确" aria-label="正确">
              <Check size={14} className="text-ok" />
              <span className="tnum text-text">{ui.stats.correct}</span>
            </span>
            <span className="flex items-center gap-1" title="错误" aria-label="错误">
              <X size={14} className="text-bad" />
              <span className="tnum text-text">{ui.stats.wrong}</span>
            </span>
            {ui.mode === 'follow' && (
              <span className="flex items-center gap-1" title="漏弹" aria-label="漏弹">
                <Minus size={14} className="text-muted" />
                <span className="tnum text-text">{ui.stats.missed}</span>
              </span>
            )}
            <span title="准确率">
              <span className="text-muted">准确率 </span>
              <span className="tnum text-text">{Math.round(ui.stats.accuracy * 100)}%</span>
            </span>
            <span title="连击">
              <span className="text-muted">连击 </span>
              <span className="tnum text-text">{ui.stats.combo}</span>
            </span>
          </div>
        ) : (
          <div className="w-[240px] shrink-0" />
        )}
        <MidiStatus compact />
        <PracticeSettings song={song} session={session} />
      </header>

      <div className="flex h-[44px] shrink-0 items-center gap-3 border-b border-line bg-surface-1 px-3">
        <Button
          variant="primary"
          size="sm"
          iconOnly
          aria-label={ui.playing ? '暂停' : '播放'}
          onClick={() => void toggle()}
        >
          {ui.playing ? <Pause size={15} /> : <Play size={15} />}
        </Button>
        <Button variant="ghost" size="sm" iconOnly aria-label="从头开始" onClick={() => session.restart()}>
          <RotateCcw size={15} />
        </Button>
        <span className="tnum w-[104px] shrink-0 text-center font-ui text-[13px] text-muted">
          {formatDuration(ui.time)} / {formatDuration(ui.duration)}
        </span>
        {ui.waiting && <span className="shrink-0 font-ui text-[12px] text-muted">等待弹对…</span>}
        <Slider
          className="flex-1"
          min={0}
          max={ui.duration}
          step={0.01}
          value={Math.max(0, ui.time)}
          onChange={(e) => session.seek(Number(e.target.value))}
          aria-label="进度"
        />
      </div>

      <div className="relative min-h-0 flex-1">
        <NoteHighway session={session} low={21} high={108} className="h-full" />
        {showResults && (
          <ResultPanel
            song={song}
            stats={ui.stats}
            elapsed={ui.elapsed}
            trouble={session.trouble()}
            showMissed={ui.mode === 'follow'}
            onRestart={() => {
              session.restart()
              session.play()
            }}
            onBack={goBack}
          />
        )}
      </div>
      <PianoKeyboard low={21} high={108} className="h-[clamp(110px,20vh,190px)] w-full shrink-0" />
    </div>
  )
}
