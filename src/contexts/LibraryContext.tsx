import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { FolderRecord, Playlist, ScanProgress, Song, SongQuery } from '@shared/types'
import { useToast } from './ToastContext'

interface LibraryContextValue {
  songCount: number
  folders: FolderRecord[]
  playlists: Playlist[]
  scan: ScanProgress | null
  refresh: () => Promise<void>
  addFolder: () => Promise<void>
  addFiles: () => Promise<void>
  rescanFolder: (id: number) => Promise<void>
  removeFolder: (id: number) => Promise<void>
  cancelScan: () => Promise<void>
  querySongs: (query: SongQuery) => Promise<{ songs: Song[]; total: number }>
  createPlaylist: (name: string, description?: string) => Promise<Playlist>
  renamePlaylist: (id: number, name: string) => Promise<void>
  deletePlaylist: (id: number) => Promise<void>
}

const LibraryContext = createContext<LibraryContextValue | null>(null)

export function LibraryProvider({ children }: { children: ReactNode }) {
  const { notify } = useToast()
  const [songCount, setSongCount] = useState(0)
  const [folders, setFolders] = useState<FolderRecord[]>([])
  const [playlists, setPlaylists] = useState<Playlist[]>([])
  const [scan, setScan] = useState<ScanProgress | null>(null)

  const refresh = useCallback(async () => {
    const [stats, folderList, playlistList] = await Promise.all([
      window.musicbox.getStats(),
      window.musicbox.listFolders(),
      window.musicbox.listPlaylists()
    ])
    setSongCount(stats.songs)
    setFolders(folderList)
    setPlaylists(playlistList)
  }, [])

  useEffect(() => {
    void refresh()
    const offScan = window.musicbox.onScanProgress(setScan)
    const offAvail = window.musicbox.onAvailability((payload) => {
      if (payload.disconnected.length) {
        notify(
          `A music drive was disconnected. Songs from ${payload.disconnected.length} folder(s) are temporarily unavailable.`,
          'info'
        )
      }
      if (payload.restored.length) {
        notify('A music drive is back. Those songs are available again.', 'success')
      }
      void refresh()
    })
    return () => {
      offScan()
      offAvail()
    }
  }, [notify, refresh])

  const runScan = useCallback(
    async (work: () => Promise<unknown>) => {
      try {
        await work()
        await refresh()
      } catch (error) {
        notify(error instanceof Error ? error.message : 'Could not add music', 'error')
      }
    },
    [notify, refresh]
  )

  const addFolder = useCallback(async () => {
    const folder = await window.musicbox.selectFolder()
    if (!folder) return
    await runScan(() => window.musicbox.scanFolder(folder))
  }, [runScan])

  const addFiles = useCallback(async () => {
    const files = await window.musicbox.selectFiles()
    if (!files.length) return
    await runScan(() => window.musicbox.scanFiles(files))
  }, [runScan])

  const rescanFolder = useCallback(
    async (id: number) => {
      await runScan(() => window.musicbox.rescanFolder(id))
    },
    [runScan]
  )

  const removeFolder = useCallback(
    async (id: number) => {
      await window.musicbox.removeFolder(id)
      await refresh()
    },
    [refresh]
  )

  const cancelScan = useCallback(async () => {
    await window.musicbox.cancelScan()
  }, [])

  const querySongs = useCallback(async (query: SongQuery) => {
    return window.musicbox.getSongs(query)
  }, [])

  const createPlaylist = useCallback(
    async (name: string, description?: string) => {
      const playlist = await window.musicbox.createPlaylist(name, description)
      await refresh()
      return playlist
    },
    [refresh]
  )

  const renamePlaylist = useCallback(
    async (id: number, name: string) => {
      await window.musicbox.renamePlaylist(id, name)
      await refresh()
    },
    [refresh]
  )

  const deletePlaylist = useCallback(
    async (id: number) => {
      await window.musicbox.deletePlaylist(id)
      await refresh()
    },
    [refresh]
  )

  const value = useMemo(
    () => ({
      songCount,
      folders,
      playlists,
      scan,
      refresh,
      addFolder,
      addFiles,
      rescanFolder,
      removeFolder,
      cancelScan,
      querySongs,
      createPlaylist,
      renamePlaylist,
      deletePlaylist
    }),
    [
      songCount,
      folders,
      playlists,
      scan,
      refresh,
      addFolder,
      addFiles,
      rescanFolder,
      removeFolder,
      cancelScan,
      querySongs,
      createPlaylist,
      renamePlaylist,
      deletePlaylist
    ]
  )

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>
}

export function useLibrary(): LibraryContextValue {
  const ctx = useContext(LibraryContext)
  if (!ctx) throw new Error('useLibrary must be used inside LibraryProvider')
  return ctx
}
