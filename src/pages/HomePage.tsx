import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Playlist, Song } from '@shared/types'
import { useLibrary } from '../contexts/LibraryContext'
import { usePlayer } from '../contexts/PlayerContext'
import { WelcomePage } from './WelcomePage'
import { Artwork } from '../components/Artwork'

export function HomePage() {
  const { songCount, playlists, addFolder } = useLibrary()
  const { playSongs, current } = usePlayer()
  const [recent, setRecent] = useState<Song[]>([])
  const [favourites, setFavourites] = useState<Song[]>([])

  useEffect(() => {
    if (!songCount) return
    void window.musicbox.getSongs({ recentlyPlayed: true, limit: 8 }).then((r) => setRecent(r.songs))
    void window.musicbox.getSongs({ favourite: true, limit: 8 }).then((r) => setFavourites(r.songs))
  }, [songCount])

  if (!songCount) return <WelcomePage />

  return (
    <div className="h-full overflow-auto p-8">
      <h1 className="text-3xl font-bold">Home</h1>
      <p className="mt-1 text-slate-500">Listen to your music. Everything stays on this computer.</p>

      {current ? (
        <section className="mt-8 rounded-2xl bg-white p-6 dark:bg-slate-900">
          <h2 className="text-lg font-semibold">Now playing</h2>
          <div className="mt-3 flex items-center gap-4">
            <Artwork path={current.artworkPath} alt={current.title} className="h-16 w-16" />
            <div>
              <p className="text-xl font-semibold">{current.title}</p>
              <p className="text-slate-500">{current.artist}</p>
            </div>
          </div>
        </section>
      ) : null}

      <section className="mt-8">
        <Header title="Recently played" to="/recent" />
        <SongRow songs={recent} onPlay={(songs, i) => void playSongs(songs, i)} />
      </section>
      <section className="mt-8">
        <Header title="Favourites" to="/favourites" />
        <SongRow songs={favourites} onPlay={(songs, i) => void playSongs(songs, i)} />
      </section>
      <section className="mt-8">
        <Header title="Playlists" to="/playlists" />
        <div className="mt-3 grid grid-cols-2 gap-4 md:grid-cols-4">
          {playlists.map((playlist: Playlist) => (
            <Link key={playlist.id} to={`/playlists/${playlist.id}`} className="rounded-2xl bg-white p-5 dark:bg-slate-900">
              <p className="text-lg font-semibold">{playlist.name}</p>
              <p className="text-sm text-slate-500">{playlist.songCount ?? 0} songs</p>
            </Link>
          ))}
          {!playlists.length ? <p className="text-slate-500">Create a playlist from the Playlists page.</p> : null}
        </div>
      </section>
      <button className="mt-8 text-brand-600" onClick={() => void addFolder()}>
        Add another music folder
      </button>
    </div>
  )
}

function Header({ title, to }: { title: string; to: string }) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="text-xl font-semibold">{title}</h2>
      <Link to={to} className="text-sm text-brand-600">
        See all
      </Link>
    </div>
  )
}

function SongRow({ songs, onPlay }: { songs: Song[]; onPlay: (songs: Song[], index: number) => void }) {
  if (!songs.length) return <p className="mt-3 text-slate-500">Nothing here yet.</p>
  return (
    <div className="mt-3 grid grid-cols-2 gap-4 md:grid-cols-4">
      {songs.map((song, index) => (
        <button
          key={song.id}
          className="rounded-2xl bg-white p-4 text-left dark:bg-slate-900"
          onClick={() => onPlay(songs, index)}
        >
          <Artwork path={song.artworkPath} alt={song.title} className="h-24 w-24" />
          <p className="mt-3 truncate font-medium">{song.title}</p>
          <p className="truncate text-sm text-slate-500">{song.artist}</p>
        </button>
      ))}
    </div>
  )
}
