import { ArrowLeft, Check, Flame, Gauge, Minus, Pause, Play, Repeat, RotateCcw, Target, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { audio } from '@/audio/engine'
import { MidiStatus } from '@/components/MidiStatus'
import { NoteHighway } from '@/components/NoteHighway'
import { TouchStage } from '@/components/TouchStage'
import { PracticeSettings } from '@/components/PracticeSettings'
import { PianoKeyboard } from '@/components/PianoKeyboard'
import { RangeBar } from '@/components/RangeBar'
import { ResultPanel } from '@/components/ResultPanel'
import { WaitPrompt } from '@/components/WaitPrompt'
import { Button } from '@/components/ui/Button'
import { Segmented } from '@/components/ui/Segmented'
import { Slider } from '@/components/ui/Slider'
import { formatDuration } from '@/lib/format'
import { fitRange, FULL_RANGE } from '@/lib/keyRange'
import { LEAD_IN, MIN_LOOP_DURATION, type PracticeMode } from '@/practice/session'
import { useLibrary } from '@/songs/library'
import type { Song } from '@/songs/types'
import { useKeyboardPrefs, useSettings } from '@/state/settings'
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
  const [timingOpen, setTimingOpen] = useState(false)
  const playButton = useRef<HTMLButtonElement>(null)
  const timingRef = useRef<HTMLDivElement>(null)
  const timingButton = useRef<HTMLButtonElement>(null)
  const wasFinished = useRef(false)

  const keyboard = useKeyboardPrefs('practice')
  const fit = useMemo(() => {
    let min = 108
    let max = 21
    for (const n of song.notes) {
      if (n.midi < min) min = n.midi
      if (n.midi > max) max = n.midi
    }
    return song.notes.length ? fitRange(min, max) : undefined
  }, [song])

  const range = keyboard.range ?? (matchMedia('(pointer: coarse)').matches && fit ? fit : FULL_RANGE)
  const position = Math.max(0, Math.min(ui.time, ui.duration))
  const speed = ui.rate
  const applySpeed = (v: number) => {
    useSettings.getState().setSpeed(v)
    session.setRate(v)
  }

  const [loop, setLoopState] = useState<{ a: number | null; b: number | null; on: boolean }>({
    a: null,
    b: null,
    on: false,
  })
  const [bBad, setBBad] = useState(false)
  const applyLoop = (l: { a: number | null; b: number | null; on: boolean }) => {
    setLoopState(l)
    if (l.on && l.a !== null && l.b !== null) session.setLoop(l.a, l.b)
    else session.clearLoop()
  }
  const clearLoop = () => applyLoop({ a: null, b: null, on: false })
  const restartSong = () => {
    clearLoop()
    session.restart()
  }
  const reviewSection = (time: number) => {
    const context = 2
    const a = Math.max(0, time - context)
    const b = Math.min(ui.duration, time + context)
    setTimingOpen(false)
    session.restart(a)
    applyLoop({ a, b, on: true })
    playButton.current?.focus()
  }
  const loopReady = loop.a !== null && loop.b !== null && loop.b - loop.a >= MIN_LOOP_DURATION
  const setA = () => {
    const t = Math.max(0, Math.min(session.time, session.duration))
    const b = loop.b !== null && t >= loop.b ? null : loop.b
    applyLoop({ a: t, b, on: b !== null && b - t >= MIN_LOOP_DURATION })
  }
  const setB = () => {
    const t = Math.max(0, Math.min(session.time, session.duration))
    if (loop.a !== null && t <= loop.a) {
      setBBad(true)
      window.setTimeout(() => setBBad(false), 600)
      return
    }
    applyLoop({ a: loop.a, b: t, on: loop.a !== null && t - loop.a >= MIN_LOOP_DURATION })
  }

  useEffect(() => {
    if (ui.finished && !wasFinished.current) setDismissed(false)
    wasFinished.current = ui.finished
  }, [ui.finished])

  useEffect(() => {
    if (!timingOpen) return
    const dismiss = (event: PointerEvent) => {
      const target = event.target as Node
      if (!timingRef.current?.contains(target) && !timingButton.current?.contains(target)) setTimingOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setTimingOpen(false)
    }
    window.addEventListener('pointerdown', dismiss)
    window.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('pointerdown', dismiss)
      window.removeEventListener('keydown', escape)
    }
  }, [timingOpen])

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
  const judged = ui.stats.correct + ui.stats.wrong + ui.stats.missed
  const showResults = ui.finished && ui.mode !== 'listen' && judged > 0 && !dismissed
  const showMissed = ui.mode === 'follow' || ui.mode === 'touch' || ui.stats.missed > 0

  return (
    <div className="flex h-dvh flex-col overflow-hidden" data-state={dataState(ui)}>
      <header className="ti-practice-header flex min-h-[52px] shrink-0 items-center gap-4 border-b border-line bg-surface-1 px-3 shadow-[var(--panel-shadow),var(--chrome-highlight)]">
        <Button variant="ghost" size="md" iconOnly aria-label="返回曲库" onClick={goBack}>
          <ArrowLeft size={18} />
        </Button>
        <div className="flex min-w-0 items-baseline gap-3">
          <h1 className="truncate font-ui text-[15px] font-semibold text-text">{song.title}</h1>
          <span className="tnum hidden shrink-0 font-ui text-[12px] text-muted lg:inline">{meta}</span>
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
              { value: 'touch', label: '落键' },
            ]}
          />
        </div>
        {ui.mode !== 'listen' ? (
          <div className="ti-stats flex shrink-0 items-center justify-end gap-4 whitespace-nowrap font-ui text-[13px]">
            <span className="flex items-center gap-1" title="正确" aria-label="正确">
              <Check size={14} className="text-ok" />
              <span className="tnum text-text">{ui.stats.correct}</span>
            </span>
            <span className="flex items-center gap-1" title="错误" aria-label="错误">
              <X size={14} className="text-bad" />
              <span className="tnum text-text">{ui.stats.wrong}</span>
            </span>
            {showMissed && (
              <span className="flex items-center gap-1" title="漏弹" aria-label="漏弹">
                <Minus size={14} className="text-muted" />
                <span className="tnum text-text">{ui.stats.missed}</span>
              </span>
            )}
            <span className="flex items-center gap-1" title="准确率">
              <span className="text-muted max-[900px]:hidden">准确率 </span>
              <Target size={14} className="hidden text-muted max-[900px]:inline" />
              <span className="tnum text-text">{judged ? `${Math.round(ui.stats.accuracy * 100)}%` : '—'}</span>
            </span>
            <span className="flex items-center gap-1" title="连击">
              <span className="text-muted max-[900px]:hidden">连击 </span>
              <Flame size={14} className="hidden text-muted max-[900px]:inline" />
              <span className="tnum text-text">{ui.stats.combo}</span>
            </span>
          </div>
        ) : null}
        <MidiStatus compact />
        <PracticeSettings song={song} session={session} onReset={() => {
          useSettings.getState().resetPractice(song.id)
          session.pause()
          session.setMode('wait')
          session.setRate(1)
          restartSong()
        }} />
      </header>

      <div className="ti-transport relative flex min-h-[44px] shrink-0 flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-line bg-surface-1 px-3 py-1.5 shadow-[var(--panel-shadow),var(--chrome-highlight)]">
        <Button
          ref={playButton}
          variant="primary"
          size="sm"
          iconOnly
          aria-label={ui.playing ? '暂停' : '播放'}
          title={ui.playing ? '暂停' : '播放'}
          onClick={() => void toggle()}
        >
          {ui.playing ? <Pause size={15} /> : <Play size={15} />}
        </Button>
        <Button variant="ghost" size="sm" iconOnly aria-label="从头开始" title="从头开始" onClick={restartSong}>
          <RotateCcw size={15} />
        </Button>
        <span className="tnum w-[104px] shrink-0 text-center font-ui text-[13px] text-muted">
          {formatDuration(position)} / {formatDuration(ui.duration)}
        </span>
        <div className="relative min-w-[48px] flex-1 self-center">
          {loop.a !== null && loop.b !== null && ui.duration > 0 && (
            <>
              <div
                className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full"
                style={{
                  left: `calc(${(loop.a / ui.duration) * 100}% + ${(0.5 - loop.a / ui.duration) * 14}px)`,
                  width: `calc(${((loop.b - loop.a) / ui.duration) * 100}% - ${((loop.b - loop.a) / ui.duration) * 14}px)`,
                  background: `rgb(var(--c-text) / ${loop.on ? 0.35 : 0.15})`,
                }}
              />
              <span
                className="absolute -top-1 font-ui text-[10px] text-muted"
                style={{ left: `calc(${(loop.a / ui.duration) * 100}% + ${(0.5 - loop.a / ui.duration) * 14}px)` }}
              >
                A
              </span>
              <span
                className="absolute -top-1 font-ui text-[10px] text-muted"
                style={{ left: `calc(${(loop.b / ui.duration) * 100}% + ${(0.5 - loop.b / ui.duration) * 14}px)` }}
              >
                B
              </span>
            </>
          )}
          <Slider
            className="w-full"
            min={0}
            max={ui.duration}
            step={0.01}
            value={position}
            onChange={(e) => session.seek(Number(e.target.value))}
            aria-label="进度"
          />
        </div>
        <Button
          ref={timingButton}
          className="ti-timing-toggle shrink-0"
          variant={loop.on ? 'secondary' : 'ghost'}
          size="sm"
          aria-label={loop.on ? '循环中，打开速度与循环' : '速度与循环'}
          aria-expanded={timingOpen}
          aria-controls="timing-controls"
          onClick={() => setTimingOpen(!timingOpen)}
        >
          {loop.on ? <Repeat size={15} /> : <Gauge size={16} />}
          {loop.on ? '循环中' : '速度与循环'}
        </Button>
        <div id="timing-controls" ref={timingRef} data-open={timingOpen} className="ti-loop-controls flex items-center gap-3">
          <div className="flex shrink-0 items-center gap-2">
            <label htmlFor="practice-speed" className="font-ui text-[13px] text-muted">速度</label>
            <Slider
              id="practice-speed"
              className="w-[110px]"
              min={0.5}
              max={1.5}
              step={0.05}
              value={speed}
              onChange={(e) => applySpeed(Number(e.target.value))}
            />
            <Button
              variant="ghost"
              size="sm"
              aria-label="恢复原速"
              className="tnum w-12 px-1"
              onClick={() => applySpeed(1)}
            >
              {speed.toFixed(2)}×
            </Button>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Button variant="secondary" size="sm" aria-label="把当前位置设为循环起点" onClick={setA}>
              {loop.a !== null ? `A ${formatDuration(loop.a)}` : 'A'}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              aria-label="把当前位置设为循环终点"
              className={bBad ? 'outline outline-1 outline-bad' : ''}
              onClick={setB}
            >
              {loop.b !== null ? `B ${formatDuration(loop.b)}` : 'B'}
            </Button>
            <Button
              variant={loop.on ? 'primary' : 'ghost'}
              size="sm"
              iconOnly
              aria-label="循环播放"
              aria-pressed={loop.on}
              title={loop.on ? '关闭循环' : '开启循环'}
              disabled={!loopReady}
              onClick={() => applyLoop({ ...loop, on: !loop.on })}
            >
              <Repeat size={15} />
            </Button>
            {(loop.a !== null || loop.b !== null) && (
              <Button
                variant="ghost"
                size="sm"
                iconOnly
                aria-label="清除循环点"
                onClick={clearLoop}
              >
                <X size={15} />
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="relative min-h-0 flex-1">
        {ui.mode === 'touch' ? <TouchStage session={session} /> : <NoteHighway
          session={session}
          low={range.low}
          high={range.high}
          onRangeChange={keyboard.setRange}
          className="h-full"
        />}
        {ui.mode === 'wait' && <WaitPrompt keys={ui.waitingKeys} range={range} onFit={keyboard.setRange} />}
        {ui.mode === 'touch' && !ui.playing && !ui.finished && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-bg/70 px-5 text-center">
            <div className="text-sm leading-relaxed text-text">
              <p>音块触线时点按对应轨道，长音按到尾。</p>
              <p className="text-muted">和弦可同时按。<span className="ti-desktop-hint">也可以按轨道上的字母键。</span></p>
            </div>
            <Button variant="primary" onClick={() => void toggle()}><Play size={15} />
              {ui.time > -LEAD_IN ? '继续落键' : '开始落键'}
            </Button>
          </div>
        )}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-3.5 bg-[image:var(--stage-shadow)]" />
        {showResults && (
          <ResultPanel
            song={song}
            stats={ui.stats}
            elapsed={ui.elapsed}
            trouble={session.trouble()}
            showMissed={showMissed}
            onReview={ui.duration >= MIN_LOOP_DURATION ? reviewSection : undefined}
            onRestart={() => {
              restartSong()
              session.play()
            }}
            onBack={goBack}
          />
        )}
      </div>
      <PianoKeyboard
        low={range.low}
        high={range.high}
        onRangeChange={keyboard.setRange}
        height={keyboard.height}
        waitingKeys={ui.waitingKeys}
        className="h-[clamp(110px,20vh,190px)] w-full shrink-0"
      />
      <RangeBar view="practice" range={range} onChange={keyboard.setRange} fit={fit} />
    </div>
  )
}
