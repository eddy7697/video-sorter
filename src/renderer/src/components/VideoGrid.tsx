import { useCallback } from 'react'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent
} from '@dnd-kit/core'
import {
  SortableContext,
  rectSortingStrategy,
  sortableKeyboardCoordinates
} from '@dnd-kit/sortable'
import { useVideoStore } from '../store/videoStore'
import { VideoCard } from './VideoCard'
import { EmptyState } from './EmptyState'

interface VideoGridProps {
  onPickSource: () => void
}

export function VideoGrid({ onPickSource }: VideoGridProps) {
  const items = useVideoStore((s) => s.items)
  const reorder = useVideoStore((s) => s.reorder)
  const selectedId = useVideoStore((s) => s.selectedId)
  const bulkSelectedIds = useVideoStore((s) => s.bulkSelectedIds)
  const select = useVideoStore((s) => s.select)
  const toggleBulkSelect = useVideoStore((s) => s.toggleBulkSelect)
  const selectBulkRange = useVideoStore((s) => s.selectBulkRange)
  const clearBulkSelect = useVideoStore((s) => s.clearBulkSelect)
  const sourceFolder = useVideoStore((s) => s.sourceFolder)

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 }
    }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const handleDragEnd = (e: DragEndEvent) => {
    const { active, over } = e
    if (!over || active.id === over.id) return
    const from = items.findIndex((v) => v.id === active.id)
    const to = items.findIndex((v) => v.id === over.id)
    if (from < 0 || to < 0) return
    reorder(from, to)
  }

  const onCardSelect = useCallback(
    (id: string, e: React.MouseEvent) => {
      // Modifier semantics modeled on Windows Explorer:
      //   Ctrl/Cmd+click → toggle in bulk selection (does not change player)
      //   Shift+click   → extend bulk range from anchor
      //   plain click   → clear bulk + load in player
      if (e.ctrlKey || e.metaKey) {
        toggleBulkSelect(id)
      } else if (e.shiftKey) {
        selectBulkRange(id)
      } else {
        if (bulkSelectedIds.length > 0) clearBulkSelect()
        select(id)
      }
    },
    [toggleBulkSelect, selectBulkRange, clearBulkSelect, select, bulkSelectedIds.length]
  )

  if (items.length === 0) {
    return <EmptyState hasFolder={!!sourceFolder} onPickSource={onPickSource} />
  }

  const bulkSet = new Set(bulkSelectedIds)

  return (
    <div className="flex-1 overflow-y-auto px-6 py-5">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={items.map((v) => v.id)} strategy={rectSortingStrategy}>
          <div className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(260px,1fr))] pb-32">
            {items.map((v, i) => (
              <VideoCard
                key={v.id}
                item={v}
                index={i}
                total={items.length}
                selected={selectedId === v.id}
                bulkSelected={bulkSet.has(v.id)}
                onSelect={onCardSelect}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  )
}
