import { AudioLines, Play, Star, Trash2, Upload, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { SongThumb } from '@/components/SongThumb'
import { Button } from '@/components/ui/Button'
import { formatDuration } from '@/lib/format'
import { useLibrary } from '@/songs/library'
import type { Song } from '@/songs/types'
import { useSettings } from '@/state/settings'

function metaOf(song: Song): string {
  if (song.kind === 'audio') return `上传 · 音频伴奏 · ${formatDuration(song.duration)}`
  const parts = [
    song.source === 'builtin' ? '内置' : '上传',
    formatDuration(song.duration),
    `${song.notes.length} 个音符`,
    song.bpm ? `${song.bpm} BPM` : null,
    song.source === 'upload' ? `${song.tracks.length} 轨` : null,
  ]
  return parts.filter(Boolean).join(' · ')
}

function Thumb({ song }: { song: Song }) {
  if (song.kind === 'audio') {
    return (
      <div className="flex h-10 w-[144px] shrink-0 items-center justify-center rounded-md bg-surface-2">
        <AudioLines size={18} className="text-muted" />
      </div>
    )
  }
  return <SongThumb song={song} width={144} className="shrink-0" />
}

function SongRow({ song, first, isDefault }: { song: Song; first: boolean; isDefault: boolean }) {
  const navigate = useNavigate()
  const remove = useLibrary((s) => s.remove)
  const setDefaultSong = useSettings((s) => s.setDefaultSong)
  const [confirming, setConfirming] = useState(false)
  const timer = useRef<number>()

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const onDelete = () => {
    if (confirming) {
      window.clearTimeout(timer.current)
      setConfirming(false)
      void remove(song.id)
    } else {
      setConfirming(true)
      timer.current = window.setTimeout(() => setConfirming(false), 3000)
    }
  }

  return (
    <div
      className={`flex h-16 items-center gap-4 px-4 transition-colors duration-150 hover:bg-surface-2 ${
        first ? '' : 'border-t border-line'
      }`}
    >
      <Thumb song={song} />
      <div className="min-w-0 flex-1">
        <div className="truncate font-ui text-[15px] font-semibold text-text">{song.title}</div>
        <div className="tnum mt-0.5 font-ui text-[13px] text-muted">{metaOf(song)}</div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {song.kind === 'midi' && (
          <Button
            variant="ghost"
            size="md"
            iconOnly
            aria-label="设为默认曲目"
            aria-pressed={isDefault}
            onClick={() => setDefaultSong(song.id)}
            className={isDefault ? 'text-primary hover:text-primary' : ''}
          >
            <Star size={16} fill={isDefault ? 'currentColor' : 'none'} />
          </Button>
        )}
        <Button
          variant="primary"
          size="sm"
          disabled={song.kind === 'audio'}
          title={song.kind === 'audio' ? '音频文件没有音符数据，只能作为自由练习的伴奏' : undefined}
          onClick={() => navigate(`/practice/${song.id}`)}
        >
          跟练
        </Button>
        <Button variant="secondary" size="sm" onClick={() => navigate(`/free?song=${song.id}`)}>
          自由练习
        </Button>
        {song.source === 'upload' &&
          (confirming ? (
            <button
              type="button"
              onClick={onDelete}
              className="h-7 shrink-0 rounded-control px-2 font-ui text-[13px] font-medium text-bad hover:bg-surface-3"
            >
              确认删除
            </button>
          ) : (
            <Button variant="ghost" size="sm" iconOnly aria-label="删除" onClick={onDelete}>
              <Trash2 size={15} />
            </Button>
          ))}
      </div>
    </div>
  )
}

function SkeletonRows() {
  return (
    <div className="mt-3 overflow-hidden rounded-panel border border-line bg-surface-1">
      {[0, 1, 2].map((i) => (
        <div key={i} className={`flex h-16 items-center gap-4 px-4 ${i ? 'border-t border-line' : ''}`}>
          <div className="h-10 w-[144px] shrink-0 rounded-md bg-surface-2" />
          <div className="flex-1">
            <div className="h-4 w-40 rounded bg-surface-2" />
            <div className="mt-2 h-3 w-56 rounded bg-surface-2" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function LibraryPage() {
  const songs = useLibrary((s) => s.songs)
  const loaded = useLibrary((s) => s.loaded)
  const storageError = useLibrary((s) => s.storageError)
  const addFiles = useLibrary((s) => s.addFiles)
  const defaultSongId = useSettings((s) => s.defaultSongId)
  const navigate = useNavigate()
  const [errors, setErrors] = useState<{ name: string; message: string }[]>([])
  const [dragging, setDragging] = useState(false)
  const dragCount = useRef(0)
  const fileRef = useRef<HTMLInputElement>(null)

  const builtins = songs.filter((s) => s.source === 'builtin')
  const uploads = songs.filter((s) => s.source === 'upload')
  const banner = songs.find((s) => s.id === defaultSongId && s.kind === 'midi') ?? builtins[0]

  useEffect(() => {
    const onDragEnter = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return
      dragCount.current++
      setDragging(true)
    }
    const onDragLeave = () => {
      dragCount.current = Math.max(0, dragCount.current - 1)
      if (!dragCount.current) setDragging(false)
    }
    const onDragOver = (e: DragEvent) => e.preventDefault()
    const onDrop = (e: DragEvent) => {
      e.preventDefault()
      dragCount.current = 0
      setDragging(false)
      void onFiles(Array.from(e.dataTransfer?.files ?? []))
    }
    window.addEventListener('dragenter', onDragEnter)
    window.addEventListener('dragleave', onDragLeave)
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragenter', onDragEnter)
      window.removeEventListener('dragleave', onDragLeave)
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('drop', onDrop)
    }
  }, [])

  const onFiles = async (files: File[]) => {
    if (!files.length) return
    const errs = await addFiles(files)
    if (errs.length) setErrors((prev) => [...prev, ...errs])
  }

  return (
    <div className="mx-auto max-w-[960px] px-6 pb-16 pt-8">
      <h1 className="font-ui text-[24px] font-semibold text-text">曲库</h1>

      {!loaded ? (
        <SkeletonRows />
      ) : (
        <>
          {banner && (
            <div className="mt-5 grid gap-5 rounded-panel border border-line bg-surface-1 p-5 min-[720px]:grid-cols-[minmax(0,1fr)_280px]">
              <SongThumb song={banner} height={88} barHeight={3} glow className="self-center" />
              <div className="flex flex-col justify-center">
                <div className="font-ui text-[13px] text-muted">默认曲目</div>
                <div className="mt-1 truncate font-ui text-[20px] font-semibold text-text">
                  {banner.title}
                </div>
                <div className="tnum mt-1 font-ui text-[13px] text-muted">{metaOf(banner)}</div>
                <div className="mt-4 flex items-center gap-2">
                  <Button variant="primary" size="md" onClick={() => navigate(`/practice/${banner.id}`)}>
                    <Play size={15} />
                    开始跟练
                  </Button>
                  <Button
                    variant="secondary"
                    size="md"
                    onClick={() => navigate(`/free?song=${banner.id}`)}
                  >
                    自由练习
                  </Button>
                </div>
              </div>
            </div>
          )}

          <h2 className="mt-8 font-ui text-[13px] font-semibold text-muted">演示曲</h2>
          <div className="mt-3 overflow-hidden rounded-panel border border-line bg-surface-1">
            {builtins.map((song, i) => (
              <SongRow key={song.id} song={song} first={i === 0} isDefault={song.id === defaultSongId} />
            ))}
          </div>

          <section
            className={`mt-8 transition-shadow duration-150 ${
              dragging ? 'rounded-panel outline-dashed outline outline-2 outline-primary outline-offset-4' : ''
            }`}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-ui text-[13px] font-semibold text-muted">我的上传</h2>
              <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
                <Upload size={14} />
                上传文件
              </Button>
              <input
                ref={fileRef}
                type="file"
                multiple
                accept=".mid,.midi,.mp3,.wav,.ogg"
                className="hidden"
                onChange={(e) => {
                  void onFiles(Array.from(e.target.files ?? []))
                  e.target.value = ''
                }}
              />
            </div>

            {(errors.length > 0 || storageError) && (
              <ul className="mt-3 space-y-1">
                {errors.map((err, i) => (
                  <li
                    key={`${err.name}-${i}`}
                    className="flex items-center gap-2 font-ui text-[13px] text-bad"
                  >
                    <span>
                      {err.name}：{err.message}
                    </span>
                    <button
                      type="button"
                      aria-label="关闭"
                      className="text-muted hover:text-text"
                      onClick={() => setErrors((prev) => prev.filter((_, j) => j !== i))}
                    >
                      <X size={13} />
                    </button>
                  </li>
                ))}
                {storageError && (
                  <li className="font-ui text-[13px] text-bad">{storageError}</li>
                )}
              </ul>
            )}

            <div className="mt-3">
              {uploads.length > 0 ? (
                <div className="overflow-hidden rounded-panel border border-line bg-surface-1">
                  {uploads.map((song, i) => (
                    <SongRow
                      key={song.id}
                      song={song}
                      first={i === 0}
                      isDefault={song.id === defaultSongId}
                    />
                  ))}
                </div>
              ) : (
                <div className="rounded-panel border border-dashed border-line px-6 py-10 text-center">
                  {dragging ? (
                    <p className="font-ui text-[14px] text-primary">松开以上传</p>
                  ) : (
                    <>
                      <p className="font-ui text-[14px] text-text">
                        把 .mid / .midi 文件拖到这里，或点击「上传文件」。
                      </p>
                      <p className="mt-2 font-ui text-[13px] text-muted">
                        也可以上传 .mp3 / .wav / .ogg，作为自由练习的伴奏。
                      </p>
                    </>
                  )}
                </div>
              )}
              {dragging && uploads.length > 0 && (
                <p className="mt-3 text-center font-ui text-[13px] text-primary">松开以上传</p>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  )
}
