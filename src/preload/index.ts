import { contextBridge, ipcRenderer } from 'electron'

export type MediaKind = 'video' | 'image'

export interface MediaFile {
  path: string
  name: string
  size: number
  mtime: number
  kind: MediaKind
}

export interface ExportItem {
  sourcePath: string
  targetName: string
}

export interface ExportProgress {
  done: number
  total: number
  current: string
}

export interface ModeSettings {
  lastSourceFolder?: string
  lastOutputFolder?: string
  recentSourceFolders: string[]
}

export interface AppSettings {
  mode: MediaKind
  video: ModeSettings
  image: ModeSettings
  thumbnailTime: number
}

export interface MergeProgress {
  phase: 'probing' | 'concat' | 'reencode' | 'done'
  percent: number
  message: string
}

export interface PdfProgress {
  done: number
  total: number
  current: string
}

const api = {
  pickFolder: (): Promise<string | null> => ipcRenderer.invoke('dialog:openFolder'),
  scanItems: (folder: string, mode: MediaKind): Promise<MediaFile[]> =>
    ipcRenderer.invoke('fs:scanItems', { folderPath: folder, mode }),
  exportItems: (
    outputFolder: string,
    items: ExportItem[]
  ): Promise<{ ok: boolean; total: number }> =>
    ipcRenderer.invoke('fs:export', { outputFolder, items }),
  onExportProgress: (cb: (p: ExportProgress) => void): (() => void) => {
    const listener = (_: unknown, p: ExportProgress) => cb(p)
    ipcRenderer.on('fs:export:progress', listener)
    return () => {
      ipcRenderer.off('fs:export:progress', listener)
    }
  },
  openPath: (target: string): Promise<string> => ipcRenderer.invoke('shell:openPath', target),
  showItem: (target: string): Promise<void> => ipcRenderer.invoke('shell:showItem', target),

  windowMinimize: (): Promise<void> => ipcRenderer.invoke('window:minimize'),
  windowMaximizeToggle: (): Promise<void> => ipcRenderer.invoke('window:maximizeToggle'),
  windowClose: (): Promise<void> => ipcRenderer.invoke('window:close'),
  windowIsMaximized: (): Promise<boolean> => ipcRenderer.invoke('window:isMaximized'),
  onWindowMaximizeChange: (cb: (maximized: boolean) => void): (() => void) => {
    const listener = (_: unknown, m: boolean) => cb(m)
    ipcRenderer.on('window:maximizeChange', listener)
    return () => {
      ipcRenderer.off('window:maximizeChange', listener)
    }
  },

  loadSettings: (): Promise<AppSettings> => ipcRenderer.invoke('settings:load'),
  saveSettings: (patch: Partial<AppSettings>): Promise<AppSettings> =>
    ipcRenderer.invoke('settings:save', patch),
  pushRecentSource: (mode: MediaKind, folder: string): Promise<AppSettings> =>
    ipcRenderer.invoke('settings:pushRecentSource', { mode, folder }),

  pickMergeOutput: (defaultName: string): Promise<string | null> =>
    ipcRenderer.invoke('dialog:saveMergeOutput', defaultName),
  mergeVideos: (
    inputs: string[],
    output: string,
    forceReencode?: boolean
  ): Promise<{ ok: boolean; method?: 'concat' | 'reencode'; error?: string }> =>
    ipcRenderer.invoke('merge:run', { inputs, output, forceReencode }),
  onMergeProgress: (cb: (p: MergeProgress) => void): (() => void) => {
    const listener = (_: unknown, p: MergeProgress) => cb(p)
    ipcRenderer.on('merge:progress', listener)
    return () => {
      ipcRenderer.off('merge:progress', listener)
    }
  },

  pickPdfOutput: (defaultName: string): Promise<string | null> =>
    ipcRenderer.invoke('dialog:savePdfOutput', defaultName),
  mergePdf: (
    inputs: string[],
    output: string
  ): Promise<{
    ok: boolean
    written?: number
    skipped?: { name: string; reason: string }[]
    error?: string
  }> => ipcRenderer.invoke('pdf:run', { inputs, output }),
  onPdfProgress: (cb: (p: PdfProgress) => void): (() => void) => {
    const listener = (_: unknown, p: PdfProgress) => cb(p)
    ipcRenderer.on('pdf:progress', listener)
    return () => {
      ipcRenderer.off('pdf:progress', listener)
    }
  },

  toMediaUrl: (filePath: string): string => {
    // file:// URLs work directly because webSecurity is disabled in the
    // BrowserWindow. Each segment is component-encoded so that ':' in a drive
    // letter and Unicode characters survive URL parsing intact.
    const segments = filePath.replace(/\\/g, '/').split('/').map((s) => encodeURIComponent(s))
    return 'file:///' + segments.join('/')
  }
}

contextBridge.exposeInMainWorld('api', api)

export type Api = typeof api
