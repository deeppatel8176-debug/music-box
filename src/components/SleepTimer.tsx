import { useState } from 'react'
import { usePlayer } from '../contexts/PlayerContext'
import { formatTime } from '../utils/format'

export function SleepTimerControl() {
  const { sleepRemaining, startSleepTimer, cancelSleepTimer } = usePlayer()
  const [custom, setCustom] = useState(20)
  const [open, setOpen] = useState(false)

  return (
    <div className="relative">
      <button className="rounded-lg bg-slate-100 px-3 py-2 text-sm dark:bg-slate-800" onClick={() => setOpen((v) => !v)}>
        {sleepRemaining != null ? `Sleep ${formatTime(sleepRemaining)}` : 'Sleep timer'}
      </button>
      {open ? (
        <div className="absolute right-0 z-20 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-3 shadow-lg dark:border-slate-700 dark:bg-slate-900">
          {[15, 30, 45, 60].map((m) => (
            <button
              key={m}
              className="mb-1 block w-full rounded-md px-2 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
              onClick={() => {
                startSleepTimer(m)
                setOpen(false)
              }}
            >
              {m} minutes
            </button>
          ))}
          <div className="mt-2 flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={180}
              value={custom}
              onChange={(e) => setCustom(Number(e.target.value))}
              className="w-20 rounded-md border border-slate-300 px-2 py-1 text-sm dark:border-slate-600 dark:bg-slate-800"
            />
            <button
              className="text-sm text-brand-600"
              onClick={() => {
                startSleepTimer(custom)
                setOpen(false)
              }}
            >
              Set
            </button>
          </div>
          {sleepRemaining != null ? (
            <button className="mt-2 text-sm text-red-500" onClick={cancelSleepTimer}>
              Cancel timer
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
