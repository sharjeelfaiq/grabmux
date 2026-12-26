import type { ReactNode } from 'react'
import { PermissionNotice } from '@/components/permission-notice'
import { SaveFolderLine } from '@/components/save-folder'
import { Button } from '@/components/ui/button'
import { Panel, PanelTitle } from '@/components/ui/panel'
import { WaitingLine } from '@/components/ui/progress'
import { useQueueStore } from '@shared/ui/queue-store'
import { useBackToResults } from '@shared/ui/search-store'
import { useVideoStore } from '@shared/ui/video-store'

/** Also forgets the link that opened it. */
export const closePanel = () => useVideoStore.getState().changeLink('', true)

/** For a result of a search that the user has opened. */
export function BackToResults() {
  const back = useBackToResults()
  if (!back) return null
  return (
    <div>
      <Button onClick={back}>Back to the results</Button>
    </div>
  )
}

interface SimpleProps {
  title: string
  /** Grabmux is still reading what belongs here. */
  isWaiting?: boolean
  children: ReactNode
  footer?: ReactNode
}

export function Simple({ title, isWaiting, children, footer }: SimpleProps) {
  return (
    <Panel label={title} onClose={closePanel} footer={footer}>
      <PanelTitle title={title}>
        <Button onClick={closePanel}>Close</Button>
      </PanelTitle>
      {isWaiting && <WaitingLine />}
      <BackToResults />
      {children}
    </Panel>
  )
}

/** Where the file goes, and the step that saves it. */
export function Footer({ note, children }: { note?: ReactNode; children: ReactNode }) {
  const problem = useQueueStore((state) => state.problem)
  return (
    <>
      <PermissionNotice isSmall />
      {problem && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
      <SaveFolderLine />
      {note}
      <div className="flex flex-wrap gap-2">{children}</div>
    </>
  )
}
