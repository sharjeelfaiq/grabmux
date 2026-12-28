import { useQueueStore } from '@shared/ui/queue/queue-store'
import { useBackToResults } from '@shared/ui/search/search-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import type { ReactNode } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { Button } from '../../ui/button'
import { Wrap } from '../../ui/layout'
import { WaitingLine } from '../../ui/progress'
import { Sheet, SheetTitle } from '../../ui/above/sheet'
import { Alert } from '../../ui/text'
import { PermissionNotice } from '../app/permission-notice'
import { SaveFolderLine } from '../files/save-folder'

/** Also forgets the link that opened it. */
export const closePanel = () => useVideoStore.getState().changeLink('', true)

/** For a result of a search that the user has opened. */
export function BackToResults() {
  const back = useBackToResults()
  if (!back) return null
  return (
    <Wrap>
      <Button onPress={back}>Back to the results</Button>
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
    <SheetTitle title={title} onClose={closePanel} />
    {isWaiting && <WaitingLine />}
    <BackToResults />
    {children}
  </Sheet>
)

/** Where the file goes, and the step that saves it. */
export function Footer({ note, children }: { note?: ReactNode; children: ReactNode }) {
  const problem = useQueueStore((state) => state.problem)
  // A phone on its side has little room for the choices above it.
  const isLow = useWindowDimensions().height < 500
  return (
    <>
      <PermissionNotice />
      {problem && <Alert>{problem}</Alert>}
      {note}
      {isLow ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <View style={{ flex: 1 }}>{children}</View>
          <SaveFolderLine />
        </View>
      ) : (
        <>
          {children}
          <SaveFolderLine />
        </>
      )}
    </>
  )
}
