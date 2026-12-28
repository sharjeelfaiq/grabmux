import type { ComponentRef, ReactNode, Ref } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { OnGround, useColours } from '../../ui/colours'
import { PageTitle } from './top-bar'

interface PageLayoutProps {
  title: string
  /** For a page that scrolls to one of its lines. */
  scroll?: Ref<ComponentRef<typeof ScrollView>>
  children: ReactNode
}

/** A page of Settings, in a width that is easy to read. */
export const PageLayout = ({ title, scroll, children }: PageLayoutProps) => (
  <>
    <View style={[StyleSheet.absoluteFill, { backgroundColor: useColours().ground }]} />
    <PageTitle title={title} />
    <ScrollView
      ref={scroll}
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 28 }}
      keyboardShouldPersistTaps="handled"
    >
      <View style={{ width: '100%', maxWidth: 680, gap: 24 }}>
        <OnGround value>{children}</OnGround>
      </View>
    </ScrollView>
  </>
)
