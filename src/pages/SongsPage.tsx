import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { Song, SortKey } from '@shared/types'
import { SongTable } from '../components/SongTable'
import { useLibrary } from '../contexts/LibraryContext'
import { usePlayer } from '../contexts/PlayerContext'

export function SongsPage() {
  const [params] = useSearchParams()
  const initial = params.get('q') ?? ''
  const { querySongs } = useLibrary()
  const { playSongs } = usePlayer()
  const [search, setSearch] = useState(initial)
  const [sort, setSort] = useState<SortKey>('title')
  const [genre, setGenre] = useState('')
  const [genres, setGenres] = useState<string[]>([])
  const [songs, setSongs] = useState<Song[]>([])
  const [total, setTotal] = useState(0)

  const query = useMemo(
    () => ({ search, sort, dir: sort === 'date_added' || sort === 'duration' ? 'desc' as const : 'asc' as const, genre: genre || undefined, limit: 10000 }),
    [search, sort, genre]
  )

  const load = async () => {
    const page = await querySongs(query)
    setSongs(page.songs)
    setTotal(page.total)
  }

  useEffect(() => {
    setSearch(initial)
  }, [initial])

  useEffect(() => {
    void window.musicbox.getGenres().then(setGenres)
  }, [])

  useEffect(() => {
    void load()
  }, [query])

  return (
    <div className="flex h-full flex-col p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">All Songs</h1>
          <p className="text-slate-500">{total} songs in your library</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by song, artist, or album"
            className="h-11 w-72 rounded-xl border border-slate-300 px-3 dark:border-slate-600 dark:bg-slate-900"
          />
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="h-11 rounded-xl border border-slate-300 px-3 dark:border-slate-600 dark:bg-slate-900"
          >
            <option value="title">A to Z</option>
            <option value="date_added">Recently added</option>
            <option value="duration">Duration</option>
            <option value="artist">Artist</option>
            <option value="album">Album</option>
          </select>
          <select
            value={genre}
            onChange={(e) => setGenre(e.target.value)}
            className="h-11 rounded-xl border border-slate-300 px-3 dark:border-slate-600 dark:bg-slate-900"
          >
            <option value="">All genres</option>
            {genres.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
          <button
            className="h-11 rounded-xl bg-brand-600 px-4 text-white"
            onClick={() => void playSongs(songs, 0)}
            disabled={!songs.length}
          >
            Play all
          </button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden rounded-2xl bg-white dark:bg-slate-900">
        <SongTable songs={songs} onChanged={() => void load()} />
      </div>
    </div>
  )
}
