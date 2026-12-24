import { useRef, useState } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { Heart, MoreHorizontal } from 'lucide-react'
import type { Song } from '@shared/types'
import { Artwork } from './Artwork'
import { SongMenu } from './SongMenu'
import { formatDate, formatTime } from '../utils/format'
import { usePlayer } from '../contexts/PlayerContext'
import { useLibrary } from '../contexts/LibraryContext'

export function SongTable({
  songs,
  playlistId,
  onChanged
}: {
  songs: Song[]
  playlistId?: number
  onChanged?: () => void
}) {
  const parentRef = useRef<HTMLDivElement>(null)
  const { playSongs, current, isPlaying } = usePlayer()
  const { refresh } = useLibrary()
  const [menuSong, setMenuSong] = useState<Song | null>(null)

  const virtualizer = useVirtualizer({
    count: songs.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 56,
    overscan: 12
  })

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="grid grid-cols-[48px_minmax(180px,2fr)_1fr_1fr_90px_120px_48px] gap-3 border-b border-slate-200 px-3 py-2 text-sm font-semibold text-slate-500 dark:border-slate-700">
        <span />
        <span>Song</span>
        <span>Artist</span>
        <span>Album</span>
        <span>Duration</span>
        <span>Date added</span>
        <span />
      </div>
      <div ref={parentRef} className="min-h-0 flex-1 overflow-auto">
        <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
          {virtualizer.getVirtualItems().map((item) => {
            const song = songs[item.index]
            const active = current?.id === song.id
            return (
              <div
                key={song.id}
                className={`absolute left-0 right-0 grid grid-cols-[48px_minmax(180px,2fr)_1fr_1fr_90px_120px_48px] items-center gap-3 px-3 hover:bg-brand-50 dark:hover:bg-slate-800 ${
                  active ? 'bg-brand-50 dark:bg-slate-800' : ''
                } ${song.isMissing ? 'opacity-50' : ''}`}
                style={{ height: 56, transform: `translateY(${item.start}px)` }}
                onClick={() => void playSongs(songs, item.index, playlistId)}
                onDoubleClick={() => void playSongs(songs, item.index, playlistId)}
              >
                <Artwork path={song.artworkPath} alt={song.title} />
                <div className="flex min-w-0 items-center gap-2">
                  <div className="min-w-0">
                    <p className={`truncate text-base ${active ? 'font-semibold text-brand-600' : ''}`}>
                      {song.title}
                      {song.isMissing ? ' (unavailable)' : ''}
                    </p>
                    {active && isPlaying ? <p className="text-xs text-brand-600">Playing</p> : null}
                  </div>
                </div>
                <span className="truncate text-sm text-slate-600 dark:text-slate-300">{song.artist}</span>
                <span className="truncate text-sm text-slate-600 dark:text-slate-300">{song.album}</span>
                <span className="text-sm text-slate-500">{formatTime(song.duration)}</span>
                <span className="text-sm text-slate-500">{formatDate(song.dateAdded)}</span>
                <div className="flex items-center gap-1">
                  <button
                    className="rounded-md p-1 text-slate-400 hover:text-rose-500"
                    onClick={async (e) => {
                      e.stopPropagation()
                      await window.musicbox.toggleFavourite(song.id)
                      await refresh()
                      onChanged?.()
                    }}
                    aria-label="Favourite"
                  >
                    <Heart className={`h-4 w-4 ${song.isFavourite ? 'fill-rose-500 text-rose-500' : ''}`} />
                  </button>
                  <button
                    className="rounded-md p-1 text-slate-400 hover:text-slate-700"
                    onClick={(e) => {
                      e.stopPropagation()
                      setMenuSong(song)
                    }}
                    aria-label="More options"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </div>
      {menuSong ? (
        <SongMenu
          song={menuSong}
          playlistId={playlistId}
          onClose={() => {
            setMenuSong(null)
            onChanged?.()
          }}
        />
      ) : null}
    </div>
  )
}
