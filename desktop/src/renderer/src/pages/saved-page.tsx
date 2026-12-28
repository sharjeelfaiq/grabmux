import { useLayoutEffect, useRef } from 'react'
import { Notices } from '@/features/app/notices'
import { GuideLine } from '@/features/guide/hint-line'
import { ChoiceBar } from '@/features/saved/choosing'
import { Saved } from '@/features/saved/saved'
import { Moving } from '@/ui/moving'
import { PAGE, useHomeAndEnd } from '@/ui/page'

/** How far down the user was before they opened another part. */
let lastPlace = 0

/** Everything that was saved, with its pictures. */
export function SavedPage() {
  const page = useRef<Moving>(null)
  useHomeAndEnd()
  // Before the picture of a video that was closed looks for its place.
  useLayoutEffect(() => void page.current?.element.current?.scrollTo({ top: lastPlace }), [])
  return (
    <>
      <Moving
        as="main"
        ref={page}
        className={PAGE}
        onScroll={({ currentTarget }) => (lastPlace = currentTarget.scrollTop)}
      >
        <h1 className="sr-only">Saved</h1>
        <Notices />
        <GuideLine />
        <Saved />
      </Moving>
      <ChoiceBar />
    </>
  )
}
