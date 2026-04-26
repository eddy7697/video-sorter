import { useState, useRef, useEffect } from 'react'
import {
  FolderOpen,
  FolderInput,
  Upload,
  Loader2,
  ArrowUpDown,
  ArrowDownAZ,
  ArrowUpAZ,
  Clock,
  ClockArrowDown,
  Shuffle,
  ArrowDownUp,
  Film,
  FileText,
  History,
  ChevronDown
} from 'lucide-react'
import { useVideoStore, type SortMode } from '../store/videoStore'
import { deriveTargetName } from '../lib/utils'

interface HeaderProps {
  onPickSource: () => void
  onPickRecent: (folder: string) => void
  onPickOutput: () => void
  onExport: () => void
  onMerge: () => void
}

export function Header({ onPickSource, onPickRecent, onPickOutput, onExport, onMerge }: HeaderProps) {
  const mode = useVideoStore((s) => s.mode)
  const sourceFolder = useVideoStore((s) => s.sourceFolder)
  const outputFolder = useVideoStore((s) => s.outputFolder)
  const recentSourceFolders = useVideoStore((s) => s.recentSourceFolders)
  const items = useVideoStore((s) => s.items)
  const exporting = useVideoStore((s) => s.exporting)
  const merging = useVideoStore((s) => s.merging)
  const applySort = useVideoStore((s) => s.applySort)

  const canExport = !!outputFolder && items.length > 0 && !exporting && !merging
  const canMerge = items.length > 1 && !exporting && !merging
  const noun = mode === 'image' ? '張圖片' : '個影片'
  const mergeLabel = mode === 'image' ? '合併為 PDF' : '合併'
  const mergeTitle =
    mode === 'image' ? '把選取順序的圖片合併成一份 PDF' : '依目前順序合併成一個影片'
  const MergeIcon = mode === 'image' ? FileText : Film

  return (
    <header className="flex-shrink-0 h-[60px] px-5 flex items-center gap-3 border-b border-border-subtle bg-bg-base/80 backdrop-blur-xl relative z-20">
      <div className="flex items-center gap-2 flex-1 min-w-0">
        <SourceFolderButton
          sourceFolder={sourceFolder}
          recentFolders={recentSourceFolders}
          onPickSource={onPickSource}
          onPickRecent={onPickRecent}
        />

        {items.length > 0 && (
          <>
            <SortMenu onSort={applySort} />
            <span className="text-xs text-white/50 px-2">
              {items.length} {noun} ·{' '}
              <span className="font-mono text-accent">
                {deriveTargetName(items[0].name, 0, items.length)}
              </span>{' '}
              ~{' '}
              <span className="font-mono text-accent">
                {deriveTargetName(
                  items[items.length - 1].name,
                  items.length - 1,
                  items.length
                )}
              </span>
            </span>
          </>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button onClick={onMerge} disabled={!canMerge} className="btn-secondary" title={mergeTitle}>
          {merging ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <MergeIcon className="w-4 h-4 text-white/70" />
          )}
          {mergeLabel}
        </button>

        <button onClick={onPickOutput} className="btn-secondary">
          <FolderInput className="w-4 h-4 text-white/70" />
          <span className="truncate max-w-[200px]">
            {outputFolder ? truncatePath(outputFolder) : '輸出資料夾'}
          </span>
        </button>

        <button onClick={onExport} disabled={!canExport} className="btn-primary">
          {exporting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Upload className="w-4 h-4" />
          )}
          {exporting ? '匯出中…' : '匯出'}
        </button>
      </div>
    </header>
  )
}

function SourceFolderButton({
  sourceFolder,
  recentFolders,
  onPickSource,
  onPickRecent
}: {
  sourceFolder: string | null
  recentFolders: string[]
  onPickSource: () => void
  onPickRecent: (f: string) => void
}) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const others = recentFolders.filter((f) => f !== sourceFolder)

  return (
    <div ref={wrapRef} className="relative flex items-center">
      <button onClick={onPickSource} className="btn-secondary group">
        <FolderOpen className="w-4 h-4 text-accent" />
        <span className="truncate max-w-[280px]">
          {sourceFolder ? truncatePath(sourceFolder) : '選擇來源資料夾'}
        </span>
      </button>
      {others.length > 0 && (
        <button
          onClick={() => setOpen((v) => !v)}
          className="btn-ghost h-9 w-7 p-0 -ml-1 rounded-l-none rounded-r-lg"
          title="最近的資料夾"
        >
          <History className="w-3.5 h-3.5" />
        </button>
      )}
      {open && others.length > 0 && (
        <div className="absolute top-full left-0 mt-1.5 min-w-[280px] glass rounded-xl p-1.5 shadow-2xl animate-fade-in z-50">
          <div className="text-[10px] uppercase tracking-wider text-white/40 px-2 py-1.5">
            最近的資料夾
          </div>
          {others.slice(0, 6).map((f) => (
            <button
              key={f}
              onClick={() => {
                setOpen(false)
                onPickRecent(f)
              }}
              className="w-full text-left px-2.5 py-1.5 rounded-md text-sm text-white/80 hover:bg-white/5 truncate"
              title={f}
            >
              {truncatePath(f, 44)}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function SortMenu({ onSort }: { onSort: (m: SortMode) => void }) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const items: { mode: SortMode; label: string; icon: React.ReactNode }[] = [
    { mode: 'name-asc', label: '依檔名 A→Z', icon: <ArrowDownAZ className="w-3.5 h-3.5" /> },
    { mode: 'name-desc', label: '依檔名 Z→A', icon: <ArrowUpAZ className="w-3.5 h-3.5" /> },
    { mode: 'mtime-asc', label: '依修改時間 舊→新', icon: <Clock className="w-3.5 h-3.5" /> },
    { mode: 'mtime-desc', label: '依修改時間 新→舊', icon: <ClockArrowDown className="w-3.5 h-3.5" /> },
    { mode: 'reverse', label: '反轉目前順序', icon: <ArrowDownUp className="w-3.5 h-3.5" /> },
    { mode: 'shuffle', label: '隨機打亂', icon: <Shuffle className="w-3.5 h-3.5" /> }
  ]

  return (
    <div ref={wrapRef} className="relative">
      <button onClick={() => setOpen((v) => !v)} className="btn-ghost text-xs gap-1.5">
        <ArrowUpDown className="w-3.5 h-3.5" />
        排序
        <ChevronDown className="w-3 h-3 opacity-60" />
      </button>
      {open && (
        <div className="absolute top-full left-0 mt-1.5 min-w-[200px] glass rounded-xl p-1.5 shadow-2xl animate-fade-in z-50">
          {items.map((it) => (
            <button
              key={it.mode}
              onClick={() => {
                setOpen(false)
                onSort(it.mode)
              }}
              className="w-full text-left px-2.5 py-1.5 rounded-md text-sm text-white/85 hover:bg-white/5 flex items-center gap-2"
            >
              <span className="text-white/50">{it.icon}</span>
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function truncatePath(p: string, max = 36): string {
  if (p.length <= max) return p
  const sep = p.includes('\\') ? '\\' : '/'
  const parts = p.split(sep)
  if (parts.length <= 2) return p
  return parts[0] + sep + '…' + sep + parts[parts.length - 1]
}
