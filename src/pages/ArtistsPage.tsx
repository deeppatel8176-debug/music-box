import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import type { Artist, Song } from '@shared/types'
import { SongTable } from '../components/SongTable'
import { usePlayer } from '../contexts/PlayerContext'

export function ArtistsPage() {
  const [artists, setArtists] = useState<Artist[]>([])
  const navigate = useNavigate()
  useEffect(() => {
    void window.musicbox.getArtists().then(setArtists)
  }, [])
  return (
    <div className="h-full overflow-auto p-6">
      <h1 className="text-3xl font-bold">Artists</h1>
      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3">
        {artists.map((artist) => (
          <button
            key={artist.name}
            className="rounded-2xl bg-white p-5 text-left dark:bg-slate-900"
            onClick={() => navigate(`/artists/${encodeURIComponent(artist.name)}`)}
          >
            <p className="text-lg font-semibold">{artist.name}</p>
            <p className="text-sm text-slate-500">
              {artist.songCount} songs · {artist.albumCount} albums
            </p>
          </button>
        ))}
      </div>
    </div>
  )
}

export function ArtistDetailPage() {
  const { artist = '' } = useParams()
  const name = decodeURIComponent(artist)
  const [songs, setSongs] = useState<Song[]>([])
  const { playSongs } = usePlayer()
  useEffect(() => {
    void window.musicbox.getSongs({ artist: name, limit: 10000 }).then((r) => setSongs(r.songs))
  }, [name])
  return (
    <div className="flex h-full flex-col p-6">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-3xl font-bold">{name}</h1>
        <button className="rounded-xl bg-brand-600 px-4 py-2 text-white" onClick={() => void playSongs(songs, 0)}>
          Play all
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden rounded-2xl bg-white dark:bg-slate-900">
        <SongTable songs={songs} />
      </div>
    </div>
  )
}
