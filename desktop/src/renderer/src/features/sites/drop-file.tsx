import { useEffect, useState } from 'react'
import { useLinkFileStore } from '@shared/ui/saved/link-file-store'
import { isOwnDrag } from '@/features/saved/drag-out'

const hasFiles = (event: DragEvent) => event.dataTransfer?.types.includes('Files') === true

/** The whole window takes a text file with links. Dropped words still go into the field. */
export function DropFile() {
  const drop = useLinkFileStore((state) => state.drop)
  const [isOver, setIsOver] = useState(false)
  useEffect(() => {
    const over = (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      if (isOwnDrag()) return
      setIsOver(true)
    }
    const leave = (event: DragEvent) => {
      // Between two parts of the page there is always one that the pointer goes to.
      if (event.relatedTarget === null) setIsOver(false)
    }
    const take = (event: DragEvent) => {
      setIsOver(false)
      if (!hasFiles(event)) return
      event.preventDefault()
      if (isOwnDrag()) return
      void drop(event.dataTransfer?.files ?? [])
    }
    window.addEventListener('dragover', over)
    window.addEventListener('dragleave', leave)
    window.addEventListener('drop', take)
    return () => {
      window.removeEventListener('dragover', over)
      window.removeEventListener('dragleave', leave)
      window.removeEventListener('drop', take)
    }
  }, [drop])
  if (!isOver) return null
  return (
    <div className="appears pointer-events-none fixed inset-0 z-50 grid place-items-center border-4 border-mark bg-background/90">
      <p className="text-[22px] font-bold">Drop a text file with links</p>
    </div>
  )
}
