import { Button } from '@/components/ui/Button'
import { formatDuration } from '@/lib/format'
import { midiToName } from '@/lib/pitch'
import type { SessionStats, TroubleNote } from '@/practice/session'
import type { Song } from '@/songs/types'

interface Props {
  song: Song
  stats: SessionStats
  elapsed: number
  trouble: TroubleNote[]
  showMissed: boolean
  onReview?(time: number): void
  onRestart(): void
  onBack(): void
}

export function ResultPanel({ song, stats, elapsed, trouble, showMissed, onReview, onRestart, onBack }: Props) {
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
          <h3 className="font-ui text-[13px] font-semibold text-text">易错音</h3>
          {trouble.length ? (
            <ul className="mt-1 divide-y divide-line font-ui text-[13px]">
              {trouble.slice(0, 3).map((t) => {
                const pitch = midiToName(t.midi)
                const time = formatDuration(t.firstTime)
                return (
                  <li key={t.midi} className="flex min-h-8 items-center justify-between gap-3 py-0.5">
                    <span className="text-text">{pitch}<span className="tnum ml-1.5 text-muted">×{t.count}</span></span>
                    <span className="tnum ml-auto text-muted" title="曲中最早出错的位置">{time}</span>
                    {onReview && (
                      <Button variant="secondary" size="sm" aria-label={`练这一段，${pitch}，${time}`} onClick={() => onReview(t.firstTime)}>
                        练这一段
                      </Button>
                    )}
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="mt-2 font-ui text-[13px] text-muted">
              {stats.wrong ? '错键发生在音符之间。' : '这次没有错漏音。'}
            </p>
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
