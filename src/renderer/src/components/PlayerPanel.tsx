import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  X,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon
} from 'lucide-react'
import { useVideoStore } from '../store/videoStore'
import { cn, formatDuration, formatBytes } from '../lib/utils'

export function PlayerPanel() {
  const selectedId = useVideoStore((s) => s.selectedId)
  const select = useVideoStore((s) => s.select)
  const setThumbnail = useVideoStore((s) => s.setThumbnail)
  const items = useVideoStore((s) => s.items)
  const selected = items.find((v) => v.id === selectedId) || null
  const [captureFlash, setCaptureFlash] = useState(false)

  const videoRef = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [duration, setDuration] = useState(0)
  const [muted, setMuted] = useState(false)
  const [volume, setVolume] = useState(1)
  const [collapsed, setCollapsed] = useState(false)

  const mediaUrl = selected ? window.api.toMediaUrl(selected.path) : ''
  const isVideo = selected?.kind === 'video'

  // Reset on selection change (no autoplay).
  useEffect(() => {
    setPlaying(false)
    setProgress(0)
    if (videoRef.current) {
      videoRef.current.pause()
      videoRef.current.currentTime = 0
    }
  }, [selectedId])

  useEffect(() => {
    if (!isVideo) return
    const el = videoRef.current
    if (!el) return
    const onPlay = () => setPlaying(true)
    const onPause = () => setPlaying(false)
    const onTime = () => setProgress(el.currentTime)
    const onMeta = () => setDuration(el.duration || 0)
    const onEnded = () => setPlaying(false)
    el.addEventListener('play', onPlay)
    el.addEventListener('pause', onPause)
    el.addEventListener('timeupdate', onTime)
    el.addEventListener('loadedmetadata', onMeta)
    el.addEventListener('ended', onEnded)
    return () => {
      el.removeEventListener('play', onPlay)
      el.removeEventListener('pause', onPause)
      el.removeEventListener('timeupdate', onTime)
      el.removeEventListener('loadedmetadata', onMeta)
      el.removeEventListener('ended', onEnded)
    }
  }, [selectedId, isVideo])

  // Keyboard shortcuts. Video-only behaviors gate on isVideo.
  useEffect(() => {
    if (!selected) return
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if (e.code === 'Escape') {
        select(null)
        return
      }
      if (!isVideo) return
      const el = videoRef.current
      if (!el) return
      if (e.code === 'Space') {
        e.preventDefault()
        if (el.paused) el.play()
        else el.pause()
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault()
        el.currentTime = Math.max(0, el.currentTime - (e.shiftKey ? 1 : 5))
      } else if (e.code === 'ArrowRight') {
        e.preventDefault()
        el.currentTime = Math.min(el.duration || 0, el.currentTime + (e.shiftKey ? 1 : 5))
      } else if (e.code === 'KeyM') {
        e.preventDefault()
        setMuted((m) => !m)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selected, isVideo, select])

  const toggle = () => {
    const el = videoRef.current
    if (!el) return
    if (el.paused) el.play()
    else el.pause()
  }

  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = videoRef.current
    if (!el || !duration) return
    const rect = e.currentTarget.getBoundingClientRect()
    const ratio = (e.clientX - rect.left) / rect.width
    el.currentTime = Math.max(0, Math.min(duration, duration * ratio))
  }

  const captureCurrentFrame = () => {
    const el = videoRef.current
    if (!el || !selected) return
    const w = el.videoWidth
    const h = el.videoHeight
    if (!w || !h) return
    const maxWidth = 480
    const scale = Math.min(1, maxWidth / w)
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(w * scale)
    canvas.height = Math.round(h * scale)
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(el, 0, 0, canvas.width, canvas.height)
    const dataUrl = canvas.toDataURL('image/jpeg', 0.78)
    setThumbnail(selected.id, dataUrl, el.duration)
    setCaptureFlash(true)
    window.setTimeout(() => setCaptureFlash(false), 600)
  }

  return (
    <AnimatePresence>
      {selected && (
        <motion.div
          key="player"
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 100, opacity: 0 }}
          transition={{ type: 'spring', damping: 26, stiffness: 240 }}
          className="absolute bottom-4 left-4 right-4 z-30"
        >
          <div className="glass rounded-2xl overflow-hidden shadow-[0_24px_60px_-20px_rgba(0,0,0,0.7)]">
            {!collapsed && (
              <div className="relative bg-black aspect-video max-h-[40vh]">
                {isVideo ? (
                  <video
                    ref={videoRef}
                    key={mediaUrl}
                    src={mediaUrl}
                    muted={muted}
                    className="absolute inset-0 w-full h-full object-contain"
                    onClick={toggle}
                    onVolumeChange={(e) => setVolume((e.target as HTMLVideoElement).volume)}
                  />
                ) : (
                  <img
                    src={mediaUrl}
                    alt={selected.name}
                    draggable={false}
                    className="absolute inset-0 w-full h-full object-contain"
                  />
                )}
              </div>
            )}

            <div className="px-4 py-3 flex items-center gap-3">
              {isVideo ? (
                <button onClick={toggle} className="btn-ghost w-9 h-9 p-0 rounded-full">
                  {playing ? (
                    <Pause className="w-4 h-4" />
                  ) : (
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  )}
                </button>
              ) : (
                <div className="w-9 h-9 flex items-center justify-center rounded-full bg-white/5 text-accent">
                  <ImageIcon className="w-4 h-4" />
                </div>
              )}

              <div className="flex-1 min-w-0">
                <div className="text-sm text-white/85 truncate">{selected.name}</div>
                {isVideo ? (
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className="text-[11px] font-mono text-white/55 tabular-nums w-10">
                      {formatDuration(progress)}
                    </span>
                    <div
                      onClick={seek}
                      className="flex-1 h-1.5 rounded-full bg-white/10 cursor-pointer relative group/seek"
                    >
                      <div
                        className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-accent to-purple-400"
                        style={{ width: duration ? `${(progress / duration) * 100}%` : '0%' }}
                      />
                      <div
                        className="absolute -top-1 w-3.5 h-3.5 rounded-full bg-white opacity-0 group-hover/seek:opacity-100 transition-opacity -translate-x-1/2 shadow-md"
                        style={{ left: duration ? `${(progress / duration) * 100}%` : '0%' }}
                      />
                    </div>
                    <span className="text-[11px] font-mono text-white/55 tabular-nums w-10 text-right">
                      {formatDuration(duration)}
                    </span>
                  </div>
                ) : (
                  <div className="text-[11px] text-white/45 mt-1">{formatBytes(selected.size)}</div>
                )}
              </div>

              <div className="flex items-center gap-1">
                {isVideo && (
                  <>
                    <button
                      onClick={captureCurrentFrame}
                      className={cn(
                        'btn-ghost h-9 px-2.5 text-xs gap-1.5 rounded-full transition-colors',
                        captureFlash && 'bg-accent/20 text-accent'
                      )}
                      title="把現在的畫面設為這張卡片的封面縮圖"
                    >
                      <ImageIcon className="w-4 h-4" />
                      {captureFlash ? '已更新' : '設為縮圖'}
                    </button>
                    <button
                      onClick={() => setMuted((m) => !m)}
                      className="btn-ghost w-9 h-9 p-0 rounded-full"
                      title={muted ? '取消靜音 (M)' : '靜音 (M)'}
                    >
                      {muted || volume === 0 ? (
                        <VolumeX className="w-4 h-4" />
                      ) : (
                        <Volume2 className="w-4 h-4" />
                      )}
                    </button>
                  </>
                )}
                <button
                  onClick={() => setCollapsed((c) => !c)}
                  className="btn-ghost w-9 h-9 p-0 rounded-full"
                  title={collapsed ? '展開' : '收合'}
                >
                  {collapsed ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
                <button
                  onClick={() => select(null)}
                  className="btn-ghost w-9 h-9 p-0 rounded-full"
                  title="關閉 (Esc)"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
