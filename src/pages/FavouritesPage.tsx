import { useEffect, useState } from 'react'
import type { Song } from '@shared/types'
import { SongTable } from '../components/SongTable'
import { usePlayer } from '../contexts/PlayerContext'

export function FavouritesPage() {
  const [songs, setSongs] = useState<Song[]>([])
  const { playSongs } = usePlayer()
  const load = async () => {
    const page = await window.musicbox.getSongs({ favourite: true, limit: 10000 })
    setSongs(page.songs)
  }
  useEffect(() => {
    void load()
  }, [])
  return (
    <div className="flex h-full flex-col p-6">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-3xl font-bold">Favourites</h1>
        <div className="flex gap-2">
          <button className="rounded-xl bg-brand-600 px-4 py-2 text-white" onClick={() => void playSongs(songs, 0)}>
            Play all
          </button>
          <button
            className="rounded-xl bg-slate-100 px-4 py-2 dark:bg-slate-800"
            onClick={() => void playSongs([...songs].sort(() => Math.random() - 0.5), 0)}
          >
            Shuffle
          </button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden rounded-2xl bg-white dark:bg-slate-900">
        <SongTable songs={songs} onChanged={() => void load()} />
      </div>
    </div>
  )
}
