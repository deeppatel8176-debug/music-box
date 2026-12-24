import { useLibrary } from '../contexts/LibraryContext'

export function ScanBanner() {
  const { scan, cancelScan } = useLibrary()
  if (!scan || (!scan.running && scan.phase === 'idle')) return null
  if (!scan.running && scan.phase !== 'Scan complete' && scan.phase !== 'Import complete' && scan.phase !== 'Scan cancelled' && scan.phase !== 'Scan failed') {
    if (!scan.filesDiscovered && !scan.filesImported) return null
  }
  if (!scan.running && scan.phase === 'idle') return null

  return (
    <div className="border-b border-blue-100 bg-blue-50 px-6 py-3 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="font-medium">{scan.phase}</p>
          <p>
            Found {scan.filesDiscovered} · Imported {scan.filesImported} · Already in library {scan.duplicates} ·
            Unsupported {scan.unsupported} · Failed {scan.failed}
            {scan.currentFile ? ` · ${scan.currentFile}` : ''}
          </p>
        </div>
        {scan.running ? (
          <button className="rounded-lg bg-white px-3 py-1.5 text-sm dark:bg-slate-700" onClick={() => void cancelScan()}>
            Cancel scanning
          </button>
        ) : null}
      </div>
    </div>
  )
}
