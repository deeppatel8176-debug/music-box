import fs from 'node:fs/promises'
import fsSync from 'node:fs'
import path from 'node:path'
import { parseFile } from 'music-metadata'
import { BrowserWindow, app } from 'electron'
import { AUDIO_EXTENSIONS, type ScanProgress } from '../shared/types'
import { logger } from './logger'
import {
  addFolder,
  markMissingByFolder,
  setFolderAvailable,
  upsertSong
} from './db/database'

let cancelled = false
let running = false

const progress: ScanProgress = {
  running: false,
  phase: 'idle',
  filesDiscovered: 0,
  filesImported: 0,
  duplicates: 0,
  unsupported: 0,
  failed: 0
}

function sendProgress(): void {
  for (const win of BrowserWindow.getAllWindows()) {
    win.webContents.send('scan:progress', { ...progress })
  }
}

export function getScanProgress(): ScanProgress {
  return { ...progress }
}

export function cancelScan(): void {
  cancelled = true
  progress.cancelled = true
  progress.phase = 'Cancelling…'
  sendProgress()
}

function artworkDir(): string {
  const dir = path.join(app.getPath('userData'), 'artwork')
  fsSync.mkdirSync(dir, { recursive: true })
  return dir
}

async function walk(dir: string, files: string[]): Promise<void> {
  if (cancelled) return
  let entries: fsSync.Dirent[]
  try {
    entries = await fs.readdir(dir, { withFileTypes: true })
  } catch (error) {
    logger.warn('Cannot read folder', { dir, error: String(error) })
    return
  }
  for (const entry of entries) {
    if (cancelled) return
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      await walk(full, files)
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase()
      if ((AUDIO_EXTENSIONS as readonly string[]).includes(ext)) {
        files.push(full)
        progress.filesDiscovered = files.length
        if (files.length % 25 === 0) sendProgress()
      } else if (['.mp4', '.avi', '.mkv', '.jpg', '.png', '.txt', '.nfo'].includes(ext)) {
        progress.unsupported += 1
      }
    }
  }
}

async function saveArtwork(filePath: string, picture?: { data: Uint8Array; format?: string }): Promise<string | null> {
  if (!picture) return null
  try {
    const ext = picture.format?.includes('png') ? '.png' : '.jpg'
    const hash = Buffer.from(filePath).toString('base64url').slice(0, 48)
    const out = path.join(artworkDir(), `${hash}${ext}`)
    await fs.writeFile(out, Buffer.from(picture.data))
    return out
  } catch (error) {
    logger.warn('Artwork extract failed', { filePath, error: String(error) })
    return null
  }
}

export async function scanFolder(folderPath: string): Promise<ScanProgress> {
  if (running) throw new Error('A scan is already running')
  running = true
  cancelled = false
  Object.assign(progress, {
    running: true,
    phase: 'Looking for songs…',
    filesDiscovered: 0,
    filesImported: 0,
    duplicates: 0,
    unsupported: 0,
    failed: 0,
    cancelled: false,
    currentFile: undefined
  })
  sendProgress()

  try {
    const stat = await fs.stat(folderPath)
    if (!stat.isDirectory()) throw new Error('That is not a folder')

    const folder = addFolder(folderPath, path.basename(folderPath))
    const files: string[] = []
    await walk(folderPath, files)
    if (cancelled) {
      progress.running = false
      progress.phase = 'Scan cancelled'
      sendProgress()
      return { ...progress }
    }

    progress.phase = 'Reading song information…'
    sendProgress()
    const present = new Set<string>()

    for (const file of files) {
      if (cancelled) break
      progress.currentFile = path.basename(file)
      sendProgress()
      present.add(file)
      try {
        const st = await fs.stat(file)
        const meta = await parseFile(file, { duration: true, skipCovers: false })
        const common = meta.common
        const title = common.title?.trim() || path.parse(file).name
        const artwork = await saveArtwork(file, common.picture?.[0])
        const result = upsertSong({
          title,
          artist: common.artist?.trim() || common.albumartist?.trim() || 'Unknown Artist',
          album: common.album?.trim() || 'Unknown Album',
          genre: common.genre?.[0]?.trim() || '',
          duration: meta.format.duration ?? 0,
          trackNumber: common.track?.no ?? null,
          year: common.year ?? null,
          filePath: file,
          artworkPath: artwork,
          fileSize: st.size,
          lastModified: st.mtime.toISOString(),
          folderId: folder.id
        })
        if (result.inserted) progress.filesImported += 1
        else progress.duplicates += 1
      } catch (error) {
        progress.failed += 1
        logger.warn('Failed to import file', { file, error: String(error) })
      }
    }

    if (!cancelled) {
      markMissingByFolder(folder.id, present)
      setFolderAvailable(folder.id, true, new Date().toISOString())
      progress.phase = 'Scan complete'
    } else {
      progress.phase = 'Scan cancelled'
    }
  } catch (error) {
    logger.error('Scan failed', { folderPath, error: String(error) })
    progress.phase = 'Scan failed'
    throw error
  } finally {
    progress.running = false
    progress.currentFile = undefined
    running = false
    sendProgress()
  }
  return { ...progress }
}

export async function scanFiles(filePaths: string[]): Promise<ScanProgress> {
  if (running) throw new Error('A scan is already running')
  running = true
  cancelled = false
  Object.assign(progress, {
    running: true,
    phase: 'Importing selected songs…',
    filesDiscovered: filePaths.length,
    filesImported: 0,
    duplicates: 0,
    unsupported: 0,
    failed: 0,
    cancelled: false
  })
  sendProgress()
  try {
    for (const file of filePaths) {
      if (cancelled) break
      const ext = path.extname(file).toLowerCase()
      if (!(AUDIO_EXTENSIONS as readonly string[]).includes(ext)) {
        progress.unsupported += 1
        continue
      }
      progress.currentFile = path.basename(file)
      sendProgress()
      try {
        const st = await fs.stat(file)
        const meta = await parseFile(file, { duration: true })
        const common = meta.common
        const artwork = await saveArtwork(file, common.picture?.[0])
        const parent = path.dirname(file)
        const folder = addFolder(parent, path.basename(parent))
        const result = upsertSong({
          title: common.title?.trim() || path.parse(file).name,
          artist: common.artist?.trim() || 'Unknown Artist',
          album: common.album?.trim() || 'Unknown Album',
          genre: common.genre?.[0]?.trim() || '',
          duration: meta.format.duration ?? 0,
          trackNumber: common.track?.no ?? null,
          year: common.year ?? null,
          filePath: file,
          artworkPath: artwork,
          fileSize: st.size,
          lastModified: st.mtime.toISOString(),
          folderId: folder.id
        })
        if (result.inserted) progress.filesImported += 1
        else progress.duplicates += 1
      } catch (error) {
        progress.failed += 1
        logger.warn('Failed to import selected file', { file, error: String(error) })
      }
    }
    progress.phase = cancelled ? 'Scan cancelled' : 'Import complete'
  } finally {
    progress.running = false
    running = false
    sendProgress()
  }
  return { ...progress }
}
