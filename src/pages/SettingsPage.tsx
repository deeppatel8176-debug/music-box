import { useEffect, useState } from 'react'
import { useSettings } from '../contexts/SettingsContext'
import { useLibrary } from '../contexts/LibraryContext'
import { usePlayer } from '../contexts/PlayerContext'
import { useToast } from '../contexts/ToastContext'
import { ConfirmDialog } from '../components/ConfirmDialog'

export function SettingsPage() {
  const { settings, update } = useSettings()
  const { addFolder, folders, rescanFolder } = useLibrary()
  const { setSpeed, setVolume } = usePlayer()
  const { notify } = useToast()
  const [version, setVersion] = useState('')
  const [confirmRestore, setConfirmRestore] = useState(false)

  useEffect(() => {
    void window.musicbox.getVersion().then(setVersion)
  }, [])

  return (
    <div className="h-full overflow-auto p-6">
      <h1 className="text-3xl font-bold">Settings</h1>

      <Section title="Appearance">
        <label className="block text-sm text-slate-500">Theme</label>
        <select
          className="mt-1 h-11 rounded-xl border border-slate-300 px-3 dark:border-slate-600 dark:bg-slate-900"
          value={settings.theme}
          onChange={(e) => void update({ theme: e.target.value as typeof settings.theme })}
        >
          <option value="light">Light</option>
          <option value="dark">Dark</option>
          <option value="system">Match Windows</option>
        </select>
      </Section>

      <Section title="Playback">
        <label className="mt-2 block text-sm text-slate-500">Default volume: {Math.round(settings.defaultVolume * 100)}%</label>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={settings.defaultVolume}
          onChange={(e) => {
            const defaultVolume = Number(e.target.value)
            void update({ defaultVolume })
            setVolume(defaultVolume)
          }}
        />
        <label className="mt-4 block text-sm text-slate-500">Playback speed: {settings.playbackSpeed}x</label>
        <input
          type="range"
          min={0.5}
          max={2}
          step={0.25}
          value={settings.playbackSpeed}
          onChange={(e) => {
            const playbackSpeed = Number(e.target.value)
            void update({ playbackSpeed })
            setSpeed(playbackSpeed)
          }}
        />
        <label className="mt-4 block text-sm text-slate-500">When MusicBox opens</label>
        <select
          className="mt-1 h-11 rounded-xl border border-slate-300 px-3 dark:border-slate-600 dark:bg-slate-900"
          value={settings.defaultPlaybackMode}
          onChange={(e) => void update({ defaultPlaybackMode: e.target.value as typeof settings.defaultPlaybackMode })}
        >
          <option value="sequential">Play in order</option>
          <option value="shuffle">Shuffle</option>
        </select>
        <Toggle
          label="Remember last played song"
          checked={settings.rememberLastSong}
          onChange={(rememberLastSong) => void update({ rememberLastSong })}
        />
        <Toggle
          label="Resume from where you left off"
          checked={settings.resumePlaybackPosition}
          onChange={(resumePlaybackPosition) => void update({ resumePlaybackPosition })}
        />
        <Toggle
          label="Automatically play the next song"
          checked={settings.autoPlayNext}
          onChange={(autoPlayNext) => void update({ autoPlayNext })}
        />
      </Section>

      <Section title="Library">
        <p className="text-slate-500">{folders.length} music folder(s)</p>
        <div className="mt-3 flex gap-2">
          <button className="rounded-xl bg-brand-600 px-4 py-2 text-white" onClick={() => void addFolder()}>
            Manage / add folder
          </button>
          <button
            className="rounded-xl bg-slate-100 px-4 py-2 dark:bg-slate-800"
            onClick={async () => {
              for (const folder of folders) await rescanFolder(folder.id)
              notify('Library scan finished', 'success')
            }}
          >
            Rescan library
          </button>
        </div>
      </Section>

      <Section title="Application">
        <Toggle
          label="Minimize to the notification area instead of closing"
          checked={settings.minimizeToTray}
          onChange={(minimizeToTray) => void update({ minimizeToTray })}
        />
        <Toggle
          label="Start MusicBox when Windows starts"
          checked={settings.startWithWindows}
          onChange={(startWithWindows) => void update({ startWithWindows })}
        />
        <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800">
          <p className="font-semibold">Keyboard shortcuts</p>
          <ul className="mt-2 space-y-1 text-slate-600 dark:text-slate-300">
            <li>Space — Play or pause</li>
            <li>Ctrl + Right — Next song</li>
            <li>Ctrl + Left — Previous song</li>
            <li>Ctrl + Up / Down — Volume</li>
            <li>Ctrl + F — Search</li>
            <li>Ctrl + O — Open music files</li>
            <li>Ctrl + Shift + O — Select a music folder</li>
          </ul>
        </div>
      </Section>

      <Section title="Backup and restore">
        <p className="text-slate-500">Saves your library list and playlists. Original MP3 files are not copied.</p>
        <div className="mt-3 flex gap-2">
          <button
            className="rounded-xl bg-brand-600 px-4 py-2 text-white"
            onClick={async () => {
              const path = await window.musicbox.exportBackup()
              if (path) notify(`Backup saved to ${path}`, 'success')
            }}
          >
            Backup library
          </button>
          <button className="rounded-xl bg-slate-100 px-4 py-2 dark:bg-slate-800" onClick={() => setConfirmRestore(true)}>
            Restore backup
          </button>
        </div>
      </Section>

      <Section title="About">
        <p>MusicBox {version}</p>
        <p className="text-slate-500">Offline music player. No account, no internet required.</p>
        <button className="mt-3 rounded-lg text-sm text-brand-600" onClick={() => void window.musicbox.openLogs()}>
          Open log folder
        </button>
      </Section>

      {confirmRestore ? (
        <ConfirmDialog
          title="Restore a backup?"
          message="This replaces MusicBox library information. Your original music files will not be deleted."
          confirmLabel="Choose backup file"
          onCancel={() => setConfirmRestore(false)}
          onConfirm={async () => {
            setConfirmRestore(false)
            const result = await window.musicbox.restoreBackup()
            if (result.restored) notify('Backup restored', 'success')
          }}
        />
      ) : null}
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8 max-w-2xl rounded-2xl bg-white p-6 dark:bg-slate-900">
      <h2 className="mb-3 text-xl font-semibold">{title}</h2>
      {children}
    </section>
  )
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="mt-3 flex items-center gap-3 text-base">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  )
}
