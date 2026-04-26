import { useEffect, useState } from 'react'
import { Minus, Square, Copy, X, Film, Image as ImageIcon, Sparkles } from 'lucide-react'
import { cn } from '../lib/utils'
import type { MediaKind } from '../store/videoStore'

interface TitleBarProps {
  mode: MediaKind
  onSwitchMode: (mode: MediaKind) => void
}

export function TitleBar({ mode, onSwitchMode }: TitleBarProps) {
  const [maximized, setMaximized] = useState(false)

  useEffect(() => {
    window.api.windowIsMaximized().then(setMaximized)
    const off = window.api.onWindowMaximizeChange(setMaximized)
    return () => off()
  }, [])

  return (
    <div
      className="flex-shrink-0 h-9 flex items-stretch justify-between bg-bg-base border-b border-border-subtle/40 select-none relative z-30"
      style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
    >
      <div className="flex items-center gap-2.5 px-3 text-[12px] text-white/55 tracking-wide">
        <div className="w-5 h-5 rounded-md bg-gradient-to-br from-accent to-purple-500 shadow-[0_2px_8px_-2px_rgba(124,92,255,0.6)] flex items-center justify-center">
          <Sparkles className="w-3 h-3 text-white" />
        </div>
        <span className="text-white/70 font-medium">Sorter</span>

        <div
          className="ml-2 flex items-center bg-white/5 border border-border-subtle rounded-full p-0.5"
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        >
          <ModePill
            active={mode === 'video'}
            onClick={() => onSwitchMode('video')}
            label="影片"
            icon={<Film className="w-3 h-3" />}
          />
          <ModePill
            active={mode === 'image'}
            onClick={() => onSwitchMode('image')}
            label="圖片"
            icon={<ImageIcon className="w-3 h-3" />}
          />
        </div>
      </div>

      <div
        className="flex items-stretch"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <TitleButton
          onClick={() => window.api.windowMinimize()}
          aria="Minimize"
          icon={<Minus className="w-3.5 h-3.5" />}
        />
        <TitleButton
          onClick={() => window.api.windowMaximizeToggle()}
          aria={maximized ? 'Restore' : 'Maximize'}
          icon={
            maximized ? (
              <Copy className="w-3 h-3" />
            ) : (
              <Square className="w-3 h-3" />
            )
          }
        />
        <TitleButton
          onClick={() => window.api.windowClose()}
          aria="Close"
          danger
          icon={<X className="w-3.5 h-3.5" />}
        />
      </div>
    </div>
  )
}

interface ModePillProps {
  active: boolean
  onClick: () => void
  label: string
  icon: React.ReactNode
}

function ModePill({ active, onClick, label, icon }: ModePillProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'h-6 px-2.5 rounded-full text-[11px] font-medium inline-flex items-center gap-1 transition-colors',
        active
          ? 'bg-accent text-white shadow-[0_2px_8px_-2px_rgba(124,92,255,0.6)]'
          : 'text-white/55 hover:text-white/85'
      )}
    >
      {icon}
      {label}
    </button>
  )
}

interface TitleButtonProps {
  onClick: () => void
  aria: string
  icon: React.ReactNode
  danger?: boolean
}

function TitleButton({ onClick, aria, icon, danger }: TitleButtonProps) {
  return (
    <button
      onClick={onClick}
      aria-label={aria}
      className={
        'w-12 h-full flex items-center justify-center text-white/70 transition-colors ' +
        (danger
          ? 'hover:bg-red-500 hover:text-white active:bg-red-600'
          : 'hover:bg-white/10 hover:text-white active:bg-white/15')
      }
    >
      {icon}
    </button>
  )
}
