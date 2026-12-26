import { useEffect, useRef } from 'react'
import { Notices } from '@/components/notices'
import { Saved } from '@/components/saved'
import { Moving } from '@/components/ui/moving'
import { PAGE } from '@/components/ui/page'

/** How far down the user was before they opened another part. */
let lastPlace = 0

/** Everything that was saved, with its pictures. */
export function SavedPage() {
  const page = useRef<Moving>(null)
  useEffect(() => void page.current?.element.current?.scrollTo({ top: lastPlace }), [])
  return (
    <Moving
      as="main"
      ref={page}
      className={PAGE}
      onScroll={({ currentTarget }) => (lastPlace = currentTarget.scrollTop)}
    >
      <h1 className="sr-only">Saved</h1>
      <Notices />
      <Saved />
    </Moving>
  )
}
