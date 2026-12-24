import { useLibrary } from '../contexts/LibraryContext'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useState } from 'react'

export function FoldersPage() {
  const { folders, addFolder, rescanFolder, removeFolder } = useLibrary()
  const [removeId, setRemoveId] = useState<number | null>(null)

  return (
    <div className="h-full overflow-auto p-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-3xl font-bold">Folders</h1>
        <button className="rounded-xl bg-brand-600 px-4 py-2 text-white" onClick={() => void addFolder()}>
          Add folder
        </button>
      </div>
      <div className="space-y-3">
        {folders.map((folder) => (
          <div key={folder.id} className="rounded-2xl bg-white p-5 dark:bg-slate-900">
            <p className="text-lg font-semibold">{folder.folderName}</p>
            <p className="break-all text-sm text-slate-500">{folder.folderPath}</p>
            <p className="mt-2 text-sm">
              {folder.songCount ?? 0} songs · {folder.isAvailable ? 'Available' : 'Unavailable — drive may be disconnected'}
            </p>
            <div className="mt-3 flex gap-2">
              <button className="rounded-lg bg-slate-100 px-3 py-2 text-sm dark:bg-slate-800" onClick={() => void rescanFolder(folder.id)}>
                Scan again
              </button>
              <button className="rounded-lg px-3 py-2 text-sm text-red-600" onClick={() => setRemoveId(folder.id)}>
                Stop using this folder
              </button>
            </div>
          </div>
        ))}
        {!folders.length ? <p className="text-slate-500">Add the folder where your songs are stored.</p> : null}
      </div>
      {removeId != null ? (
        <ConfirmDialog
          title="Remove this folder?"
          message="MusicBox will stop listing songs from this folder. Your original files will not be deleted."
          confirmLabel="Remove folder"
          onCancel={() => setRemoveId(null)}
          onConfirm={() => {
            void removeFolder(removeId)
            setRemoveId(null)
          }}
        />
      ) : null}
    </div>
  )
}
