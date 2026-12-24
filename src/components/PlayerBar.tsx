import {
  ListMusic,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX
} from 'lucide-react'
import { Artwork } from './Artwork'
import { formatTime } from '../utils/format'
import { usePlayer } from '../contexts/PlayerContext'

export function PlayerBar() {
  const {
    current,
    isPlaying,
    currentTime,
    duration,
    volume,
    muted,
    shuffle,
    repeat,
    togglePlay,
    previous,
    next,
    seek,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    setQueueOpen,
    setEqOpen
  } = usePlayer()

  return (
    <footer className="grid h-[92px] grid-cols-[1.2fr_1.6fr_1fr] items-center gap-4 border-t border-slate-200 bg-white px-5 dark:border-slate-700 dark:bg-slate-900">
      <div className="flex min-w-0 items-center gap-3">
        <Artwork path={current?.artworkPath} alt={current?.title ?? 'No song'} className="h-14 w-14" />
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-slate-900 dark:text-white">{current?.title ?? 'No song selected'}</p>
          <p className="truncate text-sm text-slate-500">{current?.artist ?? 'Choose a song to start listening'}</p>
        </div>
      </div>

      <div className="flex flex-col items-center gap-1">
        <div className="flex items-center gap-3">
          <IconButton active={shuffle} label="Shuffle" onClick={toggleShuffle}>
            <Shuffle className="h-5 w-5" />
          </IconButton>
          <IconButton label="Previous" onClick={previous}>
            <SkipBack className="h-6 w-6" />
          </IconButton>
          <button
            className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-600 text-white shadow"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6 translate-x-[1px]" />}
          </button>
          <IconButton label="Next" onClick={next}>
            <SkipForward className="h-6 w-6" />
          </IconButton>
          <IconButton active={repeat !== 'off'} label="Repeat" onClick={cycleRepeat}>
            {repeat === 'one' ? <Repeat1 className="h-5 w-5" /> : <Repeat className="h-5 w-5" />}
          </IconButton>
        </div>
        <div className="flex w-full items-center gap-2 text-xs text-slate-500">
          <span className="w-10 text-right">{formatTime(currentTime)}</span>
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={Math.min(currentTime, duration || 0)}
            onChange={(e) => seek(Number(e.target.value))}
            className="h-2 flex-1"
            aria-label="Song progress"
          />
          <span className="w-10">{formatTime(duration)}</span>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2">
        <IconButton label="Equalizer" onClick={() => setEqOpen(true)}>
          <SlidersHorizontal className="h-5 w-5" />
        </IconButton>
        <IconButton label="Queue" onClick={() => setQueueOpen(true)}>
          <ListMusic className="h-5 w-5" />
        </IconButton>
        <button onClick={toggleMute} aria-label="Mute" className="rounded-md p-2 text-slate-600 dark:text-slate-300">
          {muted || volume === 0 ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </button>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={muted ? 0 : volume}
          onChange={(e) => setVolume(Number(e.target.value))}
          className="w-28"
          aria-label="Volume"
        />
      </div>
    </footer>
  )
}

function IconButton({
  children,
  onClick,
  label,
  active
}: {
  children: React.ReactNode
  onClick: () => void
  label: string
  active?: boolean
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className={`rounded-full p-2 ${active ? 'text-brand-600' : 'text-slate-600 dark:text-slate-300'}`}
    >
      {children}
    </button>
  )
}
