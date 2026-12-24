import { FolderOpen, FileMusic } from 'lucide-react'
import { useLibrary } from '../contexts/LibraryContext'

export function WelcomePage() {
  const { addFolder, addFiles } = useLibrary()
  return (
    <div className="flex h-full items-center justify-center p-8">
      <div className="max-w-xl rounded-3xl bg-white p-10 text-center shadow-sm dark:bg-slate-900">
        <h1 className="text-4xl font-bold text-slate-900 dark:text-white">Welcome to MusicBox</h1>
        <p className="mt-4 text-lg leading-relaxed text-slate-600 dark:text-slate-300">
          Your personal music player. Select your music folder to get started.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <button
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 py-3 text-lg text-white"
            onClick={() => void addFolder()}
          >
            <FolderOpen className="h-5 w-5" />
            Add Music Folder
          </button>
          <button
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 px-6 py-3 text-lg dark:border-slate-600"
            onClick={() => void addFiles()}
          >
            <FileMusic className="h-5 w-5" />
            Browse Music Files
          </button>
        </div>
      </div>
    </div>
  )
}
