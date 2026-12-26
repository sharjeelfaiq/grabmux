import { useQueueStore } from '@shared/ui/queue-store'
import { useBackToResults } from '@shared/ui/search-store'
import { useVideoStore } from '@shared/ui/video-store'
import type { ReactNode } from 'react'
import { Button } from '../ui/button'
import { Wrap } from '../ui/layout'
import { WaitingLine } from '../ui/progress'
import { Sheet, SheetTitle } from '../ui/sheet'
import { Alert } from '../ui/text'
import { PermissionNotice } from './permission-notice'
import { SaveFolderLine } from './save-folder'

/** Also forgets the link that opened it. */
export const closePanel = () => useVideoStore.getState().changeLink('', true)

export const CloseButton = () => (
  <Button isSmall onPress={closePanel}>
    Close
  </Button>
)

/** For a result of a search that the user has opened. */
export function BackToResults() {
  const back = useBackToResults()
  if (!back) return null
  return (
    <Wrap>
      <Button isSmall onPress={back}>
        Back to the results
      </Button>
    </Wrap>
  )
}

interface SimpleProps {
  title: string
  /** Grabmux is still reading what belongs here. */
  isWaiting?: boolean
  children: ReactNode
  footer?: ReactNode
}

export const Simple = ({ title, isWaiting, children, footer }: SimpleProps) => (
  <Sheet label={title} onClose={closePanel} footer={footer}>
    <SheetTitle title={title}>
      <CloseButton />
    </SheetTitle>
    {isWaiting && <WaitingLine />}
    <BackToResults />
    {children}
  </Sheet>
)

/** Where the file goes, and the step that saves it. */
export function Footer({ note, children }: { note?: ReactNode; children: ReactNode }) {
  const problem = useQueueStore((state) => state.problem)
  return (
    <>
      <PermissionNotice isSmall />
      {problem && <Alert>{problem}</Alert>}
      <SaveFolderLine />
      {note}
      {children}
    </>
  )
}
