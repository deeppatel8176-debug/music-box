import { contextBridge, ipcRenderer } from 'electron'
import type {
  AppSettings,
  PlaybackStateRow,
  ScanProgress,
  SongQuery
} from '../shared/types'

const api = {
  selectFolder: () => ipcRenderer.invoke('dialog:openFolder') as Promise<string | null>,
  selectFiles: () => ipcRenderer.invoke('dialog:openFiles') as Promise<string[]>,
  scanFolder: (folderPath: string) => ipcRenderer.invoke('scan:folder', folderPath),
  scanFiles: (files: string[]) => ipcRenderer.invoke('scan:files', files),
  cancelScan: () => ipcRenderer.invoke('scan:cancel'),
  getScanProgress: () => ipcRenderer.invoke('scan:progress') as Promise<ScanProgress>,
  onScanProgress: (callback: (progress: ScanProgress) => void) => {
    const listener = (_event: unknown, progress: ScanProgress) => callback(progress)
    ipcRenderer.on('scan:progress', listener)
    return () => ipcRenderer.removeListener('scan:progress', listener)
  },
  getSongs: (query: SongQuery) => ipcRenderer.invoke('library:songs', query),
  getSong: (id: number) => ipcRenderer.invoke('library:song', id),
  getSongsByIds: (ids: number[]) => ipcRenderer.invoke('library:songsByIds', ids),
  getGenres: () => ipcRenderer.invoke('library:genres'),
  getAlbums: () => ipcRenderer.invoke('library:albums'),
  getArtists: () => ipcRenderer.invoke('library:artists'),
  getStats: () => ipcRenderer.invoke('library:stats'),
  removeSong: (id: number) => ipcRenderer.invoke('library:removeSong', id),
  mediaUrl: (id: number) => ipcRenderer.invoke('library:mediaUrl', id) as Promise<string>,
  artUrl: (artworkPath: string | null) => ipcRenderer.invoke('library:artUrl', artworkPath) as Promise<string | null>,
  showInFolder: (id: number) => ipcRenderer.invoke('library:showInFolder', id),
  listFolders: () => ipcRenderer.invoke('folders:list'),
  removeFolder: (id: number) => ipcRenderer.invoke('folders:remove', id),
  rescanFolder: (id: number) => ipcRenderer.invoke('folders:rescan', id),
  refreshAvailability: () => ipcRenderer.invoke('folders:refreshAvailability'),
  onAvailability: (callback: (payload: { disconnected: string[]; restored: string[] }) => void) => {
    const listener = (_e: unknown, payload: { disconnected: string[]; restored: string[] }) => callback(payload)
    ipcRenderer.on('folders:availability', listener)
    return () => ipcRenderer.removeListener('folders:availability', listener)
  },
  listPlaylists: () => ipcRenderer.invoke('playlists:list'),
  createPlaylist: (name: string, description?: string) => ipcRenderer.invoke('playlists:create', name, description),
  renamePlaylist: (id: number, name: string, description?: string) =>
    ipcRenderer.invoke('playlists:rename', id, name, description),
  deletePlaylist: (id: number) => ipcRenderer.invoke('playlists:delete', id),
  getPlaylist: (id: number) => ipcRenderer.invoke('playlists:get', id),
  addSongsToPlaylist: (playlistId: number, songIds: number[]) =>
    ipcRenderer.invoke('playlists:addSongs', playlistId, songIds),
  removeFromPlaylist: (playlistId: number, songId: number) =>
    ipcRenderer.invoke('playlists:removeSong', playlistId, songId),
  reorderPlaylist: (playlistId: number, songIds: number[]) =>
    ipcRenderer.invoke('playlists:reorder', playlistId, songIds),
  toggleFavourite: (songId: number) => ipcRenderer.invoke('favourites:toggle', songId) as Promise<boolean>,
  getHistory: () => ipcRenderer.invoke('history:list'),
  recordPlay: (songId: number, duration: number) => ipcRenderer.invoke('history:recordPlay', songId, duration),
  getSettings: () => ipcRenderer.invoke('settings:get') as Promise<AppSettings>,
  saveSettings: (settings: AppSettings) => ipcRenderer.invoke('settings:save', settings),
  getPlaybackState: () => ipcRenderer.invoke('playback:get') as Promise<PlaybackStateRow>,
  savePlaybackState: (state: Omit<PlaybackStateRow, 'updatedAt'>) => ipcRenderer.invoke('playback:save', state),
  exportBackup: () => ipcRenderer.invoke('backup:export') as Promise<string | null>,
  restoreBackup: () => ipcRenderer.invoke('backup:restore') as Promise<{ restored: boolean }>,
  getVersion: () => ipcRenderer.invoke('app:version') as Promise<string>,
  openLogs: () => ipcRenderer.invoke('app:openLogs'),
  getDbPath: () => ipcRenderer.invoke('app:dbPath') as Promise<string>
}

contextBridge.exposeInMainWorld('musicbox', api)

export type MusicBoxApi = typeof api
