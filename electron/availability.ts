import fs from 'node:fs'
import { BrowserWindow } from 'electron'
import { listFolders, markSongsAvailability, setFolderAvailable } from './db/database'

export function refreshFolderAvailability(): { disconnected: string[]; restored: string[] } {
  const disconnected: string[] = []
  const restored: string[] = []
  for (const folder of listFolders()) {
    const exists = fs.existsSync(folder.folderPath)
    if (!exists && folder.isAvailable) {
      setFolderAvailable(folder.id, false)
      markSongsAvailability(folder.id, false)
      disconnected.push(folder.folderPath)
    } else if (exists && !folder.isAvailable) {
      setFolderAvailable(folder.id, true)
      markSongsAvailability(folder.id, true)
      restored.push(folder.folderPath)
    }
  }
  if (disconnected.length || restored.length) {
    for (const win of BrowserWindow.getAllWindows()) {
      win.webContents.send('folders:availability', { disconnected, restored })
    }
  }
  return { disconnected, restored }
}
