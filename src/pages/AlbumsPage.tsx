import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import type { Album, Song } from '@shared/types'
import { Artwork } from '../components/Artwork'
import { SongTable } from '../components/SongTable'
import { usePlayer } from '../contexts/PlayerContext'

export function AlbumsPage() {
  const [albums, setAlbums] = useState<Album[]>([])
  useEffect(() => {
    void window.musicbox.getAlbums().then(setAlbums)
  }, [])
  return (
    <div className="h-full overflow-auto p-6">
      <h1 className="text-3xl font-bold">Albums</h1>
      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-6">
        {albums.map((album) => (
          <AlbumCard key={`${album.artist}-${album.name}`} album={album} />
        ))}
      </div>
    </div>
  )
}

function AlbumCard({ album }: { album: Album }) {
  const navigate = useNavigate()
  return (
    <button
      className="rounded-2xl bg-white p-4 text-left dark:bg-slate-900"
      onClick={() => navigate(`/albums/${encodeURIComponent(album.artist)}/${encodeURIComponent(album.name)}`)}
    >
      <Artwork path={album.artworkPath} alt={album.name} className="h-32 w-full" />
      <p className="mt-3 truncate font-semibold">{album.name}</p>
      <p className="truncate text-sm text-slate-500">
        {album.artist} · {album.songCount} songs
      </p>
    </button>
  )
}

export function AlbumDetailPage() {
  const { artist = '', album = '' } = useParams()
  const artistName = decodeURIComponent(artist)
  const albumName = decodeURIComponent(album)
  const [songs, setSongs] = useState<Song[]>([])
  const { playSongs } = usePlayer()

  useEffect(() => {
    void window.musicbox.getSongs({ artist: artistName, album: albumName, sort: 'title', limit: 10000 }).then((r) =>
      setSongs(r.songs)
    )
  }, [albumName, artistName])

  return (
    <div className="flex h-full flex-col p-6">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">{albumName}</h1>
          <p className="text-slate-500">{artistName}</p>
        </div>
        <button className="rounded-xl bg-brand-600 px-4 py-2 text-white" onClick={() => void playSongs(songs, 0)}>
          Play album
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden rounded-2xl bg-white dark:bg-slate-900">
        <SongTable songs={songs} />
      </div>
    </div>
  )
}
