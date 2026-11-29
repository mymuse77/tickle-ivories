import { useNavigate } from 'react-router-dom'
import { SongThumb } from '@/components/SongThumb'
import { Button } from '@/components/ui/Button'
import { formatDuration } from '@/lib/format'
import { useLibrary } from '@/songs/library'
import type { Song } from '@/songs/types'

function SongRow({ song, first }: { song: Song; first: boolean }) {
  const navigate = useNavigate()
  const meta = [
    song.source === 'builtin' ? '内置' : '上传',
    formatDuration(song.duration),
    `${song.notes.length} 个音符`,
    song.bpm ? `${song.bpm} BPM` : null,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <div
      className={`flex h-16 items-center gap-4 px-4 transition-colors duration-150 hover:bg-surface-2 ${
        first ? '' : 'border-t border-line'
      }`}
    >
      <SongThumb song={song} className="shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="truncate font-ui text-[15px] font-semibold text-text">{song.title}</div>
        <div className="tnum mt-0.5 font-ui text-[13px] text-muted">{meta}</div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button variant="primary" size="sm" onClick={() => navigate(`/practice/${song.id}`)}>
          跟练
        </Button>
        <Button variant="secondary" size="sm" onClick={() => navigate(`/free?song=${song.id}`)}>
          自由练习
        </Button>
      </div>
    </div>
  )
}

export function LibraryPage() {
  const songs = useLibrary((s) => s.songs)
  return (
    <div className="mx-auto max-w-[960px] px-6 pt-8">
      <h1 className="font-ui text-[24px] font-semibold text-text">曲库</h1>
      <h2 className="mt-8 font-ui text-[13px] font-semibold text-muted">演示曲</h2>
      <div className="mt-3 overflow-hidden rounded-panel border border-line bg-surface-1">
        {songs.map((song, i) => (
          <SongRow key={song.id} song={song} first={i === 0} />
        ))}
      </div>
    </div>
  )
}
