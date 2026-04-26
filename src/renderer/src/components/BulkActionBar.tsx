import { motion, AnimatePresence } from 'framer-motion'
import { Trash2, X, CheckSquare } from 'lucide-react'
import { useVideoStore } from '../store/videoStore'

export function BulkActionBar() {
  const bulkSelectedIds = useVideoStore((s) => s.bulkSelectedIds)
  const totalCount = useVideoStore((s) => s.items.length)
  const removeMany = useVideoStore((s) => s.removeMany)
  const clearBulkSelect = useVideoStore((s) => s.clearBulkSelect)
  const selectAllBulk = useVideoStore((s) => s.selectAllBulk)

  const count = bulkSelectedIds.length
  const allSelected = count > 0 && count === totalCount

  return (
    <AnimatePresence>
      {count > 0 && (
        <motion.div
          key="bulk-bar"
          initial={{ y: -60, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -60, opacity: 0 }}
          transition={{ type: 'spring', damping: 24, stiffness: 280 }}
          className="absolute top-3 left-1/2 -translate-x-1/2 z-30"
        >
          <div className="glass rounded-full pl-4 pr-1.5 py-1.5 flex items-center gap-3 shadow-[0_12px_40px_-8px_rgba(0,0,0,0.6)] border-sky-400/30">
            <div className="text-sm">
              <span className="font-mono text-sky-300 font-semibold">{count}</span>
              <span className="text-white/55"> / {totalCount} 已選</span>
            </div>

            <div className="w-px h-5 bg-white/10" />

            <button
              onClick={() => (allSelected ? clearBulkSelect() : selectAllBulk())}
              className="btn-ghost h-8 px-3 text-xs gap-1.5 rounded-full"
              title={allSelected ? '全部取消 (Esc)' : '全選 (Ctrl+A)'}
            >
              <CheckSquare className="w-3.5 h-3.5" />
              {allSelected ? '取消全選' : '全選'}
            </button>

            <button
              onClick={() => removeMany(bulkSelectedIds)}
              className="h-8 px-3 text-xs gap-1.5 rounded-full inline-flex items-center font-medium text-red-300 bg-red-500/10 hover:bg-red-500/20 hover:text-red-200 border border-red-500/20 transition-colors"
              title="移除所選 (Delete)"
            >
              <Trash2 className="w-3.5 h-3.5" />
              刪除 {count} 個
            </button>

            <button
              onClick={clearBulkSelect}
              className="btn-ghost h-8 w-8 p-0 rounded-full"
              title="關閉 (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
