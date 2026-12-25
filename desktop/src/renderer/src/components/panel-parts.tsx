import type { ReactNode } from 'react'
import { PermissionNotice } from '@/components/permission-notice'
import { SaveFolderLine } from '@/components/save-folder'
import { Button } from '@/components/ui/button'
import { Panel, PanelTitle } from '@/components/ui/panel'
import { useQueueStore } from '@shared/ui/queue-store'
import { useVideoStore } from '@shared/ui/video-store'

/** Also forgets the link that opened it. */
export const closePanel = () => useVideoStore.getState().changeLink('', true)

interface SimpleProps {
  title: string
  children: ReactNode
  footer?: ReactNode
}

export function Simple({ title, children, footer }: SimpleProps) {
  return (
    <Panel label={title} onClose={closePanel} footer={footer}>
      <PanelTitle title={title}>
        <Button onClick={closePanel}>Close</Button>
      </PanelTitle>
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
      <div className="flex gap-2">{children}</div>
    </>
  )
}
