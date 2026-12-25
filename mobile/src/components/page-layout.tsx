import type { ReactNode } from 'react'
import { ScrollView, View } from 'react-native'
import { PageTitle } from './top-bar'

interface PageLayoutProps {
  title: string
  /** Stays below the title while the page scrolls. */
  top?: ReactNode
  children: ReactNode
}

/** A page of Settings, in a width that is easy to read. */
export const PageLayout = ({ title, top, children }: PageLayoutProps) => (
  <>
    <PageTitle title={title} />
    {top}
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ padding: 16, paddingTop: 8, paddingBottom: 28 }}
      keyboardShouldPersistTaps="handled"
    >
      <View style={{ width: '100%', maxWidth: 680, gap: 14 }}>{children}</View>
    </ScrollView>
  </>
)
