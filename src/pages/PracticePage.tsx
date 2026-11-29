import { ArrowLeft, Pause, Play, RotateCcw } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { audio } from '@/audio/engine'
import { NoteHighway } from '@/components/NoteHighway'
import { PianoKeyboard } from '@/components/PianoKeyboard'
import { Button } from '@/components/ui/Button'
import { Segmented } from '@/components/ui/Segmented'
import { Slider } from '@/components/ui/Slider'
import { formatDuration } from '@/lib/format'
import type { PracticeMode } from '@/practice/session'
import { useLibrary } from '@/songs/library'
import type { Song } from '@/songs/types'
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

function PracticeView({ song, goBack }: { song: Song; goBack: () => void }) {
  const { session, ui } = usePracticeSession(song)

  const toggle = async () => {
    await audio.init()
    if (session.playing) session.pause()
    else session.play()
  }

  const meta = `${song.source === 'builtin' ? '内置' : '上传'}${song.bpm ? ` · ${song.bpm} BPM` : ''} · ${song.notes.length} 个音符`

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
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
            onChange={(m) => session.setMode(m)}
            options={[
              { value: 'follow', label: '跟随' },
              { value: 'listen', label: '聆听' },
            ]}
          />
        </div>
        <div className="w-[120px] shrink-0" />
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

      <NoteHighway session={session} low={21} high={108} className="min-h-0 flex-1" />
      <PianoKeyboard low={21} high={108} className="h-[clamp(110px,20vh,190px)] w-full shrink-0" />
    </div>
  )
}
