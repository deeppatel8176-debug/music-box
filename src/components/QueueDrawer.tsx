import { X } from 'lucide-react'
import { usePlayer } from '../contexts/PlayerContext'
import { Artwork } from './Artwork'
import { formatTime } from '../utils/format'

export function QueueDrawer() {
  const { queue, currentIndex, queueOpen, setQueueOpen, jumpTo, removeFromQueue, clearQueue, moveQueueItem } =
    usePlayer()
  if (!queueOpen) return null
  const upcoming = queue.slice(currentIndex + 1)

  return (
    <div className="fixed inset-0 z-[55] bg-black/30" onClick={() => setQueueOpen(false)}>
      <aside
        className="absolute right-0 top-0 flex h-full w-[380px] flex-col bg-white shadow-2xl dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-4 dark:border-slate-700">
          <h2 className="text-lg font-semibold">Play queue</h2>
          <div className="flex items-center gap-2">
            <button className="text-sm text-slate-500" onClick={clearQueue}>
              Clear
            </button>
            <button onClick={() => setQueueOpen(false)} aria-label="Close queue">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-auto p-3">
          {queue.map((song, index) => (
            <div
              key={`${song.id}-${index}`}
              className={`mb-1 flex items-center gap-2 rounded-lg p-2 ${index === currentIndex ? 'bg-brand-50 dark:bg-slate-800' : ''}`}
            >
              <Artwork path={song.artworkPath} alt={song.title} className="h-9 w-9" />
              <button className="min-w-0 flex-1 text-left" onClick={() => jumpTo(index)}>
                <p className="truncate text-sm font-medium">{song.title}</p>
                <p className="truncate text-xs text-slate-500">
                  {song.artist} · {formatTime(song.duration)}
                </p>
              </button>
              {index > currentIndex ? (
                <>
                  <button className="text-xs text-slate-500" onClick={() => moveQueueItem(index, Math.max(currentIndex + 1, index - 1))}>
                    Up
                  </button>
                  <button className="text-xs text-slate-500" onClick={() => moveQueueItem(index, Math.min(queue.length - 1, index + 1))}>
                    Down
                  </button>
                </>
              ) : null}
              {index !== currentIndex ? (
                <button className="text-xs text-red-500" onClick={() => removeFromQueue(index)}>
                  Remove
                </button>
              ) : null}
            </div>
          ))}
          {!queue.length ? <p className="p-4 text-slate-500">The queue is empty.</p> : null}
          {upcoming.length ? (
            <p className="mt-4 px-2 text-xs uppercase tracking-wide text-slate-400">{upcoming.length} upcoming</p>
          ) : null}
        </div>
      </aside>
    </div>
  )
}
