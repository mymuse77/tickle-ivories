import { Button } from '@/components/ui/Button'
import { formatDuration } from '@/lib/format'
import { midiToName } from '@/lib/pitch'
import type { SessionStats } from '@/practice/session'
import type { Song } from '@/songs/types'

interface Props {
  song: Song
  stats: SessionStats
  elapsed: number
  trouble: { midi: number; count: number }[]
  showMissed: boolean
  onRestart(): void
  onBack(): void
}

export function ResultPanel({ song, stats, elapsed, trouble, showMissed, onRestart, onBack }: Props) {
  return (
    <div className="absolute inset-0 z-10 flex justify-center overflow-y-auto bg-bg/60">
      <div className="ti-panel-in my-auto w-[440px] max-w-[92vw] rounded-panel border border-line bg-surface-1 p-7 shadow-[0_24px_60px_rgb(0_0_0/0.5)]">
        <h2 className="font-ui text-[18px] font-semibold text-text">练习完成</h2>
        <p className="mt-0.5 font-ui text-[13px] text-muted">{song.title}</p>

        <div className="mt-5 flex items-baseline gap-2">
          <span
            className={`tnum font-ui text-[56px] font-semibold leading-none ${stats.accuracy >= 0.9 ? 'text-ok' : 'text-text'}`}
          >
            {Math.round(stats.accuracy * 100)}%
          </span>
          <span className="font-ui text-[13px] text-muted">准确率</span>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-2 font-ui text-[13px]">
          <div className="flex justify-between">
            <dt className="text-muted">用时</dt>
            <dd className="tnum text-text">{formatDuration(elapsed)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted">最高连击</dt>
            <dd className="tnum text-text">{stats.maxCombo}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted">正确</dt>
            <dd className="tnum text-ok">{stats.correct}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted">错误</dt>
            <dd className="tnum text-bad">{stats.wrong}</dd>
          </div>
          {showMissed && (
            <div className="flex justify-between">
              <dt className="text-muted">漏弹</dt>
              <dd className="tnum text-text">{stats.missed}</dd>
            </div>
          )}
        </dl>

        <div className="mt-5 border-t border-line pt-4">
          <div className="font-ui text-[13px] text-muted">最容易出错的音</div>
          {trouble.length ? (
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-ui text-[13px]">
              {trouble.slice(0, 3).map((t) => (
                <span key={t.midi}>
                  <span className="text-text">{midiToName(t.midi)}</span>
                  <span className="tnum ml-1 text-muted">×{t.count}</span>
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-2 font-ui text-[13px] text-muted">没有弹错的音。</p>
          )}
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={onBack}>
            返回曲库
          </Button>
          <Button variant="primary" onClick={onRestart}>
            再练一次
          </Button>
        </div>
      </div>
    </div>
  )
}
