import type { ComponentRef, ReactNode, Ref } from 'react'
import { ScrollView, View } from 'react-native'
import { Titled } from './title-ground'
import { PageTitle } from './top-bar'

interface PageLayoutProps {
  title: string
  /** For a page that scrolls to one of its lines. */
  scroll?: Ref<ComponentRef<typeof ScrollView>>
  children: ReactNode
}

/** A page of Settings, in a width that is easy to read. */
export const PageLayout = ({ title, scroll, children }: PageLayoutProps) => (
  <Titled title={<PageTitle title={title} />}>
    {(scrolling) => (
      <ScrollView
        {...scrolling}
        ref={scroll}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 28 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ width: '100%', maxWidth: 680, gap: 14 }}>{children}</View>
      </ScrollView>
    )}
  </Titled>
)
