import { useEffect, useState } from 'react'
import type { Song } from '@shared/types'
import { SongTable } from '../components/SongTable'
import { usePlayer } from '../contexts/PlayerContext'

export function RecentlyPlayedPage() {
  const [songs, setSongs] = useState<Song[]>([])
  const { playSongs } = usePlayer()
  useEffect(() => {
    void window.musicbox.getSongs({ recentlyPlayed: true, limit: 500 }).then((r) => setSongs(r.songs))
  }, [])
  return (
    <Collection title="Recently Played" songs={songs} onPlay={() => void playSongs(songs, 0)} />
  )
}

export function MostPlayedPage() {
  const [songs, setSongs] = useState<Song[]>([])
  const { playSongs } = usePlayer()
  useEffect(() => {
    void window.musicbox.getSongs({ mostPlayed: true, limit: 500 }).then((r) => setSongs(r.songs))
  }, [])
  return <Collection title="Most Played" songs={songs} onPlay={() => void playSongs(songs, 0)} />
}

function Collection({ title, songs, onPlay }: { title: string; songs: Song[]; onPlay: () => void }) {
  return (
    <div className="flex h-full flex-col p-6">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-3xl font-bold">{title}</h1>
        <button className="rounded-xl bg-brand-600 px-4 py-2 text-white" onClick={onPlay}>
          Play all
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden rounded-2xl bg-white dark:bg-slate-900">
        <SongTable songs={songs} />
      </div>
    </div>
  )
}
