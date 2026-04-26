import { FolderOpen, Film, Image as ImageIcon } from 'lucide-react'
import { useVideoStore } from '../store/videoStore'

interface EmptyStateProps {
  hasFolder: boolean
  onPickSource: () => void
}

export function EmptyState({ hasFolder, onPickSource }: EmptyStateProps) {
  const mode = useVideoStore((s) => s.mode)
  const isImage = mode === 'image'
  const Icon = isImage ? ImageIcon : Film
  const formats = isImage
    ? 'jpg · jpeg · png · webp · gif · bmp · tiff'
    : 'mp4 · mov · m4v · webm · mkv'
  const emptyTitle = isImage ? '這個資料夾沒有圖片' : '這個資料夾沒有影片'

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-6">
      <div className="relative">
        <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-accent/20 to-purple-500/10 border border-accent/20 flex items-center justify-center animate-pulse-glow">
          <Icon className="w-10 h-10 text-accent" />
        </div>
      </div>

      <h2 className="mt-8 text-xl font-semibold tracking-tight">
        {hasFolder ? emptyTitle : '選一個資料夾開始排序'}
      </h2>
      <p className="mt-2 text-sm text-white/50 text-center max-w-md">
        {hasFolder ? `支援的格式：${formats}` : '預覽縮圖、拖曳排序、批次重新命名 — 不會動到你的原始檔案'}
      </p>

      <button onClick={onPickSource} className="btn-primary mt-6">
        <FolderOpen className="w-4 h-4" />
        選擇資料夾
      </button>

      {!isImage && (
        <div className="mt-12 flex items-center gap-6 text-xs text-white/35">
          <span className="flex items-center gap-1.5">
            <kbd className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 font-mono">
              Space
            </kbd>{' '}
            播放/暫停
          </span>
          <span className="flex items-center gap-1.5">
            <kbd className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 font-mono">
              ←
            </kbd>
            <kbd className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 font-mono">
              →
            </kbd>{' '}
            快進/快退
          </span>
        </div>
      )}
    </div>
  )
}
