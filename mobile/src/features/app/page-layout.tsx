import type { ComponentRef, ReactNode, Ref } from 'react'
import { ScrollView, View } from 'react-native'
import { OwnWidth, useRoom } from '../../ui/room'
import { Titled } from './title-ground'
import { PageTitle } from './top-bar'

const EDGE = 16
/** A line of text that is easy to read. */
const COLUMN = 680
/** What stands at the left in a wide window. */
const BESIDE = 304

interface PageLayoutProps {
  title: string
  /** For a page that scrolls to one of its lines. */
  scroll?: Ref<ComponentRef<typeof ScrollView>>
  onScrolled?: (y: number) => void
  /** Stays at the left of the page. */
  beside?: ReactNode
  children: ReactNode
}

/** A page of Settings, in a width that is easy to read. */
export function PageLayout({ title, scroll, onScrolled, beside, children }: PageLayoutProps) {
  const { width } = useRoom()
  const room = beside ? width - BESIDE - EDGE : width
  return (
    <Titled title={<PageTitle title={title} />}>
      {({ onScroll, ...scrolling }) => (
        <View style={{ flex: 1, flexDirection: 'row' }}>
          {beside && (
            <View style={{ width: BESIDE, marginLeft: EDGE, paddingTop: 8 }}>{beside}</View>
          )}
          <ScrollView
            {...scrolling}
            onScroll={(event) => {
              onScroll(event)
              onScrolled?.(event.nativeEvent.contentOffset.y)
            }}
            ref={scroll}
            testID={`page ${title.toLowerCase()}`}
            style={{ flex: 1 }}
            contentContainerStyle={{
              ...{ paddingHorizontal: EDGE, paddingTop: 8, paddingBottom: 28 },
              alignItems: beside ? 'flex-start' : 'center',
            }}
            keyboardShouldPersistTaps="handled"
          >
            <OwnWidth value={Math.min(room, COLUMN + 2 * EDGE)}>
              <View style={{ width: '100%', maxWidth: COLUMN, gap: 14 }}>{children}</View>
            </OwnWidth>
          </ScrollView>
        </View>
      )}
    </Titled>
  )
}
