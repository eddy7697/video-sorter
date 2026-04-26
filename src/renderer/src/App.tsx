import { useCallback, useEffect, useState } from 'react'
import { TitleBar } from './components/TitleBar'
import { Header } from './components/Header'
import { VideoGrid } from './components/VideoGrid'
import { PlayerPanel } from './components/PlayerPanel'
import { BulkActionBar } from './components/BulkActionBar'
import {
  ExportProgress,
  ExportSuccessToast,
  MergeProgressToast,
  MergeSuccessToast,
  UndoToast
} from './components/Toast'
import { useVideoStore } from './store/videoStore'
import type { MediaKind } from './store/videoStore'
import { deriveTargetName } from './lib/utils'

function App() {
  const mode = useVideoStore((s) => s.mode)
  const setMode = useVideoStore((s) => s.setMode)
  const setSourceFolder = useVideoStore((s) => s.setSourceFolder)
  const setOutputFolder = useVideoStore((s) => s.setOutputFolder)
  const setRecentSourceFolders = useVideoStore((s) => s.setRecentSourceFolders)
  const loadItems = useVideoStore((s) => s.loadItems)
  const outputFolder = useVideoStore((s) => s.outputFolder)
  const items = useVideoStore((s) => s.items)
  const setExporting = useVideoStore((s) => s.setExporting)
  const setExportProgress = useVideoStore((s) => s.setExportProgress)
  const exporting = useVideoStore((s) => s.exporting)
  const exportProgress = useVideoStore((s) => s.exportProgress)
  const setMerging = useVideoStore((s) => s.setMerging)
  const setMergeProgress = useVideoStore((s) => s.setMergeProgress)
  const merging = useVideoStore((s) => s.merging)
  const mergeProgress = useVideoStore((s) => s.mergeProgress)

  const bulkSelectedIds = useVideoStore((s) => s.bulkSelectedIds)
  const removeMany = useVideoStore((s) => s.removeMany)
  const clearBulkSelect = useVideoStore((s) => s.clearBulkSelect)
  const selectAllBulk = useVideoStore((s) => s.selectAllBulk)

  const [exportSuccess, setExportSuccess] = useState<{ total: number } | null>(null)
  const [mergeSuccess, setMergeSuccess] = useState<{
    output: string
    method: 'concat' | 'reencode' | 'pdf'
  } | null>(null)
  const [mergeError, setMergeError] = useState<string | null>(null)

  // Load settings on mount and restore last folders for the active mode.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const settings = await window.api.loadSettings()
      if (cancelled) return
      const initialMode: MediaKind = settings.mode ?? 'video'
      setMode(initialMode)
      const ms = settings[initialMode]
      setRecentSourceFolders(ms.recentSourceFolders)
      if (ms.lastOutputFolder) setOutputFolder(ms.lastOutputFolder)
      if (ms.lastSourceFolder) {
        try {
          const list = await window.api.scanItems(ms.lastSourceFolder, initialMode)
          if (cancelled) return
          setSourceFolder(ms.lastSourceFolder)
          loadItems(list)
        } catch {
          /* folder gone */
        }
      }
    })()
    return () => {
      cancelled = true
    }
    // Only on first mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Subscribe to export / merge / pdf progress events.
  useEffect(() => {
    const off = window.api.onExportProgress((p) => setExportProgress(p))
    return () => off()
  }, [setExportProgress])
  useEffect(() => {
    const off = window.api.onMergeProgress((p) =>
      setMergeProgress({ phase: p.phase, percent: p.percent, message: p.message })
    )
    return () => off()
  }, [setMergeProgress])
  useEffect(() => {
    const off = window.api.onPdfProgress((p) => {
      const pct = p.total > 0 ? (p.done / p.total) * 100 : 0
      setMergeProgress({
        phase: 'pdf',
        percent: pct,
        message: p.current || `合併中… ${p.done} / ${p.total}`
      })
    })
    return () => off()
  }, [setMergeProgress])

  // Global keyboard shortcuts for bulk selection.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyA') {
        e.preventDefault()
        selectAllBulk()
        return
      }
      if (bulkSelectedIds.length === 0) return
      if (e.code === 'Delete' || e.code === 'Backspace') {
        e.preventDefault()
        removeMany(bulkSelectedIds)
      } else if (e.code === 'Escape') {
        e.preventDefault()
        clearBulkSelect()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [bulkSelectedIds, removeMany, clearBulkSelect, selectAllBulk])

  const loadFolder = useCallback(
    async (folder: string) => {
      setSourceFolder(folder)
      const list = await window.api.scanItems(folder, mode)
      loadItems(list)
      const updated = await window.api.pushRecentSource(mode, folder)
      setRecentSourceFolders(updated[mode].recentSourceFolders)
    },
    [mode, setSourceFolder, loadItems, setRecentSourceFolders]
  )

  const pickSource = useCallback(async () => {
    const folder = await window.api.pickFolder()
    if (!folder) return
    await loadFolder(folder)
  }, [loadFolder])

  const pickOutput = useCallback(async () => {
    const folder = await window.api.pickFolder()
    if (!folder) return
    setOutputFolder(folder)
    const settings = await window.api.loadSettings()
    await window.api.saveSettings({
      [mode]: { ...settings[mode], lastOutputFolder: folder }
    })
  }, [mode, setOutputFolder])

  // Switch the active mode. Save current mode, then restore the other mode's
  // persisted folders and rescan if a last folder exists.
  const switchMode = useCallback(
    async (next: MediaKind) => {
      if (next === mode) return
      await window.api.saveSettings({ mode: next })
      setMode(next)
      const settings = await window.api.loadSettings()
      const ms = settings[next]
      setRecentSourceFolders(ms.recentSourceFolders)
      setOutputFolder(ms.lastOutputFolder ?? null)
      setSourceFolder(ms.lastSourceFolder ?? null)
      if (ms.lastSourceFolder) {
        try {
          const list = await window.api.scanItems(ms.lastSourceFolder, next)
          loadItems(list)
        } catch {
          loadItems([])
        }
      } else {
        loadItems([])
      }
    },
    [mode, setMode, setRecentSourceFolders, setOutputFolder, setSourceFolder, loadItems]
  )

  const exportNow = useCallback(async () => {
    if (!outputFolder || items.length === 0) return
    setExportSuccess(null)
    setExporting(true)
    setExportProgress({ done: 0, total: items.length, current: '' })
    try {
      const exportItems = items.map((v, i) => ({
        sourcePath: v.path,
        targetName: deriveTargetName(v.name, i, items.length)
      }))
      const result = await window.api.exportItems(outputFolder, exportItems)
      setExportSuccess({ total: result.total })
    } catch (e) {
      console.error(e)
    } finally {
      setExporting(false)
      setExportProgress(null)
    }
  }, [outputFolder, items, setExporting, setExportProgress])

  // Merge action — meaning depends on mode. Video → mp4, Image → pdf.
  const mergeNow = useCallback(async () => {
    if (items.length < 2) return
    setMergeSuccess(null)
    setMergeError(null)

    if (mode === 'video') {
      const defaultName = `merged-${Date.now()}.mp4`
      const output = await window.api.pickMergeOutput(defaultName)
      if (!output) return
      setMerging(true)
      setMergeProgress({ phase: 'probing', percent: 0, message: '準備中…' })
      try {
        const result = await window.api.mergeVideos(items.map((v) => v.path), output)
        if (result.ok && result.method) {
          setMergeSuccess({ output, method: result.method })
        } else if (result.error) {
          setMergeError(result.error)
        }
      } finally {
        setMerging(false)
        setMergeProgress(null)
      }
      return
    }

    const defaultName = `merged-${Date.now()}.pdf`
    const output = await window.api.pickPdfOutput(defaultName)
    if (!output) return
    setMerging(true)
    setMergeProgress({ phase: 'pdf', percent: 0, message: '準備中…' })
    try {
      const result = await window.api.mergePdf(items.map((v) => v.path), output)
      if (result.ok && (result.written ?? 0) > 0) {
        setMergeSuccess({ output, method: 'pdf' })
        if (result.skipped && result.skipped.length > 0) {
          console.warn('PDF skipped items:', result.skipped)
        }
      } else if (result.error) {
        setMergeError(result.error)
      }
    } finally {
      setMerging(false)
      setMergeProgress(null)
    }
  }, [mode, items, setMerging, setMergeProgress])

  return (
    <div className="h-full w-full flex flex-col bg-bg-base relative overflow-hidden">
      <div className="pointer-events-none absolute -top-40 -left-40 w-[600px] h-[600px] rounded-full bg-accent/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-60 -right-60 w-[700px] h-[700px] rounded-full bg-purple-500/10 blur-3xl" />

      <TitleBar mode={mode} onSwitchMode={switchMode} />
      <Header
        onPickSource={pickSource}
        onPickRecent={loadFolder}
        onPickOutput={pickOutput}
        onExport={exportNow}
        onMerge={mergeNow}
      />

      <main className="flex-1 flex flex-col overflow-hidden relative">
        <VideoGrid onPickSource={pickSource} />
        <BulkActionBar />
        <PlayerPanel />
        {exporting && exportProgress && (
          <ExportProgress
            done={exportProgress.done}
            total={exportProgress.total}
            current={exportProgress.current}
          />
        )}
        {merging && mergeProgress && (
          <MergeProgressToast
            phase={mergeProgress.phase}
            percent={mergeProgress.percent}
            message={mergeProgress.message}
          />
        )}
        <ExportSuccessToast
          visible={!!exportSuccess && !exporting}
          total={exportSuccess?.total ?? 0}
          outputFolder={outputFolder}
          onDismiss={() => setExportSuccess(null)}
        />
        <MergeSuccessToast
          visible={!!mergeSuccess && !merging}
          output={mergeSuccess?.output ?? null}
          method={mergeSuccess?.method ?? 'concat'}
          onDismiss={() => setMergeSuccess(null)}
        />
        <MergeSuccessToast
          visible={!!mergeError && !merging}
          output={null}
          method="concat"
          error={mergeError}
          onDismiss={() => setMergeError(null)}
        />
        <UndoToast />
      </main>
    </div>
  )
}

export default App
