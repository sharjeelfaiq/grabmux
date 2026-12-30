import { useQueueStore } from '@shared/ui/queue/queue-store'
import { useBackToResults } from '@shared/ui/search/search-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import type { ReactNode } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { Button } from '../../ui/button'
import { Wrap } from '../../ui/layout'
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
  children: ReactNode
  footer?: ReactNode
}

export const Simple = ({ title, children, footer }: SimpleProps) => (
  <Sheet label={title} onClose={closePanel} footer={footer}>
    <SheetTitle title={title} onClose={closePanel} />
    <BackToResults />
    {children}
  </Sheet>
)

/** So wide are two buttons beside each other, with the usual letters. */
const BUTTONS = 230

/** Where the file goes, and the step that saves it. */
export function Footer({ note, children }: { note?: ReactNode; children: ReactNode }) {
  const problem = useQueueStore((state) => state.problem)
  // A phone on its side has little room for the choices above it.
  const { height, fontScale } = useWindowDimensions()
  const isLow = height < 500
  return (
    <>
      <PermissionNotice />
      {problem && <Alert>{problem}</Alert>}
      {note}
      {isLow ? (
        <View
          style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16 }}
        >
          <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: BUTTONS * fontScale }}>
            {children}
          </View>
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
