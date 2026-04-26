import { app } from 'electron'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'

export type MediaKind = 'video' | 'image'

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

const DEFAULT_MODE: ModeSettings = { recentSourceFolders: [] }

const DEFAULTS: AppSettings = {
  mode: 'video',
  video: { ...DEFAULT_MODE, recentSourceFolders: [] },
  image: { ...DEFAULT_MODE, recentSourceFolders: [] },
  thumbnailTime: 0.5
}

const MAX_RECENT = 8

let cache: AppSettings | null = null

function getPath() {
  return join(app.getPath('userData'), 'settings.json')
}

function migrate(raw: unknown): AppSettings {
  // Tolerate legacy schemas where the per-mode fields lived at the top level.
  const r = (raw ?? {}) as Record<string, unknown>
  const legacy: Partial<ModeSettings> = {
    lastSourceFolder: typeof r.lastSourceFolder === 'string' ? r.lastSourceFolder : undefined,
    lastOutputFolder: typeof r.lastOutputFolder === 'string' ? r.lastOutputFolder : undefined,
    recentSourceFolders: Array.isArray(r.recentSourceFolders)
      ? (r.recentSourceFolders as string[])
      : []
  }
  const next: AppSettings = {
    ...DEFAULTS,
    ...((r as object) || {}),
    mode: r.mode === 'image' ? 'image' : 'video',
    video: {
      ...DEFAULTS.video,
      ...(typeof r.video === 'object' && r.video ? r.video : legacy)
    },
    image: {
      ...DEFAULTS.image,
      ...(typeof r.image === 'object' && r.image ? r.image : {})
    }
  } as AppSettings
  return next
}

export async function loadSettings(): Promise<AppSettings> {
  if (cache) return cache
  try {
    const raw = await fs.readFile(getPath(), 'utf-8')
    cache = migrate(JSON.parse(raw))
  } catch {
    cache = { ...DEFAULTS }
  }
  return cache!
}

export async function saveSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  const current = await loadSettings()
  const next: AppSettings = { ...current, ...patch }
  cache = next
  await fs.writeFile(getPath(), JSON.stringify(next, null, 2), 'utf-8')
  return next
}

export async function saveModeSettings(
  mode: MediaKind,
  patch: Partial<ModeSettings>
): Promise<AppSettings> {
  const current = await loadSettings()
  const next: AppSettings = {
    ...current,
    [mode]: { ...current[mode], ...patch }
  } as AppSettings
  cache = next
  await fs.writeFile(getPath(), JSON.stringify(next, null, 2), 'utf-8')
  return next
}

export async function pushRecentSource(
  mode: MediaKind,
  folder: string
): Promise<AppSettings> {
  const current = await loadSettings()
  const filtered = current[mode].recentSourceFolders.filter((p) => p !== folder)
  filtered.unshift(folder)
  if (filtered.length > MAX_RECENT) filtered.length = MAX_RECENT
  return saveModeSettings(mode, {
    lastSourceFolder: folder,
    recentSourceFolders: filtered
  })
}
