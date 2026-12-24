import { app, BrowserWindow, Menu, Tray, nativeImage, protocol, session } from 'electron'
import path from 'node:path'
import { initLogger, logger } from './logger'
import { getSettings, initDatabase } from './db/database'
import { registerIpc } from './ipc/register'
import { registerMediaProtocol } from './protocol'
import { refreshFolderAvailability } from './availability'

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'musicbox',
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true }
  }
])

let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null
let availabilityTimer: NodeJS.Timeout | null = null

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    title: 'MusicBox',
    backgroundColor: '#f4f7fb',
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  Menu.setApplicationMenu(null)

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL)
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  mainWindow.once('ready-to-show', () => mainWindow?.show())
  mainWindow.on('close', (event) => {
    try {
      const settings = getSettings()
      if (settings.minimizeToTray && mainWindow) {
        event.preventDefault()
        mainWindow.hide()
      }
    } catch {
      // closing during shutdown
    }
  })
  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

function createTray(): void {
  const icon = nativeImage.createEmpty()
  tray = new Tray(icon)
  tray.setToolTip('MusicBox')
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Open MusicBox', click: () => mainWindow?.show() },
      { type: 'separator' },
      {
        label: 'Quit',
        click: () => {
          app.exit(0)
        }
      }
    ])
  )
  tray.on('double-click', () => mainWindow?.show())
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.show()
      mainWindow.focus()
    }
  })

  app.whenReady().then(() => {
    initLogger()
    initDatabase()
    registerMediaProtocol()
    registerIpc()
    session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => callback(false))
    createWindow()
    createTray()
    refreshFolderAvailability()
    availabilityTimer = setInterval(() => refreshFolderAvailability(), 15000)
    logger.info('MusicBox started')
  })
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('before-quit', () => {
  if (availabilityTimer) clearInterval(availabilityTimer)
  if (mainWindow) {
    mainWindow.removeAllListeners('close')
  }
})
