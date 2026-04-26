import { create } from 'zustand'

export type MediaKind = 'video' | 'image'

export interface MediaFile {
  path: string
  name: string
  size: number
  mtime: number
  kind: MediaKind
}

export interface MediaItem extends MediaFile {
  id: string
  thumbnail?: string // dataURL
  duration?: number // video only
}

interface DeletedBatch {
  items: { item: MediaItem; index: number }[]
  expiresAt: number
}

export type SortMode =
  | 'name-asc'
  | 'name-desc'
  | 'mtime-asc'
  | 'mtime-desc'
  | 'reverse'
  | 'shuffle'

interface VideoState {
  mode: MediaKind
  sourceFolder: string | null
  outputFolder: string | null
  recentSourceFolders: string[]
  items: MediaItem[]
  selectedId: string | null
  bulkSelectedIds: string[]
  bulkAnchorId: string | null
  deletedQueue: DeletedBatch[]
  exporting: boolean
  exportProgress: { done: number; total: number; current: string } | null
  merging: boolean
  mergeProgress: { phase: string; percent: number; message: string } | null

  setMode: (mode: MediaKind) => void
  setSourceFolder: (folder: string | null) => void
  setOutputFolder: (folder: string | null) => void
  setRecentSourceFolders: (folders: string[]) => void
  loadItems: (items: MediaFile[]) => void
  reorder: (fromIndex: number, toIndex: number) => void
  applySort: (mode: SortMode) => void
  setThumbnail: (id: string, thumbnail: string, duration?: number) => void
  select: (id: string | null) => void
  toggleBulkSelect: (id: string) => void
  selectBulkRange: (toId: string) => void
  selectAllBulk: () => void
  clearBulkSelect: () => void
  remove: (id: string) => void
  removeMany: (ids: string[]) => void
  undoLastDelete: () => void
  pruneDeletedQueue: () => void
  setExporting: (exporting: boolean) => void
  setExportProgress: (p: { done: number; total: number; current: string } | null) => void
  setMerging: (merging: boolean) => void
  setMergeProgress: (p: { phase: string; percent: number; message: string } | null) => void
}

let idCounter = 0
const newId = () => `m_${Date.now().toString(36)}_${(idCounter++).toString(36)}`

export const useVideoStore = create<VideoState>((set, get) => ({
  mode: 'video',
  sourceFolder: null,
  outputFolder: null,
  recentSourceFolders: [],
  items: [],
  selectedId: null,
  bulkSelectedIds: [],
  bulkAnchorId: null,
  deletedQueue: [],
  exporting: false,
  exportProgress: null,
  merging: false,
  mergeProgress: null,

  setMode: (mode) => set({ mode }),
  setSourceFolder: (folder) => set({ sourceFolder: folder }),
  setOutputFolder: (folder) => set({ outputFolder: folder }),
  setRecentSourceFolders: (folders) => set({ recentSourceFolders: folders }),
  loadItems: (items) =>
    set({
      items: items.map((m) => ({ ...m, id: newId() })),
      selectedId: null,
      bulkSelectedIds: [],
      bulkAnchorId: null,
      deletedQueue: []
    }),
  reorder: (fromIndex, toIndex) =>
    set((state) => {
      if (fromIndex === toIndex) return state
      const next = state.items.slice()
      const [moved] = next.splice(fromIndex, 1)
      next.splice(toIndex, 0, moved)
      return { items: next }
    }),
  applySort: (mode) =>
    set((state) => {
      const next = state.items.slice()
      const cmp = (a: MediaItem, b: MediaItem) => {
        switch (mode) {
          case 'name-asc':
            return a.name.localeCompare(b.name, undefined, { numeric: true })
          case 'name-desc':
            return b.name.localeCompare(a.name, undefined, { numeric: true })
          case 'mtime-asc':
            return a.mtime - b.mtime
          case 'mtime-desc':
            return b.mtime - a.mtime
          default:
            return 0
        }
      }
      if (mode === 'reverse') next.reverse()
      else if (mode === 'shuffle') {
        for (let i = next.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1))
          ;[next[i], next[j]] = [next[j], next[i]]
        }
      } else next.sort(cmp)
      return { items: next }
    }),
  setThumbnail: (id, thumbnail, duration) =>
    set((state) => ({
      items: state.items.map((v) =>
        v.id === id ? { ...v, thumbnail, duration: duration ?? v.duration } : v
      )
    })),
  select: (id) => set({ selectedId: id }),
  toggleBulkSelect: (id) =>
    set((state) => {
      const exists = state.bulkSelectedIds.includes(id)
      const next = exists
        ? state.bulkSelectedIds.filter((x) => x !== id)
        : [...state.bulkSelectedIds, id]
      return {
        bulkSelectedIds: next,
        bulkAnchorId: exists ? state.bulkAnchorId : id
      }
    }),
  selectBulkRange: (toId) =>
    set((state) => {
      const anchor = state.bulkAnchorId ?? state.bulkSelectedIds[0] ?? toId
      const ids = state.items.map((v) => v.id)
      const a = ids.indexOf(anchor)
      const b = ids.indexOf(toId)
      if (a < 0 || b < 0) return state
      const [from, to] = a < b ? [a, b] : [b, a]
      const range = ids.slice(from, to + 1)
      const set2 = new Set([...state.bulkSelectedIds, ...range])
      return { bulkSelectedIds: Array.from(set2), bulkAnchorId: state.bulkAnchorId ?? toId }
    }),
  selectAllBulk: () =>
    set((state) => ({
      bulkSelectedIds: state.items.map((v) => v.id),
      bulkAnchorId: state.items[0]?.id ?? null
    })),
  clearBulkSelect: () => set({ bulkSelectedIds: [], bulkAnchorId: null }),
  remove: (id) => get().removeMany([id]),
  removeMany: (ids) =>
    set((state) => {
      if (ids.length === 0) return state
      const idSet = new Set(ids)
      const removed: { item: MediaItem; index: number }[] = []
      const nextItems: MediaItem[] = []
      state.items.forEach((v, i) => {
        if (idSet.has(v.id)) removed.push({ item: v, index: i })
        else nextItems.push(v)
      })
      if (removed.length === 0) return state
      return {
        items: nextItems,
        selectedId: idSet.has(state.selectedId ?? '') ? null : state.selectedId,
        bulkSelectedIds: state.bulkSelectedIds.filter((x) => !idSet.has(x)),
        bulkAnchorId: idSet.has(state.bulkAnchorId ?? '') ? null : state.bulkAnchorId,
        deletedQueue: [
          ...state.deletedQueue,
          { items: removed, expiresAt: Date.now() + 30_000 }
        ]
      }
    }),
  undoLastDelete: () =>
    set((state) => {
      if (state.deletedQueue.length === 0) return state
      const queue = state.deletedQueue.slice()
      const last = queue.pop()!
      const items = state.items.slice()
      const sorted = [...last.items].sort((a, b) => a.index - b.index)
      for (const { item, index } of sorted) {
        const insertAt = Math.min(index, items.length)
        items.splice(insertAt, 0, item)
      }
      return { items, deletedQueue: queue }
    }),
  pruneDeletedQueue: () => {
    const now = Date.now()
    const queue = get().deletedQueue.filter((d) => d.expiresAt > now)
    if (queue.length !== get().deletedQueue.length) set({ deletedQueue: queue })
  },
  setExporting: (exporting) => set({ exporting }),
  setExportProgress: (p) => set({ exportProgress: p }),
  setMerging: (merging) => set({ merging }),
  setMergeProgress: (p) => set({ mergeProgress: p })
}))
