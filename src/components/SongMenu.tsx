import { useEffect, useState } from 'react'
import type { Playlist, Song } from '@shared/types'
import { useLibrary } from '../contexts/LibraryContext'
import { usePlayer } from '../contexts/PlayerContext'
import { useToast } from '../contexts/ToastContext'

export function SongMenu({
  song,
  playlistId,
  onClose
}: {
  song: Song
  playlistId?: number
  onClose: () => void
}) {
  const { playlists, refresh } = useLibrary()
  const { playSongNext, addToQueue } = usePlayer()
  const { notify } = useToast()
  const [openAdd, setOpenAdd] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-[60]" onClick={onClose}>
      <div
        className="absolute right-8 top-24 w-72 rounded-xl border border-slate-200 bg-white py-2 shadow-xl dark:border-slate-700 dark:bg-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        <MenuItem
          label={song.isFavourite ? 'Remove from Favourites' : 'Add to Favourites'}
          onClick={async () => {
            await window.musicbox.toggleFavourite(song.id)
            await refresh()
            onClose()
          }}
        />
        <MenuItem
          label="Play next"
          onClick={() => {
            playSongNext(song)
            onClose()
          }}
        />
        <MenuItem
          label="Add to queue"
          onClick={() => {
            addToQueue([song])
            onClose()
          }}
        />
        <MenuItem label="Add to playlist" onClick={() => setOpenAdd(true)} />
        {playlistId ? (
          <MenuItem
            label="Remove from this playlist"
            onClick={async () => {
              await window.musicbox.removeFromPlaylist(playlistId, song.id)
              await refresh()
              onClose()
            }}
          />
        ) : null}
        <MenuItem
          label="Show in folder"
          onClick={async () => {
            await window.musicbox.showInFolder(song.id)
            onClose()
          }}
        />
        <MenuItem
          label="Remove from library"
          onClick={async () => {
            await window.musicbox.removeSong(song.id)
            notify('Removed from MusicBox. Your original file was not deleted.', 'success')
            await refresh()
            onClose()
          }}
        />
        {openAdd ? (
          <div className="border-t border-slate-200 px-3 py-2 dark:border-slate-700">
            <p className="mb-2 text-sm text-slate-500">Choose a playlist</p>
            {playlists.map((playlist: Playlist) => (
              <button
                key={playlist.id}
                className="block w-full rounded-md px-2 py-2 text-left text-base hover:bg-slate-100 dark:hover:bg-slate-700"
                onClick={async () => {
                  await window.musicbox.addSongsToPlaylist(playlist.id, [song.id])
                  notify(`Added to ${playlist.name}`, 'success')
                  await refresh()
                  onClose()
                }}
              >
                {playlist.name}
              </button>
            ))}
            {!playlists.length ? <p className="text-sm text-slate-500">Create a playlist first.</p> : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}

function MenuItem({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button className="block w-full px-4 py-2.5 text-left text-base hover:bg-slate-100 dark:hover:bg-slate-700" onClick={onClick}>
      {label}
    </button>
  )
}
