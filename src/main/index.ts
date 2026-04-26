import { app, BrowserWindow, ipcMain, dialog, shell } from 'electron'
import { fileURLToPath } from 'node:url'
import { dirname, join, extname } from 'node:path'
import { promises as fs } from 'node:fs'
import {
  loadSettings,
  saveSettings,
  pushRecentSource,
  type AppSettings,
  type MediaKind
} from './settings'
import { mergeVideos, type MergeProgress } from './merge'
import { mergeImagesToPdf, type PdfProgress } from './pdf'

const __dirname = dirname(fileURLToPath(import.meta.url))

const VIDEO_EXTS = new Set(['.mp4', '.mov', '.m4v', '.webm', '.mkv'])
const IMAGE_EXTS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.bmp',
  '.tiff',
  '.tif'
])

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#0a0a0f',
    titleBarStyle: 'hidden',
    webPreferences: {
      preload: join(__dirname, '../preload/index.mjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      // Allow file:// video sources to load in the renderer. Required because
      // Chromium's HTMLMediaElement enforces a URL safety allowlist that
      // rejects custom schemes even when registered with secure/stream/cors.
      // For a self-use local-files tool this is the simplest correct path.
      webSecurity: false
    }
  })

  win.once('ready-to-show', () => win.show())

  const broadcastMaximizeState = () => {
    win.webContents.send('window:maximizeChange', win.isMaximized())
  }
  win.on('maximize', broadcastMaximizeState)
  win.on('unmaximize', broadcastMaximizeState)

  if (process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'])
    win.webContents.openDevTools({ mode: 'detach' })
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }
}


app.whenReady().then(() => {
  ipcMain.handle('dialog:openFolder', async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openDirectory'],
      title: '選擇資料夾'
    })
    if (result.canceled || result.filePaths.length === 0) return null
    return result.filePaths[0]
  })

  ipcMain.handle(
    'fs:scanItems',
    async (_evt, payload: { folderPath: string; mode: MediaKind }) => {
      const { folderPath, mode } = payload
      const exts = mode === 'image' ? IMAGE_EXTS : VIDEO_EXTS
      const entries = await fs.readdir(folderPath, { withFileTypes: true })
      const items: {
        path: string
        name: string
        size: number
        mtime: number
        kind: MediaKind
      }[] = []
      for (const entry of entries) {
        if (!entry.isFile()) continue
        const ext = extname(entry.name).toLowerCase()
        if (!exts.has(ext)) continue
        const fullPath = join(folderPath, entry.name)
        const stat = await fs.stat(fullPath)
        items.push({
          path: fullPath,
          name: entry.name,
          size: stat.size,
          mtime: stat.mtimeMs,
          kind: mode
        })
      }
      items.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
      return items
    }
  )

  ipcMain.handle(
    'fs:export',
    async (
      evt,
      payload: {
        outputFolder: string
        items: { sourcePath: string; targetName: string }[]
      }
    ) => {
      const { outputFolder, items } = payload
      await fs.mkdir(outputFolder, { recursive: true })
      const total = items.length
      let done = 0
      const sender = evt.sender
      for (const item of items) {
        const dest = join(outputFolder, item.targetName)
        await fs.copyFile(item.sourcePath, dest)
        done += 1
        sender.send('fs:export:progress', { done, total, current: item.targetName })
      }
      return { ok: true, total }
    }
  )

  ipcMain.handle('shell:openPath', async (_evt, target: string) => {
    return shell.openPath(target)
  })

  ipcMain.handle('shell:showItem', async (_evt, target: string) => {
    shell.showItemInFolder(target)
  })

  const senderWindow = (evt: Electron.IpcMainInvokeEvent) =>
    BrowserWindow.fromWebContents(evt.sender)
  ipcMain.handle('window:minimize', (evt) => senderWindow(evt)?.minimize())
  ipcMain.handle('window:maximizeToggle', (evt) => {
    const w = senderWindow(evt)
    if (!w) return
    if (w.isMaximized()) w.unmaximize()
    else w.maximize()
  })
  ipcMain.handle('window:close', (evt) => senderWindow(evt)?.close())
  ipcMain.handle('window:isMaximized', (evt) => senderWindow(evt)?.isMaximized() ?? false)

  ipcMain.handle('settings:load', async () => loadSettings())
  ipcMain.handle('settings:save', async (_evt, patch: Partial<AppSettings>) =>
    saveSettings(patch)
  )
  ipcMain.handle(
    'settings:pushRecentSource',
    async (_evt, payload: { mode: MediaKind; folder: string }) =>
      pushRecentSource(payload.mode, payload.folder)
  )

  ipcMain.handle(
    'merge:run',
    async (
      evt,
      payload: { inputs: string[]; output: string; forceReencode?: boolean }
    ) => {
      const sender = evt.sender
      const onProgress = (p: MergeProgress) => sender.send('merge:progress', p)
      try {
        const result = await mergeVideos({
          inputs: payload.inputs,
          output: payload.output,
          forceReencode: payload.forceReencode,
          onProgress
        })
        return { ok: true, method: result.method }
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : String(err) }
      }
    }
  )

  ipcMain.handle('dialog:saveMergeOutput', async (_evt, defaultName: string) => {
    const result = await dialog.showSaveDialog({
      title: '儲存合併後的影片',
      defaultPath: defaultName,
      filters: [{ name: 'MP4', extensions: ['mp4'] }]
    })
    if (result.canceled || !result.filePath) return null
    return result.filePath
  })

  ipcMain.handle('dialog:savePdfOutput', async (_evt, defaultName: string) => {
    const result = await dialog.showSaveDialog({
      title: '儲存合併後的 PDF',
      defaultPath: defaultName,
      filters: [{ name: 'PDF', extensions: ['pdf'] }]
    })
    if (result.canceled || !result.filePath) return null
    return result.filePath
  })

  ipcMain.handle(
    'pdf:run',
    async (evt, payload: { inputs: string[]; output: string }) => {
      const sender = evt.sender
      const onProgress = (p: PdfProgress) => sender.send('pdf:progress', p)
      try {
        const result = await mergeImagesToPdf({
          inputs: payload.inputs,
          output: payload.output,
          onProgress
        })
        return { ok: true, written: result.written, skipped: result.skipped }
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : String(err) }
      }
    }
  )

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
