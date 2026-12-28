import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLinkFileStore } from '@shared/ui/saved/link-file-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import { readListLink } from '@shared/facts/lists/list-link'
import { checkAnyLink } from '@shared/facts/sites/untested-link'
import { readSeveralLinks } from '@shared/facts/sites/video-link'
import { isOwnDrag } from '@/features/saved/drag-out'
import { leaveWhole } from '@/features/watch/whole-screen'

/** What Windows says about something above the window. Only a drop tells what is in it. */
type Kind = 'link' | 'file' | 'words'
function dragged({ dataTransfer }: DragEvent): Kind | null {
  const types = dataTransfer?.types ?? []
  // The picture of a video on a page comes with its link and as a file too.
  if (types.includes('text/uri-list')) return 'link'
  if (types.includes('Files')) return 'file'
  return types.includes('text/plain') ? 'words' : null
}
const NAMES = { link: 'Drop the link', file: 'Drop a text file with links' }

const isField = (target: EventTarget | null) =>
  target instanceof Element && target.closest('input, textarea') !== null

/** The lines that begin with # are comments. */
const linksIn = (list: string) =>
  list
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith('#'))
    .join('\n')

const hasLink = (text: string) =>
  readSeveralLinks(text) !== null || readListLink(text) !== undefined || checkAnyLink(text).ok

/** Something is dragged that began on this page, such as a picture of it. */
let isFromHere = false

/** The whole window takes links and a text file with links. Dropped words still go into the field below them. */
export function DropFile() {
  const drop = useLinkFileStore((state) => state.drop)
  const [over, setOver] = useState<keyof typeof NAMES | null>(null)
  useEffect(() => {
    const ends = new AbortController()
    const { signal } = ends
    /** Null for everything that is not for the window. */
    const taken = (event: DragEvent): Kind | null => {
      const kind = dragged(event)
      if (kind === null || (kind === 'words' && isField(event.target))) return null
      event.preventDefault()
      return isFromHere || isOwnDrag() ? null : kind
    }
    const hover = (event: DragEvent) => {
      const kind = taken(event)
      // Words may have no link in them, so the window promises nothing.
      setOver(kind === 'words' ? null : kind)
    }
    const leave = (event: DragEvent) => {
      // Between two parts of the page there is always one that the pointer goes to.
      if (event.relatedTarget === null) setOver(null)
    }
    const take = (event: DragEvent) => {
      const kind = taken(event)
      setOver(null)
      const { dataTransfer } = event
      if (!kind || !dataTransfer) return
      if (kind === 'file') {
        void leaveWhole()
        return void drop(dataTransfer.files)
      }
      const text =
        kind === 'link'
          ? linksIn(dataTransfer.getData('text/uri-list'))
          : dataTransfer.getData('text/plain').trim()
      if (kind === 'words' && !hasLink(text)) return
      // What is wrong with a link stands below the field, which is not on the whole screen.
      void leaveWhole()
      const { pasteSeveral, changeLink } = useVideoStore.getState()
      if (!pasteSeveral(text)) changeLink(text, true)
    }
    // One that was stopped goes on as a file, see drag-out.ts, and has no end here.
    const begin = ({ defaultPrevented }: DragEvent) => (isFromHere = !defaultPrevented)
    const end = () => (isFromHere = false)
    window.addEventListener('dragstart', begin, { signal })
    // What was dragged may be gone by then, and nothing tells of its end.
    for (const name of ['dragend', 'pointerdown']) window.addEventListener(name, end, { signal })
    window.addEventListener('dragover', hover, { signal })
    window.addEventListener('dragleave', leave, { signal })
    window.addEventListener('drop', take, { signal })
    return () => ends.abort()
  }, [drop])
  return over && <Offer name={NAMES[over]} />
}

/** Lies above panels and questions too. */
function Offer({ name }: { name: string }) {
  const offer = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => offer.current?.showPopover(), [])
  return (
    <div
      ref={offer}
      popover="manual"
      className="appears pointer-events-none fixed inset-0 size-full place-items-center border-4 border-mark bg-background/90 text-foreground open:grid"
    >
      <p className="text-[22px] font-bold">{name}</p>
    </div>
  )
}
