import { useState } from 'react'
import type { HistoryList } from '@shared/api'
import { countFiles } from '@shared/facts/parts/split'
import { useOpenPiece } from '@shared/ui/listen/listen-view'
import { Button } from '@/components/ui/button'
import { dragOut } from '@/lib/drag-out'

type SplitVideo = HistoryList[number] & { files: object[] }

/** The files of a video that was split into its chapters. Each one can be opened. */
export function SavedFiles({ item }: { item: SplitVideo }) {
  const open = useOpenPiece(item)
  const [isOpen, setIsOpen] = useState(false)
  const { title, files } = item
  return (
    <>
      <Button
        variant="plain"
        className="-ml-2"
        aria-expanded={isOpen}
        aria-label={`${isOpen ? 'Hide' : 'Show'} files: ${title}`}
        onClick={() => setIsOpen(!isOpen)}
      >
        {isOpen ? 'Hide files' : `Show ${countFiles(files.length)}`}
      </Button>
      {isOpen && (
        <ol aria-label={`Files: ${title}`} className="unfolds mt-2 divide-y divide-border">
          {files.map(({ title: name, bytes }, index) => (
            <li key={index} className="py-1">
              {bytes === null ? (
                <span className="text-sm text-muted-foreground">{name} (missing)</span>
              ) : (
                <Button
                  variant="link"
                  className="text-left wrap-anywhere whitespace-normal"
                  aria-label={`${open.name}: ${name}`}
                  onClick={() => open.run(index)}
                  draggable
                  onDragStart={(event) => void dragOut(event, item, index)}
                >
                  {name}
                </Button>
              )}
            </li>
          ))}
        </ol>
      )}
    </>
  )
}
