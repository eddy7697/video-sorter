import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Undo2, FolderOpen, CheckCircle2, X, Film, FileText, AlertCircle } from 'lucide-react'
import { useVideoStore } from '../store/videoStore'

export function UndoToast() {
  const deletedQueue = useVideoStore((s) => s.deletedQueue)
  const undoLastDelete = useVideoStore((s) => s.undoLastDelete)
  const pruneDeletedQueue = useVideoStore((s) => s.pruneDeletedQueue)
  const last = deletedQueue[deletedQueue.length - 1]
  const [, force] = useState(0)

  useEffect(() => {
    if (!last) return
    const i = window.setInterval(() => {
      pruneDeletedQueue()
      force((n) => n + 1)
    }, 250)
    return () => window.clearInterval(i)
  }, [last, pruneDeletedQueue])

  const mode = useVideoStore((s) => s.mode)
  const remaining = last ? Math.max(0, Math.ceil((last.expiresAt - Date.now()) / 1000)) : 0
  const count = last?.items.length ?? 0
  const noun = mode === 'image' ? '張圖片' : '個影片'
  const summary =
    count === 1 ? (
      <>
        已從清單移除 <span className="text-white">{last!.items[0].item.name}</span>
      </>
    ) : (
      <>
        已從清單移除 <span className="font-mono text-white">{count}</span> {noun}
      </>
    )

  return (
    <AnimatePresence>
      {last && remaining > 0 && (
        <motion.div
          key={last.expiresAt}
          initial={{ y: 60, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 60, opacity: 0 }}
          transition={{ type: 'spring', damping: 24, stiffness: 280 }}
          className="absolute bottom-4 left-1/2 -translate-x-1/2 z-40"
        >
          <div className="glass rounded-xl px-4 py-2.5 flex items-center gap-3 shadow-[0_12px_40px_-8px_rgba(0,0,0,0.6)]">
            <div className="text-sm text-white/85">{summary}</div>
            <button
              onClick={undoLastDelete}
              className="btn-ghost py-1 px-2 text-xs gap-1"
            >
              <Undo2 className="w-3.5 h-3.5" />
              復原 ({remaining}s)
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

interface ExportToastProps {
  outputFolder: string | null
  onDismiss: () => void
  visible: boolean
  total: number
}

export function ExportSuccessToast({
  outputFolder,
  onDismiss,
  visible,
  total
}: ExportToastProps) {
  const mode = useVideoStore((s) => s.mode)
  const noun = mode === 'image' ? '張圖片' : '個影片'
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ y: 60, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 60, opacity: 0 }}
          className="absolute bottom-4 left-1/2 -translate-x-1/2 z-40"
        >
          <div className="glass rounded-xl px-4 py-3 flex items-center gap-3 shadow-[0_12px_40px_-8px_rgba(0,0,0,0.6)] border-accent/30">
            <CheckCircle2 className="w-5 h-5 text-accent" />
            <div className="text-sm text-white/90">
              成功匯出 <span className="font-mono text-accent">{total}</span> {noun}
            </div>
            {outputFolder && (
              <button
                onClick={() => window.api.openPath(outputFolder)}
                className="btn-ghost py-1 px-2 text-xs gap-1"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                開啟資料夾
              </button>
            )}
            <button onClick={onDismiss} className="btn-ghost p-1 rounded-md">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

interface ProgressBarProps {
  done: number
  total: number
  current: string
}

export function ExportProgress({ done, total, current }: ProgressBarProps) {
  const pct = total > 0 ? (done / total) * 100 : 0
  return (
    <motion.div
      initial={{ y: 60, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 60, opacity: 0 }}
      className="absolute bottom-4 left-1/2 -translate-x-1/2 z-40 w-[420px]"
    >
      <div className="glass rounded-xl px-4 py-3 shadow-[0_12px_40px_-8px_rgba(0,0,0,0.6)]">
        <div className="flex items-center justify-between mb-2">
          <div className="text-sm text-white/90">匯出中</div>
          <div className="text-xs font-mono text-white/55">
            {done} / {total}
          </div>
        </div>
        <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
          <motion.div
            className="h-full bg-gradient-to-r from-accent to-purple-400 rounded-full"
            animate={{ width: `${pct}%` }}
            transition={{ type: 'tween', duration: 0.2 }}
          />
        </div>
        <div className="text-[11px] font-mono text-white/45 mt-1.5 truncate">{current}</div>
      </div>
    </motion.div>
  )
}

interface MergeProgressProps {
  phase: string
  percent: number
  message: string
}

export function MergeProgressToast({ phase, percent, message }: MergeProgressProps) {
  const isPdf = phase === 'pdf'
  const Icon = isPdf ? FileText : Film
  const title = isPdf ? '合併 PDF' : '合併影片'
  return (
    <motion.div
      initial={{ y: 60, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 60, opacity: 0 }}
      className="absolute bottom-4 left-1/2 -translate-x-1/2 z-40 w-[460px]"
    >
      <div className="glass rounded-xl px-4 py-3 shadow-[0_12px_40px_-8px_rgba(0,0,0,0.6)]">
        <div className="flex items-center justify-between mb-2">
          <div className="text-sm text-white/90 flex items-center gap-2">
            <Icon className="w-4 h-4 text-accent" />
            {title}
          </div>
          <div className="text-xs font-mono text-white/55">{Math.round(percent)}%</div>
        </div>
        <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
          <motion.div
            className="h-full bg-gradient-to-r from-accent to-purple-400 rounded-full"
            animate={{ width: `${percent}%` }}
            transition={{ type: 'tween', duration: 0.2 }}
          />
        </div>
        <div className="text-[11px] font-mono text-white/55 mt-1.5 truncate">{message}</div>
        {phase === 'reencode' && (
          <div className="text-[10px] text-amber-300/80 mt-1">
            影片參數不一致，正在重新編碼（會比較久但能順利合併）
          </div>
        )}
      </div>
    </motion.div>
  )
}

interface MergeSuccessProps {
  visible: boolean
  output: string | null
  method: 'concat' | 'reencode' | 'pdf'
  error?: string | null
  onDismiss: () => void
}

const METHOD_LABEL: Record<MergeSuccessProps['method'], string> = {
  concat: '無損拼接',
  reencode: '重新編碼',
  pdf: 'PDF'
}

export function MergeSuccessToast({ visible, output, method, error, onDismiss }: MergeSuccessProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ y: 60, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 60, opacity: 0 }}
          className="absolute bottom-4 left-1/2 -translate-x-1/2 z-40"
        >
          <div className="glass rounded-xl px-4 py-3 flex items-center gap-3 shadow-[0_12px_40px_-8px_rgba(0,0,0,0.6)] border-accent/30">
            {error ? (
              <AlertCircle className="w-5 h-5 text-red-400" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-accent" />
            )}
            <div className="text-sm text-white/90 max-w-[420px] truncate">
              {error ? (
                <>合併失敗：{error}</>
              ) : (
                <>
                  合併完成（<span className="text-accent">{METHOD_LABEL[method]}</span>）
                </>
              )}
            </div>
            {output && (
              <button
                onClick={() => window.api.showItem(output)}
                className="btn-ghost py-1 px-2 text-xs gap-1"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                顯示檔案
              </button>
            )}
            <button onClick={onDismiss} className="btn-ghost p-1 rounded-md">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
