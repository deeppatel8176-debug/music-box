import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  Clock3,
  FolderOpen,
  Heart,
  Home,
  ListMusic,
  Music,
  Search,
  Settings,
  Disc3,
  Users,
  BarChart3
} from 'lucide-react'
import { PlayerBar } from '../components/PlayerBar'
import { QueueDrawer } from '../components/QueueDrawer'
import { EqualizerPanel } from '../components/EqualizerPanel'
import { ScanBanner } from '../components/ScanBanner'
import { SleepTimerControl } from '../components/SleepTimer'
import { useLibrary } from '../contexts/LibraryContext'
import { useEffect, useRef } from 'react'
import { usePlayer } from '../contexts/PlayerContext'
import { useSettings } from '../contexts/SettingsContext'

const nav = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/songs', label: 'All Songs', icon: Music },
  { to: '/albums', label: 'Albums', icon: Disc3 },
  { to: '/artists', label: 'Artists', icon: Users },
  { to: '/folders', label: 'Folders', icon: FolderOpen },
  { to: '/playlists', label: 'Playlists', icon: ListMusic },
  { to: '/favourites', label: 'Favourites', icon: Heart },
  { to: '/recent', label: 'Recently Played', icon: Clock3 },
  { to: '/most-played', label: 'Most Played', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings }
]

export function AppLayout() {
  const { addFolder, addFiles, songCount } = useLibrary()
  const player = usePlayer()
  const { settings } = useSettings()
  const navigate = useNavigate()
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement
      const typing = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable
      if (event.code === 'Space' && !typing) {
        event.preventDefault()
        player.togglePlay()
      }
      if (event.ctrlKey && event.key === 'ArrowRight') {
        event.preventDefault()
        player.next()
      }
      if (event.ctrlKey && event.key === 'ArrowLeft') {
        event.preventDefault()
        player.previous()
      }
      if (event.ctrlKey && event.key === 'ArrowUp') {
        event.preventDefault()
        player.setVolume(player.volume + 0.05)
      }
      if (event.ctrlKey && event.key === 'ArrowDown') {
        event.preventDefault()
        player.setVolume(player.volume - 0.05)
      }
      if (event.ctrlKey && event.key.toLowerCase() === 'f') {
        event.preventDefault()
        searchRef.current?.focus()
      }
      if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'o') {
        event.preventDefault()
        void addFolder()
      } else if (event.ctrlKey && event.key.toLowerCase() === 'o' && !event.shiftKey) {
        event.preventDefault()
        void addFiles()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [addFiles, addFolder, player])

  return (
    <div className="flex h-full flex-col bg-brand-50 text-slate-800 dark:bg-slate-950 dark:text-slate-100">
      <div className="flex min-h-0 flex-1">
        <aside className="flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="px-5 py-5">
            <p className="text-2xl font-bold text-brand-700 dark:text-white">MusicBox</p>
            <p className="text-sm text-slate-500">{songCount} songs</p>
          </div>
          <nav className="flex-1 space-y-1 px-3">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-base ${
                    isActive
                      ? 'bg-brand-50 font-semibold text-brand-700 dark:bg-slate-800 dark:text-white'
                      : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`
                }
              >
                <item.icon className="h-5 w-5" />
                {item.label}
              </NavLink>
            ))}
          </nav>
        </aside>
        <main className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-6 py-3 dark:border-slate-800 dark:bg-slate-900">
            <Search className="h-5 w-5 text-slate-400" />
            <input
              ref={searchRef}
              placeholder="Search songs, artists, or albums"
              className="h-11 flex-1 bg-transparent text-base outline-none"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  const q = (e.target as HTMLInputElement).value
                  navigate(`/songs?q=${encodeURIComponent(q)}`)
                }
              }}
            />
            <SleepTimerControl />
            <button className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white" onClick={() => void addFolder()}>
              Add Music Folder
            </button>
          </header>
          <ScanBanner />
          <div className="min-h-0 flex-1 overflow-hidden">
            <Outlet />
          </div>
        </main>
      </div>
      <PlayerBar />
      <QueueDrawer />
      <EqualizerPanel />
      {settings.playbackSpeed !== player.speed ? null : null}
    </div>
  )
}
