import { BrowserWindow, app, dialog, ipcMain, shell } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import {
  addSongsToPlaylist,
  allowedRoots,
  createPlaylist,
  deletePlaylist,
  getAlbums,
  getArtists,
  getGenres,
  getHistory,
  getPlaybackState,
  getPlaylist,
  getSettings,
  getSongById,
  getSongByPath,
  getSongsByIds,
  libraryStats,
  listFolders,
  listPlaylists,
  querySongs,
  recordPlay,
  removeFolder,
  removeSongFromLibrary,
  removeSongFromPlaylist,
  renamePlaylist,
  reorderPlaylist,
  savePlaybackState,
  saveSettings,
  toggleFavourite,
  getDatabasePath,
  songCount
} from '../db/database'
import { cancelScan, getScanProgress, scanFiles, scanFolder } from '../scanner'
import { logger } from '../logger'
import { isAllowedFilePath } from '../../shared/pathGuard'
import { artUrl, songUrl } from '../protocol'
import type { AppSettings, SongQuery } from '../../shared/types'
import { refreshFolderAvailability } from '../availability'

function validateSongAccess(id: number): void {
  const song = getSongById(id)
  if (!song) throw new Error('Song not found')
  if (!isAllowedFilePath(song.filePath, allowedRoots())) {
    throw new Error('Access to this file is not allowed')
  }
}

export function registerIpc(): void {
  ipcMain.handle('dialog:openFolder', async () => {
    const win = BrowserWindow.getFocusedWindow()
    const result = await dialog.showOpenDialog(win ?? (undefined as never), {
      title: 'Select a music folder',
      properties: ['openDirectory']
    })
    if (result.canceled || !result.filePaths[0]) return null
    return result.filePaths[0]
  })

  ipcMain.handle('dialog:openFiles', async () => {
    const win = BrowserWindow.getFocusedWindow()
    const result = await dialog.showOpenDialog(win ?? (undefined as never), {
      title: 'Select music files',
      properties: ['openFile', 'multiSelections'],
      filters: [
        {
          name: 'Audio',
          extensions: ['mp3', 'wav', 'flac', 'm4a', 'aac', 'ogg', 'opus']
        }
      ]
    })
    if (result.canceled) return []
    return result.filePaths
  })

  ipcMain.handle('scan:folder', async (_e, folderPath: string) => {
    if (!folderPath) throw new Error('No folder selected')
    return scanFolder(folderPath)
  })

  ipcMain.handle('scan:files', async (_e, files: string[]) => {
    return scanFiles(files ?? [])
  })

  ipcMain.handle('scan:cancel', async () => cancelScan())
  ipcMain.handle('scan:progress', async () => getScanProgress())

  ipcMain.handle('library:songs', async (_e, query: SongQuery) => querySongs(query ?? {}))
  ipcMain.handle('library:song', async (_e, id: number) => getSongById(id))
  ipcMain.handle('library:songsByIds', async (_e, ids: number[]) => getSongsByIds(ids ?? []))
  ipcMain.handle('library:genres', async () => getGenres())
  ipcMain.handle('library:albums', async () => getAlbums())
  ipcMain.handle('library:artists', async () => getArtists())
  ipcMain.handle('library:stats', async () => libraryStats())
  ipcMain.handle('library:count', async () => songCount())
  ipcMain.handle('library:removeSong', async (_e, id: number) => {
    validateSongAccess(id)
    removeSongFromLibrary(id)
  })
  ipcMain.handle('library:mediaUrl', async (_e, id: number) => {
    validateSongAccess(id)
    return songUrl(id)
  })
  ipcMain.handle('library:artUrl', async (_e, artworkPath: string | null) => artUrl(artworkPath))
  ipcMain.handle('library:showInFolder', async (_e, id: number) => {
    const song = getSongById(id)
    if (song) await shell.showItemInFolder(song.filePath)
  })

  ipcMain.handle('folders:list', async () => listFolders())
  ipcMain.handle('folders:remove', async (_e, id: number) => removeFolder(id))
  ipcMain.handle('folders:rescan', async (_e, id: number) => {
    const folder = listFolders().find((f) => f.id === id)
    if (!folder) throw new Error('Folder not found')
    return scanFolder(folder.folderPath)
  })
  ipcMain.handle('folders:refreshAvailability', async () => refreshFolderAvailability())

  ipcMain.handle('playlists:list', async () => listPlaylists())
  ipcMain.handle('playlists:create', async (_e, name: string, description?: string) =>
    createPlaylist(name, description)
  )
  ipcMain.handle('playlists:rename', async (_e, id: number, name: string, description?: string) =>
    renamePlaylist(id, name, description)
  )
  ipcMain.handle('playlists:delete', async (_e, id: number) => deletePlaylist(id))
  ipcMain.handle('playlists:get', async (_e, id: number) => getPlaylist(id))
  ipcMain.handle('playlists:addSongs', async (_e, playlistId: number, songIds: number[]) =>
    addSongsToPlaylist(playlistId, songIds)
  )
  ipcMain.handle('playlists:removeSong', async (_e, playlistId: number, songId: number) =>
    removeSongFromPlaylist(playlistId, songId)
  )
  ipcMain.handle('playlists:reorder', async (_e, playlistId: number, songIds: number[]) =>
    reorderPlaylist(playlistId, songIds)
  )

  ipcMain.handle('favourites:toggle', async (_e, songId: number) => toggleFavourite(songId))
  ipcMain.handle('history:list', async () => getHistory())
  ipcMain.handle('history:recordPlay', async (_e, songId: number, duration: number) => {
    if (duration < 30) return false
    recordPlay(songId, duration)
    return true
  })

  ipcMain.handle('settings:get', async () => getSettings())
  ipcMain.handle('settings:save', async (_e, settings: AppSettings) => {
    saveSettings(settings)
    app.setLoginItemSettings({ openAtLogin: Boolean(settings.startWithWindows) })
  })

  ipcMain.handle('playback:get', async () => getPlaybackState())
  ipcMain.handle('playback:save', async (_e, state) => savePlaybackState(state))

  ipcMain.handle('backup:export', async () => {
    const win = BrowserWindow.getFocusedWindow()
    const result = await dialog.showSaveDialog(win ?? (undefined as never), {
      title: 'Backup MusicBox library',
      defaultPath: 'musicbox-backup.json',
      filters: [{ name: 'MusicBox backup', extensions: ['json'] }]
    })
    if (result.canceled || !result.filePath) return null
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: getSettings(),
      playback: getPlaybackState(),
      folders: listFolders(),
      playlists: listPlaylists().map((playlist) => ({
        ...playlist,
        songPaths: querySongs({ playlistId: playlist.id, limit: 100000 }).songs.map((s) => s.filePath)
      })),
      songs: querySongs({ limit: 100000 }).songs.map((s) => ({
        title: s.title,
        artist: s.artist,
        album: s.album,
        genre: s.genre,
        duration: s.duration,
        trackNumber: s.trackNumber,
        year: s.year,
        filePath: s.filePath,
        fileSize: s.fileSize,
        dateAdded: s.dateAdded,
        lastModified: s.lastModified,
        playCount: s.playCount,
        lastPlayed: s.lastPlayed
      })),
      favourites: querySongs({ favourite: true, limit: 100000 }).songs.map((s) => s.filePath)
    }
    fs.writeFileSync(result.filePath, JSON.stringify(payload, null, 2), 'utf8')
    logger.info('Backup written', { path: result.filePath })
    return result.filePath
  })

  ipcMain.handle('backup:restore', async () => {
    const win = BrowserWindow.getFocusedWindow()
    const picked = await dialog.showOpenDialog(win ?? (undefined as never), {
      title: 'Restore MusicBox backup',
      properties: ['openFile'],
      filters: [{ name: 'MusicBox backup', extensions: ['json'] }]
    })
    if (picked.canceled || !picked.filePaths[0]) return { restored: false }
    const confirm = await dialog.showMessageBox(win ?? (undefined as never), {
      type: 'warning',
      buttons: ['Cancel', 'Restore'],
      defaultId: 0,
      cancelId: 0,
      title: 'Restore backup',
      message: 'Restore this backup?',
      detail:
        'This replaces playlists, favourites, and library information stored by MusicBox. Your original music files are not changed.'
    })
    if (confirm.response !== 1) return { restored: false }

    const raw = JSON.parse(fs.readFileSync(picked.filePaths[0], 'utf8')) as {
      folders?: { folderPath: string; folderName: string }[]
      songs?: { filePath: string }[]
      playlists?: { name: string; description?: string; songPaths?: string[] }[]
      favourites?: string[]
    }
    for (const folder of raw.folders ?? []) {
      if (fs.existsSync(folder.folderPath)) {
        await scanFolder(folder.folderPath)
      }
    }
    if (!raw.folders?.length && raw.songs?.length) {
      await scanFiles(raw.songs.map((s) => s.filePath).filter((p) => fs.existsSync(p)))
    }
    for (const playlist of raw.playlists ?? []) {
      const created = createPlaylist(playlist.name, playlist.description)
      const ids = (playlist.songPaths ?? [])
        .map((p) => getSongByPath(p)?.id)
        .filter((id): id is number => Boolean(id))
      if (ids.length) addSongsToPlaylist(created.id, ids)
    }
    for (const favPath of raw.favourites ?? []) {
      const song = getSongByPath(favPath)
      if (song) toggleFavourite(song.id)
    }
    logger.info('Backup restore finished', { path: picked.filePaths[0] })
    return { restored: true }
  })

  ipcMain.handle('app:version', async () => app.getVersion())
  ipcMain.handle('app:openLogs', async () => {
    const dir = path.join(app.getPath('userData'), 'logs')
    await shell.openPath(dir)
  })
  ipcMain.handle('app:dbPath', async () => getDatabasePath())
}
