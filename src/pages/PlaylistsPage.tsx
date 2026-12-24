import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { Playlist, Song } from '@shared/types'
import { useLibrary } from '../contexts/LibraryContext'
import { usePlayer } from '../contexts/PlayerContext'
import { SongTable } from '../components/SongTable'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { formatTime } from '../utils/format'

export function PlaylistsPage() {
  const { playlists, createPlaylist, deletePlaylist, renamePlaylist } = useLibrary()
  const [name, setName] = useState('')
  const [removeId, setRemoveId] = useState<number | null>(null)

  return (
    <div className="h-full overflow-auto p-6">
      <h1 className="text-3xl font-bold">Playlists</h1>
      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim()) return
          void createPlaylist(name.trim())
          setName('')
        }}
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New playlist name, for example Hindi Songs"
          className="h-11 flex-1 rounded-xl border border-slate-300 px-3 dark:border-slate-600 dark:bg-slate-900"
        />
        <button className="rounded-xl bg-brand-600 px-4 text-white">Create playlist</button>
      </form>
      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        {playlists.map((playlist) => (
          <PlaylistCard
            key={playlist.id}
            playlist={playlist}
            onDelete={() => setRemoveId(playlist.id)}
            onRename={(next) => void renamePlaylist(playlist.id, next)}
          />
        ))}
      </div>
      {removeId != null ? (
        <ConfirmDialog
          title="Delete this playlist?"
          message="The playlist will be removed. Your original songs will stay on your computer."
          confirmLabel="Delete playlist"
          onCancel={() => setRemoveId(null)}
          onConfirm={() => {
            void deletePlaylist(removeId)
            setRemoveId(null)
          }}
        />
      ) : null}
    </div>
  )
}

function PlaylistCard({
  playlist,
  onDelete,
  onRename
}: {
  playlist: Playlist
  onDelete: () => void
  onRename: (name: string) => void
}) {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(playlist.name)
  return (
    <div className="rounded-2xl bg-white p-5 dark:bg-slate-900">
      {editing ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            onRename(value.trim() || playlist.name)
            setEditing(false)
          }}
        >
          <input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="h-10 w-full rounded-lg border border-slate-300 px-2 dark:border-slate-600 dark:bg-slate-800"
          />
        </form>
      ) : (
        <Link to={`/playlists/${playlist.id}`} className="text-xl font-semibold">
          {playlist.name}
        </Link>
      )}
      <p className="mt-1 text-sm text-slate-500">
        {playlist.songCount ?? 0} songs · {formatTime(playlist.totalDuration ?? 0)}
      </p>
      <div className="mt-3 flex gap-3 text-sm">
        <button onClick={() => setEditing(true)}>Rename</button>
        <button className="text-red-600" onClick={onDelete}>
          Delete
        </button>
      </div>
    </div>
  )
}

export function PlaylistDetailPage() {
  const { id = '' } = useParams()
  const playlistId = Number(id)
  const navigate = useNavigate()
  const { playlists } = useLibrary()
  const playlist = playlists.find((p) => p.id === playlistId)
  const [songs, setSongs] = useState<Song[]>([])
  const { playSongs } = usePlayer()

  const load = async () => {
    const page = await window.musicbox.getSongs({ playlistId, limit: 10000 })
    setSongs(page.songs)
  }

  useEffect(() => {
    if (!playlistId) return
    void load()
  }, [playlistId])

  if (!playlist) {
    return (
      <div className="p-6">
        <p>Playlist not found.</p>
        <button onClick={() => navigate('/playlists')}>Back</button>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col p-6">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">{playlist.name}</h1>
          <p className="text-slate-500">
            {songs.length} songs · {formatTime(playlist.totalDuration ?? 0)}
          </p>
        </div>
        <div className="flex gap-2">
          <button className="rounded-xl bg-brand-600 px-4 py-2 text-white" onClick={() => void playSongs(songs, 0, playlistId)}>
            Play all
          </button>
          <button
            className="rounded-xl bg-slate-100 px-4 py-2 dark:bg-slate-800"
            onClick={() => void playSongs([...songs].sort(() => Math.random() - 0.5), 0, playlistId)}
          >
            Shuffle
          </button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden rounded-2xl bg-white dark:bg-slate-900">
        <SongTable songs={songs} playlistId={playlistId} onChanged={() => void load()} />
      </div>
    </div>
  )
}
