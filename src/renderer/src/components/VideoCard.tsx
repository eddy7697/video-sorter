import { useEffect, useRef, useState } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, Trash2, Play, Clock, Check, ImageIcon } from 'lucide-react'
import type { MediaItem } from '../store/videoStore'
import { useVideoStore } from '../store/videoStore'
import { extractThumbnail } from '../lib/thumbnail'
import { cn, deriveTargetName, formatBytes, formatDuration } from '../lib/utils'

interface MediaCardProps {
  item: MediaItem
  index: number
  total: number
  selected: boolean
  bulkSelected: boolean
  onSelect: (id: string, e: React.MouseEvent) => void
}

export function VideoCard({ item, index, total, selected, bulkSelected, onSelect }: MediaCardProps) {
  const setThumbnail = useVideoStore((s) => s.setThumbnail)
  const remove = useVideoStore((s) => s.remove)
  const [hovering, setHovering] = useState(false)
  const previewRef = useRef<HTMLVideoElement>(null)

  const isVideo = item.kind === 'video'

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: item.id })

  const mediaUrl = window.api.toMediaUrl(item.path)
  const targetName = deriveTargetName(item.name, index, total)

  // For images, the file IS the thumbnail (browser scales it). For videos we
  // extract a frame via the canvas helper.
  useEffect(() => {
    if (item.thumbnail) return
    if (!isVideo) {
      setThumbnail(item.id, mediaUrl)
      return
    }
    let cancelled = false
    extractThumbnail(mediaUrl, { time: 0.5, maxWidth: 480, quality: 0.72 })
      .then(({ dataUrl, duration }) => {
        if (!cancelled) setThumbnail(item.id, dataUrl, duration)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [item.id, item.thumbnail, isVideo, mediaUrl, setThumbnail])

  // Hover preview only for videos.
  useEffect(() => {
    if (!isVideo) return
    const el = previewRef.current
    if (!el) return
    if (hovering) {
      el.currentTime = 0
      el.play().catch(() => {})
    } else {
      el.pause()
      el.currentTime = 0
    }
  }, [hovering, isVideo])

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'group relative rounded-2xl overflow-hidden bg-bg-card border border-border-subtle card-shadow transition-all duration-200',
        selected && 'ring-2 ring-accent shadow-[0_0_0_4px_rgba(124,92,255,0.15)]',
        bulkSelected &&
          'ring-2 ring-sky-400 shadow-[0_0_0_4px_rgba(56,189,248,0.18)]',
        bulkSelected && selected && 'ring-2 ring-accent',
        isDragging && 'drag-shadow z-50 opacity-90'
      )}
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      data-no-drag-image
    >
      <div
        className="relative aspect-video bg-black/60 cursor-pointer"
        onClick={(e) => onSelect(item.id, e)}
      >
        {item.thumbnail ? (
          <img
            src={item.thumbnail}
            alt=""
            draggable={false}
            className={cn(
              'w-full h-full',
              isVideo ? 'object-cover' : 'object-contain bg-black'
            )}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-8 h-8 border-2 border-white/20 border-t-accent rounded-full animate-spin" />
          </div>
        )}

        {isVideo && hovering && item.thumbnail && (
          <video
            ref={previewRef}
            src={mediaUrl}
            muted
            loop
            playsInline
            draggable={false}
            className="absolute inset-0 w-full h-full object-cover animate-fade-in"
          />
        )}

        {bulkSelected && (
          <div className="absolute inset-0 bg-sky-400/20 pointer-events-none" />
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/0 to-black/40 pointer-events-none" />

        {!bulkSelected && (
          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
            <div className="w-12 h-12 rounded-full bg-white/15 backdrop-blur-md flex items-center justify-center border border-white/20">
              {isVideo ? (
                <Play className="w-5 h-5 text-white fill-white ml-0.5" />
              ) : (
                <ImageIcon className="w-5 h-5 text-white" />
              )}
            </div>
          </div>
        )}

        {bulkSelected ? (
          <div className="absolute top-2.5 left-2.5 w-6 h-6 rounded-md bg-sky-400 flex items-center justify-center shadow-lg ring-2 ring-bg-base">
            <Check className="w-4 h-4 text-white stroke-[3]" />
          </div>
        ) : (
          <div className="absolute top-2.5 left-2.5 px-2 py-1 rounded-md bg-black/60 backdrop-blur-md border border-white/10 font-mono text-xs text-accent shadow-lg">
            {targetName}
          </div>
        )}

        {isVideo && item.duration != null && (
          <div className="absolute bottom-2.5 right-2.5 px-1.5 py-0.5 rounded-md bg-black/70 backdrop-blur-sm font-mono text-[11px] text-white/90 flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {formatDuration(item.duration)}
          </div>
        )}

        <button
          {...attributes}
          {...listeners}
          onClick={(e) => e.stopPropagation()}
          className="absolute top-2.5 right-2.5 p-1.5 rounded-md bg-black/60 backdrop-blur-md border border-white/10 text-white/70 hover:text-white hover:bg-black/80 cursor-grab active:cursor-grabbing opacity-0 group-hover:opacity-100 transition-opacity"
          title="拖曳排序"
        >
          <GripVertical className="w-4 h-4" />
        </button>
      </div>

      <div className="px-3 py-2.5 flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-[13px] text-white/85 truncate" title={item.name}>
            {item.name}
          </div>
          <div className="text-[11px] text-white/45 mt-0.5">{formatBytes(item.size)}</div>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation()
            remove(item.id)
          }}
          className="opacity-0 group-hover:opacity-100 p-1.5 rounded-md text-white/50 hover:text-red-400 hover:bg-red-500/10 transition-all"
          title="從清單移除（不會刪除原始檔案）"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  )
}
